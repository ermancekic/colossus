//! What buildings can be improved to: one grade for each of the kinds below.

use super::*;

/// Time one pair of hands needs for any of them.
const IMPROVE_TICKS: u32 = 300;

/// All values of the better grade, only `cost` is what comes on top of the price
/// of the first one. The place it takes stays the same.
pub static IMPROVED: [BuildingSpec; 7] = [
    // The Cabin.
    BuildingSpec { beds: 3, ..improved(BuildingKind::Tent, [14, 0, 0, 0], 10) },
    // The Longhouse.
    BuildingSpec { beds: 8, ..improved(BuildingKind::House, [16, 8, 0, 0], 22) },
    // The Windlass, see [`TACKLE`].
    BuildingSpec { slots: 4, ..improved(BuildingKind::Lift, [18, 4, 0, 0], 14) },
    // The Covered Garden, see [`GLASS_GROWS`].
    improved(BuildingKind::Garden, [16, 0, 0, 2], 10),
    // The Braced Deck, see [`SHAKE_BRACED_DECK`].
    improved(BuildingKind::Deck, [14, 0, 0, 0], 6),
    // The Infirmary, see [`WARD_BEDS`]: one looks after the beast, one after whoever lies there.
    BuildingSpec { slots: 2, ..improved(BuildingKind::Lodge, [18, 0, 0, 4], 12) },
    // The Tarred Store: no wave gets in, see `lands/sea.rs`, but see [`TAR_BURNS`].
    improved(BuildingKind::Store, [18, 2, 0, 0], 12),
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

/// Tar burns so much better, permille.
pub const TAR_BURNS: i32 = 2_000;

/// Under glass no cold stops a garden, and it grows so much faster, permille.
pub const GLASS_GROWS: i32 = 1_500;

/// In place of [`SHAKE_DECK`] for whatever stands on Braced Decks only.
pub const SHAKE_BRACED_DECK: i32 = 1_200;
/// What is left there of any other harm, and of the sway, permille.
pub const BRACED_HARM: i32 = 600;
pub const BRACED_SWAY: i32 = 500;
/// In place of [`STIR_CREAKS`].
pub const BRACED_CREAKS: i32 = STIR_CREAKS / 2;
