//! Day, night and weather in numbers. What they change stands in two tables, as
//! permille more or less than usual; the rules read it through `climate.rs`.

use crate::api::{DayPart, SkyPower, Weather};

/// Ticks of each part of the day, in the order of [`DayPart::ALL`]. Whoever works
/// all day is tired after about as long as this.
pub const DAY: [u32; DayPart::ALL.len()] = [300, 1_800, 300, 900];
pub const DAY_TICKS: u32 = DAY[0] + DAY[1] + DAY[2] + DAY[3];
/// The night falls in the last ticks of the evening and lifts in its own last
/// ones, so that every morning, and with it every journey, begins in the light.
pub const NIGHT_FALLS: u32 = 200;
pub const NIGHT_LIFTS: u32 = 200;
/// On the last leg it is day again by this part of the way, permille.
pub const LIGHT_BY: i32 = 600;

/// More or less than usual, permille.
pub type Changes = &'static [(SkyPower, i32)];
/// What the night changes when it is quite dark, and each weather in the middle of it.
pub static NIGHT: Changes = &[];
pub static WEATHERS: [Changes; Weather::ALL.len()] = [&[], &[], &[], &[]];
/// What each of them adds to or takes from the mood of the beast, permille.
pub const MOOD_WEATHER: [i32; Weather::ALL.len()] = [0, 0, 0, 0];

/// How long a stretch of weather is, over which part of it at both ends it grows
/// and fades, and how fast it comes down the road towards us per tick.
/// Where there is too little room it is shorter, but nothing below the second is
/// worth a word.
pub const FRONT_LENGTH: i32 = 1_200_000;
pub const FRONT_LEAST: i32 = 400_000;
pub const FRONT_EDGE: i32 = 150_000;
pub const FRONT_DRIFTS: i32 = 800;
/// Where on a leg it begins when the way there is chosen, permille of its length.
pub const FRONT_FROM: (i32, i32) = (350, 600);
/// It can be seen on the road from so far away, and never shows up any closer than
/// the second.
pub const FRONT_SEEN: i32 = 1_800_000;
pub const FRONT_WARNS: i32 = 800_000;
/// Which weather comes in gusts, and how many ticks lie between two of them.
pub const GUSTY: Weather = Weather::Storm;
pub const GUST_EVERY: u32 = 90;
/// The wind that comes with it, permille. It blows from where it comes.
pub const WIND: [i32; Weather::ALL.len()] = [-350, -1_000, 0, -900];
