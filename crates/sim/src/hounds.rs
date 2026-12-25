//! Pale Hounds: packs that run before the frost and follow blood.
//!
//! They come from behind, go for people on the ground and otherwise snap at
//! the legs. The pack attacks in waves: all run in, leap and bite, fall back
//! and gather again. That gives the stomp its right moment.

use crate::Sim;
use crate::api::{Event, Loss, Place};
use crate::people::{Act, Resident};
use crate::tuning::*;
use serde::{Deserialize, Serialize};
use std::ops::RangeInclusive;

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
    /// Whom it attacks, `None` for the legs.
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
}

impl Hounds {
    pub fn new(pause: u32) -> Self {
        Hounds { pause, ..Hounds::default() }
    }

    #[cfg(test)]
    pub fn set_size(&mut self, size: u32) {
        self.size = size;
    }

    pub fn hunting(&self) -> impl Iterator<Item = &Hound> {
        self.pack.iter().filter(|hound| hound.hunts())
    }
}

impl Sim {
    /// Does time count towards the next pack? The frost they run before, blood
    /// and a red beast draw them. Later on the way some roam far ahead.
    fn hounds_drawn(&self) -> bool {
        let danger = self.stage() > 0 || self.red.trail > 0 || self.route.frost_distance(self.beast.x) < HOUND_FROST;
        danger || (self.route.index > 0 && self.tick.is_multiple_of(HOUND_ROAMS))
    }

    /// How many a stomp would hit if the forelegs came down now.
    pub(crate) fn hounds_in_reach(&self) -> u32 {
        let reach = STOMP_REACH.0..=STOMP_REACH.1;
        self.hounds.hunting().filter(|hound| reach.contains(&(hound.x - self.beast.x))).count() as u32
    }

    /// A living hound by its own number.
    pub(crate) fn hound(&self, id: u32) -> Option<&Hound> {
        self.hounds.pack.iter().find(|hound| hound.id == id && hound.state != HoundState::Crushed)
    }

    /// Those who hunt fall back for a while. Returns how many.
    pub(crate) fn scare_hounds(&mut self, ticks: u32) -> u32 {
        let mut scared = 0;
        for hound in self.hounds.pack.iter_mut().filter(|hound| hound.hunts()) {
            hound.set(HoundState::Run);
            hound.lurks = true;
            scared += 1;
        }
        self.hounds.charge = self.hounds.charge.max(ticks);
        scared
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
            // A copy, like the people: written back unless it was crushed meanwhile.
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
        self.trample();
        let hounds = &self.hounds;
        let beaten = hounds.crushed * 2 >= hounds.size;
        let tired = hounds.hunt >= HUNT_TICKS || hounds.age >= CHASE_TICKS;
        if hunting && (over || beaten || tired) {
            self.call_pack_off();
        }
        let behind = self.beast.x - HOUND_GONE;
        self.hounds.pack.retain(|hound| hound.x > behind || hound.hunts());
    }

    fn call_pack_off(&mut self) {
        for hound in self.hounds.pack.iter_mut().filter(|hound| hound.hunts()) {
            hound.set(HoundState::Flee);
        }
        self.hounds.pause = self.rng.range(HOUND_PAUSE).cast_unsigned();
        self.hounds.size = 0;
        self.events.push(Event::HoundsGone { crushed: self.hounds.crushed });
    }

    /// The time between two packs, and the howling before one.
    fn await_pack(&mut self) {
        match self.hounds.howl {
            None if self.hounds_drawn() => {
                self.hounds.pause = self.hounds.pause.saturating_sub(1);
                if self.hounds.pause == 0 {
                    let count = self.rng.range(PACK).cast_unsigned();
                    self.hounds.howl = Some(Howl { count, ticks: HOWL_TICKS });
                    self.events.push(Event::HoundsComing { count, ticks: HOWL_TICKS });
                }
            }
            None => {}
            Some(howl) if howl.ticks > 1 => self.hounds.howl = Some(Howl { ticks: howl.ticks - 1, ..howl }),
            Some(Howl { count, .. }) => self.release_pack(count),
        }
    }

    /// Something has drawn a pack that would not have come by itself.
    pub(crate) fn call_pack(&mut self, count: u32) {
        if self.hounds.howl.is_none() && self.hounds.hunting().next().is_none() {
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

    // ----------------------------------------------------------- hunt

    /// People on the ground whom a hound could bite now.
    fn exposed(person: &Resident) -> bool {
        person.place == Place::Ground && person.gone.is_none() && person.spared == 0
    }

    fn prey(&self, id: u32) -> Option<&Resident> {
        self.people.iter().find(|person| person.id == id && Self::exposed(person))
    }

    /// Where the attack of a hound is aimed.
    fn mark(&self, hound: &Hound) -> i32 {
        match hound.prey.and_then(|id| self.prey(id)) {
            Some(person) => person.x,
            None => self.beast.x + SNAPS[hound.id as usize % SNAPS.len()],
        }
    }

    fn hunt(&mut self, hound: &mut Hound) {
        let scent = |person: &&Resident| (person.x - hound.x).abs() < HOUND_SCENT;
        let nearest = self.people.iter().filter(|person| Self::exposed(person)).filter(scent);
        hound.prey = nearest.min_by_key(|person| ((person.x - hound.x).abs(), person.id)).map(|person| person.id);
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
        hound.run_to(mark, HOUND_RUN);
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
                self.pain(LEG_BITE);
            }
        }
    }

    /// Hangs on to the leg, or stands over the one it has pulled down.
    fn hold_on_to_prey(&mut self, hound: &mut Hound) {
        let mark = match hound.prey {
            Some(id) => self.people.iter().find(|p| p.id == id && p.place == Place::Ground).map_or(hound.x, |p| p.x),
            None => self.mark(hound),
        };
        hound.run_to(mark, LEAP_SPEED);
        if hound.age >= BITE_TICKS {
            Self::fall_back(hound);
        }
    }

    fn bite(&mut self, id: u32) {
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

    // ---------------------------------------------------------- hooves

    /// Hounds between the feet of the walking beast get under the hooves.
    fn trample(&mut self) {
        if self.beast.speed == 0 {
            return;
        }
        let risk = HOOF_RISK * self.beast.speed / PACE_SPEED[2];
        for index in 0..self.hounds.pack.len() {
            let hound = self.hounds.pack[index];
            let away = hound.x - self.beast.x;
            let below = [HIND_FEET, FORE_FEET].iter().any(|feet| (away - feet).abs() < HOOF_ROOM);
            if hound.hunts() && below && self.rng.chance(risk) {
                self.crush_hounds(&(hound.x..=hound.x));
            }
        }
    }

    /// Everything within these world positions is crushed. Returns how many.
    pub(crate) fn crush_hounds(&mut self, reach: &RangeInclusive<i32>) -> u32 {
        let mut crushed = 0;
        for hound in self.hounds.pack.iter_mut().filter(|hound| hound.state != HoundState::Crushed) {
            if reach.contains(&hound.x) {
                hound.set(HoundState::Crushed);
                crushed += 1;
                self.events.push(Event::HoundCrushed { x: hound.x - self.beast.x });
            }
        }
        self.hounds.crushed += crushed;
        self.record.hounds_crushed += crushed;
        self.quench(crushed);
        if self.stage() >= 2 {
            self.beast.satiety = (self.beast.satiety + HOUND_MEAL * crushed.cast_signed()).min(FULL);
        }
        crushed
    }
}
