//! What the encounters in the Dune Sea do with names: somebody waves whom we have
//! buried, and somebody buys what we call each other. And the old one with the sled.

use super::Wayside;
use crate::Sim;
use crate::api::{Encounter, Loss, Named, Person};
use crate::graves::Who;
use crate::guests::{Errand, Guest};
use crate::names;
use crate::people::Resident;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

/// One of ours who is dead, by id.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Grave {
    pub dead: u32,
    /// Whom they were closest to.
    pub friend: Option<u32>,
    /// Lies by the road, under stones.
    pub stones: bool,
}

/// The old one on the sled we have turned around, who climbs up at the border.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Rider {
    id: u32,
    name: u32,
    look: u8,
}

impl Sim {
    pub(super) fn named(&self, id: u32) -> Option<&Named> {
        self.record.book.iter().find(|named| named.id == id)
    }

    /// Whose name an encounter is about: that of the last one we have buried. The
    /// water seller takes any we do not use any more, those we have no grave for as well,
    /// or else a living one.
    pub(super) fn about(&self, kind: Encounter) -> Option<u32> {
        let kept = |grave: &&Grave| self.named(grave.dead).is_some_and(|named| !named.sold);
        let mut graves = self.tales.legacy.graves.iter().rev().filter(kept);
        match kind {
            Encounter::SomebodyWeKnow => graves.find(|grave| grave.stones).map(|grave| grave.dead),
            Encounter::WaterSeller => {
                let unused = |named: &&Named| named.fate.is_some() && !named.sold;
                let lost = || self.record.book.iter().rev().find(unused).map(|named| named.id);
                let buried = graves.next().map(|grave| grave.dead);
                buried.or_else(lost).or_else(|| self.weakest().map(|person| person.id))
            }
            _ => None,
        }
    }

    /// Who wants to go to the one who waves: whoever was closest to them, or else the
    /// one with the least hope.
    pub(super) fn friend_of(&self, wayside: &Wayside) -> Option<u32> {
        if wayside.kind != Encounter::SomebodyWeKnow {
            return None;
        }
        let grave = self.tales.legacy.graves.iter().find(|grave| Some(grave.dead) == wayside.about);
        let friend = grave.and_then(|grave| grave.friend).and_then(|id| self.person(id));
        friend.filter(|friend| Self::can_be_given(friend)).or_else(|| self.weakest()).map(|person| person.id)
    }

    /// Whom an answer asks for, with the name that is on the card.
    pub(super) fn called(&self, wayside: &Wayside, whom: Whom) -> Option<Person> {
        let alive = |person: &Resident| Person { id: person.id, name: person.name() };
        match whom {
            Whom::Nobody => None,
            Whom::Weakest => self.weakest().map(alive),
            Whom::Friend => self.friend_of(wayside).and_then(|id| self.person(id)).map(alive),
            Whom::Name => {
                let named = wayside.about.and_then(|id| self.named(id))?;
                Some(Person { id: named.id, name: named.name.clone() })
            }
        }
    }

    /// Everybody whom it was about, the dead first.
    pub(super) fn names_in(&self, wayside: &Wayside) -> Vec<String> {
        let went = wayside.goes.or_else(|| self.friend_of(wayside));
        [wayside.about, went]
            .into_iter()
            .flatten()
            .filter_map(|id| self.named(id))
            .map(|named| named.name.clone())
            .collect()
    }

    fn who_went(&mut self, id: Option<u32>) -> Option<&mut Resident> {
        self.people.iter_mut().find(|person| Some(person.id) == id && person.gone.is_none())
    }

    /// Back from the dune, and not a word about it.
    pub(super) fn let_go_of_grief(&mut self, id: Option<u32>) {
        if let Some(person) = self.who_went(id) {
            person.mourns = 0;
        }
    }

    pub(super) fn stay_behind(&mut self, id: Option<u32>, with: Option<u32>) -> Option<String> {
        let person = self.who_went(id)?;
        person.gone = Some(Loss::Stayed);
        let name = person.name();
        if let Some(named) = self.record.book.iter_mut().find(|named| Some(named.id) == id) {
            named.to = with;
        }
        Some(name)
    }

    /// Which of our dead somebody has gone to.
    pub(crate) fn gone_to(&self, id: u32) -> Option<String> {
        let dead = self.named(id)?.to?;
        self.named(dead).map(|named| named.name.clone())
    }

    pub(super) fn hold_back(&mut self, id: Option<u32>) {
        if let Some(person) = self.who_went(id) {
            person.spirit = (person.spirit - HELD_BACK).max(0);
        }
    }

    /// From now on nobody knows it any more, not even the book, nor whoever has carried
    /// them to their grave.
    pub(super) fn sell_name(&mut self, id: Option<u32>) {
        let Some(id) = id else { return };
        if let Some(named) = self.record.book.iter_mut().find(|named| named.id == id) {
            (named.name, named.sold) = (names::person(names::NAMELESS), true);
        }
        let sold = self.names.nth(id);
        for person in &mut self.people {
            person.bore = person.bore.map(|name| if name == sold { names::NAMELESS } else { name });
            if person.id == id {
                person.name = names::NAMELESS;
            }
        }
        for body in &mut self.war.bodies {
            if let Who::Ours { person, name, .. } = &mut body.who
                && *person == id
            {
                *name = names::NAMELESS;
            }
        }
        self.red.forget_name(id);
        // Nor does it stand on a house any more.
        self.town.owed.retain(|name| *name != sold);
        for house in self.town.buildings.iter_mut().filter(|house| house.name == Some(sold)) {
            house.name = None;
        }
    }

    /// What somebody is called who does not have to be with us any more.
    pub(super) fn name_of(&self, id: u32) -> String {
        self.named(id).map_or_else(|| names::person(self.names.nth(id)), |named| named.name.clone())
    }

    // ------------------------------------------------------------ the sled

    /// Sits on it, looks back and lets us pull. Returns the name.
    pub(super) fn seat_on_sled(&mut self) -> String {
        let (id, name, look) = self.new_person();
        self.tales.legacy.sled = Some(Rider { id, name, look });
        names::person(name)
    }

    /// The sled comes along beside us, and at the border the old one climbs up.
    pub(super) fn pull_sled(&mut self) {
        let Some(Rider { id, name, look }) = self.tales.legacy.sled else { return };
        let goal = if self.route.last_leg() { GOAL_STOP } else { 0 };
        let left = self.route.leg.end() - goal - self.beast.x;
        let place = self.beast.x + SLED_PLACE;
        let sled = self.tales.wayside.as_mut().filter(|wayside| wayside.kind == Encounter::WrongDirection);
        let x = sled.map_or(place, |sled| {
            sled.x = place.clamp(sled.x, sled.x + SLED_RUNS);
            sled.x
        });
        if left <= SLED_LEAVES {
            self.tales.legacy.sled = None;
            let origin = Some(Encounter::WrongDirection);
            self.guests.push(Guest { origin, errand: Errand::Board, ..Guest::new(id, name, look, 0, x) });
        }
    }
}
