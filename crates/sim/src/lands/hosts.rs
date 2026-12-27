//! The Hosts: the town that lived here before us, overgrown and warm-hearted. They come
//! slowly and hum, sit down beside somebody and put an arm around them. Nothing hurts.
//! What we do against everybody else is wrong here: whoever of them dies among our houses
//! goes up in a cloud. So shoot them on the road, or shake them off.

use crate::Sim;
use crate::api::{BloomSource, Event, FoeAct, FoeKind, Loss, Place};
use crate::foes::{Aim, Foe};
use crate::graves::{Body, Who};
use crate::people::Resident;
use crate::tuning::*;

/// Permille of the way between two moments, 0 before the first one.
fn way_up(age: u32, from: u32, to: u32) -> i32 {
    (age.saturating_sub(from) * 1_000 / (to - from)).min(1_000).cast_signed()
}

impl Sim {
    pub(crate) fn host(&mut self, foe: &mut Foe) {
        match foe.aim {
            Aim::Climb => self.climb_bare(foe, HOST_CLIMBS, Aim::Kill),
            Aim::Kill => self.sit_beside(foe),
            Aim::Retreat => self.climb_down(foe),
            _ => self.walk_up(foe),
        }
    }

    /// Somebody has an arm around them and hums. They do not mind.
    pub(crate) fn is_embraced(&self, id: u32) -> bool {
        self.war.foes.iter().any(|foe| foe.hp > 0 && foe.act == FoeAct::Embrace && foe.whom == Some(id))
    }

    /// Next to the nearest one who is not happy yet.
    fn sit_beside(&mut self, foe: &mut Foe) {
        let sad = |person: &Resident| person.stands_outside() && !person.blooms() && person.gone.is_none();
        if foe.act == FoeAct::Embrace {
            let there = foe.whom.and_then(|id| self.person(id)).filter(|person| {
                sad(person) && person.level == foe.level && (person.x - foe.x).abs() <= HOST_SIDE + ARM
            });
            let whom = there.map(|person| person.id);
            if whom.is_some() && foe.age < HOST_EMBRACES {
                return;
            }
            if let Some(id) = whom {
                self.make_happy(id);
            }
            (foe.whom, foe.wait) = (None, HOST_RESTS);
            foe.begin(FoeAct::Hum);
        }
        if foe.wait > 0 {
            foe.set(FoeAct::Hum);
            return;
        }
        let far = |person: &&Resident| {
            ((person.x - foe.x).abs() + i32::from(person.level.abs_diff(foe.level)) * 60_000, person.id)
        };
        let free = self.people.iter().filter(|person| sad(person) && !self.is_embraced(person.id));
        let Some(person) = free.min_by_key(far).copied() else {
            foe.set(FoeAct::Hum);
            return;
        };
        let side = if foe.x < person.x { -HOST_SIDE } else { HOST_SIDE };
        if self.prowl(foe, person.x + side, person.level) {
            foe.face(person.x);
            foe.whom = Some(person.id);
            foe.begin(FoeAct::Embrace);
        } else if foe.act == FoeAct::Run {
            foe.set(FoeAct::Walk);
        }
    }

    fn make_happy(&mut self, id: u32) {
        let Some(name) = self.make_bloom(id, BloomSource::Host) else { return };
        let x = self.person(id).map_or(0, |person| person.x);
        self.events.push(Event::Blooms { resident: id, name, source: BloomSource::Host, x });
    }

    /// Whoever of them dies among the houses goes up in a cloud. On the road and on the
    /// flank that hurts nobody.
    pub(crate) fn host_bursts(&mut self, foe: &Foe) {
        if foe.aboard() {
            let names = self.cloud(foe.x, foe.level, (HOST_REACH, HOST_BLOOMS), BloomSource::Host, |_| false);
            self.events.push(Event::HostBursts { x: foe.x, names });
        }
    }

    /// The edge calls, and they climb down before the others.
    pub(super) fn hosts_go_home(&mut self) {
        for foe in self.war.foes.iter_mut().filter(|foe| foe.kind == FoeKind::Host && foe.hostile()) {
            foe.aim = if foe.place == Place::Ground { Aim::Flee } else { Aim::Retreat };
            foe.whom = None;
        }
    }

    /// Whoever of ours lies unburied in the wood gets up after a while, and smiles.
    pub(super) fn raise_the_dead(&mut self) {
        if !self.in_wood() || self.nears_edge() {
            return;
        }
        let rises = |body: &Body| body.ours() && body.lies_on_back() && body.age >= DEAD_RISE;
        while let Some(index) = self.war.bodies.iter().position(rises) {
            let body = self.war.bodies.remove(index);
            let Who::Ours { name, .. } = body.who else { continue };
            let id = self.war.next_id();
            let host = Foe::new(id, FoeKind::Host, body.look % 2, body.x, 0);
            self.war.foes.push(Foe {
                place: body.place,
                level: body.level,
                dir: body.dir,
                aim: Aim::Kill,
                act: FoeAct::Hum,
                wait: HOST_RESTS,
                close: true,
                ..host
            });
            self.events.push(Event::DeadGetsUp { name: crate::names::person(name), x: body.x });
        }
    }

    /// See `BodySlot::Moss`.
    pub(crate) fn moss_on(&self, body: &Body) -> i32 {
        let grows = self.in_wood() && !self.nears_edge() && body.ours() && body.lies_on_back();
        if grows { way_up(body.age, MOSS_FROM, DEAD_RISE) } else { 0 }
    }

    /// Somebody who has gone away from us, or stayed in the wood once, walks before them.
    pub(crate) fn friend_among_them(&mut self) {
        let gone = |loss: Loss| matches!(loss, Loss::GaveUp | Loss::Stayed | Loss::Given);
        let friend = self.record.book.iter().rev().find(|named| named.fate.is_some_and(gone) && !named.sold);
        if let Some(name) = friend.map(|named| named.name.clone()) {
            self.events.push(Event::FriendAmongThem { name });
        }
    }
}
