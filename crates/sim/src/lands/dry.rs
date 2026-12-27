//! The Dry. They stopped in the shade and stayed one more day. By day they lie under
//! their mounds until somebody stays beside them for too long, and the sun is the only
//! weapon we need: whoever it reaches turns to dust. At night there is none, and all who
//! are left on the way get up. Nobody has to fight them: they are slower than a beast
//! that walks.

use crate::Sim;
use crate::api::{BeastMotion, Doing, Event, FoeAct, FoeCount, FoeKind, Good, MarkKind, MarkState, Pace, Place};
use crate::beast::share;
use crate::foes::{Aim, Foe};
use crate::people::Resident;
use crate::raids::Raid;
use crate::route::Landmark;
use crate::tuning::*;

impl Foe {
    /// Under a mound, where nothing but a hoof can get at it.
    pub fn lies_in_the_sand(&self) -> bool {
        self.kind == FoeKind::Dry && self.act == FoeAct::Lie
    }

    /// One of those who lie under these ribs.
    fn lies_under(&self, mark: &Landmark) -> bool {
        self.hp > 0 && self.lies_in_the_sand() && (self.x - mark.x).abs() <= mark.half()
    }

    /// One of them who is about, whatever it is up to.
    fn walks_dry(&self) -> bool {
        self.kind == FoeKind::Dry && self.hp > 0 && !matches!(self.act, FoeAct::Lie | FoeAct::Crumble)
    }
}

/// Where they lie, side by side all through the shade.
fn mounds(mark: &Landmark) -> impl Iterator<Item = i32> {
    let (x, count) = (mark.x, mark.sleepers.cast_signed());
    (0..count).map(move |turn| x - RIBS_HALF + RIBS_HALF * (2 * turn + 1) / count)
}

impl Sim {
    /// Some of them are after us.
    pub(crate) fn dry_are_up(&self) -> bool {
        self.war.foes.iter().any(|foe| foe.walks_dry() && foe.hostile())
    }

    /// Only one clock at a time: nobody else is here or on the way, and nothing waits
    /// for an answer.
    fn only_dry_want_us(&self) -> bool {
        let others = |foe: &Foe| foe.kind != FoeKind::Dry && foe.hostile();
        let busy = self.war.coming.is_some() || self.tales.asks() || self.war.foes.iter().any(others);
        !busy && self.route.leg.start + LAND_PEACE <= self.beast.x
    }

    // ------------------------------------------------------- the mounds

    /// They lie under their mounds, until somebody is beside them for too long.
    pub(super) fn mind_mounds(&mut self) {
        let under = self.ribs_over(self.beast.x).is_some() && self.beast.speed == 0;
        let desert = &mut self.lands.desert;
        desert.stood = if under { desert.stood + 1 } else { 0 };
        for index in 0..self.route.marks.len() {
            let mark = self.route.marks[index];
            if mark.kind != MarkKind::Ribs {
                continue;
            }
            let near = (mark.x - self.beast.x).abs() <= DRY_LIES;
            if mark.sleepers > 0 && near != mark.laid {
                self.lay_down(index, near);
            } else if mark.laid && mark.sleepers > 0 && self.wakes(&mark) {
                self.rise(index);
            }
            if mark.x + mark.half() < self.beast.x {
                self.route.marks[index].state = MarkState::Over;
            }
        }
        self.set_out();
    }

    /// Only those close by are among the foes. Of the others we know how many they are.
    fn lay_down(&mut self, index: usize, near: bool) {
        let mark = self.route.marks[index];
        self.route.marks[index].laid = near;
        if !near {
            self.war.foes.retain(|foe| !foe.lies_under(&mark));
            return;
        }
        for (turn, x) in mounds(&mark).enumerate() {
            let (id, dir) = (self.war.next_id(), if turn % 2 == 0 { -1 } else { 1 });
            // They want nothing yet.
            self.war.foes.push(Foe { dir, act: FoeAct::Lie, aim: Aim::Feast, ..Foe::new(id, FoeKind::Dry, 0, x, 0) });
        }
    }

    /// Who gets up if somebody gathers at this place. `None`: nobody can tell yet.
    pub(crate) fn wakes_beside(&self, x: i32) -> Option<u32> {
        let beside = |mark: &&Landmark| (mark.x - x).abs() < mark.half() + DRY_HEARS;
        let ribs = self.route.marks.iter().filter(|mark| mark.kind == MarkKind::Ribs).find(beside);
        let Some(mark) = ribs else { return Some(0) };
        let sleepers = self.known_sleepers(mark)?;
        Some(if mounds(mark).any(|mound| (mound - x).abs() < DRY_HEARS) { sleepers } else { 0 })
    }

    /// Whether those under these ribs get up now. A hoof wakes whoever it has missed.
    fn wakes(&self, mark: &Landmark) -> bool {
        let lying = || self.war.foes.iter().filter(|foe| foe.lies_under(mark));
        if (lying().count() as u32) < mark.sleepers {
            return true;
        }
        if !self.only_dry_want_us() {
            return false;
        }
        let near = (mark.x - self.beast.x).abs();
        let ahead = mark.x + mark.half() > self.beast.x;
        let pounds = self.runs() && ahead && near < mark.half() + DRY_HEARS_HOOVES;
        let digs = |person: &Resident| person.place == Place::Ground && person.doing == Doing::Gather;
        let work = self.route.sites.iter().filter(|site| self.crew(site.id).any(digs));
        let mut noise = work.map(|site| site.x);
        pounds
            || near < mark.half() && self.lands.desert.stood >= DRY_WAKES
            || self.lands.desert.dark && self.lands.desert.wait == 0 && near < mark.half() + DRY_SCENTS
            || noise.any(|x| lying().any(|foe| (x - foe.x).abs() < DRY_HEARS))
    }

    /// Ticks the beast can still stand here before they get up.
    pub(super) fn they_stir_in(&self) -> Option<u32> {
        let mark = self.ribs_over(self.beast.x)?;
        let stirs = mark.sleepers > 0 && self.beast.speed == 0 && self.only_dry_want_us();
        stirs.then(|| DRY_WAKES.saturating_sub(self.lands.desert.stood))
    }

    /// The beast's strength ends in a shade in which somebody lies, or has got up
    /// already: 2 on the way there, 3 inside. Whoever stands there until they get up has
    /// won a little more by then.
    pub(crate) fn trap_worry(&self) -> u8 {
        let x = self.beast.x;
        let Some(mark) = self.ribs_ahead() else { return 0 };
        let inside = mark.x - mark.half() <= x;
        let up = inside && self.dry_are_up();
        if self.known_sleepers(mark).unwrap_or(0) == 0 && !up || self.beast.motion == BeastMotion::Exhausted {
            return 0;
        }
        let (pace, speed) = self.stride_ahead();
        let gains = if self.beast.speed == 0 && !up { self.recovery() * DRY_WAKES.cast_signed() } else { 0 };
        let needs = |to: i32| i64::from(self.strain(pace)) * i64::from((to - x).max(0) / speed);
        let strength = i64::from(self.beast.stamina + gains);
        // Out in the sun it would lie there all alone, and it gets hotter until then.
        let ends = strength * 10 > needs(mark.x - mark.half()) * 11 && strength <= needs(mark.x + mark.half());
        if ends { 2 + u8::from(inside) } else { 0 }
    }

    /// All who lie under these ribs. At night they may come from far away, and nobody
    /// sees from where.
    fn rise(&mut self, index: usize) {
        let mark = self.route.marks[index];
        (self.route.marks[index].sleepers, self.route.marks[index].state) = (0, MarkState::Active);
        let world = self.beast.x;
        let away = mark.x - world;
        self.lands.desert.wait = DRY_NEXT;
        let count = if self.lands.desert.dark && away.abs() > DRY_COMES {
            self.war.foes.retain(|foe| !foe.lies_under(&mark));
            self.put_beside(world + DRY_COMES * away.signum(), mark.sleepers, 0);
            mark.sleepers
        } else {
            let there = self.war.foes.iter_mut().filter(|foe| foe.lies_under(&mark));
            there.map(|foe| foe.look_for_us(world)).count() as u32
        };
        self.come_for_us(count, away > 0);
    }

    /// Those who lay at a place by the road and have drunk already.
    pub(crate) fn rise_beside(&mut self, x: i32, count: u32) {
        self.put_beside(x, count, 1);
        for foe in self.war.foes.iter_mut().rev().take(count as usize) {
            foe.hp += DRY_SWELLS;
        }
        self.come_for_us(count, true);
    }

    fn put_beside(&mut self, x: i32, count: u32, look: u8) {
        for turn in 0..count.cast_signed() {
            let id = self.war.next_id();
            let x = x + (2 * turn + 1 - count.cast_signed()) * DRY_APART / 2;
            let mut foe = Foe::new(id, FoeKind::Dry, look, x, 0);
            foe.look_for_us(self.beast.x);
            self.war.foes.push(foe);
        }
    }

    fn come_for_us(&mut self, count: u32, ahead: bool) {
        if count > 0 {
            self.events.push(Event::DryRise { count });
            self.events.push(Event::RaidBegins { foes: vec![FoeCount { kind: FoeKind::Dry, count }], ahead });
            self.war.raid.get_or_insert_with(Raid::default).age = 0;
        }
    }

    // --------------------------------------------------------- the night

    /// Once it is dark all who are left get up, and the first light of the morning
    /// sweeps them away.
    pub(super) fn turn_night(&mut self) {
        let dark = self.night() >= DRY_DARK;
        if let Some(age) = self.lands.desert.dawn {
            self.lands.desert.dawn = Some(age + 1).filter(|age| *age < DAWN_LASTS);
        }
        if self.lands.desert.dark && !dark {
            (self.lands.desert.dark, self.lands.desert.dawn) = (false, Some(0));
            let count = self.war.foes.iter().filter(|foe| foe.walks_dry()).count() as u32;
            if count > 0 {
                self.events.push(Event::LightSweeps { count });
            }
        } else if dark && !self.lands.desert.dark && self.swelters() && self.only_dry_want_us() {
            (self.lands.desert.dark, self.lands.desert.wait) = (true, DRY_SETS_OUT);
            let count = self.left_on_the_way().map(|(_, mark)| mark.sleepers).sum();
            if count > 0 {
                let ticks = if self.route.last_leg() { 0 } else { self.dark_for(DRY_DARK) };
                self.events.push(Event::NightRaises { count, ticks });
            }
        }
    }

    /// Those on this leg who still lie, ahead of us and behind.
    fn left_on_the_way(&self) -> impl Iterator<Item = (usize, &Landmark)> {
        let leg = if self.swelters() { self.route.leg.start..self.route.leg.end() } else { 0..0 };
        self.route.marks.iter().enumerate().filter(move |(_, mark)| mark.sleepers > 0 && leg.contains(&mark.x))
    }

    /// One group after the other, and each of them is larger than the one before.
    fn set_out(&mut self) {
        if !self.lands.desert.dark {
            return;
        }
        self.lands.desert.wait = self.lands.desert.wait.saturating_sub(1);
        if self.lands.desert.wait > 0 || !self.only_dry_want_us() {
            return;
        }
        let next = self.left_on_the_way().min_by_key(|(_, mark)| mark.sleepers).map(|(index, _)| index);
        if let Some(index) = next {
            self.rise(index);
        }
    }

    /// How many of them walk about tonight or are still on their way. As long as somebody
    /// else is here they only wait.
    pub(super) fn dry_tonight(&self) -> u32 {
        self.dry_about_in(0)
    }

    /// The same after so many ticks from now, as long as nobody gets rid of any.
    pub(super) fn dry_about_in(&self, ticks: u32) -> u32 {
        if self.night_in(ticks) < DRY_DARK {
            return 0;
        }
        let up = self.war.foes.iter().filter(|foe| foe.walks_dry() && foe.hostile()).count() as u32;
        up + self.left_on_the_way().map(|(_, mark)| mark.sleepers).sum::<u32>()
    }

    /// Nobody tells stories while they are on their way.
    pub(crate) fn dry_come_tonight(&self) -> bool {
        self.left_on_the_way().next().is_some()
    }

    /// At night the clan keeps to its fires as long as we are in the dunes. It knows why.
    pub(crate) fn only_the_dry_walk(&self) -> bool {
        self.swelters() && self.night() >= DRY_DARK && !self.route.last_leg()
    }

    /// Before the gate it is them at night, and not the clan. True if they come.
    pub(crate) fn dry_hold_the_gate(&mut self) -> bool {
        let last = self.route.index % LEGS == LEGS - 1;
        if !(last && self.lands.desert.dark && self.swelters()) {
            return false;
        }
        let (fewest, most) = DRY_GATE;
        let count = (self.drawn(self.danger_here()) / FoeKind::Dry.spec().price).clamp(fewest, most).cast_unsigned();
        self.put_beside(self.beast.x + DRY_COMES, count, 0);
        self.come_for_us(count, true);
        true
    }

    // --------------------------------------------------------- the light

    /// World position from which on the first light of this morning has got everything.
    pub(crate) fn first_light(&self) -> Option<i32> {
        self.lands.desert.dawn.map(|age| self.beast.x + DAWN_FROM - DAWN_RUNS * age.cast_signed())
    }

    /// The sun shines at this place in the world.
    fn is_lit(&self, x: i32) -> bool {
        self.night().max(self.sandstorm()) < DRY_DARK && self.ribs_over(x).is_none()
    }

    /// One tick in the sun. Whoever has not drunk can do nothing but stand there from the
    /// first one on. True after the last.
    fn dries_up(&self, foe: &mut Foe) -> bool {
        foe.deeds = foe.deeds.saturating_add(1);
        if foe.look == 0 {
            foe.frozen = foe.frozen.max(2);
        }
        foe.deeds >= DRY_LASTS[usize::from(foe.look)]
    }

    /// Out in the light they turn to dust, one after the other as it reaches them, also
    /// among the houses. True once that has begun.
    pub(crate) fn withers(&mut self, foe: &mut Foe) -> bool {
        if foe.act == FoeAct::Crumble {
            return true;
        }
        if !foe.walks_dry() {
            return false;
        }
        let x = foe.world(self.beast.x);
        let first = self.first_light();
        let withers = first.map_or_else(|| self.is_lit(x) && self.dries_up(foe), |light| x >= light);
        if !withers {
            return false;
        }
        (foe.aim, foe.rival) = (Aim::Feast, None);
        foe.begin(FoeAct::Crumble);
        self.record.foes_slain += 1;
        if let Some(raid) = &mut self.war.raid {
            raid.slain += 1;
        }
        // Of the morning everybody has heard already.
        if first.is_none() {
            self.events.push(Event::DryCrumbles { x: x - self.beast.x });
        }
        true
    }

    // ----------------------------------------------------- what they do

    pub(crate) fn dry(&mut self, foe: &mut Foe) {
        match foe.aim {
            _ if foe.act == FoeAct::Lie || foe.act == FoeAct::Rise && foe.age < DRY_RISES => {}
            Aim::Climb => self.climb_bare(foe, DRY_CLIMBS, Aim::Rob),
            Aim::Rob => self.drink(foe),
            Aim::Kill => self.hunt_sleepers(foe),
            Aim::Retreat => self.climb_down(foe),
            _ => self.come_closer_on_foot(foe),
        }
    }

    /// By day they do not take a step out of the shade: they stand at its edge and look
    /// after us, and lie down again when there is nobody they could reach.
    fn come_closer_on_foot(&mut self, foe: &mut Foe) {
        let ribs = self.ribs_over(foe.x).filter(|_| self.night().max(self.sandstorm()) < DRY_DARK);
        let shade = ribs.map(|mark| (mark.x - mark.half() + 1, mark.x + mark.half() - 1));
        let within = |x: i32| shade.is_none_or(|(from, to)| (from..=to).contains(&x));
        if let Some(victim) = self.on_foot(foe.x, FOE_NOTICES / 2).filter(|victim| within(victim.x)) {
            self.attack(foe, &victim);
            return;
        }
        let leg = self.beast.x + foe.post;
        match shade.filter(|_| !within(leg)) {
            None => self.grasp(foe),
            Some((from, to)) => {
                if !foe.step_to(leg.clamp(from, to), DRY_WALK) {
                    foe.set(FoeAct::Walk);
                    return;
                }
                foe.set(FoeAct::Idle);
                foe.face(leg);
                if foe.age >= DRY_SETTLES {
                    self.bed_down(foe);
                }
            }
        }
    }

    /// The beast is in a hurry. Its hooves wake whoever lies on the way, and it does not
    /// step over anybody.
    pub(crate) fn runs(&self) -> bool {
        self.beast.motion == BeastMotion::Walking && self.wanted_pace() == Pace::Fast
    }

    /// Some of them hang on its legs.
    pub(crate) fn dry_cling(&self) -> bool {
        self.war.foes.iter().any(|foe| foe.walks_dry() && foe.place == Place::Rope)
    }

    /// Up the leg next to them. If it walks faster than they do they stand and look after
    /// it, but one that runs is right among them.
    fn grasp(&self, foe: &mut Foe) {
        let leg = self.beast.x + foe.post;
        let faster = self.beast.speed > DRY_WALK && !self.runs();
        if faster && foe.x <= leg {
            foe.set(FoeAct::Idle);
            foe.face(leg);
            return;
        }
        foe.set(FoeAct::Walk);
        if foe.step_to(leg, DRY_WALK) && !faster {
            (foe.place, foe.x, foe.h, foe.aim) = (Place::Rope, foe.post, 0, Aim::Climb);
        }
    }

    /// Under the sand again, until the next time.
    fn bed_down(&mut self, foe: &mut Foe) {
        let mark = self.route.marks.iter_mut().find(|mark| (mark.x - foe.x).abs() < mark.half());
        if let Some(mark) = mark {
            (mark.sleepers, mark.laid, mark.state) = (mark.sleepers + 1, true, MarkState::Idle);
            foe.aim = Aim::Feast;
            foe.begin(FoeAct::Lie);
        }
    }

    /// Has lost us and does not run after anybody.
    pub(crate) fn shuffle_off(&self, foe: &mut Foe) {
        foe.set(FoeAct::Walk);
        foe.dir = if foe.x > self.beast.x { 1 } else { -1 };
        foe.x += foe.dir * share(DRY_WALK, 500);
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
}
