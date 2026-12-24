//! Colossus: all rules of the game.
//!
//! The crate knows nothing about browsers, files or graphics. State is made of
//! integers only and iterates in fixed order, so the same seed and the same
//! commands give the same state on every platform.
#![forbid(unsafe_code)]
#![deny(clippy::float_arithmetic, clippy::disallowed_types)]

pub mod api;
pub mod frame;
mod sim;

pub use sim::{LoadError, SAVE_FORMAT, SAVE_VERSION, Sim};

/// Fixed simulation rate.
pub const TICKS_PER_SECOND: u32 = 10;
