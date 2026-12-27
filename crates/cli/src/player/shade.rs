//! How the players cross the Dune Sea: from shade to shade, with a rest wherever
//! nobody lies in it.

use super::{Player, View};
use colossus_sim::api::{BeastMotion, Command, FoeKind, Gauge, LandHud, MarkHud, Pace};

/// Heat from which on a rest under the ribs is worth it, and at which they walk on,
/// permille.
const TOO_HOT: i32 = 250;
const COOL: i32 = 40;
/// In the sun they only stop for a beast that would not get any further, permille.
const SPENT: i32 = 60;
/// With the frost so many ticks behind nobody stops to cool down.
const NO_TIME: u32 = 200;

impl View<'_> {
    fn heat(&self) -> Option<&LandHud> {
        self.hud.land.as_ref().filter(|land| land.gauge == Gauge::Heat && !land.over)
    }

    /// Somebody lies under the ribs we are walking through.
    fn beside_mounds(&self) -> bool {
        let taken = |mark: &MarkHud| 2 * mark.ahead.abs() < mark.width && mark.sleepers > Some(0);
        self.hud.route.marks.iter().any(taken)
    }

    /// Out in the sun a rest gives little strength and a lot of heat, and beside the
    /// mounds it wakes somebody.
    pub(super) fn bakes(&self) -> bool {
        let sun = self.heat().is_some_and(|land| land.out.is_none() && land.trend > 0);
        (sun || self.beside_mounds()) && self.hud.beast.stamina > SPENT
    }
}

impl Player {
    /// Rests under the ribs, and walks on into the light as soon as somebody has got up
    /// there. Who does not mind the beast does not mind how hot it gets.
    pub(super) fn keep_cool(&mut self, view: &View, todo: &mut Vec<Command>) {
        let Some(land) = view.heat().filter(|_| self.habits.care.calms) else { return };
        let hud = view.hud;
        let dry = view.number(FoeKind::Dry) > 0;
        if dry && land.out.is_some() && hud.beast.pace == Pace::Rest {
            (self.resting, self.still) = (false, false);
            todo.push(Command::SetPace { pace: Pace::Steady });
            return;
        }
        let stands = hud.beast.motion == BeastMotion::Resting;
        let hot = land.value > if stands { COOL } else { TOO_HOT };
        let free = !dry && !view.beside_mounds();
        self.still |= land.out.is_some() && free && hot && hud.frost.lead > NO_TIME;
    }
}
