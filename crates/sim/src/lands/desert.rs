//! The Dune Sea. By day the sun is the enemy, and the only weapon against those who
//! lie where it does not shine. A rest is worth something only under the ribs of
//! those who stopped there before us.

use crate::Sim;
use crate::api::{
    BeastMotion, Catch, Doing, Event, FoeAct, FoeCount, FoeKind, Gauge, Good, LandCause, LandHud, LandReason, MarkKind,
    MarkState, Pace, Place, ShadeHud, SiteKind, Weather,
};
use crate::beast::{share, way};
use crate::climate::Climate;
use crate::foes::{Aim, Foe};
use crate::people::Resident;
use crate::raids::{Raid, danger_of};
use crate::route::{Landmark, Leg};
use crate::tuning::*;
use serde::{Deserialize, Serialize};

/// Ticks between two moments that are looked at when the way ahead is told.
const LOOKS: u32 = 5;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Desert {
    /// 0..=[`FULL`].
    pub heat: i32,
    /// It was too much for the beast: it lies there, and no command helps.
    pub lies: bool,
    /// That has happened on this leg.
    pub sunk: bool,
    /// We have been warned since it was cool the last time.
    warned: bool,
    /// Somebody has given us something against it, until the border.
    pub quenched: bool,
    /// Ticks until the next one of us drops.
    faints: u32,
    /// Ticks the beast has stood under the same ribs.
    stood: u32,
}

/// The beast at some moment on its way, now or foreseen.
struct Moment {
    x: i32,
    /// `None` while it stands.
    pace: Option<Pace>,
    night: i32,
}

impl Foe {
    /// Under a mound, where nothing but a hoof can get at it.
    pub fn lies_in_the_sand(&self) -> bool {
        self.kind == FoeKind::Dry && self.act == FoeAct::Lie
    }

    /// One of those who lie under these ribs.
    fn lies_under(&self, mark: &Landmark) -> bool {
        self.hp > 0 && self.lies_in_the_sand() && (self.x - mark.x).abs() <= mark.half()
    }
}

impl Sim {
    /// Where we are nothing counts but the sun.
    fn swelters(&self) -> bool {
        self.route.leg.biome.spec().gauge == Some(Gauge::Heat)
    }

    /// The ribs at a place in the world.
    fn ribs_over(&self, x: i32) -> Option<&Landmark> {
        self.route.marks.iter().find(|mark| (mark.x - x).abs() < mark.half())
    }

    pub(super) fn enter_desert(&mut self) {
        let Desert { heat, lies, .. } = self.lands.desert;
        self.lands.desert = Desert { heat, lies, ..Desert::default() };
    }

    pub(super) fn phase_desert(&mut self) {
        self.warm_up();
        self.sink();
        self.drop_in_the_heat();
        self.mind_mounds();
        self.fade_mirages();
    }

    // -------------------------------------------------------------- heat

    fn now(&self) -> Moment {
        let walks = self.beast.speed > 0;
        // Whoever rolls to a halt still walks.
        let pace = walks.then(|| self.beast.pace.max(Pace::Slow));
        Moment { x: self.beast.x, pace, night: self.night() }
    }

    /// How thick the sand flies, permille.
    fn sandstorm(&self) -> i32 {
        let blows = self.weather().is_some_and(|front| front.kind == Weather::Sandstorm);
        if blows { self.weather_power() } else { 0 }
    }

    /// What keeps the sun off us, wherever we are, and how much of it, permille.
    fn cover(&self, night: i32) -> (LandCause, i32) {
        let frost = self.route.lead(self.beast.x) < FROST_SHADES;
        let all = [
            (LandCause::Night, night),
            (LandCause::Sandstorm, self.sandstorm()),
            (LandCause::FrostNear, if frost { 1_000 } else { 0 }),
        ];
        all.into_iter().max_by_key(|(_, cover)| *cover).unwrap_or(all[0])
    }

    /// Heat per tick for each `LandCause`, in their order.
    fn heats(&self, at: &Moment) -> [i32; LandCause::ALL.len()] {
        let (cause, cover) = self.cover(at.night);
        let sun = |heat: i32| share(heat, 1_000 - cover);
        let mut heats = [0; LandCause::ALL.len()];
        heats[LandCause::Sun.index()] = sun(HEAT_SUN);
        heats[LandCause::Pace.index()] = at.pace.map_or(0, |pace| sun(HEAT_PACE[pace.index()]));
        heats[cause.index()] = share(HEAT_COOLS, cover);
        let shade = HEAT_SHADE[usize::from(at.pace.is_some())];
        let shaded = self.ribs_over(at.x).is_some() || at.pace.is_none() && self.tales.waits_by_ship();
        if shaded && shade < heats.iter().sum::<i32>() {
            heats = [0; LandCause::ALL.len()];
            heats[LandCause::Shade.index()] = shade;
        }
        heats
    }

    /// All of it together.
    fn heating(&self, at: &Moment) -> i32 {
        match () {
            () if self.lands.desert.lies => HEAT_LIES,
            () if self.lands.desert.quenched => 0,
            () if self.swelters() => self.heats(at).iter().sum(),
            () => HEAT_COOLS,
        }
    }

    fn warm_up(&mut self) {
        // Before the wyrm the land holds its breath.
        let heating = if self.war.blocked() { 0 } else { self.heating(&self.now()) };
        let desert = &mut self.lands.desert;
        desert.heat = (desert.heat + heating).clamp(0, FULL);
        if desert.heat >= HEAT_WARNS && !desert.warned {
            desert.warned = true;
            self.events.push(Event::LandWarns { gauge: Gauge::Heat });
        } else if desert.heat < HEAT_TELLS {
            desert.warned = false;
        }
    }

    /// What the heat, the sun and the shade do to everything else.
    pub(crate) fn swelter(&self, climate: Climate) -> Climate {
        let heat = self.lands.desert.heat;
        let climate =
            climate.with(HEATED, way(heat, HEAT_TELLS, FULL)).with(WILTED, if heat >= HEAT_WILTS { 1_000 } else { 0 });
        if !self.swelters() {
            return climate;
        }
        let night = self.night();
        let climate = climate.with(DUNES_AT_NIGHT, night);
        if self.ribs_over(self.beast.x).is_some() {
            climate.with(SHADED, 1_000)
        } else {
            climate.with(SUNLIT, 1_000 - self.cover(night).1)
        }
    }

    /// Between the coldest and the hottest air there is, permille, without the frost.
    pub(crate) fn warmth(&self) -> i32 {
        if !self.swelters() {
            return 0;
        }
        let night = self.night();
        1_000 - self.cover(night).1 - share(DUNES_CHILL, night)
    }

    /// What is left of the chance to hit one of us from out there.
    pub(crate) fn between_the_ribs(&self, chance: i32) -> i32 {
        if self.ribs_over(self.beast.x).is_some() { share(chance, RIBS_HIDE) } else { chance }
    }

    /// More than the beast can bear: it lies down wherever it is.
    fn sink(&mut self) {
        let desert = &mut self.lands.desert;
        if desert.lies {
            if desert.heat <= HEAT_RISES {
                desert.lies = false;
                self.get_up();
            }
        } else if desert.heat == FULL
            && matches!(self.beast.motion, BeastMotion::Walking | BeastMotion::Resting)
            && !self.war.blocked()
        {
            (desert.lies, desert.sunk) = (true, true);
            self.beast.lie_down();
            let ticks = self.lies_for();
            self.events.push(Event::BeastSinks { ticks });
        }
    }

    /// Ticks it still lies there because of the heat, 0 if it does not.
    pub(crate) fn lies_for(&self) -> u32 {
        let Desert { heat, lies, .. } = self.lands.desert;
        if lies { ((heat - HEAT_RISES) / -HEAT_LIES).cast_unsigned() } else { 0 }
    }

    /// Whoever works in it drops in the end: first those down on the road, then those
    /// up here.
    fn drop_in_the_heat(&mut self) {
        let desert = &mut self.lands.desert;
        if desert.heat < HEAT_FELLS {
            desert.faints = FAINT_EVERY;
            return;
        }
        desert.faints = desert.faints.saturating_sub(1);
        if desert.faints > 0 {
            return;
        }
        let toils = |person: &&Resident| {
            let works = matches!(person.doing, Doing::Gather | Doing::Work | Doing::Build | Doing::Run | Doing::Fight);
            let open = matches!(person.place, Place::Ground | Place::Back | Place::Deck);
            works && open && person.gone.is_none() && !person.lies()
        };
        let first = |person: &&Resident| (person.place != Place::Ground, person.life, person.id);
        let Some(id) = self.people.iter().filter(toils).min_by_key(first).map(|person| person.id) else { return };
        self.lands.desert.faints = FAINT_EVERY;
        self.faint(id, FAINT_LEAVES);
    }

    /// We have been given enough to drink until the border.
    pub(crate) fn cool_down(&mut self) {
        (self.lands.desert.heat, self.lands.desert.quenched) = (0, true);
    }

    /// Too hot for anybody to climb down into it.
    pub(crate) fn keeps_us_up(&self) -> bool {
        self.lands.desert.heat >= HEAT_KEEPS
    }

    // ---------------------------------------------------------- what is there

    /// As soon as we know that the way leads through the dunes: who lies in which
    /// shade, and what only seems to be there.
    pub(crate) fn fill_dunes(&mut self) {
        let (leg, number) = self.route.newest_leg();
        if leg.biome.spec().gauge != Some(Gauge::Heat) {
            return;
        }
        let all = share(self.drawn(danger_of(&leg, number)), DRY_SHARE) / FoeKind::Dry.spec().price;
        let (fewest, most) = DRY_GROUP;
        let first = share(all, DRY_FIRST).clamp(fewest, most - 1);
        let second = (all - first).clamp(first + 1, most);
        let mut luck = self.route.luck_of_dunes();
        let lies_ahead = |mark: &&mut Landmark| mark.kind == MarkKind::Ribs && mark.x >= leg.start;
        let mut ribs: Vec<&mut Landmark> = self.route.marks.iter_mut().filter(lies_ahead).collect();
        // One of them is always free, but never the one in the middle: that is either
        // the first, which nobody needs yet, or the last, which is hard to get to.
        let free = if luck.below(2) == 0 { 0 } else { ribs.len().saturating_sub(1) };
        let taken = ribs.iter_mut().enumerate().filter(|(index, _)| *index != free);
        for ((_, mark), sleepers) in taken.zip([first, second]) {
            mark.sleepers = sleepers.cast_unsigned();
        }
        for _ in 0..luck.range(MIRAGES) {
            let x = leg.start + share(leg.length, luck.range((150, 850)));
            let kind = [SiteKind::Grove, SiteKind::Berries][luck.below(2) as usize];
            self.route.add_mirage(x, kind);
        }
    }

    /// Whether we can tell who lies there, and how many they are.
    pub(crate) fn known_sleepers(&self, mark: &Landmark) -> Option<u32> {
        let seen = self.town.scout_at_work() || mark.x - self.beast.x <= MOUNDS_KNOWN;
        (mark.kind == MarkKind::Ribs && seen).then_some(mark.sleepers)
    }

    /// A mirage is gone as soon as somebody sees through it, and at night. Not before
    /// the eyes of those who are on their way there.
    fn fade_mirages(&mut self) {
        let gone = self.night() > 0;
        let (x, sees) = (self.beast.x, if self.town.scout_at_work() { SIGHT_SCOUT } else { MIRAGE_FADES });
        let fades = self.route.sites.iter().filter(|site| site.mirage && (gone || site.x - x <= sees));
        let fades: Vec<u32> = fades.filter(|site| self.crew(site.id).next().is_none()).map(|site| site.id).collect();
        for site in fades {
            self.see_through(site, Vec::new());
        }
    }

    /// What nobody has seen yet fades without a word.
    pub(crate) fn see_through(&mut self, site: u32, names: Vec<String>) {
        let seen = self.seen();
        let shown = self.route.sites.iter().any(|other| other.id == site && other.x <= seen);
        self.route.sites.retain(|other| other.id != site);
        if !names.is_empty() {
            self.grieve(MIRAGE_SADDENS);
        }
        if shown {
            self.events.push(Event::MirageFades { site, names });
        }
    }

    // -------------------------------------------------------------- the Dry

    /// They lie under their mounds, until somebody is beside them for too long.
    fn mind_mounds(&mut self) {
        let under = self.ribs_over(self.beast.x).is_some() && self.beast.speed == 0;
        let desert = &mut self.lands.desert;
        desert.stood = if under { desert.stood + 1 } else { 0 };
        for index in 0..self.route.marks.len() {
            let mark = self.route.marks[index];
            if mark.kind != MarkKind::Ribs {
                continue;
            }
            if mark.sleepers > 0 && !mark.laid && mark.x - self.beast.x <= DRY_LIES {
                self.lay_down(index);
            } else if mark.sleepers > 0 && mark.laid && self.wakes(&mark) {
                self.wake_mounds(index);
            }
            if mark.x + mark.half() < self.beast.x {
                self.route.marks[index].state = MarkState::Over;
            }
        }
    }

    fn lay_down(&mut self, index: usize) {
        let mark = &mut self.route.marks[index];
        mark.laid = true;
        let (middle, count) = (mark.x, mark.sleepers.cast_signed());
        for turn in 0..count {
            let x = middle - RIBS_HALF + RIBS_HALF * (2 * turn + 1) / count;
            let (id, dir) = (self.war.next_id(), if turn % 2 == 0 { -1 } else { 1 });
            // They want nothing yet.
            self.war.foes.push(Foe { dir, act: FoeAct::Lie, aim: Aim::Feast, ..Foe::new(id, FoeKind::Dry, 0, x, 0) });
        }
    }

    /// Whether those under these ribs get up now. A hoof wakes whoever it has missed.
    /// Everything else waits until nothing else demands anything of us.
    fn wakes(&self, mark: &Landmark) -> bool {
        let lying = || self.war.foes.iter().filter(|foe| foe.lies_under(mark));
        if (lying().count() as u32) < mark.sleepers {
            return true;
        }
        let x = self.beast.x;
        if self.in_danger() || self.tales.asks() || x - self.route.leg.start < LAND_PEACE {
            return false;
        }
        let near = (mark.x - x).abs();
        let digs = |person: &Resident| person.place == Place::Ground && person.doing == Doing::Gather;
        let beside = |foe: &Foe| self.people.iter().any(|p| digs(p) && (p.x - foe.x).abs() < DRY_HEARS);
        near < mark.half() && self.lands.desert.stood >= DRY_WAKES
            || self.night() > DRY_DARK && near < mark.half() + DRY_SCENTS
            || lying().any(beside)
    }

    fn wake_mounds(&mut self, index: usize) {
        let mark = self.route.marks[index];
        (self.route.marks[index].sleepers, self.route.marks[index].state) = (0, MarkState::Active);
        let world = self.beast.x;
        let mut count = 0;
        for foe in self.war.foes.iter_mut().filter(|foe| foe.lies_under(&mark)) {
            foe.look_for_us(world);
            count += 1;
        }
        self.come_for_us(count);
    }

    /// Those who lay at a place by the road and have drunk already.
    pub(crate) fn rise_beside(&mut self, x: i32, count: u32) {
        let world = self.beast.x;
        for turn in 0..count.cast_signed() {
            let id = self.war.next_id();
            let mut foe = Foe::new(id, FoeKind::Dry, 1, x + (2 * turn + 1 - count.cast_signed()) * 8_000, 0);
            foe.hp += DRY_SWELLS;
            foe.look_for_us(world);
            self.war.foes.push(foe);
        }
        self.come_for_us(count);
    }

    fn come_for_us(&mut self, count: u32) {
        if count > 0 {
            self.events.push(Event::DryRise { count });
            self.events.push(Event::RaidBegins { foes: vec![FoeCount { kind: FoeKind::Dry, count }], ahead: true });
            self.war.raid.get_or_insert_with(Raid::default).age = 0;
        }
    }

    pub(crate) fn dry(&mut self, foe: &mut Foe) {
        match foe.aim {
            _ if foe.act == FoeAct::Lie || foe.act == FoeAct::Rise && foe.age < DRY_RISES => {}
            Aim::Climb => self.climb_bare(foe, DRY_CLIMBS, Aim::Rob),
            Aim::Rob => self.drink(foe),
            Aim::Kill => self.hunt_sleepers(foe),
            Aim::Retreat => self.climb_down(foe),
            _ => match self.on_foot(foe.x, FOE_NOTICES / 2) {
                Some(victim) => self.attack(foe, &victim),
                None => self.walk_up(foe),
            },
        }
    }

    /// On the knees, with both hands, what was meant for us.
    fn drink(&mut self, foe: &mut Foe) {
        let stocked = self.stores.get(Good::Food) > 0;
        let Some((x, level)) = self.stores_near(foe).filter(|_| stocked) else {
            foe.aim = Aim::Kill;
            return;
        };
        if foe.act != FoeAct::Drink {
            if self.prowl(foe, x, level) {
                foe.begin(FoeAct::Drink);
            }
        } else if foe.age >= DRY_DRINKS {
            let food = self.stores.take(Good::Food, DRY_THIRST);
            self.events.push(Event::DryDrinks { food, x: foe.x });
            (foe.look, foe.hp, foe.aim) = (1, foe.hp + DRY_SWELLS, Aim::Kill);
            foe.begin(FoeAct::Walk);
        }
    }

    /// Then they look for those who sleep, and if nobody does for whoever is nearest.
    fn hunt_sleepers(&mut self, foe: &mut Foe) {
        let there = |person: &&Resident| person.on_back() && person.gone.is_none();
        let far = |person: &&Resident| {
            let level = i32::from(person.level.abs_diff(foe.level)) * 60_000;
            (person.doing != Doing::Sleep, (person.x - foe.x).abs() + level, person.id)
        };
        match self.people.iter().filter(there).min_by_key(far).copied() {
            Some(victim) => self.attack(foe, &victim),
            None => foe.set(FoeAct::Walk),
        }
    }

    /// Out in the light they turn to dust, one after the other as it reaches them, also
    /// among the houses. True once that has begun.
    pub(crate) fn withers(&mut self, foe: &mut Foe) -> bool {
        if foe.kind != FoeKind::Dry || foe.lies_in_the_sand() {
            return false;
        }
        if foe.act == FoeAct::Crumble {
            return true;
        }
        let x = foe.world(self.beast.x);
        let lit = self.night().max(self.sandstorm()) < DRY_DARK && self.ribs_over(x).is_none();
        foe.deeds = if lit { foe.deeds.saturating_add(1) } else { foe.deeds };
        if foe.deeds < DRY_LASTS[usize::from(foe.look)] {
            return false;
        }
        (foe.aim, foe.rival) = (Aim::Feast, None);
        foe.begin(FoeAct::Crumble);
        self.record.foes_slain += 1;
        if let Some(raid) = &mut self.war.raid {
            raid.slain += 1;
        }
        self.events.push(Event::DryCrumbles { x: x - self.beast.x });
        true
    }

    // --------------------------------------------------------------- views

    /// The pace that counts for whatever is told about the way ahead, and its speed. A
    /// beast that stands sets out at the steady one.
    fn stride_ahead(&self) -> (Pace, i32) {
        match self.wanted_pace() {
            Pace::Rest => (Pace::Steady, self.route.leg.climbs(PACE_SPEED[Pace::Steady.index()])),
            pace => (pace, self.beast.cruise.max(1)),
        }
    }

    /// The way ahead until the border: ticks from now, and how hot it is by then.
    fn outlook(&self) -> impl Iterator<Item = (u32, i32)> {
        let (pace, speed) = self.stride_ahead();
        let Desert { heat, lies, quenched, .. } = self.lands.desert;
        let mut heat = if lies { HEAT_RISES } else { heat };
        let left = ((self.route.leg.end() - self.beast.x).max(0) / speed).cast_unsigned();
        (1..=left / LOOKS).map(move |look| {
            let ticks = look * LOOKS;
            let x = self.beast.x + speed * (ticks - LOOKS / 2).cast_signed();
            let at = Moment { x, pace: Some(pace), night: self.night_in(ticks) };
            let heating = if quenched { 0 } else { self.heats(&at).iter().sum() };
            heat = (heat + heating * LOOKS.cast_signed()).clamp(0, FULL);
            (ticks, heat)
        })
    }

    fn next_shade(&self) -> Option<ShadeHud> {
        let x = self.beast.x;
        let ahead = self.route.marks.iter().filter(|mark| mark.kind == MarkKind::Ribs && mark.x - mark.half() > x);
        let mark = ahead.min_by_key(|mark| mark.x)?;
        Some(self.reaches(mark.x - mark.half(), self.known_sleepers(mark)))
    }

    /// The next land, or the gate at which the beast stops.
    fn end_of_dunes(&self) -> ShadeHud {
        let gate = if self.route.last_leg() { GOAL_STOP } else { 0 };
        self.reaches((self.route.leg.end() - gate).max(self.beast.x), None)
    }

    fn reaches(&self, x: i32, sleepers: Option<u32>) -> ShadeHud {
        let away = x - self.beast.x;
        let ticks = (away / self.stride_ahead().1).cast_unsigned();
        let then = self.outlook().take_while(|(time, _)| *time <= ticks).last();
        let value = then.map_or(self.lands.desert.heat, |(_, heat)| heat) / 1_000;
        ShadeHud { ahead: away / 1_000, ticks, value, sleepers }
    }

    /// See [`LandHud::light`]. How long the sand still flies is told by the weather.
    fn light_in(&self) -> Option<u32> {
        let dark = |ticks: &u32| self.night_in(*ticks) >= DRY_DARK;
        if !dark(&0) {
            return Some(0);
        }
        // On the last leg the night is as long as our way through it.
        (0..DAY_TICKS).step_by(LOOKS as usize).find(|ticks| !dark(ticks)).filter(|_| !self.route.last_leg())
    }

    /// The beast's strength ends in a shade in which somebody lies, or has got up
    /// already: 2 on the way there, 3 inside. Whoever stands there until they get up has
    /// won a little more by then.
    pub(crate) fn trap_worry(&self) -> u8 {
        let x = self.beast.x;
        let near = |mark: &&Landmark| mark.kind == MarkKind::Ribs && mark.x + mark.half() > x;
        let Some(mark) = self.route.marks.iter().filter(near).min_by_key(|mark| mark.x) else { return 0 };
        let inside = mark.x - mark.half() <= x;
        let taken = self.known_sleepers(mark).is_some_and(|count| count > 0);
        let up = inside && self.war.foes.iter().any(|foe| foe.kind == FoeKind::Dry && foe.hostile());
        if !(taken || up) || self.beast.motion == BeastMotion::Exhausted {
            return 0;
        }
        let (pace, speed) = self.stride_ahead();
        let gains = if self.beast.speed == 0 && !up { self.recovery() * DRY_WAKES.cast_signed() } else { 0 };
        let needs = |to: i32| i64::from(self.strain(pace)) * i64::from((to - x).max(0) / speed);
        let strength = i64::from(self.beast.stamina + gains);
        // Out in the sun it would lie there all alone.
        let ends = strength > needs(mark.x - mark.half()) && strength <= needs(mark.x + mark.half());
        if ends { 2 + u8::from(inside) } else { 0 }
    }

    pub(super) fn heat_hud(&self) -> LandHud {
        let Desert { heat, lies: awake, quenched: over, .. } = self.lands.desert;
        let now = self.now();
        let heating = self.heating(&now);
        let told = self.swelters() && !awake && !over;
        let heats = if told { self.heats(&now) } else { [0; LandCause::ALL.len()] };
        let reasons = LandCause::ALL.iter().zip(heats).filter(|(_, heat)| *heat != 0);
        let mut causes: Vec<LandReason> =
            reasons.map(|(cause, heat)| LandReason { cause: *cause, count: 1, change: heat / 100 }).collect();
        causes.sort_by_key(|reason| -reason.change.abs());
        causes.truncate(super::CAUSES_SHOWN);
        let shade = self.next_shade().filter(|_| self.swelters());
        LandHud {
            gauge: Gauge::Heat,
            value: heat / 1_000,
            limit: if awake { HEAT_RISES } else { FULL } / 1_000,
            awake,
            trend: heating / 100,
            ticks: match () {
                () if awake => Some(self.lies_for()),
                () if !told => None,
                // As long as it stands everything stays as it is.
                () if now.pace.is_none() => (heating > 0).then(|| ((FULL - heat) / heating).cast_unsigned()),
                () => self.outlook().find(|(_, heat)| *heat == FULL).map(|(ticks, _)| ticks),
            },
            causes,
            over,
            still: false,
            lull: None,
            walker: None,
            ringer: None,
            border: (self.swelters() && shade.is_none()).then(|| self.end_of_dunes()),
            shade,
            cools: (now.pace.is_none() && heat > 0 && heating < 0)
                .then(|| ((heat - heating - 1) / -heating).cast_unsigned()),
            light: self.light_in(),
            out: self
                .ribs_over(self.beast.x)
                .map(|mark| ((mark.x + mark.half() - self.beast.x) / self.stride_ahead().1).cast_unsigned()),
        }
    }

    /// Permille, -1 where nobody has to mind it.
    pub(crate) fn heat_shown(&self) -> i32 {
        let heat = self.lands.desert.heat;
        if self.swelters() || heat > 0 { heat / 1_000 } else { -1 }
    }

    /// Walked through in thought at the steady pace and at the hour in which we get
    /// there, with stops in the shade that last just long enough for the next stretch.
    pub(super) fn heat_catch(&self, leg: &Leg) -> Catch {
        let speed = leg.climbs(PACE_SPEED[Pace::Steady.index()]);
        let begins = ((leg.start - self.beast.x).max(0) / speed).cast_unsigned();
        let walks = [HEAT_SUN + HEAT_PACE[Pace::Steady.index()], HEAT_COOLS];
        let ribs = leg.biome.spec().marks.iter().map(|(_, (from, to), _)| share(leg.length, i32::midpoint(*from, *to)));
        let (mut from, mut ticks, mut heat, mut unbroken, mut highest) = (0, begins, 0, 0, 0);
        let (mut stops, mut stands) = (0, 0);
        for middle in ribs.chain([leg.length + RIBS_HALF]) {
            let way = (middle - RIBS_HALF - from) / speed;
            let night = self.night_in(ticks + way.cast_unsigned() / 2);
            let warms = (share(walks[0], 1_000 - night) + share(walks[1], night)) * way;
            unbroken = (unbroken + warms).max(0);
            highest = highest.max(unbroken);
            let spare = heat + warms - HEAT_FELLS;
            if spare > 0 && from > 0 {
                stops += 1;
                let rest = (spare / -HEAT_SHADE[0] + 1).cast_unsigned();
                (stands, ticks, heat) = (stands + rest, ticks + rest, HEAT_FELLS - warms);
            }
            let through = 2 * RIBS_HALF / speed;
            heat = (heat + warms + HEAT_SHADE[1] * through).max(0);
            unbroken = (unbroken + HEAT_SHADE[1] * through).max(0);
            ticks += (way + through).cast_unsigned();
            from = middle + RIBS_HALF;
        }
        Catch {
            gauge: Gauge::Heat,
            amount: highest / 1_000,
            causes: Vec::new(),
            stops,
            ticks: stands,
            gain: self.route.frost_ticks(leg.biome.spec().delay),
            suits: stops == 0,
        }
    }

    /// How close it is to too much, as a worry: 0, 2 or 3.
    pub(crate) fn heat_worry(&self) -> u8 {
        match self.lands.desert.heat {
            HEAT_URGES.. => 3,
            HEAT_WARNS.. => 2,
            _ => 0,
        }
    }
}
