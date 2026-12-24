//! Saved games: versioned JSON around the whole state.

use crate::Sim;
use crate::rng::fnv;
use serde_json::Value;

pub const SAVE_FORMAT: &str = "colossus-save";
/// Raise it when saved state changes its shape, and teach [`upgrade`] the step.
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

fn unreadable(why: impl ToString) -> LoadError {
    LoadError::Unreadable(why.to_string())
}

/// Brings the state of an older version up to date, one version at a time:
/// `if version < 2 { … } if version < 3 { … }`.
fn upgrade(state: Value, version: u32) -> Result<Value, LoadError> {
    if version == SAVE_VERSION { Ok(state) } else { Err(unreadable(format!("unknown version {version}"))) }
}

impl Sim {
    pub fn save(&self) -> String {
        serde_json::json!({
            "format": SAVE_FORMAT,
            "version": SAVE_VERSION,
            "beastName": self.beast_name,
            "tick": self.tick,
            "hash": format!("{:016x}", self.hash()),
            "state": self,
        })
        .to_string()
    }

    pub fn load(text: &str) -> Result<Self, LoadError> {
        let mut save: Value = serde_json::from_str(text).map_err(unreadable)?;
        if save["format"] != SAVE_FORMAT {
            return Err(unreadable("not a Colossus save"));
        }
        let version = save["version"].as_u64().and_then(|version| u32::try_from(version).ok());
        let version = version.ok_or_else(|| unreadable("no version"))?;
        if version > SAVE_VERSION {
            return Err(LoadError::TooNew(version));
        }
        let state = upgrade(save["state"].take(), version)?;
        let mut sim: Sim = serde_json::from_value(state).map_err(unreadable)?;
        // A file that was edited or cut could break rules the game relies on.
        if version == SAVE_VERSION && save["hash"] != format!("{:016x}", sim.hash()) {
            return Err(unreadable("damaged"));
        }
        sim.write_frame();
        Ok(sim)
    }

    /// FNV-1a over the saved state.
    pub fn hash(&self) -> u64 {
        fnv(&serde_json::to_vec(self).unwrap_or_default())
    }
}
