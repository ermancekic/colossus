//! What the people do about danger: guards on patrol, archers and engines at
//! their posts, free hands under arms, and everybody else in hiding.

use crate::Sim;
use crate::api::{BeastMotion, Bond, BuildingKind, Doing, Event, FoeKind, Job, Pace, Place, Reject, ShotKind};
use crate::beast::share;
use crate::foes::{Aim, Foe};
use crate::people::{Act, Resident};
use crate::town::Building;
use crate::tuning::*;
use crate::war::{Chain, Mark};

impl Resident {
    /// At work that can wait while something burns or somebody attacks.
    pub fn can_drop_tools(&self) -> bool {
        let builds = self.job.is_none() && matches!(self.act, Act::Build { .. });
        builds && self.life >= DOWN_BELOW && self.gone.is_none() && !self.blooms()
    }
}

impl Building {
    /// How far to both sides whoever is posted here can fight, units from the
    /// beast's centre.
    pub fn reach(&self) -> Option<(i32, i32)> {
        let sides = |reach: i32| (self.center() - reach, self.center() + reach);
        let (from, to) = match self.kind {
            BuildingKind::Guardhouse => {
                let (from, to) = sides(PATROL);
                (from.max(-BACK_END), to.min(BACK_END))
            }
            BuildingKind::Kettle => sides(KETTLE_REACH),
            BuildingKind::Nest => sides(bow_reach(self.level)),
            BuildingKind::Ballista => sides(BALLISTA_REACH),
            _ => return None,
        };
        Some((from / 1_000, to / 1_000))
    }
}

/// Arrows fly further from a deck.
fn bow_reach(level: u8) -> i32 {
    BOW_REACH + i32::from(level) * BOW_DECK_REACH
}

impl Sim {
    // -------------------------------------------------------- to arms

    pub(crate) fn take_arms(&mut self, on: bool) -> Result<(), Reject> {
        if self.war.arms == on {
            return Err(Reject::NoEffect);
        }
        self.war.arms = on;
        self.events.push(Event::ArmsTaken { on });
        Ok(())
    }

    /// Expected to fight: guards always, and when called everybody who can leave what they
    /// do. Only whoever stands at a weapon, drums or keeps watch is of more use there.
    pub(crate) fn armed(&self, person: &Resident) -> bool {
        match self.post_of(person) {
            _ if person.blooms() => false,
            Some(BuildingKind::Guardhouse) => true,
            _ if self.is_deserter(person.id) => true,
            Some(BuildingKind::Garden | BuildingKind::Kitchen | BuildingKind::Lodge | BuildingKind::Lift) | None => {
                self.war.arms
            }
            Some(_) => false,
        }
    }

    /// On duty up on a tower, with boards on all sides: no arrow and no beak gets there.
    pub(crate) fn is_behind_boards(&self, person: &Resident) -> bool {
        let tower = matches!(self.post_of(person), Some(BuildingKind::Drum | BuildingKind::Lookout));
        tower && person.doing == Doing::Work && matches!(person.act, Act::Work { .. })
    }

    /// Guards and archers, also those at a kettle or a ballista.
    pub(crate) fn bears_arms(&self, person: &Resident) -> bool {
        matches!(self.job_of(person), Some(Job::Guard | Job::Bowman)) && !person.blooms()
    }

    /// Bears arms while there is danger: nobody sleeps through that, and a meal
    /// can wait.
    pub(crate) fn stands_to(&self, person: &Resident) -> bool {
        self.in_danger() && self.bears_arms(person)
    }

    /// Whom somebody under arms should turn to: the nearest foe on the back or
    /// about to climb onto it, but not all of them the same. Nobody lays a hand on a
    /// Host up here, whose death is a cloud, unless all are called to arms.
    fn opponent(&self, person: &Resident) -> Option<u32> {
        let far = |foe: &&Foe| {
            let busy =
                self.people.iter().filter(|p| matches!(p.act, Act::Fight { foe: id, .. } if id == foe.id)).count();
            let level = i32::from(foe.level.abs_diff(person.level)) * 60_000;
            let nest = self.town.usable(BuildingKind::Nest).any(|nest| (nest.center() - foe.x).abs() < NEST_GUARD);
            let urgent = if nest { NEST_GUARD } else { 0 };
            ((foe.x - person.x).abs() + level + 50_000 * busy as i32 - urgent, foe.id)
        };
        let comes = |foe: &&Foe| {
            let up = foe.aboard() && (foe.kind != FoeKind::Host || self.war.arms);
            foe.hp > 0 && !foe.spared() && (up || foe.place == Place::Rope && foe.aim == Aim::Climb)
        };
        self.war.foes.iter().filter(comes).min_by_key(far).map(|foe| foe.id)
    }

    /// What danger and wounds ask of somebody, before food, sleep and work.
    pub(crate) fn alarm_call(&self, person: &Resident) -> Option<Act> {
        // They smile at whoever comes.
        if person.blooms() {
            return None;
        }
        if self.needs_bed(person) {
            return Some(self.sickbed(person));
        }
        // Whoever is up to eat while nobody breathes neither fights nor runs.
        if self.war.foes.is_empty() || self.holds_breath() {
            return None;
        }
        if self.armed(person) {
            return self.opponent(person).map(|foe| Act::Fight { foe, left: 0 });
        }
        // Pitch, bows and bolts are of no use with nobody beside them.
        if self.bears_arms(person) {
            return None;
        }
        let near = |foe: &Foe| foe.level == person.level && (foe.x - person.x).abs() < HIDES_FROM;
        // Those who have work go on with it until somebody comes close.
        // Nor do the famished on their way to the table.
        let idle = person.act.leisure() && self.war.open_danger() && !self.famished(person);
        // From those who only want to put an arm around us nobody hides.
        let kind = self.war.aboard().all(|foe| foe.kind == FoeKind::Host);
        // A scout sees where it will be dangerous, and nobody waits until it is.
        let told = self.town.scout_at_work() && self.war.open_danger() && !self.famished(person);
        if person.stands_outside() && !kind && (idle || told || self.war.aboard().any(near)) {
            return Some(self.hiding_place(person));
        }
        None
    }

    pub(crate) fn hiding_place(&self, person: &Resident) -> Act {
        if let Some(home) = person.home.and_then(|id| self.town.get(id)).filter(|home| home.usable() && home.fire == 0)
        {
            return Act::Hide { at: Some(home.id), x: home.center(), level: home.level, left: HIDE_TICKS };
        }
        // Without a door to bolt, away from the nearest of them.
        let near = self.war.aboard().min_by_key(|foe| (foe.x - person.x).abs()).map_or(0, |foe| foe.x);
        let x = if person.x >= near { BACK_END - 12_000 } else { 12_000 - BACK_END };
        Act::Hide { at: None, x, level: 0, left: HIDE_TICKS / 3 }
    }

    pub(crate) fn hide(&mut self, person: &mut Resident) {
        let Act::Hide { at, x, level, left } = person.act else { return };
        let open = at.is_none_or(|id| self.town.get(id).is_some_and(|home| home.usable() && home.fire < FIRE_ROARS));
        if !open || left <= 0 || !self.war.open_danger() {
            person.act = Act::Stand { left: 5 };
            return;
        }
        let still = person.x;
        if !person.is_in(x, level) && !self.go(person, x, level, GUARD_RUN) {
            if person.doing == Doing::Walk {
                person.doing = Doing::Run;
            }
            return;
        }
        if at.is_some() {
            person.place = Place::Inside;
        }
        person.doing = if person.x == still { Doing::HoldOn } else { Doing::Run };
        person.act = Act::Hide { at, x, level, left: left - 1 };
    }

    // ---------------------------------------------------------- fight

    pub(crate) fn fight(&mut self, person: &mut Resident, id: u32, left: i32) {
        // Whoever is down on the road runs home when the fight is over.
        let over = if person.place == Place::Ground { Act::Home } else { Act::Stand { left: 4 } };
        let Some(foe) = self.war.foe(id).copied().filter(|foe| !foe.spared() && !self.holds_breath()) else {
            person.act = over;
            person.doing = Doing::Idle;
            return;
        };
        let world = self.beast.x;
        // Seen from where the person stands: the ground or the back.
        let x = if person.place == Place::Ground { foe.world(world) } else { foe.world(world) - world };
        let away = (x - person.x).abs();
        let within = match foe.place {
            Place::Air => away < ARM * 2 && (foe.height() - person.height()).abs() < 30_000,
            Place::Ground => person.place == Place::Ground && away < 40_000,
            _ => person.on_back(),
        };
        if !within {
            person.act = over;
            return;
        }
        person.act = Act::Fight { foe: id, left: (left - 1).max(0) };
        let level = if foe.place == Place::Air { person.level } else { foe.level };
        let level_with = person.level == level && person.stands_outside() && person.place != Place::Ladder;
        if away > ARM || !(person.place == Place::Ground || level_with) {
            if person.place == Place::Ground {
                let side = if person.x < x { -ARM * 2 / 3 } else { ARM * 2 / 3 };
                person.step_to(x + side, RUN_LOADED);
            } else {
                self.go(person, self.beside(x, person.x, level), level, GUARD_RUN);
            }
            if person.doing == Doing::Walk {
                person.doing = Doing::Run;
            }
            return;
        }
        person.face(x);
        person.doing = Doing::Fight;
        // Still on its rope: waits for the head to come over the edge.
        if left > 0 || (foe.place == Place::Rope && foe.h < HEAD_SHOWS) {
            return;
        }
        let guard = self.is_guard(person) || self.is_deserter(person.id);
        let drilled = person.job.is_some_and(|post| self.town.is_helped(post, Bond::Drill));
        let (hits, wait) = match guard {
            true if drilled => (GUARD_HITS, GUARD_WAIT * 1_000 / DRILL_HASTE),
            true => (GUARD_HITS, GUARD_WAIT),
            false if self.town.drums() => (share(MILITIA_HITS, DRUM_ARMS), MILITIA_WAIT),
            false => (MILITIA_HITS, MILITIA_WAIT),
        };
        let hits = if self.is_scout(&foe) { share(hits, SCOUT_DODGES) } else { hits };
        person.act = Act::Fight { foe: id, left: wait + self.rng.range((0, 3)) };
        if person.on_back() {
            self.noise(NOISE_BLOW);
        }
        if self.rng.chance(share(hits, self.effort(person).min(1_000))) {
            let harm = if guard && self.rng.chance(self.war.blades) { 2 } else { 1 };
            self.strike(id, harm, Some(person.id));
        }
    }

    // ---------------------------------------------------------- posts

    /// Guards walk up and down the back, whatever their house stands on.
    pub(crate) fn patrol(&mut self, person: &mut Resident, at: u32, x: i32, left: i32) {
        if !self.go(person, x, 0, STROLL) {
            return;
        }
        person.doing = Doing::Idle;
        person.act = if left > 0 {
            Act::Work { at, x, left: left.min(PATROL_STOPS.1 * 1_000) - 1_000 }
        } else {
            let center = self.town.get(at).map_or(0, |building| building.center());
            let next = center + self.rng.range((-PATROL / 1_000, PATROL / 1_000)) * 1_000;
            Act::Work { at, x: next.clamp(-BACK_END, BACK_END), left: self.rng.range(PATROL_STOPS) * 1_000 }
        };
    }

    /// The most pressing target in reach of a post: the lowest `rank` comes first,
    /// and whoever has none is no target. `hounds` is the rank of a hound.
    fn target(
        &self,
        x: i32,
        reach: i32,
        hounds: Option<i32>,
        rank: impl Fn(&Foe) -> Option<i32>,
    ) -> Option<(u32, i32)> {
        let world = self.beast.x;
        let flies = |foe: &Foe| matches!(foe.aim, Aim::Fall { .. });
        let foes = self.war.foes.iter().filter(|foe| foe.hp > 0 && !flies(foe));
        let foes = foes.filter_map(|foe| Some((rank(foe)?, foe.id, foe.world(world) - world)));
        let pack = self.hounds.hunting().filter_map(|hound| Some((hounds?, HOUND_IDS + hound.id, hound.x - world)));
        foes.chain(pack)
            .map(|(rank, id, at)| (rank, (at - x).abs(), id, at))
            .filter(|(_, away, ..)| *away < reach)
            .min()
            .map(|(_, _, id, at)| (id, at))
    }

    /// Bowmen in the nest. `left` counts down to the next arrow.
    pub(crate) fn man_nest(&mut self, person: &mut Resident, level: u8, left: i32) -> i32 {
        let left = left.min(BOW_WAIT * 1_000);
        if self.weapons_rest() {
            person.doing = Doing::HoldOn;
            return left;
        }
        let rank = |foe: &Foe| {
            let fed = foe.aim == Aim::Feast && foe.kind.spec().dwells;
            let climbs = foe.place == Place::Rope;
            (foe.above_ground() && !fed && !foe.spared()).then_some(if climbs { 0 } else { foe.kind.spec().for_bows })
        };
        let hounds = Some(FoeKind::Hound.spec().for_bows);
        let Some((id, at)) = self.target(person.x, bow_reach(level), hounds, rank) else {
            person.doing = Doing::Idle;
            return left;
        };
        person.face(at);
        if left > 0 {
            return left;
        }
        let from = person.x + self.beast.x;
        self.loose(ShotKind::Arrow, from, person.height() + 24_000, Mark::Foe(id), person.id);
        BOW_WAIT * 1_000
    }

    /// The ballista is wound up all the time and spares its bolts for the big ones.
    pub(crate) fn man_ballista(&mut self, person: &mut Resident, at: u32) {
        let effort = self.effort(person);
        let haste = if self.town.is_helped(at, Bond::Bolts) { BOLTS_HASTE } else { 1_000 };
        let Some(engine) = self.town.get_mut(at) else { return };
        engine.growth = (engine.growth + share(share(FULL / BALLISTA_LOADS, effort), haste)).min(FULL);
        let (ready, center, height) =
            (engine.growth == FULL, engine.center(), i32::from(engine.level) * DECK_HEIGHT + BACK_HEIGHT);
        if !ready || self.weapons_rest() {
            return;
        }
        let rank = |foe: &Foe| {
            let open = foe.above_ground() && !foe.done() && !foe.aboard() && foe.place != Place::Rope;
            foe.kind.spec().for_bolts.filter(|_| open)
        };
        let Some((id, x)) = self.target(center, BALLISTA_REACH, FoeKind::Hound.spec().for_bolts, rank) else {
            person.doing = Doing::Idle;
            return;
        };
        person.face(x);
        self.loose(ShotKind::Bolt, center + self.beast.x, height + 26_000, Mark::Foe(id), person.id);
        if let Some(engine) = self.town.get_mut(at) {
            engine.growth = 0;
        }
    }

    /// Pitch is heated until climbers hang below.
    pub(crate) fn man_kettle(&mut self, person: &Resident, at: u32) {
        let effort = self.effort(person);
        let haste = if self.town.is_helped(at, Bond::Embers) { EMBERS_HASTE } else { 1_000 };
        if let Some(kettle) = self.town.get_mut(at) {
            kettle.growth = (kettle.growth + share(share(FULL / KETTLE_HEATS, effort), haste)).min(FULL);
        }
        self.pour_pitch(at);
    }

    /// Whoever holds on beside the kettle can still kick it over.
    pub(crate) fn hold_on(&mut self, person: &mut Resident) {
        person.doing = Doing::HoldOn;
        let Act::Work { at, x, .. } = person.act else { return };
        let there = self.town.get(at).filter(|post| post.usable() && post.level == person.level && person.x == x);
        if there.is_some_and(|post| post.kind == BuildingKind::Kettle) {
            self.pour_pitch(at);
        }
    }

    /// Runs along the gutters of the flank and down on everybody who climbs there.
    fn pour_pitch(&mut self, at: u32) {
        let Some(kettle) = self.town.get(at).filter(|_| !self.weapons_rest()) else { return };
        let (hot, x) = (kettle.growth == FULL, kettle.center());
        let below =
            |foe: &Foe| foe.hp > 0 && foe.place == Place::Rope && !foe.spared() && (foe.x - x).abs() < KETTLE_REACH;
        if !hot || !self.war.foes.iter().any(|foe| below(foe) && foe.h > KETTLE_FROM) {
            return;
        }
        let burnt: Vec<(u32, i32)> = self.war.foes.iter().filter(|foe| below(foe)).map(|foe| (foe.id, foe.x)).collect();
        self.events.push(Event::PitchPoured { building: at, x, at: burnt.iter().map(|(_, x)| *x).collect() });
        for (id, _) in burnt {
            self.strike(id, KETTLE_HARM, None);
        }
        if let Some(kettle) = self.town.get_mut(at) {
            kettle.growth = 0;
        }
    }

    // --------------------------------------------------------- chains

    /// A beast in haste tears at its chains.
    pub(crate) fn tears_chains(&self) -> bool {
        !self.war.chains.is_empty() && self.beast.pace == Pace::Fast && self.beast.motion == BeastMotion::Walking
    }

    pub(crate) fn strain_chains(&mut self) {
        if self.tears_chains() {
            for index in (0..self.war.chains.len()).rev() {
                self.war.chains[index].holds -= CHAIN_TEARS;
                self.break_chain(index);
            }
        }
    }

    /// Gone if nothing of it holds any more.
    fn break_chain(&mut self, index: usize) -> bool {
        let Chain { x, holds, .. } = self.war.chains[index];
        if holds > 0 {
            return false;
        }
        self.war.chains.remove(index);
        self.events.push(Event::ChainCut { x, left: self.war.chains.len() as u32 });
        true
    }

    pub(crate) fn cut_chain(&mut self, person: &mut Resident, id: u32) {
        let Some(chain) = self.war.chains.iter().find(|chain| chain.id == id).copied() else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        let spot = (chain.x + if person.id.is_multiple_of(2) { -6_000 } else { 6_000 }).clamp(-BACK_END, BACK_END);
        if !self.go(person, spot, 0, GUARD_RUN) {
            return;
        }
        person.doing = Doing::Build;
        person.face(chain.x);
        let effort = self.effort(person);
        let Some(index) = self.war.chains.iter().position(|chain| chain.id == id) else { return };
        self.war.chains[index].holds -= effort;
        if self.break_chain(index) {
            person.act = Act::Stand { left: 5 };
        }
    }

    // ----------------------------------------------------- assignment

    /// Danger first: gets everybody under arms out of bed as soon as it is
    /// announced, and out of hiding once somebody has climbed up. Sends free
    /// hands to fires and chains.
    pub(crate) fn assign_alarm(&mut self) {
        let boarded = self.war.aboard().next().is_some();
        for index in 0..self.people.len() {
            let person = &self.people[index];
            let called = match person.act {
                Act::Sleep { .. } => self.stands_to(person) || boarded && self.armed(person),
                Act::Eat { .. } | Act::Hide { .. } => boarded && self.armed(person),
                _ => false,
            };
            if called && person.on_back() && person.life >= DOWN_BELOW {
                self.people[index].act = Act::Stand { left: 0 };
            }
        }
        self.assign_dousers();
        for index in 0..self.war.chains.len() {
            let Chain { id, x, .. } = self.war.chains[index];
            let crew = self.people.iter().filter(|p| matches!(p.act, Act::Cut { chain } if chain == id)).count();
            // Guards on patrol lend a hand as long as nobody has climbed up.
            let guards: Vec<u32> = self.people.iter().filter(|p| !boarded && self.is_guard(p)).map(|p| p.id).collect();
            for _ in crew..CUTTERS {
                let patrols = |p: &Resident| matches!(p.act, Act::Work { .. }) && guards.contains(&p.id);
                let free = |p: &&mut Resident| p.minds() || p.can_drop_tools() || patrols(p) && !p.blooms();
                let nearest = self.people.iter_mut().filter(free).min_by_key(|p| ((p.x - x).abs(), p.id));
                if let Some(person) = nearest {
                    person.act = Act::Cut { chain: id };
                }
            }
        }
        self.assign_burials();
    }
}
