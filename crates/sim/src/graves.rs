//! The dead: where they lie, how they are buried, who mourns them.
//!
//! Our own are wrapped in a shroud, carried to a lift and lowered to the road,
//! where a cairn stays behind. Slain foes on the back are heaved over the side.

use crate::Sim;
use crate::api::{BeastMotion, Doing, Event, FoeKind, Job, Loss, Named, Place};
use crate::foes::{Aim, Foe};
use crate::guests::Guest;
use crate::people::{Act, Resident};
use crate::tales::Grave;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Who {
    /// Id, number of the name, trade.
    Ours {
        person: u32,
        name: u32,
        job: Option<Job>,
    },
    Foe {
        kind: FoeKind,
    },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Rest {
    Lies,
    /// In somebody's arms.
    Borne(u32),
    /// Going down on the rope of this lift.
    Lowered(u32),
    Falls {
        vx: i32,
        vy: i32,
    },
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Body {
    pub id: u32,
    pub who: Who,
    pub look: u8,
    pub place: Place,
    pub x: i32,
    pub h: i32,
    pub level: u8,
    pub dir: i32,
    pub age: u32,
    pub shrouded: bool,
    pub rest: Rest,
}

impl Body {
    pub fn ours(&self) -> bool {
        matches!(self.who, Who::Ours { .. })
    }

    pub fn lies_on_back(&self) -> bool {
        self.rest == Rest::Lies && matches!(self.place, Place::Back | Place::Deck)
    }

    pub fn height(&self) -> i32 {
        BACK_HEIGHT + i32::from(self.level) * DECK_HEIGHT
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Cairn {
    pub id: u32,
    pub x: i32,
    pub look: u8,
}

impl Sim {
    // ----------------------------------------------------------- death

    /// Somebody of ours is gone: the body, the book, the friends.
    pub(crate) fn lay_to_rest(&mut self, person: &Resident, loss: Loss) {
        let leg = self.route.index;
        let trade = self.job_of(person);
        if let Some(entry) = self.record.book.iter_mut().find(|entry| entry.id == person.id) {
            (entry.fate, entry.leg) = (Some(loss), leg);
        }
        if let Some(raid) = &mut self.war.raid {
            // Whom the beast, hunger, cold or a fever takes is not among its dead.
            let aside = [Loss::Offered, Loss::Devoured, Loss::Fever, Loss::Starved, Loss::Frozen].contains(&loss);
            raid.killed += u32::from(loss.kills() && !aside);
        }
        if loss.kills() {
            self.town.owed.push(person.name);
        }
        for friend in self.people.iter_mut().filter(|other| other.friend == Some(person.id)) {
            friend.friend = None;
            if !matches!(loss, Loss::GaveUp | Loss::Nursed) {
                friend.mourns = MOURN_TICKS;
                friend.spirit -= friend.spirit / 4;
            }
        }
        let vanishes = matches!(
            loss,
            Loss::GaveUp
                | Loss::Given
                | Loss::Turned
                | Loss::WentAlone
                | Loss::Nursed
                | Loss::LeftBehind
                | Loss::Offered
                | Loss::Devoured
                | Loss::Swallowed
                | Loss::Shaken
                | Loss::Stayed
                | Loss::Drowned
                | Loss::Taken
        );
        if vanishes {
            return;
        }
        self.tales.legacy.graves.push(Grave { dead: person.id, friend: person.friend, stones: false });
        let who = Who::Ours { person: person.id, name: person.name, job: trade };
        let mut body = Body {
            id: self.war.next_id(),
            who,
            look: person.look,
            place: person.place,
            x: person.x,
            h: person.h,
            level: person.level,
            dir: person.dir,
            age: 0,
            shrouded: false,
            rest: Rest::Lies,
        };
        match person.place {
            Place::Inside => body.place = if person.level > 0 { Place::Deck } else { Place::Back },
            Place::Rope | Place::Air => {
                (body.x, body.h) = (person.world(self.beast.x), person.height());
                body.place = Place::Air;
                body.rest = Rest::Falls { vx: self.beast.speed, vy: 0 };
            }
            _ => {}
        }
        self.war.bodies.push(body);
    }

    /// A traveller who stays where the hounds have caught them.
    pub(crate) fn lay_out_stranger(&mut self, guest: &Guest) {
        let id = self.war.next_id();
        self.war.bodies.push(Body {
            id,
            who: Who::Ours { person: guest.id, name: guest.name, job: None },
            look: guest.look,
            place: Place::Ground,
            x: guest.x,
            h: 0,
            level: 0,
            dir: guest.dir,
            age: 0,
            shrouded: false,
            rest: Rest::Lies,
        });
    }

    pub(crate) fn lay_out_foe(&mut self, foe: &Foe) {
        let mut body = Body {
            id: self.war.next_id(),
            who: Who::Foe { kind: foe.kind },
            look: foe.look,
            place: foe.place,
            x: foe.x,
            h: foe.h,
            level: foe.level,
            dir: foe.dir,
            age: 0,
            shrouded: false,
            rest: Rest::Lies,
        };
        let falls = match foe.aim {
            Aim::Fall { vx, vy } if foe.place == Place::Air => Some((vx, vy)),
            _ if matches!(foe.place, Place::Air | Place::Rope) => Some((self.beast.speed, 0)),
            _ => None,
        };
        if let Some((vx, vy)) = falls {
            (body.x, body.h) = (foe.world(self.beast.x), foe.height());
            body.place = Place::Air;
            body.rest = Rest::Falls { vx, vy };
        }
        self.war.bodies.push(body);
    }

    /// Off the back with a body, by a shake or by hand.
    pub(crate) fn throw_body(&mut self, index: usize, push: i32) {
        let (world, speed) = (self.beast.x, self.beast.speed);
        let body = &mut self.war.bodies[index];
        body.h = match body.place {
            Place::Rope => body.h * (BACK_HEIGHT / 1_000),
            Place::Ladder => BACK_HEIGHT + body.h * (DECK_HEIGHT / 1_000),
            _ => body.height(),
        };
        body.x += world;
        (body.place, body.level) = (Place::Air, 0);
        body.rest = Rest::Falls { vx: speed + push, vy: 2_500 };
    }

    // ----------------------------------------------------------- phase

    pub(crate) fn phase_graves(&mut self) {
        let world = self.beast.x;
        for index in 0..self.war.bodies.len() {
            let mut body = self.war.bodies[index];
            body.age += 1;
            match body.rest {
                Rest::Lies => {
                    // The planks are gone, so it slides down.
                    if body.place == Place::Deck && self.town.deck_over(body.x).is_none() {
                        (body.place, body.level, body.h) = (Place::Ladder, 0, 1_000);
                    } else if body.place == Place::Ladder {
                        body.h = (body.h - 2 * LADDER).max(0);
                        if body.h == 0 {
                            body.place = Place::Back;
                        }
                    }
                }
                Rest::Borne(bearer) => {
                    let carried =
                        self.person(bearer).filter(|p| matches!(p.act, Act::Bury { body: id, .. } if id == body.id));
                    match carried {
                        Some(person) if person.place != Place::Inside => {
                            (body.place, body.x, body.h) = (person.place, person.x, person.h);
                            (body.level, body.dir) = (person.level, person.dir);
                        }
                        Some(_) => {}
                        None => body.rest = Rest::Lies,
                    }
                }
                Rest::Lowered(lift) => {
                    body.h = (body.h - LOWERS).max(0);
                    if self.town.rope(lift).is_none() {
                        self.war.bodies[index] = body;
                        self.throw_body(index, 0);
                        continue;
                    }
                    self.keep_rope_down(lift);
                }
                Rest::Falls { vx, vy } => {
                    body.x += vx;
                    body.h = (body.h + vy).max(0);
                    body.rest = Rest::Falls { vx, vy: (vy - 1_500).max(FALL_LIMIT) };
                    if body.h == 0 {
                        (body.place, body.rest) = (Place::Ground, Rest::Lies);
                    }
                }
            }
            self.war.bodies[index] = body;
        }
        self.raise_cairns();
        self.neglect();
        let gone = world - BODY_GONE;
        self.war.bodies.retain(|body| !matches!(body.place, Place::Ground | Place::Air) || body.x > gone);
        self.war.cairns.retain(|cairn| cairn.x > gone);
    }

    /// The lowered have reached the road.
    fn raise_cairns(&mut self) {
        let down = |body: &Body| matches!(body.rest, Rest::Lowered(_)) && body.h == 0;
        while let Some(index) = self.war.bodies.iter().position(down) {
            let body = self.war.bodies.remove(index);
            let id = self.war.next_id();
            self.war.cairns.push(Cairn { id, x: body.x + self.beast.x, look: self.rng.below(3) as u8 });
            if let Who::Ours { person, name, .. } = body.who {
                self.record.buried += 1;
                for grave in self.tales.legacy.graves.iter_mut().filter(|grave| grave.dead == person) {
                    grave.stones = true;
                }
                self.grief = (self.grief - GRIEF_BURIED * 1_000).max(0);
                let mourners = self
                    .people
                    .iter()
                    .filter(|other| matches!(other.act, Act::Mourn { .. } | Act::Bury { .. }))
                    .map(Resident::name)
                    .collect();
                self.events.push(Event::Buried {
                    resident: person,
                    name: crate::names::person(name),
                    mourners,
                    x: body.x,
                });
            }
        }
    }

    /// Our own dead who still lie on the back.
    pub(crate) fn unburied(&self) -> usize {
        self.war.bodies.iter().filter(|body| body.ours() && body.lies_on_back() && body.age > UNBURIED_TICKS).count()
    }

    /// Whoever lies there for too long draws the crows.
    fn neglect(&mut self) {
        for index in 0..self.war.bodies.len() {
            let body = self.war.bodies[index];
            if body.age != UNBURIED_TICKS + 1 || !body.lies_on_back() || self.outcome.is_some() {
                continue;
            }
            if let Who::Ours { person, name, .. } = body.who {
                self.events.push(Event::Unburied { resident: person, name: crate::names::person(name), x: body.x });
                self.breathe_air_of_the_dead(body.x, body.level);
            }
            for turn in 0..2 {
                let id = self.war.next_id();
                let x = self.beast.x - FOE_BEHIND + turn * 40_000;
                let mut crow = Foe::new(id, FoeKind::Crow, 0, x, 0);
                (crow.place, crow.h) = (Place::Air, CROW_HEIGHT + 60_000);
                (crow.aim, crow.rival) = (Aim::Feast, Some(body.id));
                self.war.foes.push(crow);
            }
        }
    }

    // ---------------------------------------------------------- burial

    /// Free hands for the dead, friends for a farewell. Not while there is
    /// fighting among the houses.
    pub(crate) fn assign_burials(&mut self) {
        if self.war.aboard().next().is_some() || self.beast.motion == BeastMotion::Bristling {
            return;
        }
        for index in 0..self.war.bodies.len() {
            let body = self.war.bodies[index];
            if !body.lies_on_back() || body.age < 20 {
                continue;
            }
            let taken = self.people.iter().any(|p| matches!(p.act, Act::Bury { body: id, .. } if id == body.id));
            // Without a rope nobody of ours can be laid to rest.
            if !taken && (!body.ours() || self.town.ropes().next().is_some()) {
                let busy = |person: &Resident| person.job.is_some();
                let bearer = self
                    .people
                    .iter_mut()
                    .filter(|person| person.minds() && person.life >= LIMPS_BELOW)
                    .min_by_key(|person| (busy(person), (person.x - body.x).abs(), person.id));
                if let Some(person) = bearer {
                    person.act = Act::Bury { body: body.id, left: SHROUD_TICKS };
                }
            }
            let Who::Ours { person: dead, .. } = body.who else { continue };
            for (turn, friend) in self
                .people
                .iter_mut()
                .filter(|person| person.mourns > MOURN_TICKS / 2 && person.minds())
                .take(3)
                .enumerate()
            {
                let side = [-13_000, 13_000, -22_000][turn];
                let x = (body.x + side).clamp(-BACK_END, BACK_END);
                friend.act = Act::Mourn { dead, x, level: body.level, left: FAREWELL_TICKS };
                // One farewell is enough, the grief stays for a while.
                friend.mourns = MOURN_TICKS / 2;
            }
        }
    }

    pub(crate) fn mourn(&mut self, person: &mut Resident, dead: u32, x: i32, level: u8, left: i32) {
        if self.go(person, x, level, STROLL) {
            person.doing = Doing::Mourn;
            let at = |body: &&Body| matches!(body.who, Who::Ours { person, .. } if person == dead);
            if let Some(body) = self.war.bodies.iter().find(at).filter(|body| body.place != Place::Ground) {
                person.face(body.x);
            }
            person.act = if left > 0 { Act::Mourn { dead, x, level, left: left - 1 } } else { Act::Stand { left: 0 } };
        }
    }

    pub(crate) fn bury(&mut self, person: &mut Resident, id: u32, left: i32) {
        let Some(index) = self.war.bodies.iter().position(|body| body.id == id) else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        let body = self.war.bodies[index];
        match body.rest {
            Rest::Lies if body.place == Place::Ladder => person.doing = Doing::Idle,
            Rest::Lies if body.lies_on_back() => {
                let there = (person.x - body.x).abs() < 9_000 && person.level == body.level;
                if !(there && person.stands_outside() && person.place != Place::Ladder) {
                    self.go(person, body.x, body.level, WALK);
                    return;
                }
                person.face(body.x);
                person.doing = Doing::Tend;
                person.act = Act::Bury { body: id, left: left - 1 };
                if left > 0 && !body.shrouded {
                    return;
                }
                if body.ours() {
                    self.war.bodies[index].shrouded = true;
                    self.war.bodies[index].rest = Rest::Borne(person.id);
                } else {
                    self.throw_body(index, 0);
                    person.act = Act::Stand { left: 0 };
                }
            }
            Rest::Borne(bearer) if bearer == person.id => {
                let Some((lift, x)) = self.town.ropes().min_by_key(|(_, x)| (x - person.x).abs()) else {
                    // The rope is gone, so the dead have to wait for a new one.
                    person.act = Act::Stand { left: 0 };
                    return;
                };
                let there = self.go(person, x, 0, BEAR);
                person.doing = if person.place == Place::Ladder { Doing::Climb } else { Doing::Bear };
                if there && self.grab_rope(lift) {
                    let body = &mut self.war.bodies[index];
                    (body.rest, body.place, body.h) = (Rest::Lowered(lift), Place::Rope, 1_000);
                    (body.x, body.level) = (x, 0);
                    if let Who::Ours { name, .. } = body.who {
                        person.bore = Some(name);
                    }
                }
            }
            Rest::Lowered(_) => person.doing = Doing::Mourn,
            _ => person.act = Act::Stand { left: 0 },
        }
    }

    // ------------------------------------------------ the Book of Names

    /// Somebody travels along from now on. True if we have not had them before.
    pub(crate) fn enroll(&mut self, person: Resident) -> bool {
        if let Some(entry) = self.record.book.iter_mut().find(|entry| entry.id == person.id) {
            entry.fate = None;
            self.people.push(person);
            return false;
        }
        self.record.book.push(Named {
            id: person.id,
            name: person.name(),
            look: person.look,
            trade: None,
            joined: self.route.index,
            brought: 0,
            built: 0,
            fate: None,
            leg: self.route.index,
            sold: false,
            to: None,
        });
        self.people.push(person);
        self.record.most_people = self.record.most_people.max(self.people.len() as u32);
        true
    }

    /// For a game from before buildings had names. Who died first on the same leg
    /// is not known any more.
    pub(crate) fn remember_the_dead(&mut self) {
        let mut dead: Vec<&Named> =
            self.record.book.iter().filter(|entry| entry.fate.is_some_and(Loss::kills)).collect();
        dead.sort_by_key(|entry| entry.leg);
        self.town.owed = dead.into_iter().map(|entry| self.names.nth(entry.id)).collect();
    }

    /// What somebody has done, for the Book of Names.
    pub(crate) fn note_deed(&mut self, person: u32, brought: i32, built: u32) {
        if let Some(entry) = self.record.book.iter_mut().find(|entry| entry.id == person) {
            entry.brought += brought.cast_unsigned();
            entry.built += built;
        }
    }

    /// The trade somebody is remembered for is the last one they had.
    pub(crate) fn note_trade(&mut self, person: u32, trade: Option<Job>) {
        if let Some(entry) = self.record.book.iter_mut().find(|entry| entry.id == person) {
            entry.trade = trade.or(entry.trade);
        }
    }
}
