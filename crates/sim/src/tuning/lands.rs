//! The lands in numbers. What belongs to a single land stands here and nowhere
//! else: the rules ask what a land is like, never what it is called.

use crate::api::{Biome, FoeKind, Gauge, Good, MarkKind, SiteKind, Weather};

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
    /// The number it has of its own. What drives it is in `lands/`.
    pub gauge: Option<Gauge>,
    /// Places that are no sites: what, where on the leg, permille of its length,
    /// and from which leg on, counting from 0.
    pub marks: &'static [(MarkKind, (i32, i32), u32)],
    /// The pack runs after us in there, too.
    pub hounds: bool,
    pub raiders: Raiders,
    /// Which weather gathers over it, permille of its legs. The rest stays clear.
    pub weathers: &'static [(Weather, i32)],
    /// The frost goes around it, and loses so much way when we go in, milli-units.
    pub delay: i32,
    /// Water as far as one can see: we row instead of walking, whoever falls swims, the
    /// beast floats a little, and salt washes the red off.
    pub water: bool,
    /// Chance that a lone light at night, where nobody camps, is a tree full of
    /// fireflies, permille. Otherwise it is nothing.
    pub fireflies: i32,
}

/// Who attacks in a land.
pub struct Raiders {
    /// Part of the danger of a leg that looks for us and announces itself, permille.
    /// The rest lies there until something wakes it.
    pub roaming: i32,
    /// Who may lead them, how often compared with the others, and from which leg
    /// on, counting from 0. Before the gate only the big ones do, or always the same.
    pub leaders: &'static [(FoeKind, i32, u32)],
    pub gate: Option<FoeKind>,
    /// Their company: who goes for the town, who shoots, and the chance that the
    /// next one bought is one who shoots, permille.
    pub band: (FoeKind, FoeKind, i32),
    /// What is bought after that, once the band is as large as it gets. Nobody
    /// who lives by the road: only for a leader a place is chosen.
    pub reserve: &'static [FoeKind],
    /// Chance that they wait on the road ahead, permille.
    pub ahead: i32,
}

/// The Marrow Clan roams wherever nothing older lives.
const CLAN: Raiders = Raiders {
    roaming: 1_000,
    leaders: &[(FoeKind::Reaver, 10, 1), (FoeKind::Crow, 7, 1), (FoeKind::Butcher, 8, 3), (FoeKind::Cart, 9, 4)],
    gate: None,
    band: (FoeKind::Reaver, FoeKind::Archer, 380),
    reserve: &[FoeKind::Cart, FoeKind::Butcher, FoeKind::Butcher],
    ahead: 350,
};

/// In the order of [`Biome::ALL`].
pub static LANDS: [LandSpec; Biome::ALL.len()] = [
    // The Meadowlands.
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
        gauge: None,
        marks: &[],
        hounds: true,
        raiders: CLAN,
        weathers: &[(Weather::Rain, 350), (Weather::Storm, 250)],
        delay: 0,
        water: false,
        fireflies: 700,
    },
    // The High Fells: hard, but short.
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
        gauge: None,
        marks: &[],
        hounds: true,
        raiders: Raiders {
            leaders: &[
                (FoeKind::Reaver, 10, 1),
                (FoeKind::Crow, 7, 1),
                (FoeKind::Troll, 14, 2),
                (FoeKind::Butcher, 8, 3),
                (FoeKind::Cart, 9, 4),
            ],
            ..CLAN
        },
        weathers: &[(Weather::Rain, 200), (Weather::Storm, 200), (Weather::Fog, 250)],
        delay: 0,
        water: false,
        fireflies: 300,
    },
    // The Fallen City: neither clan nor hounds go in there.
    LandSpec {
        length: (1_800, 2_600),
        steep: (0, 150),
        richness: [(1, 2), (2, 3), (1, 2), (0, 1)],
        sites: WOODLAND,
        gap: (240, 400),
        travellers: 1_000,
        camps: (1, 3),
        grass: 300,
        early: true,
        gauge: Some(Gauge::Stir),
        marks: &[(MarkKind::Bell, (450, 700), 2)],
        hounds: false,
        raiders: Raiders {
            roaming: 0,
            leaders: &[],
            gate: None,
            band: (FoeKind::Hushed, FoeKind::Hushed, 0),
            reserve: &[],
            ahead: 1_000,
        },
        // No storm: there is one clock too many already.
        weathers: &[(Weather::Rain, 300), (Weather::Fog, 200)],
        delay: 0,
        water: false,
        // Behind a curtain, until we look.
        fireflies: 0,
    },
    // The Dune Sea: no wood to build with, so nobody gets there before the third leg.
    LandSpec {
        length: (2_200, 2_850),
        steep: (50, 150),
        // With places so far apart it is little food all the same.
        richness: [(0, 1), (2, 3), (2, 2), (0, 1)],
        sites: WOODLAND,
        gap: (300, 480),
        travellers: 500,
        camps: (1, 1),
        grass: 0,
        early: false,
        gauge: Some(Gauge::Heat),
        // With 350 to 560 units of sun before, between and behind them.
        marks: &[(MarkKind::Ribs, (215, 225), 0), (MarkKind::Ribs, (495, 505), 0), (MarkKind::Ribs, (775, 785), 0)],
        hounds: false,
        // They come after us from behind, and most of them shoot.
        raiders: Raiders {
            // The rest of what waits here lies in the shade.
            roaming: 300,
            leaders: &[(FoeKind::Reaver, 10, 1), (FoeKind::Butcher, 8, 3), (FoeKind::Cart, 14, 4)],
            gate: Some(FoeKind::Cart),
            band: (FoeKind::Reaver, FoeKind::Archer, 700),
            ahead: 0,
            ..CLAN
        },
        weathers: &[(Weather::Sandstorm, 350)],
        delay: 520_000,
        water: false,
        // Whatever shines out there at night is no camp.
        fireflies: 0,
    },
    // The Sporewood: food and herbs everywhere, and below the hats no weather.
    LandSpec {
        length: (2_400, 3_100),
        // The road is moss, and gives way under every step.
        steep: (80, 180),
        // With places so far apart it is not more than elsewhere: our roofs give the rest.
        richness: [(1, 2), (0, 1), (2, 2), (1, 3)],
        sites: WOODLAND,
        gap: (270, 420),
        travellers: 500,
        camps: (1, 2),
        grass: 300,
        early: true,
        gauge: Some(Gauge::Bloom),
        marks: &[],
        hounds: false,
        // Nobody of the clan goes in there twice.
        raiders: Raiders {
            roaming: 1_000,
            leaders: &[],
            gate: None,
            band: (FoeKind::Host, FoeKind::Host, 0),
            reserve: &[],
            ahead: 1_000,
        },
        weathers: &[],
        delay: 0,
        water: false,
        fireflies: 1_000,
    },
    // The Shallow Sea: nothing grows there, but everything drifts by.
    LandSpec {
        length: (3_000, 3_500),
        // Whoever wades gets tired, and the water carries whoever rests.
        steep: (120, 220),
        richness: [(0, 1), (0, 0), (2, 3), (0, 1)],
        sites: WOODLAND,
        gap: (280, 440),
        // Nobody camps in the water.
        travellers: 0,
        camps: (0, 0),
        grass: 0,
        early: false,
        gauge: Some(Gauge::Draft),
        // Between them it is shallow for long enough that somebody can walk beside us, and from
        // neither of them anybody sees land.
        marks: &[(MarkKind::Deep, (195, 215), 0), (MarkKind::Deep, (650, 670), 0)],
        // They lose the scent.
        hounds: false,
        raiders: Raiders {
            roaming: 1_000,
            leaders: &[(FoeKind::OldHeron, 10, 3)],
            gate: Some(FoeKind::OldHeron),
            band: (FoeKind::Heron, FoeKind::Heron, 0),
            reserve: &[],
            // They stand in the shallows and wait, unless there is only land ahead.
            ahead: 1_000,
        },
        weathers: &[(Weather::Rain, 250), (Weather::Fog, 250)],
        delay: 0,
        water: true,
        fireflies: 0,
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

impl Raiders {
    /// Somebody looks for us there of their own accord.
    pub fn roam(&self) -> bool {
        self.roaming > 0
    }
}

impl LandSpec {
    /// What it is known for: the goods of which it may have plenty, best first.
    pub fn known(&self) -> Vec<Good> {
        let usual = |good: &Good| self.richness[good.index()].0 + self.richness[good.index()].1;
        let plenty = |good: &Good| self.richness[good.index()].1 == 3 && usual(good) >= 4;
        let mut goods: Vec<Good> = Good::ALL.iter().copied().filter(plenty).collect();
        goods.sort_by_key(|good| std::cmp::Reverse(usual(good)));
        goods
    }
}
