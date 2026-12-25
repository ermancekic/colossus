//! How the players go through a land that listens: quietly, or so loud that in the
//! end nobody is left to wake.

use super::{Player, View};
use colossus_sim::api::{BeastMotion, BuildingKind, Command, Gauge, LandHud, MarkHud, MarkState};

/// Whoever sleeps beside the road must not hear more than this, permille, once they
/// are so many units ahead.
const SLEEPER_HEARS: i32 = 340;
const SLEEPER_NEAR: i32 = 640;
/// Noise of a town on its way, permille a second, as a rule of thumb, and units it
/// walks in one. That tells whether the last stretch can be done in one go.
const WALKS_LOUD: i32 = 26;
const WALKS: i32 = 20;
/// With the frost so many ticks behind nobody stops to listen any more.
const NO_TIME: u32 = 200;

impl View<'_> {
    /// What those who sleep here have heard of us, as long as there are any.
    pub(super) fn listeners(&self) -> Option<&LandHud> {
        self.hud.land.as_ref().filter(|land| land.gauge == Gauge::Stir && !land.over)
    }
}

impl Player {
    /// Somebody listens, and this player wants it to stay that way.
    pub(super) fn sneaks(&self, view: &View) -> bool {
        self.habits.stealth.is_some() && view.listeners().is_some()
    }

    /// Walks, stands and listens, and walks on.
    pub(super) fn keep_quiet(&mut self, view: &View, todo: &mut Vec<Command>) {
        self.still = false;
        let Some((land, stealth)) = view.listeners().zip(self.habits.stealth) else {
            if std::mem::take(&mut self.muted) {
                todo.extend(drummers(view, 1));
            }
            return;
        };
        let hud = view.hud;
        let sleeps = |mark: &MarkHud| mark.state == MarkState::Idle && (0..SLEEPER_NEAR).contains(&mark.ahead);
        let sleeper = hud.route.marks.iter().any(sleeps);
        let stops = if sleeper { stealth.stops.min(SLEEPER_HEARS) } else { stealth.stops };
        let nearly_out = !sleeper && land.value + hud.route.leg_left / WALKS * WALKS_LOUD < 950;
        let stands = matches!(hud.beast.motion, BeastMotion::Resting);
        let loud = land.value >= if stands { stealth.goes_on } else { stops };
        self.still = hud.frost.lead > NO_TIME && (land.awake || loud && !nearly_out);
        if self.still && stands && !hud.beast.bracing && (stealth.holds || land.awake) {
            todo.push(Command::Brace { on: true });
        }
        if stealth.mutes && !self.muted {
            self.muted = true;
            todo.extend(drummers(view, 0));
        }
    }
}

/// Sends the drummers to their post or away from it.
fn drummers(view: &View, count: u8) -> Option<Command> {
    let drum = view.town().iter().find(|building| building.kind == BuildingKind::Drum && building.progress == 1_000)?;
    (drum.workers.len() != usize::from(count)).then_some(Command::SetWorkers { building: drum.id, count })
}
