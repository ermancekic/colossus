//! Hands that climb down to the wayside while the beast stands, and people
//! who come up from there.

use crate::Sim;
use crate::api::{Doing, Encounter, Loss, Place};
use crate::guests::{Errand, Guest};
use crate::people::{Act, Resident};
use crate::tuning::*;

impl Resident {
    /// How somebody on an errand gets back, depending on how far they have come.
    pub(crate) fn way_home(&self, lift: u32) -> Act {
        match self.place {
            Place::Rope => Act::Ascend { lift },
            Place::Ground => Act::Home,
            _ => Act::Stand { left: 0 },
        }
    }
}

impl Sim {
    /// Who could be fetched for something that will not come again: from work, from
    /// the table and from bed, also gatherers who are down there already.
    pub(super) fn errand_hands(&self) -> impl Iterator<Item = &Resident> {
        self.people.iter().filter(|person| {
            let free = person.act.leisure()
                || matches!(
                    person.act,
                    Act::Work { .. }
                        | Act::Build { .. }
                        | Act::Eat { .. }
                        | Act::Sleep { .. }
                        | Act::ToLift { .. }
                        | Act::ToSite { .. }
                        | Act::Gather { .. }
                        | Act::Home
                );
            let well = person.life >= DOWN_BELOW && !person.coughs();
            let fit = well && person.fed > 0 && person.fallen.is_none() && !person.behind;
            free && fit && person.gone.is_none() && person.carry.is_none()
        })
    }

    /// Those at leisure go first, then those at work.
    pub(super) fn send_hands(&mut self, count: usize) {
        let world = self.beast.x;
        for _ in 0..count {
            let rank = |act: Act| match act {
                act if act.leisure() => 0,
                Act::Work { .. } | Act::Build { .. } => 1,
                _ => 2,
            };
            let sent = self
                .errand_hands()
                .filter_map(|person| {
                    let x = person.world(world) - world;
                    let rope = self.town.ropes().map(|(_, rope)| (rope - x).abs()).min()?;
                    Some((rank(person.act), rope, person.id))
                })
                .min();
            let Some((.., id)) = sent else { return };
            self.send_down(id);
        }
    }

    /// Sends somebody to the rope that is next to them, whatever they are doing.
    pub(super) fn send_down(&mut self, id: u32) {
        let world = self.beast.x;
        let ropes: Vec<(u32, i32)> = self.town.ropes().collect();
        let Some(person) = self.people.iter_mut().find(|person| person.id == id) else { return };
        let x = person.world(world) - world;
        if let Some((lift, _)) = ropes.iter().min_by_key(|(_, rope)| (rope - x).abs()) {
            person.act = Act::Errand { lift: *lift };
        }
    }

    /// Down the rope, to the wayside and to work there, until it is settled.
    pub(crate) fn run_errand(&mut self, person: &mut Resident, lift: u32) {
        let there = self.tales.wayside.filter(|wayside| wayside.left > 0);
        let first = |kind| there.is_some_and(|wayside| wayside.kind == kind && wayside.choice == Some(0));
        let (sits, dives) = (first(Encounter::LaidTable), first(Encounter::EverythingTheyHad));
        let Some(target) = there.map(|wayside| wayside.x) else {
            person.act = person.way_home(lift);
            return;
        };
        match person.place {
            Place::Rope => {
                self.keep_rope_down(lift);
                person.doing = Doing::Climb;
                person.h = (person.h - self.on_rope(self.town.tackle(lift).down)).max(0);
                if person.h == 0 {
                    person.place = Place::Ground;
                    person.x += self.beast.x;
                    person.breath = BREATH;
                }
            }
            Place::Ground => {
                // At the table nobody sits on somebody else's knees.
                let before = |other: &&Resident| matches!(other.act, Act::Errand { .. }) && other.id < person.id;
                let seat = if sits { self.people.iter().filter(before).count() } else { person.id as usize } % 5;
                let spot = target
                    + match () {
                        () if sits => TABLE_SEATS[seat],
                        () if dives => DIVES_AT,
                        () => [-14_000, 12_000, -3_000, 21_000, -25_000][seat],
                    };
                // Ahead they run before the beast, back they can take their time.
                let there = if spot < person.x { person.step_to(spot, AMBLE) } else { self.run(person, spot, false) };
                if there {
                    person.face(target);
                    person.doing = match () {
                        () if sits => Doing::Eat,
                        () if dives => Doing::Swim,
                        () => Doing::Gather,
                    };
                }
            }
            _ => {
                let Some(rope) = self.town.rope(lift) else {
                    person.act = Act::Stand { left: 0 };
                    return;
                };
                if !self.go(person, rope, 0, WALK) {
                    return;
                }
                person.doing = Doing::Idle;
                person.dir = 1;
                // From a rope far behind it is a long way, but the beast stands for it.
                let near = self.beast.speed == 0 || target - self.beast.x - rope <= REACH_AHEAD;
                if near && self.grab_rope(lift) {
                    (person.place, person.h) = (Place::Rope, 1_000);
                }
            }
        }
    }

    /// Whoever had gone down does not come back.
    pub(super) fn lose_rescuer(&mut self) -> Option<String> {
        let below = |person: &&mut Resident| matches!(person.act, Act::Errand { .. }) && person.gone.is_none();
        let person = self.people.iter_mut().filter(below).max_by_key(|p| (p.place == Place::Ground, p.id))?;
        person.gone = Some(Loss::Fell);
        Some(person.name())
    }

    /// The one with the least hope climbs down for good.
    pub(super) fn send_away(&mut self) -> Option<String> {
        let id = self.weakest()?.id;
        let person = self.people.iter_mut().find(|person| person.id == id)?;
        person.act = Act::Leave;
        Some(person.name())
    }

    /// The same, but into the hands of the clan.
    pub(super) fn give_away(&mut self) -> Option<String> {
        let id = self.weakest()?.id;
        self.tales.legacy.given = Some(id);
        self.send_away()
    }

    /// Why somebody who climbs down for good is leaving.
    pub(crate) fn why_leaving(&mut self, id: u32) -> Loss {
        if self.tales.legacy.lazar.contains(&id) {
            self.tales.legacy.lazar.retain(|sick| *sick != id);
            return Loss::Nursed;
        }
        if self.person(id).is_some_and(Resident::blooms) {
            return self.stays_in_wood();
        }
        if self.person(id).and_then(|person| person.ill).is_some_and(|ill| ill.folded == Some(0)) {
            return Loss::WentAlone;
        }
        if self.tales.legacy.given != Some(id) {
            return Loss::GaveUp;
        }
        self.tales.legacy.given = None;
        self.tales.legacy.captive = Some(id);
        Loss::Given
    }

    /// New people run from the wayside to the rope, like travellers.
    pub(super) fn newcomers(&mut self, kind: Encounter, x: i32, count: i32) -> Vec<String> {
        (0..count)
            .map(|turn| {
                let (id, name, look) = self.new_person();
                let x = x + (turn * 9 - count * 4) * 1_000;
                let runs = Guest::new(id, name, look, 0, x);
                self.guests.push(Guest { origin: Some(kind), doing: Doing::Run, errand: Errand::Board, ..runs });
                crate::names::person(name)
            })
            .collect()
    }
}
