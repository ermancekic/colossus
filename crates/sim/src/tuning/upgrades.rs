//! What buildings can be improved to: one grade for each of the kinds below.

use super::*;

/// Time one pair of hands needs for any of them.
const IMPROVE_TICKS: u32 = 300;

/// All values of the better grade, only `cost` is what comes on top of the price
/// of the first one. The place it takes stays the same.
pub static IMPROVED: [BuildingSpec; 5] = [
    // The Cabin.
    BuildingSpec { beds: 3, ..improved(BuildingKind::Tent, [14, 0, 0, 0], 14) },
    // The Longhouse.
    BuildingSpec { beds: 8, ..improved(BuildingKind::House, [16, 8, 0, 0], 20) },
    // The Windlass, see [`TACKLE`].
    BuildingSpec { slots: 4, ..improved(BuildingKind::Lift, [20, 6, 0, 0], 20) },
    // The Covered Garden: no cold stops it.
    improved(BuildingKind::Garden, [20, 0, 0, 4], 15),
    // The Braced Deck, see [`SHAKE_BRACED_DECK`].
    improved(BuildingKind::Deck, [20, 0, 0, 0], 10),
];

const fn improved(kind: BuildingKind, cost: Goods, heavier: i32) -> BuildingSpec {
    let old = &BUILDINGS[kind.index()];
    BuildingSpec { cost, weight: old.weight + heavier, build_ticks: IMPROVE_TICKS, ..*old }
}

pub fn improved_spec(kind: BuildingKind) -> Option<&'static BuildingSpec> {
    IMPROVED.iter().find(|spec| spec.kind == kind)
}

/// The rope of a lift: permille of it per tick on the way down and up, and ticks
/// between two people.
pub struct Tackle {
    pub down: i32,
    pub up: i32,
    pub gap: u32,
}

/// By grade. The Windlass takes a third off all three.
pub static TACKLE: [Tackle; 2] =
    [Tackle { down: ROPE_DOWN, up: ROPE_UP, gap: ROPE_GAP }, Tackle { down: 51, up: 38, gap: 6 }];

/// In place of [`SHAKE_DECK`] for whatever stands on Braced Decks only.
pub const SHAKE_BRACED_DECK: i32 = 1_200;
/// And its part of the sway, permille.
pub const BRACED_SWAY: i32 = 500;
/// In place of [`STIR_CREAKS`].
pub const BRACED_CREAKS: i32 = STIR_CREAKS / 2;
