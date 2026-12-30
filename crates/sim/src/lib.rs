//! Colossus: all rules of the game.
//!
//! The crate knows nothing about browsers, files or graphics. State is made of
//! integers only and iterates in fixed order, so the same seed and the same
//! commands give the same state on every platform.
#![forbid(unsafe_code)]
#![deny(clippy::float_arithmetic, clippy::disallowed_types)]

pub mod api;
mod battle;
mod beast;
mod blows;
mod bonds;
mod climate;
mod defense;
mod fire;
mod foes;
pub mod frame;
mod graves;
mod guests;
mod guide;
mod harvest;
mod hounds;
mod hud;
mod illness;
mod lands;
mod leisure;
mod movement;
mod names;
mod people;
mod picture;
mod raids;
mod red;
mod rng;
mod road_fire;
mod route;
mod save;
mod shake;
mod sim;
mod sky;
mod stores;
mod tales;
mod town;
mod tuning;
mod upgrades;
mod war;
mod work;
mod wounds;
mod wyrm;

#[cfg(test)]
mod tests;

/// The test players use the public name of the crate, inside as well.
#[cfg(test)]
extern crate self as colossus_sim;
#[cfg(test)]
#[path = "../tests/pilot/mod.rs"]
mod pilot;

pub use save::{LoadError, SAVE_FORMAT, SAVE_VERSION};
pub use sim::Sim;

/// Fixed simulation rate.
pub const TICKS_PER_SECOND: u32 = 10;
