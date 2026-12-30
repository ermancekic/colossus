//! What good neighbours do for each other. Two buildings are neighbours if they stand side by
//! side on the same boards, without a gap.

use super::*;
use crate::api::Bond;

use BuildingKind::*;

/// Any of the first kinds helps any of the others.
pub struct Bonding {
    pub bond: Bond,
    pub helpers: &'static [BuildingKind],
    pub helped: &'static [BuildingKind],
}

/// In the order of [`Bond::ALL`]. Whoever has two neighbours that help in the same way has no
/// more of it than with one.
pub static BONDS: [Bonding; Bond::ALL.len()] = [
    bond(Bond::Hoist, &[Store], &[Lift]),
    bond(Bond::Bolts, &[Store], &[Ballista]),
    bond(Bond::Fresh, &[Kitchen], &[Garden]),
    bond(Bond::Herbs, &[Lodge], &[Garden]),
    bond(Bond::Embers, &[Hearth, Kitchen], &[Kettle]),
    bond(Bond::Warm, &[Hearth, Kitchen], &[Tent, House]),
    bond(Bond::Drill, &[Drum], &[Guardhouse]),
    bond(Bond::Spotter, &[Lookout], &[Nest]),
];

const fn bond(bond: Bond, helpers: &'static [BuildingKind], helped: &'static [BuildingKind]) -> Bonding {
    Bonding { bond, helpers, helped }
}

/// Pieces more in every load that goes up beside a Storehouse.
pub const HOIST_MORE: i32 = 2;
/// Winding up a Ballista with the bolts at hand, permille of the usual speed.
pub const BOLTS_HASTE: i32 = 1_600;
/// Food more in every harvest that a cook fetches fresh from the bed.
pub const FRESH_MORE: i32 = 5;
/// Chance that keepers find a herb in a harvest, permille.
pub const HERB_CHANCE: i32 = 500;
/// Pitch beside a fire, permille of the usual speed.
pub const EMBERS_HASTE: i32 = 2_000;
/// Sleep beside a fire, permille of the usual.
pub const WARM_SLEEP: i32 = 1_500;
/// Blows of guards who are drilled by a drum, permille of the usual number.
pub const DRILL_HASTE: i32 = 1_500;
/// What is left of the misses of archers who are told where to aim, permille.
pub const SPOTTER_MISSES: i32 = 500;
