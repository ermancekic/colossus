//! Getting around: walking, climbing and falling. Nobody ever jumps from one
//! place to another.

use crate::Sim;
use crate::api::{BuildingKind, Doing, Loss, Place};
use crate::beast::share;
use crate::people::{Act, Resident};
use crate::town::Building;
use crate::tuning::*;

/// Where somebody stands or climbs on the beast. See `ResidentSlot::X` and `H`.
#[derive(Clone, Copy, Debug)]
pub struct Footing {
    pub place: Place,
    pub x: i32,
    pub h: i32,
    pub level: u8,
}

/// What one step came to.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Stride {
    There,
    Walks,
    Climbs,
    /// Out of the door.
    Steps,
    /// The deck is gone, or this is not a way on the beast at all.
    NoWay,
}

impl Sim {
    /// One step on the beast from one spot towards another, over ladders where
    /// needed.
    pub(crate) fn stride(&self, from: Footing, x: i32, level: u8, speed: i32) -> (Footing, Stride) {
        let mut to = from;
        let walk = |to: &mut Footing, x: i32| {
            to.x += (x - to.x).clamp(-speed, speed);
            to.x == x
        };
        let done = |there: bool| if there { Stride::There } else { Stride::Walks };
        let stride = match from.place {
            Place::Inside => {
                to.place = if from.level > 0 { Place::Deck } else { Place::Back };
                Stride::Steps
            }
            Place::Ladder => {
                // Only up if the planks above lead there, or somebody bound for
                // another deck would turn round at the top for ever.
                let up = level > 0 && self.town.planks_lead(from.x, x);
                to.h += if up { LADDER } else { -LADDER };
                if to.h >= 1_000 {
                    (to.place, to.level, to.h) = (Place::Deck, 1, 0);
                } else if to.h <= 0 {
                    (to.place, to.level, to.h) = (Place::Back, 0, 0);
                }
                Stride::Climbs
            }
            Place::Deck => match self.town.deck_over(from.x) {
                None => {
                    (to.place, to.level, to.h) = (Place::Ladder, 0, 1_000);
                    Stride::Steps
                }
                Some(_) if level > 0 && self.town.planks_lead(from.x, x) => done(walk(&mut to, x)),
                Some(deck) => {
                    if walk(&mut to, deck.left() + LADDER_OFFSET) {
                        (to.place, to.level, to.h) = (Place::Ladder, 0, 1_000);
                    }
                    Stride::Walks
                }
            },
            Place::Back if level == 0 => done(walk(&mut to, x)),
            Place::Back => match self.town.deck_over(x) {
                Some(deck) => {
                    if walk(&mut to, deck.left() + LADDER_OFFSET) {
                        to.place = Place::Ladder;
                    }
                    Stride::Walks
                }
                None => Stride::NoWay,
            },
            Place::Ground | Place::Rope | Place::Air => Stride::NoWay,
        };
        (to, stride)
    }

    /// One step on the beast towards a spot. True once there.
    pub(crate) fn go(&self, person: &mut Resident, x: i32, level: u8, speed: i32) -> bool {
        let from = Footing { place: person.place, x: person.x, h: person.h, level: person.level };
        let (to, stride) = self.stride(from, x, level, share(speed, self.effort(person)));
        // Up or down a ladder the way leads elsewhere than the goal lies.
        person.face(if to.x == person.x { x } else { to.x });
        (person.place, person.x, person.h, person.level) = (to.place, to.x, to.h, to.level);
        match stride {
            Stride::There | Stride::Walks => person.doing = person.gait(),
            Stride::Climbs => person.doing = Doing::Climb,
            Stride::Steps => {}
            // The deck is gone, so is the reason to go there.
            Stride::NoWay if person.place == Place::Back => person.act = Act::Stand { left: 0 },
            Stride::NoWay => {}
        }
        stride == Stride::There
    }

    /// Where to stand to strike somebody at `x`.
    pub(crate) fn beside(&self, x: i32, from: i32, level: u8) -> i32 {
        self.at_side(x, from, level, ARM * 2 / 3)
    }

    /// Where to stand so far `apart` from somebody at `x`: on the side one comes from,
    /// unless the deck ends there.
    pub(crate) fn at_side(&self, x: i32, from: i32, level: u8, apart: i32) -> i32 {
        let side = if from < x { -apart } else { apart };
        let holds = |spot: &i32| level == 0 || self.town.deck_over(*spot).is_some();
        let spot = [x + side, x - side].into_iter().find(holds).unwrap_or(x);
        spot.clamp(-BACK_END, BACK_END)
    }

    /// Does this person fall if the building falls?
    pub(crate) fn rests_on(&self, person: &Resident, building: &Building) -> bool {
        match person.place {
            Place::Inside => person.inside() == Some(building.id),
            Place::Deck => building.kind == BuildingKind::Deck && building.spans(person.x),
            Place::Rope => matches!(
                person.act,
                Act::Descend { lift, .. } | Act::Ascend { lift } | Act::LeaveByRope { lift } | Act::Errand { lift } if lift == building.id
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
