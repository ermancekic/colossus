//! Saved games: versioned JSON around the whole state.

use crate::Sim;
use crate::api::{Downfall, Encounter};
use crate::hounds::Hounds;
use crate::names;
use crate::red::Red;
use crate::rng::fnv;
use crate::sim::Start;
use crate::sky::Sky;
use crate::tales::Tales;
use crate::town::Balance;
use crate::tuning::{BURN_GAIN, FULL, HOUND_PAUSE, LEGS, TALE_GAP, WYRM_LEGS};
use crate::war::War;
use serde_json::{Value, json};

pub const SAVE_FORMAT: &str = "colossus-save";
/// Raise it when saved state changes its shape, and teach [`upgrade`] the step.
/// Even a field with a default counts: the hash covers all of them, so without a
/// new version every save from before would seem to be damaged. Only a field that
/// is left out while it is empty needs none.
pub const SAVE_VERSION: u32 = 17;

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

impl std::error::Error for LoadError {}

fn unreadable(why: impl ToString) -> LoadError {
    LoadError::Unreadable(why.to_string())
}

/// Brings the state of an older version up to date, one version at a time:
/// `if version < 2 { … } if version < 3 { … }`.
fn upgrade(mut state: Value, version: u32) -> Result<Value, LoadError> {
    if version == 0 {
        return Err(unreadable("unknown version 0"));
    }
    if !state.is_object() {
        return Err(unreadable("no state"));
    }
    if version < 2 {
        // The Red Way and the hounds.
        state["red"] = json!(Red::default());
        state["hounds"] = json!(Hounds::new(HOUND_PAUSE.0.cast_unsigned()));
        fill(state.get_mut("record"), RECORD_2);
        if let Some(outcome) = state.get_mut("outcome").filter(|outcome| outcome.is_object()) {
            fill(Some(outcome), &["stage"]);
            fill(outcome.get_mut("record"), RECORD_2);
        }
        for person in state.get_mut("people").and_then(Value::as_array_mut).into_iter().flatten() {
            fill(Some(person), &["spared"]);
        }
    }
    if version < 3 {
        // War, wounds, fire and the Book of Names. Nobody attacks before the next leg.
        let route = &state["route"];
        let leg = route["index"].as_u64().unwrap_or(0) as u32;
        let first = (route["legs"].as_u64().unwrap_or(0) as u32).saturating_sub(LEGS);
        let mut war = War::new(first + WYRM_LEGS.1.cast_unsigned());
        war.planned_for = leg;
        state["war"] = json!(war);
        let mut book = Vec::new();
        for person in list(&mut state, "people") {
            person["life"] = json!(FULL);
            person["friend"] = Value::Null;
            fill(Some(person), &["mourns"]);
            book.push(json!({
                "id": person["id"],
                "name": names::person(person["name"].as_u64().unwrap_or(0) as u32),
                "look": person["look"],
                "trade": null,
                "joined": 0,
                "fate": null,
                "leg": leg,
            }));
        }
        for building in state.get_mut("town").map(|town| list(town, "buildings")).into_iter().flatten() {
            fill(Some(building), &["fire"]);
        }
        for path in ["/record", "/outcome/record"] {
            if let Some(record) = state.pointer_mut(path).filter(|record| record.is_object()) {
                fill(Some(record), &["raids", "foes_slain", "buried"]);
                record["book"] = json!(book);
            }
        }
    }
    if version < 4 {
        // Encounters. The first one stands a good way ahead.
        let beast_x = state["beast"]["x"].as_i64().unwrap_or(0) as i32;
        state["tales"] = json!(Tales::new(beast_x + TALE_GAP.0, &[]));
        for path in ["/record", "/outcome/record"] {
            if let Some(record) = state.pointer_mut(path).filter(|record| record.is_object()) {
                record["tales"] = json!([]);
            }
        }
    }
    if version < 6 {
        // Roads differ in more than their land, every journey gets its points, and
        // the book tells what somebody has done. All of this came bit by bit while
        // saves were already of version 5, so only what is missing is added.
        fill(state.get_mut("route"), &["gain"]);
        fill(state.get_mut("tales"), &["known"]);
        for path in ["/route/leg", "/route/next", "/route/options/0", "/route/options/1"] {
            if let Some(leg) = state.pointer_mut(path).filter(|leg| leg.is_object()) {
                let steep = if leg["biome"] == "highland" { 300 } else { 0 };
                add(leg, "steep", json!(steep));
                add(leg, "danger", json!(1_000));
            }
        }
        add(&mut state, "crowd", json!(Balance::default()));
        fill(state.get_mut("beast"), &["since_fed", "since_pet"]);
        if let Some(beast) = state.get_mut("beast") {
            add(beast, "harms", json!(vec![0; Downfall::ALL.len()]));
        }
        let route = &state["route"];
        let begun = (route["legs"].as_u64().unwrap_or(0) as u32).saturating_sub(LEGS);
        add(&mut state, "start", json!(Start { leg: begun, ..Start::default() }));
        for path in ["/record", "/outcome/record"] {
            if let Some(record) = state.pointer_mut(path).filter(|record| record.is_object()) {
                fill(Some(record), &["wyrms", "decided"]);
                for name in list(record, "book") {
                    fill(Some(name), &["brought", "built"]);
                }
            }
        }
        if let Some(outcome) = state.get_mut("outcome").filter(|outcome| outcome.is_object()) {
            add(outcome, "cause", Value::Null);
            add(outcome, "tally", json!([]));
        }
    }
    if version < 8
        && let Some(harms) = state.pointer_mut("/beast/harms").and_then(Value::as_array_mut)
    {
        // Hounds are a cause of their own.
        harms.resize(Downfall::ALL.len(), json!(0));
    }
    if version < 10 {
        // What has been met and what is known were bits, one for each of the
        // encounters there were.
        for path in ["/tales/met", "/tales/known"] {
            let Some(kinds) = state.pointer_mut(path) else { continue };
            if let Some(bits) = kinds.as_u64() {
                let all = Encounter::ALL.iter().take(ENCOUNTERS_9);
                *kinds = json!(all.filter(|kind| bits >> kind.index() & 1 == 1).collect::<Vec<&Encounter>>());
            }
        }
    }
    if version < 11 {
        // Lands with rules of their own. What lies behind us was never written down.
        let leg = state["route"]["index"].clone();
        add(&mut state, "lands", json!({ "leg": leg, "told": leg }));
    }
    if version < 12 {
        // Day and night, which begin in the morning, and the weather. A fire on the
        // road drove the frost back as far every time.
        add(&mut state, "sky", json!(Sky::default()));
        if let Some(fire) = state.get_mut("road_fire") {
            add(fire, "gain", json!(BURN_GAIN));
        }
    }
    if version < 13
        && let Some(town) = state.get_mut("town")
    {
        // Better grades of buildings, and whose names they bear. For the dead see
        // `remember_the_dead`.
        add(town, "owed", json!([]));
        for building in list(town, "buildings") {
            fill(Some(building), &["grade"]);
            add(building, "improving", json!(false));
            add(building, "name", Value::Null);
            add(building, "hands", json!([]));
        }
    }
    // Versions 5 to 9 also have new parts of the war, wishes that take their time,
    // fire on the road and attacks in two waves, version 14 the fever, version 15 the
    // Dune Sea, version 16 the Sporewood, and version 17 the Shallow Sea. They begin at
    // nothing: see the defaults of the fields.
    Ok(state)
}

fn list<'a>(object: &'a mut Value, name: &str) -> impl Iterator<Item = &'a mut Value> {
    object.get_mut(name).and_then(Value::as_array_mut).into_iter().flatten()
}

/// Counts that version 2 added to the record.
const RECORD_2: &[&str] = &["bled", "goaded", "offered", "devoured", "torn", "hounds_crushed", "reddest"];

/// How many encounters there were up to version 9.
const ENCOUNTERS_9: usize = 16;

/// Adds a field unless it is there already.
fn add(object: &mut Value, field: &str, value: Value) {
    if let Some(object) = object.as_object_mut() {
        object.entry(field).or_insert(value);
    }
}

/// Adds fields that start at zero.
fn fill(object: Option<&mut Value>, fields: &[&str]) {
    if let Some(object) = object {
        for field in fields {
            add(object, field, json!(0));
        }
    }
}

impl Sim {
    pub fn save(&self) -> String {
        json!({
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
        if version < 6 {
            sim.crowd = sim.crowd_now();
        }
        if version < 13 {
            sim.remember_the_dead();
        }
        sim.close_posts();
        sim.write_frame();
        Ok(sim)
    }

    /// FNV-1a over the saved state.
    pub fn hash(&self) -> u64 {
        fnv(&serde_json::to_vec(self).unwrap_or_default())
    }
}
