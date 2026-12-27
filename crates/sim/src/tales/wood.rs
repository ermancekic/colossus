//! What becomes of us at the places in the Sporewood.

use crate::Sim;
use crate::api::{Aftermath, BloomSource, Ending, Event, Gift, GiftHud, Reject};
use crate::names;
use crate::people::{Act, Resident};
use crate::tuning::*;

impl Resident {
    /// Up here, or down there for all of us.
    fn is_with_us(&self) -> bool {
        self.gone.is_none() && (self.on_back() || matches!(self.act, Act::Errand { .. }))
    }

    /// Ill or wounded, and here.
    fn needs_nurse(&self) -> bool {
        let hurt = self.coughs() || self.life < LIMPS_BELOW;
        hurt && self.on_back() && !self.blooms() && self.gone.is_none()
    }
}

impl Sim {
    /// See [`GiftHud::count`].
    pub(super) fn count_gift(&self, ending: Ending, gift: GiftHud) -> GiftHud {
        let hurt = self.people.iter().filter(|person| person.needs_nurse()).count() as u32;
        let count = match (ending, gift.gift) {
            (Ending::TableSat, Gift::Bloom) => TABLE_BLOOMS.min(self.can_be_happy().len()) as u32,
            (Ending::BedsTreated, _) => hurt,
            _ => 0,
        };
        GiftHud { count, ..gift }
    }

    fn can_be_happy(&self) -> Vec<u32> {
        let may = |person: &&Resident| person.is_with_us() && !person.blooms();
        self.people.iter().filter(may).map(|person| person.id).collect()
    }

    pub(super) fn may_be_nursed(&self) -> Result<(), Reject> {
        if self.people.iter().any(Resident::needs_nurse) { Ok(()) } else { Err(Reject::NobodyHurt) }
    }

    /// Everybody has two helpings. Some sit there for a little longer than the others, first
    /// of all whoever we have seen there.
    pub(super) fn sit_at_table(&mut self) {
        for person in self.people.iter_mut().filter(|person| person.is_with_us()) {
            (person.fed, person.cooked) = (FULL, true);
        }
        let (sat, mut others): (Vec<u32>, Vec<u32>) =
            self.can_be_happy().into_iter().partition(|id| self.person(*id).is_some_and(|person| !person.on_back()));
        let mut happy: Vec<u32> = sat.into_iter().take(TABLE_BLOOMS).collect();
        while happy.len() < TABLE_BLOOMS && !others.is_empty() {
            happy.push(others.swap_remove(self.rng.below(others.len() as u32) as usize));
        }
        for id in happy {
            self.tell_of_bloom(id, BloomSource::Table);
        }
    }

    /// They are well again, all of them, and want for nothing.
    pub(super) fn nurse_all(&mut self) {
        let ids: Vec<u32> = self.people.iter().filter(|person| person.needs_nurse()).map(|person| person.id).collect();
        for id in ids {
            if let Some(person) = self.people.iter_mut().find(|person| person.id == id) {
                (person.life, person.ill) = (FULL, None);
                person.immune = person.immune.max(self.route.index + IMMUNE_LEGS);
            }
            self.tell_of_bloom(id, BloomSource::Nurse);
        }
    }

    fn tell_of_bloom(&mut self, id: u32, source: BloomSource) {
        let Some(name) = self.make_bloom(id, source) else { return };
        let x = self.person(id).map_or(0, |person| person.x);
        self.events.push(Event::Blooms { resident: id, name, source, x });
    }

    pub(super) fn feed_beast_on_caps(&mut self, dreams: bool) {
        self.beast.satiety = (self.beast.satiety + CAPS_FEED).min(FULL);
        if dreams {
            self.lands.fungal.dream = DREAM_TICKS;
            self.beast.bracing = false;
            self.events.push(Event::BeastDreams { ticks: DREAM_TICKS });
        }
    }

    /// Whoever has just climbed up for the first time, if somebody has laid a card for
    /// them.
    pub(crate) fn is_called_ida(&mut self) {
        if !std::mem::take(&mut self.lands.fungal.ida) {
            return;
        }
        let Some(person) = self.people.last_mut() else { return };
        person.name = names::IDA;
        let (id, name) = (person.id, person.name());
        if let Some(entry) = self.record.book.iter_mut().find(|entry| entry.id == id) {
            entry.name.clone_from(&name);
        }
        self.events.push(Event::Aftermath { what: Aftermath::IdaComes, names: vec![name], frost: 0 });
    }
}
