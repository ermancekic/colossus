//! How the players cross the Sporewood: with clean roofs, or as happy as they can hold.

use super::{Player, View};
use colossus_sim::api::{BuildingKind, Command, Gauge, LandHud, Pace};

/// What becomes of the caps on the roofs.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Roofs {
    /// Cut, and by hand where nobody goes in time.
    Clean,
    /// Left to grow where somebody sleeps, as long as there are arms enough for the edge.
    Happy,
    /// Nobody looks up.
    Whatever,
}

#[derive(Clone, Copy)]
pub struct Wood {
    pub roofs: Roofs,
    /// Chance to hold on when the edge calls, percent per look. 0: never.
    pub holds: usize,
    /// Does not rest below the hats, where the roofs sprout twice as fast.
    pub walks: bool,
}

pub const TIDY: Wood = Wood { roofs: Roofs::Clean, holds: 90, walks: true };
pub const HAPPY: Wood = Wood { roofs: Roofs::Happy, ..TIDY };
/// Reads what it says at the edge, and not always in time.
pub const DAZED: Wood = Wood { roofs: Roofs::Whatever, holds: 45, walks: false };
pub const DREAMY: Wood = Wood { roofs: Roofs::Whatever, holds: 0, walks: false };

/// Ticks before a cap bursts at which it is clicked if nobody goes there.
const CLICKED: u32 = 150;
/// Arms that stay free, whatever comes.
const SPARE_ARMS: i32 = 2;
/// Strength below which one rests also below the hats, permille.
const SPENT: i32 = 120;

impl View<'_> {
    pub(super) fn wood(&self) -> Option<&LandHud> {
        self.hud.land.as_ref().filter(|land| land.gauge == Gauge::Bloom && !land.over)
    }

    /// Nobody stands still here who does not have to, and at its edge nobody at all.
    pub(super) fn sprouts(&self) -> bool {
        self.wood().is_some() && self.hud.beast.stamina > SPENT
    }

    /// The edge calls somebody, or is about to.
    pub(super) fn is_called(&self) -> bool {
        self.wood().is_some_and(|land| land.edge.as_ref().is_some_and(|edge| edge.calls_in < 100))
    }
}

impl Player {
    pub(super) fn walks_through(&self, view: &View) -> bool {
        self.habits.wood.walks && view.sprouts() || self.habits.wood.holds > 0 && view.is_called()
    }

    pub(super) fn mind_the_wood(&mut self, view: &View, todo: &mut Vec<Command>) {
        let Some(land) = view.wood() else { return };
        let wood = self.habits.wood;
        let calls = land.edge.as_ref().is_some_and(|edge| edge.calls_in == 0);
        if calls && !view.hud.beast.bracing && self.random.chance(wood.holds) {
            (self.resting, self.still) = (false, false);
            todo.push(Command::Brace { on: true });
            if view.hud.beast.pace != Pace::Steady {
                todo.push(Command::SetPace { pace: Pace::Steady });
            }
        }
        if wood.roofs == Roofs::Whatever || calls {
            return;
        }
        if wood.roofs == Roofs::Happy {
            self.plant(view, land, todo);
        }
        let caps = land.caps.as_ref();
        if let Some(caps) = caps.filter(|caps| caps.bursts_in.is_some_and(|ticks| ticks <= CLICKED)) {
            todo.extend(caps.next.map(|building| Command::Trim { building }));
        }
    }

    /// Lets it grow over the beds of as many as the others can hold at the edge.
    fn plant(&self, view: &View, land: &LandHud, todo: &mut Vec<Command>) {
        // Everybody who blooms is one arm less, too.
        let mut room = (land.limit - land.value) / 2 - SPARE_ARMS;
        for house in view.town() {
            let Some(cap) = &house.cap else { continue };
            let Some(grows) = cap.grows else { continue };
            let sleepers = house.sleepers.len() as i32;
            let wanted = matches!(house.kind, BuildingKind::Tent | BuildingKind::House) && sleepers <= room;
            room -= if wanted { sleepers } else { 0 };
            if wanted != grows {
                todo.push(Command::LetGrow { building: house.id, on: wanted });
            }
        }
    }
}
