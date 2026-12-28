//! The encounters by the wayside in numbers: when they come, what every
//! answer costs and what it brings.
//!
//! What cannot be said with a number is done in `tales/mod.rs` and `tales/legacy.rs`.

use crate::api::{Biome, Encounter, Ending, FoeKind, Goods};

// ------------------------------------------------------------ when and where

/// Milli-units from the start to the first encounter, and between two of them:
/// about one and a half legs.
pub const FIRST_TALE: (i32, i32) = (3_700_000, 4_650_000);
pub const TALE_GAP: (i32, i32) = (3_100_000, 4_600_000);
/// It gets its place this far ahead, before even a scout can see it, or a bit
/// closer when the road there is only known since the last fork.
pub const TALE_AHEAD: i32 = 2_300_000;
pub const TALE_CLOSEST: i32 = 1_000_000;
/// It moves on by so much when the road there is full or nothing fits.
pub const TALE_STEP: i32 = 700_000;
/// Free road before the gate.
pub const TALE_GOAL: i32 = 1_400_000;
/// It takes the widest room between two sites this close to its place.
pub const TALE_ROOM: i32 = 600_000;
/// And it stands so far from the marks of a land, which ask for something as well.
pub const TALE_FROM_MARK: i32 = 700_000;
/// The card opens this far before the beast's centre and closes this far behind it.
pub const TALE_OPENS: i32 = 470_000;
pub const TALE_CLOSES: i32 = 150_000;
/// Where the beast stops when an answer takes time, and a bit earlier before
/// something wide, so that it does not stand right in front of it.
pub const TALE_HALT: i32 = 200_000;
pub const TALE_HALT_WIDE: i32 = 320_000;
/// Nothing is as long as the laid table, and whoever sits there is to be seen.
pub const TALE_HALT_TABLE: i32 = 370_000;
/// Where they sit, from its middle: at every place with a lamp.
pub const TABLE_SEATS: [i32; 5] = [-39_000, -21_000, -3_000, 49_000, 68_000];
/// Where somebody dives for the lions, from the middle of the drowned town: beside the mill.
pub const DIVES_AT: i32 = -100_000;
pub const WIDE: [Encounter; 18] = [
    Encounter::DeadGiant,
    Encounter::BurningVillage,
    Encounter::GreatHorn,
    Encounter::IndoorVoices,
    Encounter::BookLikeOurs,
    Encounter::BellRope,
    Encounter::Stable,
    Encounter::LazarHouse,
    Encounter::SomebodyWeKnow,
    Encounter::WaterSeller,
    Encounter::TheShip,
    Encounter::LaidTable,
    Encounter::NobodyDiesHere,
    Encounter::GapInTheRing,
    Encounter::RedCaps,
    // The roofs, the lamp and the eye are to be seen beyond the head of our beast.
    Encounter::EverythingTheyHad,
    Encounter::KeepsTheLight,
    Encounter::ItPasses,
];
/// Nothing hostile is announced when one is this close ahead, nor for so many
/// ticks after the answer: at least, and up to so many more. If it were always
/// the same time, everybody would soon count along.
pub const TALE_QUIET: i32 = 1_400_000;
pub const TALE_ECHOES: u32 = 150;
pub const TALE_ECHOES_MORE: u32 = 300;

/// When a kind may come up.
#[derive(Clone, Copy)]
pub struct Omen {
    pub lands: &'static [Biome],
    /// Earliest leg, counting from 0.
    pub leg: u32,
    /// Stages of red, first and last.
    pub red: (u8, u8),
    /// How often, compared with the others.
    pub weight: i32,
}

const fn omen(lands: &'static [Biome], leg: u32, weight: i32) -> Omen {
    Omen { lands, leg, red: (0, 3), weight }
}

/// Wherever a road runs over dry ground. Their texts name nothing that grows there.
const ANYWHERE: &[Biome] = Biome::ALL;
/// Where the clan and its hounds go. Nobody else brings them along.
const HUNTED: &[Biome] = &[Biome::Meadow, Biome::Highland];
/// Their texts speak of grass, trees, hills or fields.
const GREEN: &[Biome] = &[Biome::Meadow, Biome::Highland];
const MEADOW: &[Biome] = &[Biome::Meadow];
const HIGHLAND: &[Biome] = &[Biome::Highland];
const RUINS: &[Biome] = &[Biome::Ruins];
const DESERT: &[Biome] = &[Biome::Desert];
const WOOD: &[Biome] = &[Biome::Fungal];
const SEA: &[Biome] = &[Biome::Sea];

/// In the order of [`Encounter::ALL`].
pub static OMENS: [Omen; Encounter::ALL.len()] = [
    // The dead giant, the gallows, the toll and the plague cart.
    omen(GREEN, 2, 10),
    omen(GREEN, 1, 8),
    omen(HUNTED, 2, 10),
    omen(ANYWHERE, 1, 8),
    // The well, the surgeon and the spears.
    omen(MEADOW, 1, 10),
    omen(ANYWHERE, 2, 10),
    omen(GREEN, 1, 10),
    // The stag, which seldom has the room it needs.
    omen(GREEN, 1, 24),
    // The deserters, the burning village, the shrine and the calf.
    omen(HUNTED, 3, 12),
    omen(MEADOW, 2, 12),
    Omen { red: (1, 3), ..omen(HUNTED, 1, 40) },
    Omen { red: (0, 1), ..omen(MEADOW, 1, 14) },
    // The choir and the smith: the highlands are seldom taken twice.
    omen(HIGHLAND, 2, 36),
    omen(HIGHLAND, 1, 18),
    // The dream and the great horn.
    omen(GREEN, 1, 8),
    omen(HIGHLAND, 3, 40),
    // The voices, the book, the bell rope, the stable and the scales.
    omen(RUINS, 1, 20),
    omen(RUINS, 2, 20),
    omen(RUINS, 3, 20),
    omen(RUINS, 1, 20),
    omen(RUINS, 2, 20),
    // The Lazar House, which only stands there while somebody is ill.
    omen(ANYWHERE, 1, 90),
    // Somebody on the next dune, the water seller, the sled and the ship.
    omen(DESERT, 2, 30),
    omen(DESERT, 2, 20),
    omen(DESERT, 3, 20),
    omen(DESERT, 2, 20),
    // The table, the forty beds, the ring of children and that of caps.
    omen(WOOD, 1, 24),
    omen(WOOD, 2, 24),
    omen(WOOD, 1, 20),
    omen(WOOD, 1, 20),
    // The drowned town, the chair, the light, and somebody very large.
    omen(SEA, 2, 24),
    omen(SEA, 2, 20),
    omen(SEA, 2, 20),
    omen(SEA, 3, 24),
];

// --------------------------------------------------------------- the answers

/// What an end brings and takes at once.
#[derive(Clone, Copy)]
pub struct Deal {
    pub goods: Goods,
    /// Fewest and most people who come along. One less: somebody cannot stay
    /// with us after that.
    pub people: (i32, i32),
    /// Shared joy, or grief if negative, permille.
    pub spirit: i32,
    /// What the beast remembers, its health and its strength, permille.
    pub mood: i32,
    pub health: i32,
    pub stamina: i32,
    /// Permille.
    pub red: i32,
    /// Units the frost falls back, or catches up if negative.
    pub frost: i32,
    /// How loud it is, permille. Only counts where somebody listens.
    pub noise: i32,
}

/// Who comes at us for an answer: always, or only at its bad end if it has one.
/// Whoever fights comes at once, hounds and crows when the work is done.
#[derive(Clone, Copy)]
pub enum Threat {
    Nobody,
    /// So many of them have the scent.
    Hounds(u32),
    /// As many of one kind as this share of the danger of a usual attack on this
    /// leg buys, permille.
    Band(FoeKind, i32),
    /// Reavers for this share, and archers for so much of it.
    Clan(i32, i32),
}

/// Whom an answer asks for.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Whom {
    Nobody,
    /// The one with the least hope, who does not come back.
    Weakest,
    /// Whoever was closest to the dead one it is about. They may come back.
    Friend,
    /// Only the name, and that for good.
    Name,
}

/// One answer on a card.
#[derive(Clone, Copy)]
pub struct Choice {
    pub cost: Goods,
    pub whom: Whom,
    /// Is only worth it with a free bed.
    pub bed: bool,
    /// Ticks the beast stands for it, and how many hands climb down.
    pub stand: u32,
    pub hands: usize,
    pub threat: Threat,
    /// Chance of the good end, permille.
    pub odds: i32,
    pub good: (Ending, Deal),
    /// `None` if there is no bad end, or if it only shows later.
    pub bad: Option<(Ending, Deal)>,
}

const NOTHING: Deal =
    Deal { goods: [0; 4], people: (0, 0), spirit: 0, mood: 0, health: 0, stamina: 0, red: 0, frost: 0, noise: 0 };

const fn answer(ending: Ending, deal: Deal) -> Choice {
    Choice {
        cost: [0; 4],
        whom: Whom::Nobody,
        bed: false,
        stand: 0,
        hands: 0,
        threat: Threat::Nobody,
        odds: 1_000,
        good: (ending, deal),
        bad: None,
    }
}

const fn pass(ending: Ending) -> Choice {
    answer(ending, NOTHING)
}

/// The last answer of every card is what happens when nobody decides.
pub fn choices(kind: Encounter) -> &'static [Choice] {
    match kind {
        Encounter::DeadGiant => &DEAD_GIANT,
        Encounter::Gallows => &GALLOWS,
        Encounter::Toll => &TOLL,
        Encounter::PlagueCart => &PLAGUE_CART,
        Encounter::Well => &WELL,
        Encounter::Surgeon => &SURGEON,
        Encounter::Spears => &SPEARS,
        Encounter::Stag => &STAG,
        Encounter::Deserters => &DESERTERS,
        Encounter::BurningVillage => &BURNING_VILLAGE,
        Encounter::BoneShrine => &BONE_SHRINE,
        Encounter::Calf => &CALF,
        Encounter::FrozenChoir => &FROZEN_CHOIR,
        Encounter::Smith => &SMITH,
        Encounter::Dream => &DREAM,
        Encounter::GreatHorn => &GREAT_HORN,
        Encounter::IndoorVoices => &INDOOR_VOICES,
        Encounter::BookLikeOurs => &BOOK_LIKE_OURS,
        Encounter::BellRope => &BELL_ROPE,
        Encounter::Stable => &STABLE,
        Encounter::WeighingHouse => &WEIGHING_HOUSE,
        Encounter::LazarHouse => &LAZAR_HOUSE,
        Encounter::SomebodyWeKnow => &SOMEBODY_WE_KNOW,
        Encounter::WaterSeller => &WATER_SELLER,
        Encounter::WrongDirection => &WRONG_DIRECTION,
        Encounter::TheShip => &THE_SHIP,
        Encounter::LaidTable => &LAID_TABLE,
        Encounter::NobodyDiesHere => &NOBODY_DIES_HERE,
        Encounter::GapInTheRing => &GAP_IN_THE_RING,
        Encounter::RedCaps => &RED_CAPS,
        Encounter::EverythingTheyHad => &EVERYTHING_THEY_HAD,
        Encounter::GoodChair => &GOOD_CHAIR,
        Encounter::KeepsTheLight => &KEEPS_THE_LIGHT,
        Encounter::ItPasses => &IT_PASSES,
    }
}

static DEAD_GIANT: [Choice; 4] = [
    Choice {
        stand: 160,
        hands: 3,
        threat: Threat::Hounds(6),
        ..answer(Ending::GiantCarved, Deal { goods: [0, 0, 50, 0], spirit: -140, mood: -160, red: 140, ..NOTHING })
    },
    Choice {
        stand: 160,
        hands: 3,
        odds: 750,
        threat: Threat::Band(FoeKind::Crow, 250),
        bad: Some((Ending::GiantStirred, Deal { goods: [34, 12, 0, 0], ..NOTHING })),
        ..answer(Ending::GiantStripped, Deal { goods: [34, 12, 0, 0], ..NOTHING })
    },
    Choice { stand: 200, ..answer(Ending::GiantMourned, Deal { spirit: 160, mood: 170, red: -100, ..NOTHING }) },
    pass(Ending::GiantPassed),
];

static GALLOWS: [Choice; 3] = [
    Choice {
        stand: 90,
        hands: 1,
        odds: 650,
        ..answer(Ending::HangedFreed, Deal { people: (1, 1), spirit: 20, ..NOTHING })
    },
    Choice {
        stand: 90,
        hands: 2,
        ..answer(Ending::HangedRobbed, Deal { goods: [6, 0, 8, 6], spirit: -100, red: 30, ..NOTHING })
    },
    answer(Ending::HangedPassed, Deal { spirit: -30, ..NOTHING }),
];

static TOLL: [Choice; 3] = [
    Choice { cost: [0, 0, 20, 0], ..answer(Ending::TollPaid, NOTHING) },
    Choice { whom: Whom::Weakest, ..answer(Ending::TollLife, Deal { spirit: -60, red: 60, ..NOTHING }) },
    Choice { threat: Threat::Clan(1_100, 250), ..pass(Ending::TollBroken) },
];

static PLAGUE_CART: [Choice; 3] = [
    Choice {
        stand: 50,
        hands: 2,
        odds: 700,
        ..answer(Ending::PlagueTaken, Deal { goods: [0, 0, 0, 20], health: 120, ..NOTHING })
    },
    Choice {
        cost: [4, 0, 0, 0],
        stand: 30,
        hands: 1,
        ..answer(Ending::PlagueBurnt, Deal { spirit: 120, red: -60, ..NOTHING })
    },
    pass(Ending::PlaguePassed),
];

static WELL: [Choice; 2] = [
    Choice {
        stand: 180,
        hands: 1,
        odds: 680,
        bad: Some((Ending::WellRopeTorn, Deal { people: (1, 1), ..NOTHING })),
        ..answer(Ending::WellSaved, Deal { people: (2, 2), spirit: 60, ..NOTHING })
    },
    answer(Ending::WellPassed, Deal { spirit: -80, ..NOTHING }),
];

static SURGEON: [Choice; 3] = [
    Choice { stand: 160, ..answer(Ending::SurgeonCut, Deal { mood: -110, health: 350, ..NOTHING }) },
    Choice { cost: [0, 0, 0, 6], bed: true, ..answer(Ending::SurgeonJoined, Deal { people: (1, 1), ..NOTHING }) },
    pass(Ending::SurgeonPassed),
];

static SPEARS: [Choice; 3] = [
    Choice {
        stand: 130,
        hands: 3,
        odds: 700,
        threat: Threat::Clan(550, 0),
        bad: Some((Ending::SpearsRise, NOTHING)),
        ..answer(Ending::SpearsTaken, NOTHING)
    },
    Choice {
        stand: 240,
        hands: 3,
        ..answer(Ending::SpearsBuried, Deal { spirit: 170, mood: 60, red: -80, ..NOTHING })
    },
    pass(Ending::SpearsPassed),
];

static STAG: [Choice; 3] = [
    Choice {
        stand: 60,
        hands: 2,
        ..answer(
            Ending::StagHunted,
            Deal { goods: [0, 0, 40, 0], spirit: -50, mood: -100, red: 40, frost: -700, ..NOTHING },
        )
    },
    answer(Ending::StagFollowed, Deal { stamina: -80, frost: 500, ..NOTHING }),
    answer(Ending::StagSpared, Deal { mood: 70, ..NOTHING }),
];

static DESERTERS: [Choice; 4] = [
    Choice { bed: true, odds: 620, ..answer(Ending::DesertersJoined, Deal { people: (4, 4), ..NOTHING }) },
    Choice { cost: [0, 0, 15, 0], ..answer(Ending::DesertersFed, Deal { spirit: 40, ..NOTHING }) },
    answer(Ending::DesertersSlain, Deal { goods: [0, 8, 0, 0], spirit: -90, red: 50, ..NOTHING }),
    pass(Ending::DesertersPassed),
];

static BURNING_VILLAGE: [Choice; 3] = [
    Choice {
        // Nobody climbs down into that. The beast stands between them and the clan.
        stand: 110,
        threat: Threat::Clan(1_150, 200),
        ..answer(Ending::VillageSaved, Deal { people: (3, 5), spirit: 60, ..NOTHING })
    },
    Choice {
        stand: 140,
        hands: 3,
        ..answer(
            Ending::VillageLooted,
            Deal { goods: [20, 0, 30, 6], people: (-1, -1), spirit: -100, red: 100, ..NOTHING },
        )
    },
    answer(Ending::VillagePassed, Deal { spirit: -50, ..NOTHING }),
];

static BONE_SHRINE: [Choice; 3] = [
    Choice { stand: 60, ..answer(Ending::ShrineFed, Deal { mood: -40, health: -90, red: 110, frost: 900, ..NOTHING }) },
    Choice {
        stand: 60,
        hands: 2,
        threat: Threat::Hounds(5),
        ..answer(Ending::ShrineSmashed, Deal { red: -180, ..NOTHING })
    },
    pass(Ending::ShrinePassed),
];

static CALF: [Choice; 3] = [
    Choice { cost: [0, 0, 20, 0], ..answer(Ending::CalfFed, Deal { spirit: 60, mood: 150, ..NOTHING }) },
    Choice {
        stand: 160,
        hands: 3,
        ..answer(
            Ending::CalfSlaughtered,
            Deal { goods: [0, 0, 90, 0], people: (-1, -1), spirit: -120, mood: -200, red: 280, ..NOTHING },
        )
    },
    answer(Ending::CalfChased, Deal { mood: -40, ..NOTHING }),
];

static FROZEN_CHOIR: [Choice; 3] = [
    Choice {
        cost: [10, 0, 0, 0],
        stand: 180,
        hands: 2,
        odds: 600,
        bad: Some((Ending::ChoirSilent, Deal { spirit: -50, ..NOTHING })),
        ..answer(Ending::ChoirThawed, Deal { people: (2, 3), spirit: 50, ..NOTHING })
    },
    Choice { stand: 80, ..answer(Ending::ChoirHeard, Deal { spirit: 200, mood: 120, frost: -150, ..NOTHING }) },
    pass(Ending::ChoirPassed),
];

static SMITH: [Choice; 3] = [
    Choice { cost: [0, 10, 0, 0], stand: 50, ..answer(Ending::SmithPaid, NOTHING) },
    Choice { bed: true, stand: 90, hands: 3, ..answer(Ending::SmithJoined, Deal { people: (1, 1), ..NOTHING }) },
    pass(Ending::SmithPassed),
];

static DREAM: [Choice; 2] = [
    Choice { stand: 200, ..answer(Ending::DreamShared, Deal { mood: 200, stamina: 200, ..NOTHING }) },
    answer(Ending::DreamBroken, Deal { mood: -60, ..NOTHING }),
];

static GREAT_HORN: [Choice; 3] = [
    Choice { stand: 70, ..answer(Ending::HornBlown, Deal { spirit: 80, mood: 100, stamina: -120, ..NOTHING }) },
    Choice { stand: 160, hands: 3, ..answer(Ending::HornSawn, Deal { goods: [0, 18, 0, 0], mood: -100, ..NOTHING }) },
    pass(Ending::HornPassed),
];

static INDOOR_VOICES: [Choice; 3] = [
    Choice {
        bed: true,
        stand: 60,
        odds: 650,
        bad: Some((Ending::VoicesCried, Deal { people: (3, 3), noise: 1_000, ..NOTHING })),
        ..answer(Ending::VoicesTaken, Deal { people: (3, 3), ..NOTHING })
    },
    Choice {
        cost: [0, 0, 0, 6],
        bed: true,
        stand: 60,
        ..answer(Ending::VoicesHushed, Deal { people: (3, 3), spirit: -40, ..NOTHING })
    },
    answer(Ending::VoicesPassed, Deal { spirit: -50, ..NOTHING }),
];

static BOOK_LIKE_OURS: [Choice; 3] = [
    Choice { stand: 160, ..answer(Ending::BookFinished, Deal { spirit: 150, ..NOTHING }) },
    Choice {
        stand: 100,
        hands: 3,
        ..answer(Ending::BookStripped, Deal { goods: [24, 0, 0, 0], spirit: -60, noise: 200, ..NOTHING })
    },
    pass(Ending::BookPassed),
];

static BELL_ROPE: [Choice; 3] = [
    Choice { stand: 240, ..answer(Ending::BellRung, Deal { spirit: -120, frost: 900, ..NOTHING }) },
    Choice { stand: 120, hands: 3, ..answer(Ending::BellCut, Deal { goods: [0, 18, 0, 0], noise: 400, ..NOTHING }) },
    pass(Ending::BellPassed),
];

static STABLE: [Choice; 3] = [
    Choice { stand: 240, ..answer(Ending::StableSlept, Deal { stamina: 350, mood: 200, ..NOTHING }) },
    Choice {
        stand: 100,
        hands: 3,
        ..answer(Ending::StableStripped, Deal { goods: [0, 14, 0, 0], mood: -120, ..NOTHING })
    },
    answer(Ending::StableLeft, Deal { mood: -40, ..NOTHING }),
];

static WEIGHING_HOUSE: [Choice; 3] = [
    Choice { cost: [0, 10, 0, 0], ..answer(Ending::ScalesBread, Deal { goods: [0, 0, 40, 0], ..NOTHING }) },
    Choice { cost: [20, 0, 0, 0], ..answer(Ending::ScalesHerbs, Deal { goods: [0, 0, 0, 12], ..NOTHING }) },
    pass(Ending::ScalesPassed),
];

static LAZAR_HOUSE: [Choice; 3] = [
    Choice { stand: 60, ..answer(Ending::LazarLeft, Deal { spirit: -60, ..NOTHING }) },
    Choice { cost: [0, 0, 0, 6], bed: true, ..answer(Ending::LazarSister, Deal { people: (1, 1), ..NOTHING }) },
    pass(Ending::LazarPassed),
];

static SOMEBODY_WE_KNOW: [Choice; 3] = [
    Choice {
        whom: Whom::Friend,
        stand: 120,
        odds: 450,
        bad: Some((Ending::DuneStayed, NOTHING)),
        ..answer(Ending::DuneFetched, Deal { goods: [0, 0, 25, 0], ..NOTHING })
    },
    // It takes three of us, and a while.
    Choice { stand: 40, ..answer(Ending::DuneHeld, Deal { spirit: -40, ..NOTHING }) },
    answer(Ending::DuneWaved, Deal { spirit: -60, ..NOTHING }),
];

static WATER_SELLER: [Choice; 3] = [
    Choice {
        whom: Whom::Name,
        stand: 100,
        ..answer(Ending::SellerPaid, Deal { spirit: -60, stamina: 250, ..NOTHING })
    },
    Choice {
        stand: 60,
        hands: 2,
        odds: 600,
        threat: Threat::Band(FoeKind::Dry, 800),
        bad: Some((Ending::SellerDry, NOTHING)),
        ..answer(Ending::SellerRobbed, Deal { goods: [0, 0, 25, 0], ..NOTHING })
    },
    pass(Ending::SellerPassed),
];

static WRONG_DIRECTION: [Choice; 3] = [
    answer(Ending::SledAsked, Deal { spirit: -110, ..NOTHING }),
    Choice {
        cost: [0, 0, 8, 0],
        bed: true,
        stand: 40,
        ..answer(Ending::SledTurned, Deal { people: (1, 1), ..NOTHING })
    },
    pass(Ending::SledPassed),
];

static THE_SHIP: [Choice; 3] = [
    Choice {
        stand: 240,
        hands: 3,
        odds: 700,
        threat: Threat::Band(FoeKind::Dry, 500),
        bad: Some((Ending::ShipStirred, Deal { goods: [20, 0, 0, 0], ..NOTHING })),
        ..answer(Ending::ShipStripped, Deal { goods: [45, 0, 0, 0], ..NOTHING })
    },
    Choice { stand: 400, ..answer(Ending::ShipRested, Deal { stamina: 350, ..NOTHING }) },
    pass(Ending::ShipPassed),
];

// ------------------------------------------------------------ what follows

/// Names in the book from the town hall that we carry along.
pub const NAMES_CARRIED: u32 = 212;

/// Part of the food the clan asks for as toll, permille, and how far ahead
/// travellers dare to camp once there is peace.
pub const TOLL_SHARE: i32 = 350;
pub const PEACE_CAMP: i32 = 1_300_000;
/// Ticks without attacks for food, and for a life.
pub const TOLL_TRUCE: u32 = 2_400;
pub const LIFE_TRUCE: u32 = 5_000;

/// Medicine from the plague cart: when the fever shows at the earliest, and how many
/// fall ill. For the rest see `illness.rs`.
pub const FEVER_AFTER: u32 = 450;
pub const FEVER_PEOPLE: usize = 3;

/// The surgeon has something to cut only below this health.
pub const SURGEON_BELOW: i32 = 950_000;
/// Permille of what keepers heal without her.
pub const SURGEON_HEALS: i32 = 2_000;
/// Blood for the shrine only from a beast that can spare it.
pub const SHRINE_ABOVE: i32 = 200_000;

/// The path of the stag: milli-units it saves, road behind it that must still
/// be out of sight, strength it asks for, and free road the stag needs.
pub const STAG_SAVES: i32 = 700_000;
pub const STAG_UNSEEN: i32 = 1_200_000;
pub const STAG_ABOVE: i32 = 200_000;
pub const STAG_ROOM: i32 = 2_100_000;

/// Whoever hunts the white stag angers more than the frost: danger on top of the
/// next attack, permille.
pub const STAG_OMEN: i32 = 600;

/// Spirit it costs whoever is held back from the dune, of [`FULL`](super::FULL).
pub const HELD_BACK: i32 = 200_000;
/// Where beside us the sled goes, seen from the beast's centre, how fast it can, and how
/// far from the border the old one climbs up.
pub const SLED_PLACE: i32 = -60_000;
pub const SLED_RUNS: i32 = 5_000;
pub const SLED_LEAVES: i32 = 250_000;
/// What the old one with the sled knows about those who wait for us: danger taken off
/// the next attack, permille.
pub const SLED_TELLS: i32 = 400;

/// How much the spirit of the town sways the deserters, permille.
pub const DESERTERS_SWAYED: i32 = 1_300;
/// Danger they keep off us for a meal, permille, and joy once they have proved true.
pub const DESERTERS_TIP: i32 = 650;
pub const DESERTERS_PROVE: i32 = 70;

/// Better blades: how often at most, and how much more often a blow counts
/// twice with each of them, permille.
pub const BLADES_MOST: u8 = 3;
pub const BLADE_EDGE: i32 = 330;
/// The smith's forge: weight, and ticks until the first blades are done.
pub const FORGE_WEIGHT: i32 = 60;
pub const FORGE_TICKS: u32 = 1_200;

/// Traitors and distant giants show themselves when attackers are this close.
pub const SHOWDOWN: i32 = 330_000;
/// A climber this close to the spy's rope takes hold of it.
pub const ROPE_GRASP: i32 = 9_000;

// --------------------------------------------------------------- the calf

/// It walks along for about a leg.
pub const CALF_WAY: i32 = 3_000_000;
/// Its place under the belly, and how far it may be from there.
pub const CALF_PLACE: i32 = 10_000;
pub const CALF_STRAYS: i32 = 30_000;
/// It cannot keep up with a beast in haste. There is a warning when it is this
/// far behind the tail.
pub const CALF_RUNS: i32 = 2_500;
pub const CALF_WARNS: i32 = 60_000;
/// To its mother it runs faster.
pub const CALF_LEAVES: i32 = 3_400;
/// Joy and care it brings while it is there, permille.
pub const CALF_CHEERS: i32 = 120;
pub const CALF_SOOTHES: i32 = 90;
/// Strength the beast wins per tick, because it forgets how tired it is.
pub const CALF_SPURS: i32 = 130;
/// Enemies this close hurt it, each by so much per tick. Without any it heals.
pub const CALF_REACH: i32 = 60_000;
pub const CALF_HURTS: i32 = 2_600;
pub const CALF_HEALS: i32 = 700;
/// What its death takes and its thanks give, permille.
pub const CALF_MOURNED: i32 = 180;
pub const CALF_THANKS: i32 = 150;
/// Units the frost falls back behind the track of its mother.
pub const CALF_TRACK: i32 = 600_000;

static LAID_TABLE: [Choice; 3] = [
    Choice { stand: 200, hands: 4, ..answer(Ending::TableSat, Deal { spirit: 120, ..NOTHING }) },
    // They come to ask for their pots.
    Choice {
        stand: 80,
        hands: 3,
        threat: Threat::Band(FoeKind::Host, 700),
        ..answer(Ending::TableTaken, Deal { goods: [0, 0, 40, 0], ..NOTHING })
    },
    pass(Ending::TablePassed),
];

static NOBODY_DIES_HERE: [Choice; 3] = [
    Choice { stand: 120, ..answer(Ending::BedsTreated, NOTHING) },
    Choice {
        stand: 60,
        hands: 2,
        odds: 700,
        threat: Threat::Band(FoeKind::Host, 1_200),
        bad: Some((Ending::BedsRisen, Deal { goods: [0, 0, 0, 6], ..NOTHING })),
        ..answer(Ending::BedsStocked, Deal { goods: [0, 0, 0, 18], spirit: -40, ..NOTHING })
    },
    pass(Ending::BedsPassed),
];

static GAP_IN_THE_RING: [Choice; 3] = [
    Choice {
        stand: 120,
        hands: 2,
        odds: 650,
        bad: Some((Ending::RingClosed, Deal { people: (3, 3), ..NOTHING })),
        ..answer(Ending::RingBroken, Deal { people: (3, 3), spirit: 60, ..NOTHING })
    },
    Choice {
        cost: [12, 0, 0, 0],
        stand: 80,
        ..answer(Ending::RingBurnt, Deal { people: (2, 2), spirit: -80, ..NOTHING })
    },
    answer(Ending::RingPassed, Deal { spirit: -60, ..NOTHING }),
];

static RED_CAPS: [Choice; 3] = [
    Choice {
        stand: 60,
        odds: 650,
        bad: Some((Ending::CapsDreamt, Deal { stamina: 400, ..NOTHING })),
        ..answer(Ending::CapsEaten, Deal { stamina: 400, ..NOTHING })
    },
    Choice { stand: 140, hands: 3, ..answer(Ending::CapsPicked, Deal { goods: [0, 0, 36, 0], mood: -80, ..NOTHING }) },
    answer(Ending::CapsPassed, Deal { mood: -30, ..NOTHING }),
];

static EVERYTHING_THEY_HAD: [Choice; 3] = [
    Choice {
        // Somebody has to row there first.
        stand: 210,
        hands: 1,
        odds: 650,
        bad: Some((Ending::SunkKept, NOTHING)),
        ..answer(Ending::SunkRaised, Deal { goods: [0, 22, 0, 0], ..NOTHING })
    },
    Choice { cost: [15, 0, 0, 0], stand: 40, ..answer(Ending::SunkGiven, Deal { spirit: 100, ..NOTHING }) },
    pass(Ending::SunkPassed),
];

static GOOD_CHAIR: [Choice; 3] = [
    Choice { stand: 80, hands: 3, ..answer(Ending::ChairTaken, Deal { people: (1, 1), spirit: 60, ..NOTHING }) },
    Choice { stand: 60, ..answer(Ending::ChairLeft, Deal { people: (1, 1), spirit: -50, ..NOTHING }) },
    pass(Ending::ChairPassed),
];

static KEEPS_THE_LIGHT: [Choice; 3] = [
    Choice { cost: [8, 0, 0, 0], stand: 60, ..answer(Ending::LightFed, Deal { spirit: 60, ..NOTHING }) },
    Choice { stand: 60, ..answer(Ending::LightTaken, Deal { people: (1, 1), spirit: -30, ..NOTHING }) },
    answer(Ending::LightPassed, Deal { spirit: -40, ..NOTHING }),
];

static IT_PASSES: [Choice; 3] = [
    Choice { stand: 140, ..answer(Ending::GreatHushed, Deal { spirit: 160, mood: 80, ..NOTHING }) },
    Choice {
        stand: 60,
        odds: 550,
        bad: Some((Ending::GreatRose, NOTHING)),
        ..answer(Ending::GreatCarried, Deal { frost: 700, ..NOTHING })
    },
    pass(Ending::GreatPassed),
];
