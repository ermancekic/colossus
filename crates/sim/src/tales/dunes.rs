//! What the encounters in the Dune Sea do with names: somebody waves whom we have
//! buried, and somebody buys what we call each other.

use super::Wayside;
use crate::Sim;
use crate::api::{Encounter, Loss, Named, Person};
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

impl Sim {
    pub(super) fn named(&self, id: u32) -> Option<&Named> {
        self.record.book.iter().find(|named| named.id == id)
    }

    /// Whose name an encounter is about: that of the last one we have buried. The
    /// water seller takes any we do not use any more, or else a living one.
    pub(super) fn about(&self, kind: Encounter) -> Option<u32> {
        let kept = |grave: &&Grave| self.named(grave.dead).is_some_and(|named| !named.sold);
        let mut graves = self.tales.legacy.graves.iter().rev().filter(kept);
        match kind {
            Encounter::SomebodyWeKnow => graves.find(|grave| grave.stones).map(|grave| grave.dead),
            Encounter::WaterSeller => {
                graves.next().map(|grave| grave.dead).or_else(|| self.weakest().map(|person| person.id))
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

    /// From now on nobody knows it any more, not even the book.
    pub(super) fn sell_name(&mut self, id: Option<u32>) {
        if let Some(named) = self.record.book.iter_mut().find(|named| Some(named.id) == id) {
            (named.name, named.sold) = (names::person(names::NAMELESS), true);
        }
        if let Some(person) = self.who_went(id) {
            person.name = names::NAMELESS;
        }
    }
}
