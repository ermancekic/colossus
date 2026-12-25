//! Getting around: walking, climbing and falling. Nobody ever jumps from one
//! place to another.

use crate::Sim;
use crate::api::{BuildingKind, Doing, Loss, Place};
use crate::beast::share;
use crate::people::{Act, Resident};
use crate::town::Building;
use crate::tuning::*;

impl Sim {
    /// One step on the beast towards a spot, over ladders where needed. True
    /// once there.
    pub(crate) fn go(&self, person: &mut Resident, x: i32, level: u8, speed: i32) -> bool {
        let speed = share(speed, self.effort(person));
        match person.place {
            Place::Inside => {
                person.place = if person.level > 0 { Place::Deck } else { Place::Back };
                false
            }
            Place::Ladder => {
                let up = level > 0 && self.town.deck_over(person.x).is_some();
                person.doing = Doing::Climb;
                person.h += if up { LADDER } else { -LADDER };
                if person.h >= 1_000 {
                    (person.place, person.level, person.h) = (Place::Deck, 1, 0);
                } else if person.h <= 0 {
                    (person.place, person.level, person.h) = (Place::Back, 0, 0);
                }
                false
            }
            Place::Deck => {
                let Some(deck) = self.town.deck_over(person.x) else {
                    (person.place, person.level, person.h) = (Place::Ladder, 0, 1_000);
                    return false;
                };
                if level > 0 && self.town.deck_connects(person.x, x) {
                    return person.step_to(x, speed);
                }
                if person.step_to(deck.left() + LADDER_OFFSET, speed) {
                    (person.place, person.level, person.h) = (Place::Ladder, 0, 1_000);
                }
                false
            }
            Place::Back if level == 0 => person.step_to(x, speed),
            Place::Back => {
                match self.town.deck_over(x) {
                    Some(deck) => {
                        if person.step_to(deck.left() + LADDER_OFFSET, speed) {
                            person.place = Place::Ladder;
                        }
                    }
                    // The deck is gone, so is the reason to go there.
                    None => person.act = Act::Stand { left: 0 },
                }
                false
            }
            Place::Ground | Place::Rope | Place::Air => false,
        }
    }

    /// Does this person fall if the building falls?
    pub(crate) fn rests_on(&self, person: &Resident, building: &Building) -> bool {
        match person.place {
            Place::Inside => person.inside() == Some(building.id),
            Place::Deck => building.kind == BuildingKind::Deck && building.spans(person.x),
            Place::Rope => matches!(
                person.act,
                Act::Descend { lift, .. } | Act::Ascend { lift } | Act::LeaveByRope { lift } if lift == building.id
            ),
            _ => false,
        }
    }

    /// Everybody leaves a building that is about to be taken down.
    pub(crate) fn clear_building(&mut self, id: u32) {
        let Some(building) = self.town.get(id).cloned() else { return };
        for index in 0..self.people.len() {
            if !self.rests_on(&self.people[index], &building) {
                continue;
            }
            let person = &mut self.people[index];
            match person.place {
                Place::Inside => person.place = if person.level > 0 { Place::Deck } else { Place::Back },
                // They slide down where they stand.
                Place::Deck => (person.place, person.h, person.level) = (Place::Ladder, 1_000, 0),
                _ => {
                    self.throw_off(index, Loss::Fell);
                    continue;
                }
            }
            person.act = Act::Stand { left: 0 };
        }
    }

    /// Off the back and through the air.
    pub(crate) fn throw_off(&mut self, index: usize, why: Loss) {
        let push = self.rng.range((-900, 500));
        let speed = self.beast.speed;
        let world = self.beast.x;
        let person = &mut self.people[index];
        let height = match person.place {
            Place::Rope => person.h * (BACK_HEIGHT / 1_000),
            Place::Ladder => BACK_HEIGHT + person.h * (DECK_HEIGHT / 1_000),
            _ => BACK_HEIGHT + i32::from(person.level) * DECK_HEIGHT,
        };
        person.x += world;
        person.h = height;
        person.level = 0;
        person.place = Place::Air;
        person.doing = Doing::Fall;
        person.carry = None;
        person.fallen = Some(why);
        person.act = Act::Fall { vx: speed + push, vy: 3_500 };
        self.shaken_off.people += 1;
    }
}
