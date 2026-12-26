//! What is over us: day and night (`day.rs`) and the weather on the road
//! (`weather.rs`). What both do to everything else is in `climate.rs`.
//!
//! The weather draws from a random stream of its own, so with and without it a
//! seed gives the same world.

mod day;
mod weather;

use crate::Sim;
use crate::api::{DayPart, SkyHud};
use serde::{Deserialize, Serialize};
pub use weather::Front;

/// It starts at the first light of the first morning, with nothing on the road.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Sky {
    /// Ticks since the beginning of the morning, less than [`DAY_TICKS`](crate::tuning::DAY_TICKS).
    pub time: u32,
    /// The weather ahead of us or over us.
    pub front: Option<Front>,
    /// The latest leg over which some could have gathered.
    looked_at: u32,
}

impl Sim {
    /// Before everything else, so that all of it sees the same sky.
    pub(crate) fn phase_sky(&mut self) {
        self.turn_day();
        self.gather_weather();
        self.move_weather();
    }

    pub(crate) fn sky_hud(&self) -> SkyHud {
        let (part, left) = day::part_of(self.sky.time);
        SkyHud {
            part,
            left: if self.route.last_leg() { 0 } else { left },
            night: self.night(),
            warmth: self.warmth(),
            weather: self.weather_hud(),
            effects: self.climate().effects(),
            circle: None,
        }
    }

    /// Between the coldest and the hottest air there is, permille, without the
    /// frost. No land makes any difference yet.
    pub(crate) fn warmth(&self) -> i32 {
        0
    }

    /// The last leg ends in the light, so there the day does not pass.
    fn light_stays(&self) -> bool {
        self.route.last_leg() && day::part_of(self.sky.time).0 == DayPart::Day
    }
}
