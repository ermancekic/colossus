//! The Dune Sea. By day the sun is the enemy, and the only weapon against those who
//! lie where it does not shine. A rest is worth something only under the ribs of
//! those who stopped there before us. Who lies there already is in `dry.rs`.

use crate::Sim;
use crate::api::{
    BeastMotion, Catch, Doing, Event, FoeKind, Gauge, Hindrance, LandCause, LandHud, LandReason, MarkKind, Pace, Place,
    ShadeHud, SiteKind, Weather,
};
use crate::beast::{share, way};
use crate::climate::Climate;
use crate::people::Resident;
use crate::raids::danger_of;
use crate::route::{Landmark, Leg};
use crate::tuning::*;
use serde::{Deserialize, Serialize};

/// Ticks between two moments that are looked at when the way ahead is told.
const LOOKS: i32 = 5;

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
    pub(super) stood: u32,
    /// It is dark, and whoever still lay on this leg is getting up.
    pub dark: bool,
    /// Ticks until the next group of them sets out.
    pub(super) wait: u32,
    /// Ticks since the first light of the morning, while it runs across the dunes.
    pub(super) dawn: Option<u32>,
}

/// The beast at some moment on its way, now or foreseen.
struct Moment {
    /// Ticks from now.
    ticks: u32,
    x: i32,
    /// `None` while it stands.
    pace: Option<Pace>,
}

/// How things will be on the way ahead.
struct Outlook {
    ticks: u32,
    x: i32,
    heat: i32,
}

impl Sim {
    /// Where we are nothing counts but the sun.
    pub(super) fn swelters(&self) -> bool {
        self.route.leg.biome.spec().gauge == Some(Gauge::Heat)
    }

    /// The ribs at a place in the world.
    pub(super) fn ribs_over(&self, x: i32) -> Option<&Landmark> {
        self.route.marks.iter().find(|mark| (mark.x - x).abs() < mark.half())
    }

    /// The next ones ahead, or those we have not left yet.
    pub(super) fn ribs_ahead(&self) -> Option<&Landmark> {
        let x = self.beast.x;
        let ahead = self.route.marks.iter().filter(|mark| mark.kind == MarkKind::Ribs && mark.x + mark.half() > x);
        ahead.min_by_key(|mark| mark.x)
    }

    pub(super) fn enter_desert(&mut self) {
        // Night and morning do not end at a border, nor what they have woken.
        let Desert { heat, lies, dark, dawn, .. } = self.lands.desert;
        self.lands.desert = Desert { heat, lies, dark, dawn, ..Desert::default() };
    }

    pub(super) fn phase_desert(&mut self) {
        self.warm_up();
        self.sink();
        self.drop_in_the_heat();
        self.turn_night();
        self.mind_mounds();
        self.sleep_in_the_shade();
        self.fade_mirages();
        if self.swelters() {
            self.send_bearers();
        }
    }

    // -------------------------------------------------------------- heat

    fn now(&self) -> Moment {
        let walks = self.beast.speed > 0;
        // Whoever rolls to a halt still walks.
        let pace = walks.then(|| self.beast.pace.max(Pace::Slow));
        Moment { ticks: 0, x: self.beast.x, pace }
    }

    /// How thick the sand flies, permille.
    pub(super) fn sandstorm(&self) -> i32 {
        self.weather_at(Weather::Sandstorm, self.beast.x, 0)
    }

    /// What keeps the sun off us, wherever we are, and how much of it, permille.
    fn cover(&self, at: &Moment) -> (LandCause, i32) {
        let all = [
            (LandCause::Night, self.night_in(at.ticks)),
            (LandCause::Sandstorm, self.weather_at(Weather::Sandstorm, at.x, at.ticks)),
            (LandCause::FrostNear, if self.route.lead_in(at.x, at.ticks) < FROST_SHADES { 1_000 } else { 0 }),
        ];
        all.into_iter().max_by_key(|(_, cover)| *cover).unwrap_or(all[0])
    }

    /// Heat per tick for each `LandCause`, in their order.
    fn heats(&self, at: &Moment) -> [i32; LandCause::ALL.len()] {
        let (cause, cover) = self.cover(at);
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
        let wakeful = if self.dry_tonight() > 0 { night } else { 0 };
        let climate = climate.with(DUNES_AT_NIGHT, night).with(WAKEFUL, wakeful);
        let sun = if self.ribs_over(self.beast.x).is_some() { 0 } else { 1_000 - self.cover(&self.now()).1 };
        climate.with(SUNLIT, sun)
    }

    /// Permille of the strength haste takes anywhere else.
    pub(crate) fn haste_costs(&self) -> i32 {
        if self.swelters() { DUNES_HASTE } else { 1_000 }
    }

    /// Between the coldest and the hottest air there is, permille, without the frost.
    pub(crate) fn warmth(&self) -> i32 {
        if !self.swelters() {
            return 0;
        }
        1_000 - self.cover(&self.now()).1 - share(DUNES_CHILL, self.night())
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

    /// Whoever lies in the shade by day may walk through the night.
    fn sleep_in_the_shade(&mut self) {
        if self.night() == 0 && self.ribs_over(self.beast.x).is_some() {
            self.sleep_or_walk();
        }
    }

    /// The storm has moved the dunes, and there is a wreck where nobody has seen one.
    pub(crate) fn bare_wreck(&mut self) {
        let x = self.beast.x + WRECK_AHEAD;
        if self.swelters() && x < self.route.leg.end() - WRECK_AHEAD {
            let site = self.route.add_wreck(x);
            self.events.push(Event::StormBares { site });
        }
    }

    /// We have been given enough to drink until the border.
    pub(crate) fn cool_down(&mut self) {
        (self.lands.desert.heat, self.lands.desert.quenched) = (0, true);
    }

    /// Too hot for anybody to climb down into it, or too deep.
    pub(crate) fn keeps_us_up(&self) -> Option<Hindrance> {
        let hot = self.lands.desert.heat >= HEAT_KEEPS;
        hot.then_some(Hindrance::Heat).or_else(|| self.sea_keeps_us_up())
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
        let first = share(all, DRY_FIRST).clamp(fewest, most - DRY_MORE);
        let second = (all - first).clamp(first + DRY_MORE, most);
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

    // --------------------------------------------------------------- views

    /// The pace that counts for whatever is told about the way ahead, and its speed. A
    /// beast that stands sets out at the steady one, and whoever has just let it go does
    /// not know its speed before the next tick.
    pub(super) fn stride_ahead(&self) -> (Pace, i32) {
        let (pace, speed) = match self.wanted_pace() {
            Pace::Rest => (Pace::Steady, 0),
            pace => (pace, self.beast.cruise),
        };
        (pace, if speed > 0 { speed } else { self.route.leg.climbs(PACE_SPEED[pace.index()]) })
    }

    /// The way ahead until the border, also the times it would have to lie there.
    fn outlook(&self) -> impl Iterator<Item = Outlook> {
        let (pace, speed) = self.stride_ahead();
        let Desert { mut heat, mut lies, quenched, .. } = self.lands.desert;
        let (mut ticks, mut x) = (0, self.beast.x);
        std::iter::from_fn(move || {
            if x >= self.route.leg.end() {
                return None;
            }
            let heating = match () {
                () if lies => HEAT_LIES,
                () if quenched => 0,
                () => self.heats(&Moment { ticks, x: x + speed * LOOKS / 2, pace: Some(pace) }).iter().sum(),
            };
            heat = (heat + heating * LOOKS).clamp(0, FULL);
            let lay = lies;
            lies = heat > if lay { HEAT_RISES } else { FULL - 1 };
            x += match (lay, lies) {
                (false, _) => speed * LOOKS,
                (true, true) => 0,
                // It takes a while until it walks as before, more than it rolls on.
                (true, false) => -speed / 3 * (speed / ACCELERATION),
            };
            ticks += LOOKS.cast_unsigned();
            Some(Outlook { ticks, x, heat })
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
        let then = self.outlook().find(|then| then.x >= x);
        let (ticks, heat) = then.map_or((0, self.lands.desert.heat), |then| (then.ticks, then.heat));
        ShadeHud { ahead: (x - self.beast.x) / 1_000, ticks, value: heat / 1_000, sleepers }
    }

    /// See [`LandHud::light`]. How long the sand still flies is told by the weather.
    fn light_in(&self) -> Option<u32> {
        let left = self.dark_for(DRY_DARK);
        // On the last leg the night is as long as our way through it.
        (left == 0 || !self.route.last_leg()).then_some(left)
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
                () => self.outlook().find(|then| then.heat == FULL).map(|then| then.ticks),
            },
            causes,
            over,
            still: false,
            lull: None,
            walker: None,
            ringer: None,
            border: (self.swelters() && shade.is_none()).then(|| self.end_of_dunes()),
            shade,
            cools: (now.pace.is_none() && heat >= 1_000 && heating < 0)
                .then(|| ((heat - heating - 1) / -heating).cast_unsigned()),
            light: self.light_in(),
            out: self
                .ribs_over(self.beast.x)
                .map(|mark| ((mark.x + mark.half() - self.beast.x) / self.stride_ahead().1).cast_unsigned()),
            stirs: self.they_stir_in(),
            tonight: self.dry_tonight(),
            caps: None,
            edge: None,
            deep: None,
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
                // Rolling to a halt and setting out again take their time as well.
                let rolls = speed / ACCELERATION;
                let rest = (rolls + (spare + HEAT_SHADE[1] * rolls).max(0) / -HEAT_SHADE[0]).cast_unsigned();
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
            amount: highest.min(FULL) / 1_000,
            causes: Vec::new(),
            stops,
            ticks: stands,
            gain: self.route.frost_ticks(leg.biome.spec().delay),
            hands: 0,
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
