//! Stand-in: a beast that just walks. Replaced by the real simulation.

use crate::api::*;
use crate::frame::*;
use serde::{Deserialize, Serialize};

pub const SAVE_FORMAT: &str = "colossus-save";
pub const SAVE_VERSION: u32 = 1;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LoadError {
    /// Not a Colossus save, or damaged.
    Unreadable(String),
    /// Written by a newer version of the game.
    TooNew(u32),
}

impl std::fmt::Display for LoadError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            LoadError::Unreadable(why) => write!(f, "unreadable: {why}"),
            LoadError::TooNew(version) => write!(f, "too_new: {version}"),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Sim {
    tick: u32,
    beast_x: i32,
    pace: Pace,
    name: String,
    #[serde(skip)]
    events: Vec<Event>,
    #[serde(skip)]
    frame: Vec<i32>,
}

impl Sim {
    pub fn new(options: &NewGame) -> Self {
        let mut sim = Sim {
            tick: 0,
            beast_x: 0,
            pace: Pace::Steady,
            name: options.beast_name.clone(),
            events: Vec::new(),
            frame: Vec::new(),
        };
        sim.write_frame();
        sim
    }

    /// Applies a command between two ticks.
    pub fn apply(&mut self, command: &Command) -> Result<(), Reject> {
        match command {
            Command::SetPace { pace } if *pace != self.pace => {
                self.pace = *pace;
                self.events.push(Event::PaceChanged { pace: *pace });
                Ok(())
            }
            _ => Err(Reject::NoEffect),
        }
    }

    /// Advances one tick of 100 ms.
    pub fn step(&mut self) {
        self.tick += 1;
        self.beast_x += [0, 1200, 2000, 3200][self.pace.index()];
        self.write_frame();
    }

    pub fn tick(&self) -> u32 {
        self.tick
    }

    pub fn outcome(&self) -> Option<&Outcome> {
        None
    }

    pub fn take_events(&mut self) -> Vec<Event> {
        std::mem::take(&mut self.events)
    }

    /// See [`crate::frame`].
    pub fn frame(&self) -> &[i32] {
        &self.frame
    }

    pub fn save(&self) -> String {
        serde_json::json!({ "format": SAVE_FORMAT, "version": SAVE_VERSION, "beastName": self.name, "tick": self.tick, "state": self }).to_string()
    }

    pub fn load(text: &str) -> Result<Self, LoadError> {
        let value: serde_json::Value = serde_json::from_str(text).map_err(|e| LoadError::Unreadable(e.to_string()))?;
        let mut sim: Sim =
            serde_json::from_value(value["state"].clone()).map_err(|e| LoadError::Unreadable(e.to_string()))?;
        sim.write_frame();
        Ok(sim)
    }

    /// FNV-1a over the saved state.
    pub fn hash(&self) -> u64 {
        let text = serde_json::to_vec(self).unwrap_or_default();
        text.iter()
            .fold(0xcbf2_9ce4_8422_2325, |hash, byte| (hash ^ u64::from(*byte)).wrapping_mul(0x0000_0100_0000_01b3))
    }

    fn write_frame(&mut self) {
        self.frame.clear();
        self.frame.resize(Head::STRIDE, 0);
        self.frame[Head::Version as usize] = FRAME_VERSION;
        self.frame[Head::Tick as usize] = self.tick.cast_signed();
        self.frame[Head::Len as usize] = Head::STRIDE as i32;
        self.frame[Head::BeastX as usize] = self.beast_x;
        self.frame[Head::Pace as usize] = self.pace.index() as i32;
    }
}
