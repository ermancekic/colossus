//! What night and weather do to everything else. The rules ask here how hard a
//! step is or how far one sees, and never why: whatever else changes that, like
//! the heat of a land, joins in `Sim::climate`, and no rule has to know of it.

use crate::Sim;
use crate::api::{SkyEffect, SkyPower};
use crate::beast::share;
use crate::tuning::*;

/// Permille of what is usual, for each [`SkyPower`].
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Climate([i32; SkyPower::ALL.len()]);

impl Climate {
    pub(crate) const USUAL: Climate = Climate([1_000; SkyPower::ALL.len()]);

    /// The same with these changes on top, at this strength, permille.
    pub(crate) fn with(mut self, changes: Changes, strength: i32) -> Self {
        for (what, amount) in changes {
            let value = &mut self.0[what.index()];
            *value = share(*value, 1_000 + share(*amount, strength));
        }
        self
    }

    /// What is left of a number, or becomes of it.
    pub fn of(&self, what: SkyPower, usual: i32) -> i32 {
        share(usual, self.0[what.index()])
    }

    /// Whatever is not as usual.
    pub fn effects(&self) -> Vec<SkyEffect> {
        let all =
            SkyPower::ALL.iter().zip(self.0).map(|(what, value)| SkyEffect { what: *what, amount: value - 1_000 });
        all.filter(|effect| effect.amount != 0).collect()
    }
}

impl Sim {
    pub(crate) fn climate(&self) -> Climate {
        self.climate_in(0)
    }

    /// The same after so many ticks from now, as far as day and night, sun and shade can
    /// be foreseen, for a beast that stays where it is.
    pub(crate) fn climate_in(&self, ticks: u32) -> Climate {
        let night = self.night_in(ticks);
        let dark = if self.flames_shine() { 0 } else { night };
        let climate = Climate::USUAL.with(NIGHT, night).with(DARKNESS, dark);
        let climate = climate.with(SLEEPLESS, self.sky.sleepless.cast_signed() * 1_000);
        let climate = match self.weather() {
            Some(front) => climate.with(WEATHERS[front.kind.index()], self.weather_power()),
            None => climate,
        };
        self.afloat(self.under_hats(self.swelter(climate, ticks)))
    }

    /// Whatever burns gives everybody light to aim by.
    fn flames_shine(&self) -> bool {
        self.road_fire.left > 0 || self.town.buildings.iter().any(|building| building.fire > 0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn changes_add_up_as_far_as_they_are_felt() {
        let night: Changes = &[(SkyPower::Sight, -300), (SkyPower::Recovery, 250)];
        let rain: Changes = &[(SkyPower::Sight, -500), (SkyPower::Fire, -1_500)];
        assert_eq!(Climate::USUAL.with(night, 0).with(rain, 0), Climate::USUAL);
        assert!(Climate::USUAL.effects().is_empty());

        let dusk = Climate::USUAL.with(night, 500);
        assert_eq!(dusk.of(SkyPower::Sight, 900_000), 765_000);
        assert_eq!(dusk.of(SkyPower::Rope, ROPE_UP), ROPE_UP, "nothing changes it");

        let wet = Climate::USUAL.with(night, 1_000).with(rain, 1_000);
        assert_eq!(wet.of(SkyPower::Sight, 900_000), 315_000);
        assert_eq!(wet.of(SkyPower::Fire, FIRE_GROWS), -FIRE_GROWS / 2, "what grew goes back");
        let sight = SkyEffect { what: SkyPower::Sight, amount: -650 };
        assert_eq!(wet.effects().first(), Some(&sight));
    }
}
