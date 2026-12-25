//! What people do when they have nothing to do. This is what makes the town
//! look alive, so nobody just stands in a row.

use crate::Sim;
use crate::api::{BuildingKind, Doing, Place};
use crate::people::{Act, HEARTH_SEATS, Resident};
use crate::tuning::*;

/// Where gatherers wait around their rope, units.
const ROPE_SPOTS: [i32; 5] = [-13, 13, -27, 27, 41];
/// People at rest keep at least this distance.
const ELBOW_ROOM: i32 = 11_000;
/// Half the distance between two people who chat.
const CHAT_GAP: i32 = 7_000;

impl Sim {
    /// Something burns, one of ours lies dead among the houses or has just been
    /// killed or struck down. Nobody smiles and nobody cheers.
    pub(crate) fn grim(&self) -> bool {
        self.woe() || self.people.iter().any(|person| matches!(person.act, Act::Down { .. }))
    }

    /// The same without those who only lie down there and may get up again.
    pub(crate) fn woe(&self) -> bool {
        self.town.buildings.iter().any(|building| building.fire > 0)
            || self.war.bodies.iter().any(|body| body.ours() && (body.lies_on_back() || body.age < GRIM_TICKS))
    }

    /// The great enemy is dead. The whole town runs to the neck to see it lie
    /// there, and it takes them a while to believe it. Not even somebody who
    /// has just collapsed keeps the others from cheering then, only fire and death.
    pub(crate) fn come_and_see(&mut self) {
        let mut x = BACK_END;
        for person in &mut self.people {
            let free = person.act.leisure()
                || matches!(person.act, Act::Hide { .. } | Act::Fight { .. } | Act::Work { .. } | Act::Eat { .. });
            if free && person.on_back() && person.gone.is_none() {
                person.act = Act::Gape { x, left: GAPE_TICKS + SHOUT_TICKS };
                x = (x - GAPE_GAP).max(-BACK_END);
            }
        }
    }

    /// Good news lifts everybody for a while. Those at leisure cheer, unless there is reason to mourn.
    pub(crate) fn celebrate(&mut self, joy: i32, ticks: i32) {
        self.joy = (self.joy + joy * 1_000).min(JOY_MAX * 1_000);
        let grim = self.grim();
        for index in 0..self.people.len() {
            let left = ticks / 2 + self.rng.range((0, ticks));
            let person = &mut self.people[index];
            person.happy = person.happy.max(ticks.cast_unsigned());
            if !grim && person.act.leisure() && person.place != Place::Ladder {
                person.act = Act::Cheer { left };
            }
        }
    }

    pub(crate) fn stand(&mut self, person: &mut Resident, left: i32) {
        if person.place == Place::Ladder || person.place == Place::Inside {
            self.go(person, person.x, 0, STROLL);
            return;
        }
        person.doing = Doing::Idle;
        if left > 0 {
            person.act = Act::Stand { left: left - 1 };
            if left % 20 == 0 && self.rng.chance(250) {
                person.dir = -person.dir;
            }
            return;
        }
        person.act = self.pastime(person);
    }

    fn pastime(&mut self, person: &mut Resident) -> Act {
        let world = self.beast.x;
        let camp =
            self.guests.iter().map(|guest| guest.world(world) - world - person.x).find(|away| away.abs() < 230_000);
        if let Some(away) = camp
            && self.rng.chance(600)
        {
            person.dir = if away > 0 { 1 } else { -1 };
            return Act::Wave { left: self.rng.range((12, 30)) };
        }
        // Gatherers wait by their rope when a chosen site comes up.
        if let Some(rope) = person.job.and_then(|job| self.town.rope(job))
            && self.site_coming()
        {
            let x = self.free_spot(person, rope, 0, &ROPE_SPOTS);
            person.dir = 1;
            return if person.level == 0 && person.x == x {
                Act::Stand { left: 20 }
            } else {
                Act::Stroll { x, level: 0 }
            };
        }
        match self.rng.range((0, 99)) {
            0..=29 => self.stroll(person),
            30..=57 if self.outcome.is_none() => {
                let x = self.free_spot(person, self.hearth_x(), 0, &HEARTH_SEATS);
                Act::Sit { x, left: self.rng.range((100, 260)) }
            }
            58..=87 => self.find_company(person).unwrap_or_else(|| self.stroll(person)),
            _ => Act::Stand { left: self.rng.range((30, 80)) },
        }
    }

    /// A quiet place to walk to, away from the others.
    fn stroll(&mut self, person: &Resident) -> Act {
        let decks: Vec<(i32, i32)> = self
            .town
            .buildings
            .iter()
            .filter(|b| b.kind == BuildingKind::Deck && b.done())
            .map(|b| (b.left() + 8_000, b.left() + b.width() - 8_000))
            .collect();
        let up = !decks.is_empty() && self.rng.chance(250);
        let (low, high, level) = if up {
            let (low, high) = decks[self.rng.below(decks.len() as u32) as usize];
            (low, high, 1)
        } else {
            // Mostly around the corner, now and then all the way to the neck or the tail.
            let reach = if self.rng.chance(300) { 300_000 } else { 80_000 };
            ((person.x - reach).max(-152_000), (person.x + reach).min(152_000), 0)
        };
        let mut best = (-1, person.x);
        for _ in 0..3 {
            let x = self.rng.range((low / 1_000, high / 1_000)) * 1_000;
            let room = self
                .people
                .iter()
                .filter(|other| other.id != person.id && other.level == level)
                .map(|other| (other.act.spot().unwrap_or(other.x) - x).abs())
                .min()
                .unwrap_or(i32::MAX)
                .min(24_000);
            if room > best.0 {
                best = (room, x);
            }
        }
        Act::Stroll { x: best.1, level }
    }

    /// Somebody at leisure nearby for a chat, half way between the two.
    fn find_company(&mut self, person: &Resident) -> Option<Act> {
        let with = self
            .people
            .iter()
            .filter(|other| {
                other.id != person.id
                    && other.level == person.level
                    && matches!(other.place, Place::Back | Place::Deck)
                    && matches!(other.act, Act::Stand { .. } | Act::Stroll { .. })
                    && (other.x - person.x).abs() < 90_000
            })
            .min_by_key(|other| (other.x - person.x).abs())
            .copied()?;
        if person.level > 0 && !self.town.deck_connects(person.x, with.x) {
            return None;
        }
        let middle = ((person.x + with.x) / 2).clamp(-144_000, 144_000);
        let side = if person.x <= with.x { -CHAT_GAP } else { CHAT_GAP };
        let left = self.rng.range((70, 160));
        if let Some(other) = self.people.iter_mut().find(|other| other.id == with.id) {
            other.act = Act::Chat { with: person.id, x: middle - side, left };
        }
        Some(Act::Chat { with: with.id, x: middle + side, left })
    }

    pub(crate) fn chat(&mut self, person: &mut Resident, with: u32, x: i32, left: i32) {
        let partner = self
            .people
            .iter()
            .find(|other| other.id == with && matches!(other.act, Act::Chat { with, .. } if with == person.id))
            .copied();
        let Some(partner) = partner.filter(|_| left > 0) else {
            person.act = Act::Stand { left: self.rng.range((5, 30)) };
            person.doing = Doing::Idle;
            return;
        };
        if self.go(person, x, person.level, STROLL) {
            person.doing = Doing::Idle;
            person.face(partner.x);
            if !matches!(partner.doing, Doing::Walk | Doing::Limp) {
                person.act = Act::Chat { with, x, left: left - 1 };
                // Whoever has a good talk to the end and is still alone finds a friend.
                if left == 1 && person.friend.is_none() {
                    person.friend = Some(with);
                }
            }
        }
    }

    /// First of the places around `center` that nobody else uses or heads for.
    pub(crate) fn free_spot(&self, person: &Resident, center: i32, level: u8, offsets: &[i32]) -> i32 {
        let bound = -BACK_LEFT - 4_000;
        let open = |x: &i32| {
            x.abs() <= bound
                && (level == 0 || self.town.deck_connects(center, *x))
                && !self.people.iter().any(|other| {
                    other.id != person.id
                        && other.level == level
                        && (other.act.spot().unwrap_or(other.x) - x).abs() < ELBOW_ROOM
                })
        };
        let mut spots = offsets.iter().map(|offset| center + offset * 1_000);
        spots.find(open).unwrap_or_else(|| {
            // Everything is taken: squeeze in, close enough to be on the same deck.
            let turn = person.id as usize % offsets.len().min(3);
            center + offsets[turn] * 1_000
        })
    }
}
