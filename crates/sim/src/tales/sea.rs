//! What becomes of us at the places in the Shallow Sea.

use crate::Sim;
use crate::api::{Aftermath, Loss, Place};
use crate::people::{Act, Resident};
use crate::tuning::*;

impl Sim {
    /// One of those who went down does not come back.
    pub(super) fn keeps_one(&mut self, loss: Loss) -> Option<String> {
        let below = |person: &&mut Resident| matches!(person.act, Act::Errand { .. }) && person.gone.is_none();
        let person = self.people.iter_mut().filter(below).max_by_key(|p| (p.place == Place::Ground, p.id))?;
        person.gone = Some(loss);
        Some(person.name())
    }

    /// What we have given it the sea gives back at every mark of this leg.
    pub(super) fn give_to_sea(&mut self) {
        self.lands.sea.gift += TIDE_GIFT;
    }

    /// Something very large comes up to see who was calling.
    pub(super) fn great_rises(&mut self) {
        self.roll_over(1, GREAT_WAVE);
    }

    /// Those who have seen the light wait on the next leg.
    pub(crate) fn meet_who_saw_light(&mut self) {
        if !std::mem::take(&mut self.tales.legacy.light) {
            return;
        }
        let leg = self.route.leg;
        self.route.add_camp(leg.start + leg.length / 2);
        self.tell(Aftermath::LightSeen, Vec::new());
    }

    /// Whoever has brought it carries it down.
    pub(crate) fn burn_chair(&mut self) {
        let Some(id) = self.tales.legacy.chair.take() else { return };
        let name = self.person(id).map(Resident::name);
        self.tell(Aftermath::ChairBurnt, name.into_iter().collect());
    }

    /// The lamp that nobody trims goes out at once.
    pub(super) fn put_out_light(&mut self) {
        self.lands.sea.dark = true;
    }
}
