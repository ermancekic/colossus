//! Life and wounds of the people: how they are hurt, how they heal.
//!
//! Below [`LIMPS_BELOW`] somebody limps and works slowly, below [`DOWN_BELOW`]
//! they go down and need a bed. A keeper with herbs heals fastest.

use crate::Sim;
use crate::api::{BuildingKind, Doing, Event, Good, Loss, Place};
use crate::beast::share;
use crate::people::{Act, Resident};
use crate::tuning::*;

impl Sim {
    /// Takes life from somebody by id. True if that kills them.
    pub(crate) fn hurt(&mut self, id: u32, harm: i32, why: Loss, by: Option<u32>) -> bool {
        let Some(index) = self.people.iter().position(|person| person.id == id && person.gone.is_none()) else {
            return false;
        };
        let mut person = self.people[index];
        let dead = self.injure(&mut person, harm, why, by);
        self.people[index] = person;
        dead
    }

    /// Takes life from somebody. `by`: the foe who did it and can be fought.
    pub(crate) fn injure(&mut self, person: &mut Resident, harm: i32, why: Loss, by: Option<u32>) -> bool {
        if self.outcome.is_some() {
            return false;
        }
        self.noise(NOISE_SCREAM);
        let shield = why != Loss::Fell && self.is_guard(person);
        let before = person.life;
        person.life -= if shield { share(harm, GUARD_SHIELD) } else { harm };
        if person.life <= 0 {
            (person.life, person.gone) = (0, Some(why));
            return true;
        }
        let passes = |line: i32| before >= line && person.life < line;
        if passes(LIMPS_BELOW) || passes(DOWN_BELOW) {
            let foe = by.and_then(|id| self.war.foe(id)).map(|foe| foe.kind);
            self.events.push(Event::Wounded {
                resident: person.id,
                name: person.name(),
                foe,
                health: person.life / 1_000,
                x: person.world(self.beast.x) - self.beast.x,
            });
        }
        let steady = matches!(person.place, Place::Back | Place::Deck | Place::Ground);
        if person.life < DOWN_BELOW {
            if steady && !matches!(person.act, Act::Down { .. } | Act::Recover { .. }) {
                self.drop_load(person);
                person.act = Act::Down { left: DOWN_TICKS };
            }
        } else if let Some(foe) = by
            && (steady || person.place == Place::Inside)
            && !matches!(person.act, Act::Fight { .. } | Act::ToAltar | Act::Kneel { .. })
        {
            // Nobody lets themselves be slaughtered.
            self.drop_load(person);
            person.act = Act::Fight { foe, left: 6 };
        } else if why == Loss::Shot && person.stands_outside() && person.act.leisure() && !self.armed(person) {
            person.act = self.hiding_place(person);
        }
        false
    }

    /// Goes down without a blow, with so much life left at most.
    pub(crate) fn faint(&mut self, id: u32, life: i32) {
        let Some(index) = self.people.iter().position(|person| person.id == id) else { return };
        let mut person = self.people[index];
        self.drop_load(&mut person);
        person.life = person.life.min(life);
        person.act = Act::Down { left: DOWN_TICKS };
        self.people[index] = person;
        let x = person.world(self.beast.x) - self.beast.x;
        self.events.push(Event::Fainted { resident: id, name: person.name(), x });
    }

    /// Whoever fights or falls lets go of the goods. On the back others pick them up.
    fn drop_load(&mut self, person: &mut Resident) {
        if let Some((good, amount)) = person.carry.take()
            && person.on_back()
        {
            self.stores.add(good, amount, self.town.capacity());
        }
    }

    // --------------------------------------------------------- healing

    /// Life comes back by itself, very slowly, unless there is nothing to eat.
    pub(crate) fn heal_slowly(&self, person: &mut Resident) {
        if person.fed == 0 {
            person.life = (person.life - STARVING_HURTS).max(person.life.min(STARVED_LIFE));
        } else if person.life > 0 {
            let asleep = person.doing == Doing::Sleep;
            person.life = (person.life + if asleep { LIFE_ASLEEP } else { LIFE_AWAKE }).min(FULL);
        }
    }

    /// Too weak to do anything but lie down.
    pub(crate) fn needs_bed(&self, person: &Resident) -> bool {
        // First a meal, or they lie there hungry.
        if person.fed < EAT_BELOW && self.stores.get(Good::Food) > 0 {
            return false;
        }
        let idle = person.act.leisure() && !self.war.alarm();
        person.life < if idle { LIMPS_BELOW } else { DOWN_BELOW }
    }

    pub(crate) fn sickbed(&self, person: &Resident) -> Act {
        match self.go_to_bed(person) {
            Act::Sleep { at, x } => Act::Recover { at, x },
            other => other,
        }
    }

    pub(crate) fn lie_down(&mut self, person: &mut Resident, left: i32) {
        person.doing = Doing::Down;
        // Whoever is about to be carried waits a while for both of them.
        let waits = (1 - BEARERS_LATE..=0).contains(&left);
        if waits && self.bearers(person).next().is_some() && !self.is_borne(person) {
            person.act = Act::Down { left: left - 1 };
            return;
        }
        let rises = if person.place == Place::Ground { Act::Home } else { self.sickbed(person) };
        person.act = if left > 0 { Act::Down { left: left - 1 } } else { rises };
    }

    pub(crate) fn recover(&mut self, person: &mut Resident, at: Option<u32>, x: i32) {
        // Also on the way there: nobody crawls past the food to die of hunger in bed.
        if self.famished(person) {
            person.act = Act::Stand { left: 0 };
            return;
        }
        let home = at.and_then(|id| self.town.get(id)).filter(|home| home.usable()).map(|home| home.level);
        if at.is_some() && home.is_none() {
            person.act = Act::Stand { left: 0 };
            return;
        }
        let level = home.unwrap_or(0);
        let borne = self.is_borne(person);
        if !person.is_in(x, level) && !self.go(person, x, level, if borne { CARRY } else { WALK }) {
            if borne && person.place != Place::Ladder {
                person.doing = Doing::Down;
            }
            return;
        }
        if at.is_some() {
            person.place = Place::Inside;
        }
        person.doing = Doing::Down;
        person.rest = (person.rest + SLEEP_FIRE).min(FULL);
        person.life = (person.life + if at.is_some() { LIFE_BED } else { LIFE_FIRE }).min(FULL);
        if person.life >= RECOVERED {
            person.act = Act::Stand { left: 0 };
        }
    }

    // ----------------------------------------------------- the bearers

    /// In the heat of the dunes nobody who has gone down has to drag themselves to bed:
    /// two of those with nothing else to do carry them.
    pub(crate) fn send_bearers(&mut self) {
        if self.in_danger() {
            return;
        }
        let waits = |person: &&Resident| {
            let rests = matches!(person.act, Act::Recover { at: None, x } if x == person.x);
            let outside = matches!(person.place, Place::Back | Place::Deck);
            person.lies() && outside && !rests && person.gone.is_none() && self.bearers(person).next().is_none()
        };
        let Some(patient) = self.people.iter().find(waits).copied() else { return };
        let free =
            |person: &&Resident| person.available() && person.life >= LIMPS_BELOW && person.level == patient.level;
        let mut free: Vec<(i32, u32)> =
            self.people.iter().filter(free).map(|person| ((person.x - patient.x).abs(), person.id)).collect();
        free.sort_unstable();
        let [(_, behind), (_, before), ..] = free[..] else { return };
        for person in &mut self.people {
            if person.id == behind || person.id == before {
                person.act = Act::Carry { who: patient.id, side: if person.id == before { 1 } else { -1 } };
            }
        }
    }

    /// Those who are on their way to carry somebody, or do it already.
    fn bearers(&self, patient: &Resident) -> impl Iterator<Item = &Resident> {
        let who = patient.id;
        self.people.iter().filter(move |person| matches!(person.act, Act::Carry { who: id, .. } if id == who))
    }

    /// Both have got hold of them.
    fn is_borne(&self, patient: &Resident) -> bool {
        let holds = |person: &&Resident| {
            person.level == patient.level
                && (person.x - patient.x).abs() <= BEARER_REACH
                && person.place != Place::Ladder
        };
        self.bearers(patient).filter(holds).count() == 2
    }

    /// Kneels down beside them, and once the other one is there, too, up and to bed.
    pub(crate) fn carry_to_bed(&mut self, person: &mut Resident, who: u32, side: i32) {
        let patient = self.person(who).filter(|patient| patient.lies() && patient.stands_outside()).copied();
        let Some(patient) = patient.filter(|_| !self.in_danger()) else {
            person.act = Act::Stand { left: 10 };
            return;
        };
        let beside = (patient.x + side * BEARER_SIDE).clamp(-BACK_END, BACK_END);
        // Where the planks end one of them has to reach over.
        let holds = patient.level == 0 || self.town.planks_lead(patient.x, beside);
        let spot = if holds { beside } else { patient.x };
        let there = self.go(person, spot, patient.level, WALK);
        if matches!(patient.act, Act::Down { .. }) {
            if there {
                person.doing = Doing::Tend;
                person.face(patient.x);
            }
        } else if patient.x != person.x {
            person.dir = patient.dir;
        }
    }

    /// Somebody a keeper with herbs should look after, the weakest first.
    pub(crate) fn patient(&self, keeper: &Resident) -> Option<u32> {
        if self.stores.get(Good::Herbs) == 0 {
            return None;
        }
        let tended = |id: u32| self.people.iter().any(|other| matches!(other.act, Act::Tend { who, .. } if who == id));
        self.people
            .iter()
            .filter(|person| person.id != keeper.id && person.gone.is_none() && person.life < LIMPS_BELOW)
            .filter(|person| person.on_back() && matches!(person.act, Act::Recover { .. } | Act::Down { .. }))
            .filter(|person| !tended(person.id))
            .min_by_key(|person| (person.life, person.id))
            .map(|person| person.id)
    }

    pub(crate) fn tend(&mut self, keeper: &mut Resident, who: u32, left: i32) {
        let patient = self.person(who).filter(|person| person.on_back() && person.life < RECOVERED);
        let Some((x, level)) = patient.map(|person| (person.x, person.level)) else {
            keeper.act = Act::Stand { left: 0 };
            return;
        };
        let side = if keeper.x < x { -7_000 } else { 7_000 };
        if !self.go(keeper, (x + side).clamp(-BACK_END, BACK_END), level, CARRY) {
            return;
        }
        keeper.face(x);
        keeper.doing = Doing::Tend;
        keeper.act = Act::Tend { who, left: left - 1 };
        if left > 0 {
            return;
        }
        keeper.act = Act::Stand { left: 5 };
        if self.stores.take(Good::Herbs, 1) == 0 {
            return;
        }
        let life = share(HERB_LIFE, self.healing());
        if let Some(person) = self.people.iter_mut().find(|person| person.id == who) {
            person.life = (person.life + life).min(FULL);
            self.events.push(Event::Tended { resident: who, name: person.name() });
        }
    }

    // ------------------------------------------------------------- who

    /// Bears a shield: somebody from the guardhouse.
    pub(crate) fn is_guard(&self, person: &Resident) -> bool {
        self.post_of(person) == Some(BuildingKind::Guardhouse)
    }

    pub(crate) fn post_of(&self, person: &Resident) -> Option<BuildingKind> {
        person.job.and_then(|id| self.town.get(id)).map(|building| building.kind)
    }
}
