//! The lands in numbers. What belongs to a single land stands here and nowhere
//! else: the rules ask what a land is like, never what it is called.

use crate::api::{Biome, Good, SiteKind};

pub struct LandSpec {
    /// Units, shortest and longest leg.
    pub length: (i32, i32),
    /// Extra strain for the beast, permille, lowest and highest.
    pub steep: (i32, i32),
    /// Richness 0..=3 per [`Good`], lowest and highest, and the site that yields it.
    pub richness: [(i32, i32); 4],
    pub sites: [SiteKind; 4],
    /// Units between two sites. Richness only says what they are, this how many.
    pub gap: (i32, i32),
    /// Chance that travellers camp on a leg, permille, fewest and most camps then.
    pub travellers: i32,
    pub camps: (i32, i32),
    /// What a resting beast finds to eat, permille of [`GRASS`](super::GRASS).
    pub grass: i32,
    /// May lie behind the first fork, where the town is still being built and
    /// gets wood in any case.
    pub early: bool,
}

/// In the order of [`Biome::ALL`].
pub static LANDS: [LandSpec; Biome::ALL.len()] = [
    LandSpec {
        length: (2_800, 3_900),
        steep: (0, 0),
        richness: [(2, 3), (0, 1), (2, 3), (0, 2)],
        sites: WOODLAND,
        gap: (220, 380),
        travellers: 800,
        camps: (1, 3),
        grass: 1_000,
        early: true,
    },
    // Hard, but short.
    LandSpec {
        length: (1_600, 2_250),
        steep: (200, 400),
        richness: [(0, 2), (2, 3), (1, 1), (1, 3)],
        sites: WOODLAND,
        gap: (220, 380),
        travellers: 800,
        camps: (1, 3),
        grass: 0,
        early: true,
    },
];

const WOODLAND: [SiteKind; 4] = [SiteKind::Grove, SiteKind::Rock, SiteKind::Berries, SiteKind::Herbs];

/// Where every journey begins, on a leg of this length, units.
pub const FIRST_LAND: Biome = Biome::Meadow;
pub const FIRST_LEG: (i32, i32) = (2_900, 3_500);

/// Assumed length of legs nobody has chosen yet, units: the average of all lands
/// and a little more, permille, because most take the easy ways, which are longer.
pub const LEG_GUESS: i32 = average_leg() * (1_000 + EASY_WAYS) / 1_000;
const EASY_WAYS: i32 = 81;

const fn average_leg() -> i32 {
    let (mut sum, mut land) = (0, 0);
    while land < LANDS.len() {
        let (shortest, longest) = LANDS[land].length;
        sum += shortest + longest;
        land += 1;
    }
    sum / (2 * LANDS.len() as i32)
}

impl Biome {
    pub(crate) fn spec(self) -> &'static LandSpec {
        &LANDS[self.index()]
    }
}

impl LandSpec {
    /// What it is known for: the goods it usually has plenty of, best first.
    pub fn known(&self) -> Vec<Good> {
        let usual = |good: &Good| self.richness[good.index()].0 + self.richness[good.index()].1;
        let mut goods: Vec<Good> = Good::ALL.iter().copied().filter(|good| usual(good) >= 4).collect();
        goods.sort_by_key(|good| std::cmp::Reverse(usual(good)));
        goods
    }
}
