//! Pale Hounds: packs that run before the frost and follow blood.
//!
//! They come from behind, go for people on the ground, ours and travellers by
//! the road alike, and otherwise snap at the legs. The pack attacks in waves: all run in, leap and bite, fall back
//! and gather again. That gives the stomp its right moment.

use crate::Sim;
use crate::api::{Downfall, Event, Loss, Pace, Place};
use crate::guests::{Errand, Guest};
use crate::names;
use crate::people::{Act, Resident};
use crate::tuning::*;
use serde::{Deserialize, Serialize};

/// Where each of them bites the legs, milli-units from the beast's centre.
/// Most go for the forelegs, the others hang back.
const SNAPS: [i32; 6] =
    [FORE_FEET - 12_000, FORE_FEET - 30_000, HIND_FEET + 10_000, FORE_FEET + 8_000, 60_000, HIND_FEET - 8_000];

/// What a hound is doing. `Crushed` ones stay where they lie.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum HoundState {
    Run,
    Leap,
    Bite,
    Flee,
    Crushed,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Hound {
    pub id: u32,
    /// World position.
    pub x: i32,
    pub state: HoundState,
    pub dir: i32,
    pub age: u32,
    /// Has attacked and waits for the others.
    lurks: bool,
    /// Whom it attacks, one of ours or a traveller, `None` for the legs.
    prey: Option<u32>,
}

impl Hound {
    #[cfg(test)]
    pub fn at(self, id: u32, x: i32) -> Self {
        Hound { id, x, ..self }
    }

    pub fn hunts(&self) -> bool {
        matches!(self.state, HoundState::Run | HoundState::Leap | HoundState::Bite)
    }

    fn set(&mut self, state: HoundState) {
        (self.state, self.age) = (state, 0);
    }

    fn run_to(&mut self, x: i32, speed: i32) {
        let step = (x - self.x).clamp(-speed, speed);
        if step != 0 {
            self.dir = step.signum();
        }
        self.x += step;
    }
}

/// Heard, but not yet in sight.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Howl {
    pub count: u32,
    pub ticks: u32,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Hounds {
    /// Ticks in danger until the next pack.
    pub pause: u32,
    pub howl: Option<Howl>,
    pub pack: Vec<Hound>,
    /// Of the current pack: its size (0 if there is none), how many were
    /// crushed, its age, and how long it has been at the beast.
    size: u32,
    /// Ticks until those who lurk attack together.
    charge: u32,
    crushed: u32,
    age: u32,
    hunt: u32,
    next_id: u32,
    /// Travellers by the road the pack has killed, to be told when it is over.
    torn: Vec<String>,
}

impl Hounds {
    pub fn new(pause: u32) -> Self {
        Hounds { pause, ..Hounds::default() }
    }

    #[cfg(test)]
    pub fn set_size(&mut self, size: u32) {
        self.size = size;
    }

    pub fn alive(&self) -> impl Iterator<Item = &Hound> {
        self.pack.iter().filter(|hound| hound.state != HoundState::Crushed)
    }

    pub fn hunting(&self) -> impl Iterator<Item = &Hound> {
        self.pack.iter().filter(|hound| hound.hunts())
    }
}

impl Sim {
    /// Does time count towards the next pack? After two in a row it is somebody
    /// else's turn first. The frost they run before, blood
    /// and a red beast draw them. Later on the way some roam far ahead.
    fn hounds_drawn(&self) -> bool {
        if !self.route.leg.biome.spec().hounds {
            return false;
        }
        let danger = self.stage() > 0 || self.red.trail > 0 || self.route.frost_distance(self.beast.x) < HOUND_FROST;
        let roams = if self.is_dark() { HOUND_ROAMS_DARK } else { HOUND_ROAMS };
        danger || (self.route.index > 0 && self.tick.is_multiple_of(roams))
    }

    /// The gate is so near that a pack would hardly be here before the journey ends.
    fn is_nearly_home(&self) -> bool {
        self.route.index % LEGS == LEGS - 1 && self.route.land_ends() - self.beast.x < GATE_LAST_HOWL
    }

    /// A living hound by its own number.
    pub(crate) fn hound(&self, id: u32) -> Option<&Hound> {
        self.hounds.alive().find(|hound| hound.id == id)
    }

    /// One that hunts falls back, and the pack does not attack for a while.
    pub(crate) fn scare_hound(&mut self, id: u32, ticks: u32) -> bool {
        let Some(hound) = self.hounds.pack.iter_mut().find(|hound| HOUND_IDS + hound.id == id && hound.hunts()) else {
            return false;
        };
        hound.set(HoundState::Run);
        hound.lurks = true;
        self.hounds.charge = self.hounds.charge.max(ticks);
        true
    }

    /// Is a hound this close to a spot in the world?
    pub(crate) fn hound_near(&self, x: i32, distance: i32) -> bool {
        self.hounds.hunting().any(|hound| (hound.x - x).abs() < distance)
    }

    pub(crate) fn phase_hounds(&mut self) {
        let over = self.outcome.is_some();
        let hunting = self.hounds.size > 0;
        if hunting {
            self.hounds.age += 1;
            self.hounds.hunt += u32::from(self.hounds.hunt > 0 || self.hound_near(self.beast.x, HOUND_FEAR));
            self.gather_pack();
        } else if over {
            self.hounds.howl = None;
        } else {
            self.await_pack();
        }
        for index in 0..self.hounds.pack.len() {
            // A copy, like the people, written back below.
            let mut hound = self.hounds.pack[index];
            hound.age += 1;
            match hound.state {
                HoundState::Run => self.hunt(&mut hound),
                HoundState::Leap => self.leap(&mut hound),
                HoundState::Bite => self.hold_on_to_prey(&mut hound),
                HoundState::Flee => {
                    hound.dir = -1;
                    hound.x -= HOUND_FLEES;
                }
                HoundState::Crushed => {}
            }
            self.hounds.pack[index] = hound;
        }
        self.mourn_travellers();
        let hounds = &self.hounds;
        let beaten = hounds.crushed * 2 >= hounds.size;
        let tired = hounds.hunt >= HUNT_TICKS || hounds.age >= CHASE_TICKS || hounds.hunting().next().is_none();
        if hunting && (over || beaten || tired) {
            self.call_pack_off(false);
        }
        let behind = self.beast.x - HOUND_GONE;
        self.hounds.pack.retain(|hound| hound.x > behind || hound.hunts());
    }

    /// We have gone where no pack follows.
    pub(crate) fn lose_hounds(&mut self) {
        if self.hounds.howl.take().is_some() || self.hounds.hunting().next().is_some() {
            self.call_pack_off(true);
        }
    }

    fn call_pack_off(&mut self, barred: bool) {
        for hound in self.hounds.pack.iter_mut().filter(|hound| hound.hunts()) {
            hound.set(HoundState::Flee);
        }
        self.hounds.pause = self.rng.range(HOUND_PAUSE).cast_unsigned();
        self.hounds.size = 0;
        if !self.war.alarm() {
            // Back to work, as after an attack.
            self.war.arms = false;
        }
        self.events.push(Event::HoundsGone { crushed: self.hounds.crushed, barred });
    }

    /// The time between two packs, and the howling before one.
    fn await_pack(&mut self) {
        match self.hounds.howl {
            None if self.hounds_drawn() && self.war.packs < PACKS_IN_A_ROW && !self.is_nearly_home() => {
                self.hounds.pause = self.hounds.pause.saturating_sub(1);
                if self.hounds.pause == 0 && self.at_peace() {
                    let count = self.rng.range(PACK).cast_unsigned();
                    self.call_pack(count);
                }
            }
            None => {}
            Some(howl) if howl.ticks > 1 => self.hounds.howl = Some(Howl { ticks: howl.ticks - 1, ..howl }),
            Some(Howl { count, .. }) => self.release_pack(count),
        }
    }

    /// A pack has caught our scent, unless there is one already.
    pub(crate) fn call_pack(&mut self, count: u32) {
        if self.hounds.howl.is_none() && self.hounds.hunting().next().is_none() {
            self.war.packs += 1;
            self.hounds.howl = Some(Howl { count, ticks: HOWL_TICKS });
            self.events.push(Event::HoundsComing { count, ticks: HOWL_TICKS });
        }
    }

    fn release_pack(&mut self, count: u32) {
        let hounds = &mut self.hounds;
        hounds.howl = None;
        (hounds.size, hounds.crushed, hounds.age, hounds.hunt, hounds.charge) = (count, 0, 0, 0, 0);
        for turn in 0..count.cast_signed() {
            hounds.next_id += 1;
            hounds.pack.push(Hound {
                id: hounds.next_id,
                x: self.beast.x - HOUND_FROM - turn * HOUND_GAP + self.rng.range((-8_000, 8_000)),
                state: HoundState::Run,
                dir: 1,
                age: 0,
                lurks: false,
                prey: None,
            });
        }
    }

    /// Ticks until the first of them can bite, at the steady pace like all such
    /// times. `None` once one is there, or if there is no pack.
    pub(crate) fn hounds_arrive(&self) -> Option<u32> {
        let steady = HOUND_RUN - PACE_SPEED[Pace::Steady.index()];
        let leaps_in = |way: i32, speed: i32| ((way.abs() - LEAP_FROM).max(0) / speed).cast_unsigned();
        if let Some(howl) = self.hounds.howl {
            let first = |turn: u32| {
                let legs = SNAPS[(self.hounds.next_id + 1 + turn) as usize % SNAPS.len()];
                leaps_in(legs + HOUND_FROM + turn.cast_signed() * HOUND_GAP, steady)
            };
            return Some(howl.ticks + (0..howl.count).map(first).min().unwrap_or(0));
        }
        let first = |hound: &Hound| {
            let runs = hound.prey.is_none_or(|id| self.prey(id).is_none());
            leaps_in(self.mark(hound) - hound.x, if runs { steady } else { HOUND_RUN })
        };
        self.hounds.hunting().map(first).min().filter(|ticks| *ticks > 0 && self.hounds.hunt == 0)
    }

    // ----------------------------------------------------------- hunt

    /// Whom a hound could bite now, with their places on the road: our people,
    /// and travellers by their fires. Both have ids of the same row.
    fn quarry(&self) -> impl Iterator<Item = (u32, i32)> {
        let exposed = |person: &&Resident| person.place == Place::Ground && person.gone.is_none() && person.spared == 0;
        let ours = self.people.iter().filter(exposed).map(|person| (person.id, person.x));
        // The pack follows the beast, so only a camp it comes past is in danger.
        let near = |guest: &&Guest| guest.exposed() && (guest.x - self.beast.x).abs() < STRANGER_NEAR;
        ours.chain(self.guests.iter().filter(near).map(|guest| (guest.id, guest.x)))
    }

    fn prey(&self, id: u32) -> Option<i32> {
        self.quarry().find(|(other, _)| *other == id).map(|(_, x)| x)
    }

    /// Where the attack of a hound is aimed.
    fn mark(&self, hound: &Hound) -> i32 {
        let legs = self.beast.x + SNAPS[hound.id as usize % SNAPS.len()];
        hound.prey.and_then(|id| self.prey(id)).or(self.calf_for(hound)).unwrap_or(legs)
    }

    /// A calf that walks along is easier to bite than the beast. Every other
    /// hound goes for it; being so close to it is what hurts it.
    fn calf_for(&self, hound: &Hound) -> Option<i32> {
        let calf = self.tales.legacy.calf.filter(|calf| hound.id.is_multiple_of(2) && calf.can_be_hunted())?;
        Some(calf.x)
    }

    fn hunt(&mut self, hound: &mut Hound) {
        let away = |(id, x): (u32, i32)| ((x - hound.x).abs(), id);
        let nearest = self.quarry().map(away).filter(|(away, _)| *away < HOUND_SCENT).min();
        hound.prey = nearest.map(|(_, id)| id);
        let mark = self.mark(hound);
        // Before the legs they wait for each other. Flesh and blood within reach
        // makes them forget that.
        if hound.lurks && hound.prey.is_none() {
            let place = self.beast.x + LURK_AT - (hound.id % 6).cast_signed() * LURK_GAP;
            hound.run_to(place, HOUND_RUN);
            if (place - hound.x).abs() < HOUND_RUN {
                hound.dir = if mark >= hound.x { 1 } else { -1 };
            }
            return;
        }
        let barred = self.road_fire.bars(hound.x) && !self.road_fire.bars(mark);
        hound.run_to(mark, HOUND_RUN);
        if barred && !self.road_fire.bars(hound.x + HOUND_RUN) {
            // No hound goes through fire, or around it.
            hound.set(HoundState::Flee);
            return;
        }
        if (mark - hound.x).abs() <= LEAP_FROM {
            hound.set(HoundState::Leap);
        }
    }

    /// Once everybody has had a go, they wait a little and attack together.
    fn gather_pack(&mut self) {
        if !self.hounds.hunting().all(|hound| hound.lurks && hound.state == HoundState::Run) {
            return;
        }
        if self.hounds.charge == 0 {
            self.hounds.charge = self.rng.range(CHARGE_PAUSE).cast_unsigned();
        }
        self.hounds.charge -= 1;
        if self.hounds.charge == 0 {
            for hound in &mut self.hounds.pack {
                hound.lurks = false;
            }
        }
    }

    fn fall_back(hound: &mut Hound) {
        hound.set(HoundState::Run);
        hound.lurks = true;
    }

    fn leap(&mut self, hound: &mut Hound) {
        let mark = self.mark(hound);
        hound.run_to(mark, LEAP_SPEED);
        if hound.age < LEAP_TICKS {
            return;
        }
        if (mark - hound.x).abs() > LEAP_HITS {
            Self::fall_back(hound);
            return;
        }
        hound.set(HoundState::Bite);
        match hound.prey.filter(|id| self.prey(*id).is_some()) {
            Some(id) => self.bite(id),
            None => {
                hound.prey = None;
                if self.calf_for(hound).is_none() {
                    self.pain(LEG_BITE, Downfall::Hounds);
                }
            }
        }
    }

    /// Hangs on to the leg, or stands over the one it has pulled down.
    fn hold_on_to_prey(&mut self, hound: &mut Hound) {
        let mark = match hound.prey {
            Some(id) => {
                let ours = self.people.iter().find(|p| p.id == id && p.place == Place::Ground).map(|p| p.x);
                ours.or(self.guests.iter().find(|guest| guest.id == id).map(|guest| guest.x)).unwrap_or(hound.x)
            }
            None => self.mark(hound),
        };
        hound.run_to(mark, LEAP_SPEED);
        if hound.age >= BITE_TICKS {
            Self::fall_back(hound);
        }
    }

    fn bite(&mut self, id: u32) {
        if let Some(index) = self.guests.iter().position(|guest| guest.id == id) {
            self.bite_traveller(index);
            return;
        }
        let dead = self.hurt(id, HOUND_BITE, Loss::Torn, None);
        self.record.torn += u32::from(dead);
        let world = self.beast.x;
        let Some(person) = self.people.iter_mut().find(|person| person.id == id && !dead) else { return };
        person.spared = SPARED_TICKS;
        person.carry = None;
        person.rest = person.rest.min(BITTEN_REST);
        if !matches!(person.act, Act::Dazed { .. } | Act::Down { .. }) {
            person.act = Act::Home;
        }
        let (name, health, x) = (person.name(), person.life / 1_000, person.x - world);
        self.events.push(Event::Bitten { resident: id, name, health, x });
    }

    /// The first bite throws them down, so that there is time to help.
    fn bite_traveller(&mut self, index: usize) {
        let guest = &mut self.guests[index];
        // Whoever is on the way to the rope does not count for the camp any more.
        let waits = !guest.coming();
        if !guest.bitten {
            (guest.bitten, guest.spared) = (true, STRANGER_SPARED);
            guest.errand = Errand::Camp { left: 0 };
            let site = guest.site;
            if let Some(site) = self.route.site_mut(site).filter(|_| !waits) {
                site.amount += 1;
            }
            return;
        }
        let guest = self.guests.remove(index);
        if let Some(site) = self.route.site_mut(guest.site).filter(|_| waits) {
            site.amount -= 1;
        }
        self.lay_out_stranger(&guest);
        self.hounds.torn.push(names::person(guest.name));
        self.grieve(GRIEF_PER_STRANGER);
    }

    /// Tells once what has become of a camp: when nobody there is hunted any more.
    fn mourn_travellers(&mut self) {
        let hunted = |guest: &Guest| guest.exposed() || guest.spared > 0;
        let goes_on = self.guests.iter().any(|guest| {
            hunted(guest) && (guest.x - self.beast.x).abs() < STRANGER_NEAR && self.hound_near(guest.x, HOUND_SCENT)
        });
        if self.hounds.torn.is_empty() || goes_on {
            return;
        }
        let names = std::mem::take(&mut self.hounds.torn);
        self.events.push(Event::TravellersTorn { names });
    }

    // ---------------------------------------------------------- crushed

    /// Hooves, horns or an arrow have met one, `id` as among all foes. Returns
    /// how many that were.
    pub(crate) fn crush_hound(&mut self, id: u32, shot: bool) -> u32 {
        let Some(x) = self.slay_hound(id) else { return 0 };
        self.events.push(Event::HoundCrushed { x: x - self.beast.x, shot });
        self.quench(1);
        if self.stage() >= 2 {
            self.beast.satiety = (self.beast.satiety + HOUND_MEAL).min(FULL);
        }
        1
    }

    /// Leaves one dead on the road, and tells where in the world that is.
    pub(crate) fn slay_hound(&mut self, id: u32) -> Option<i32> {
        let there = |hound: &&mut Hound| HOUND_IDS + hound.id == id && hound.state != HoundState::Crushed;
        let hound = self.hounds.pack.iter_mut().find(there)?;
        hound.set(HoundState::Crushed);
        self.hounds.crushed += 1;
        self.record.hounds_crushed += 1;
        Some(hound.x)
    }
}
