//! What is over us: day and night (`day.rs`), what they are good for (`evening.rs`,
//! `light.rs`), and the weather on the road (`weather.rs`, `storm.rs`). What both
//! do to everything else is in `climate.rs`.
//!
//! The weather draws from a random stream of its own, so with and without it a
//! seed gives the same world.

mod day;
mod evening;
mod light;
mod storm;
mod weather;

use crate::Sim;
use crate::api::{DayPart, FireTale, SkyHud};
use crate::tuning::DARK;
use light::Light;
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
    /// Condition that buildings have lost in this storm.
    battered: Vec<(u32, i32)>,
    /// Nights in a row in which the beast has not slept, and ticks it has in this one.
    pub sleepless: u32,
    slept: u32,
    /// Ticks the beast has stood for the evening circle, whether everybody has sat
    /// there on this evening, and what has been told on all of them.
    stood: u32,
    sat: bool,
    told: Vec<FireTale>,
    /// A single light by the road, and ticks until one may be seen tonight.
    light: Option<Light>,
    light_in: Option<u32>,
}

impl Sky {
    /// Whoever travels on after a winter in the valley sets out at the first light, too.
    pub fn begin_anew(&mut self) {
        (self.time, self.sleepless, self.slept) = (0, 0, 0);
        (self.stood, self.sat) = (0, false);
        (self.light, self.light_in) = (None, None);
    }
}

impl Sim {
    /// Before everything else, so that all of it sees the same sky.
    pub(crate) fn phase_sky(&mut self) {
        self.turn_day();
        self.gather_weather();
        self.move_weather();
        self.gather_circle();
        self.follow_light();
    }

    pub(crate) fn sky_hud(&self) -> SkyHud {
        let (part, left) = self.part_of_day();
        SkyHud {
            part,
            left: if self.route.last_leg() { 0 } else { left },
            night: self.night(),
            sleepless: self.sky.sleepless,
            sleeps: self.sleep_missing(),
            warmth: self.warmth(),
            weather: self.weather_hud(),
            effects: self.climate().effects(),
            circle: self.circle_in(),
        }
    }

    /// Too dark to tell who comes along the road.
    pub(crate) fn is_dark(&self) -> bool {
        self.night() >= DARK
    }

    /// Whoever counts the breaths of the sleepers has no eye for the sky.
    fn sky_may_speak(&self) -> bool {
        !self.lands.ruins.awake && self.ringer_on_watch().is_none()
    }

    /// The last leg ends in the light, so there the day does not pass.
    fn light_stays(&self) -> bool {
        self.route.last_leg() && self.part_of_day().0 == DayPart::Day
    }
}
