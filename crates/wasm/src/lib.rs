//! Thin browser wrapper: JSON for rare things, a shared buffer for the frame.

use colossus_sim::Sim;
use colossus_sim::api::{Answer, Command, NewGame};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Game {
    sim: Sim,
}

fn json<T: serde::Serialize>(value: &T) -> String {
    serde_json::to_string(value).unwrap_or_default()
}

#[wasm_bindgen]
impl Game {
    /// `options`: JSON of `NewGame`.
    #[wasm_bindgen(constructor)]
    pub fn new(options: &str) -> Result<Game, JsError> {
        let options: NewGame = serde_json::from_str(options)?;
        Ok(Game { sim: Sim::new(&options) })
    }

    pub fn load(save: &str) -> Result<Game, JsError> {
        Sim::load(save).map(|sim| Game { sim }).map_err(|error| JsError::new(&error.to_string()))
    }

    pub fn save(&self) -> String {
        self.sim.save()
    }

    /// `command`: JSON of `Command`. Returns JSON of `Answer`.
    pub fn command(&mut self, command: &str) -> Result<String, JsError> {
        let command: Command = serde_json::from_str(command)?;
        let result = self.sim.apply(&command);
        Ok(json(&Answer { ok: result.is_ok(), reject: result.err() }))
    }

    pub fn step(&mut self, ticks: u32) {
        for _ in 0..ticks {
            self.sim.step();
        }
    }

    /// Start of the frame buffer in wasm memory. Moves whenever the game runs
    /// or memory grows, so read it again after every step.
    pub fn frame_ptr(&self) -> *const i32 {
        self.sim.frame().as_ptr()
    }

    pub fn frame_len(&self) -> usize {
        self.sim.frame().len()
    }

    /// JSON list of events since the last call, empty text if there are none.
    pub fn take_events(&mut self) -> String {
        let events = self.sim.take_events();
        if events.is_empty() { String::new() } else { json(&events) }
    }

    /// State hash as 16 hex digits.
    pub fn hash(&self) -> String {
        format!("{:016x}", self.sim.hash())
    }
}
