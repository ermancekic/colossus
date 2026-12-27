//! How the players cross the Shallow Sea: what is too much goes overboard, or they stand
//! before a deep until the ebb lets it pass.

use super::{Player, View};
use colossus_sim::api::{AlertCode, Command, DeepHud, Gauge, Good, Pace};

/// What becomes of the weight that no deep lets pass.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Keel {
    /// It goes overboard, what is needed least first.
    Light,
    /// It waits for the ebb.
    Patient,
    /// Whichever costs less right now.
    Judged,
    /// The sea takes it.
    Heedless,
}

#[derive(Clone, Copy)]
pub struct Tide {
    pub keel: Keel,
    /// Chance to hold on when we wade in too heavy, percent per look. 0: never.
    pub holds: usize,
    /// Stops for whoever swims.
    pub fetches: bool,
}

pub const SAILOR: Tide = Tide { keel: Keel::Judged, holds: 90, fetches: true };
pub const LIGHT: Tide = Tide { keel: Keel::Light, ..SAILOR };
pub const PATIENT: Tide = Tide { keel: Keel::Patient, ..SAILOR };
/// Reads what it says in there, and not always in time.
pub const LUBBER: Tide = Tide { keel: Keel::Heedless, holds: 45, fetches: true };
pub const HEEDLESS: Tide = Tide { keel: Keel::Heedless, holds: 0, fetches: false };

/// Ticks before a deep at which something has to happen.
const NEAR: u32 = 140;
/// Units of lead without which nobody waits, on top of what the wait costs.
const LEAD: i32 = 900;
/// So long the careful wait at most, ticks: after that it is cheaper to throw things away.
const WAITS: u32 = 260;
/// So much of a good nobody throws away gladly.
const KEEPS: [(Good, i32); 4] = [(Good::Stone, 0), (Good::Wood, 16), (Good::Food, 30), (Good::Herbs, 4)];
/// What a piece weighs, by good.
const WEIGHS: [i32; 4] = [2, 5, 1, 1];

impl View<'_> {
    pub(super) fn deep(&self) -> Option<&DeepHud> {
        let land = self.hud.land.as_ref().filter(|land| land.gauge == Gauge::Draft)?;
        land.deep.as_ref()
    }

    /// Whoever stands in a deep gets one wave after the other.
    pub(super) fn is_wading(&self) -> bool {
        self.deep().is_some_and(|deep| deep.ticks == 0)
    }

    pub(super) fn somebody_swims(&self) -> bool {
        self.hud.alerts.iter().any(|alert| alert.code == AlertCode::Swims)
    }
}

impl Player {
    pub(super) fn mind_the_deep(&mut self, view: &View, todo: &mut Vec<Command>) {
        let Some(deep) = view.deep() else {
            self.ebbs = false;
            return;
        };
        let (tide, beast) = (self.habits.tide, &view.hud.beast);
        if deep.ticks == 0 {
            self.ebbs = false;
            if deep.over > 0 && deep.waves > 0 && !beast.bracing && self.random.chance(tide.holds) {
                (self.resting, self.still) = (false, false);
                todo.push(Command::Brace { on: true });
                if beast.pace < Pace::Steady {
                    todo.push(Command::SetPace { pace: Pace::Steady });
                }
            }
            return;
        }
        if deep.over == 0 || deep.ticks > NEAR {
            self.ebbs &= deep.over > 0;
            return;
        }
        let waits = view.hud.frost.distance > self.habits.travel.flees + LEAD + 2 * deep.waits.cast_signed();
        self.ebbs = match tide.keel {
            Keel::Heedless | Keel::Light => false,
            Keel::Patient => waits,
            // A beast that is tired anyway loses nothing by it.
            Keel::Judged => waits && (deep.waits < WAITS || beast.stamina < 500),
        };
        if !self.ebbs && tide.keel != Keel::Heedless {
            self.lighten_for(view, deep, todo);
        }
    }

    /// Overboard with what is too much, as long as nobody will miss it.
    fn lighten_for(&self, view: &View, deep: &DeepHud, todo: &mut Vec<Command>) {
        let mut left = (deep.over * view.hud.load.comfort + 999) / 1_000;
        for (good, keeps) in KEEPS {
            let weighs = WEIGHS[good.index()];
            let amount = (left + weighs - 1) / weighs;
            let amount = amount.min(view.stock(good) - keeps).max(0);
            if amount > 0 {
                todo.push(Command::Discard { good, amount: amount as u16 });
                left -= amount * weighs;
            }
            if left <= 0 {
                break;
            }
        }
    }
}
