//! What sets the attackers apart, one row for each kind. Every field has to be
//! filled in, so that nobody forgets what a new one means for the horns, a roar,
//! the bows or the gatherers. What each of them does is in `foes.rs`.

use super::*;
use crate::api::{BuildingKind, FoeAct, FoeKind, Pace};

/// The part somebody plays in an attack.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Role {
    /// Comes in groups, and stares when it first sees a red beast.
    Band,
    /// Comes in numbers. It has no courage to lose and takes nobody else's.
    Flock,
    /// One of the big ones: the others stand by the first of them until it has fought.
    Leader,
    /// Never comes with others.
    Alone,
}

/// What a roar does to somebody.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Fear {
    None,
    Freezes,
    /// The same, with both hands over the ears.
    Covers,
    Flees,
}

pub struct FoeSpec {
    pub hp: i32,
    /// Danger one of them stands for. 0: cannot be bought with danger.
    pub price: i32,
    /// Height, milli-units.
    pub size: i32,
    /// Chance of loot in permille and pieces of it.
    pub loot: (i32, i32),

    pub role: Role,
    /// Never two of them in one attack.
    pub single: bool,
    /// Lives where it stands: stays when the others run, keeps no gatherer from
    /// the road, and nobody shoots at it once it is fed.
    pub dwells: bool,
    /// Shoots at people: whoever has nothing to do takes cover.
    pub shoots: bool,
    /// Finds nobody on the road but by their noise: only those who break wood or
    /// stone have to come home.
    pub blind: bool,
    /// Walks on stilts as high as masts: a wave topples it from afar, and it does not
    /// follow us into a deep.
    pub stilts: bool,

    /// How it gets along, and how fast. Whoever is not faster than the steady beast
    /// always waits ahead, see [`FoeKind::catches_up`].
    pub moves: FoeAct,
    pub pace: i32,
    /// The same among the houses. 0 for those who never get there.
    pub prowls: i32,
    /// How far from the beast's centre it begins to fight, ahead and behind.
    pub begins: (i32, i32),
    /// Life that a blow takes, and ticks between two. 0 for those who strike none.
    pub blow: (i32, i32),
    pub blow_wait: i32,

    /// A toss of the horns: harm, and how high it flies. 0: it only staggers.
    pub tossed: (i32, i32),
    /// Comes back after a fall. Everybody else who survives one has had enough.
    pub gets_up: bool,
    /// Staggers from [`HARM_STAGGERS`] on.
    pub staggers: bool,
    pub fear: Fear,
    /// Chance that a bow hits it on the road, permille.
    pub bow_hits: i32,
    /// Whom the archers in a nest and the ballista shoot at first: the lowest.
    /// `None`: no bolt is wasted on it.
    pub for_bows: i32,
    pub for_bolts: Option<i32>,
}

/// At the muzzle or at the tail.
const AT_THE_BEAST: (i32, i32) = (MUZZLE, -TAIL);

/// In the order of [`FoeKind::ALL`].
pub static FOES: [FoeSpec; FoeKind::ALL.len()] = [
    // The hound. What it does to us is in `hounds.rs`.
    FoeSpec {
        hp: 1,
        price: 2,
        size: 18_000,
        loot: (0, 0),
        role: Role::Alone,
        single: false,
        dwells: false,
        shoots: false,
        blind: false,
        stilts: false,
        moves: FoeAct::Run,
        pace: HOUND_RUN,
        prowls: 0,
        begins: AT_THE_BEAST,
        blow: (0, 0),
        blow_wait: 0,
        tossed: (TOSS_HARM, 0),
        gets_up: false,
        staggers: false,
        fear: Fear::Freezes,
        bow_hits: BOW_HITS_QUICK,
        for_bows: 5,
        for_bolts: None,
    },
    // The reaver.
    FoeSpec {
        hp: 3,
        price: 4,
        size: 16_000,
        loot: (280, 5),
        role: Role::Band,
        single: false,
        dwells: false,
        shoots: false,
        blind: false,
        stilts: false,
        moves: FoeAct::Run,
        pace: REAVER_RUN,
        prowls: REAVER_WALK,
        begins: AT_THE_BEAST,
        blow: REAVER_BLOW,
        blow_wait: REAVER_WAIT,
        tossed: (TOSS_HARM, TOSS_FLINGS.1),
        gets_up: false,
        staggers: false,
        fear: Fear::Freezes,
        bow_hits: BOW_HITS_RUNNER,
        for_bows: 2,
        for_bolts: None,
    },
    // The archer.
    FoeSpec {
        hp: 2,
        price: 3,
        size: 16_000,
        loot: (230, 4),
        role: Role::Band,
        single: false,
        dwells: false,
        shoots: true,
        blind: false,
        stilts: false,
        moves: FoeAct::Run,
        pace: ARCHER_RUN,
        prowls: 0,
        begins: (ARCHER_AHEAD + 3 * ARCHER_GAP, ARCHER_BEHIND + 3 * ARCHER_GAP),
        blow: (0, 0),
        blow_wait: 0,
        tossed: (TOSS_HARM, TOSS_FLINGS.1),
        gets_up: false,
        staggers: false,
        fear: Fear::Freezes,
        bow_hits: BOW_HITS,
        for_bows: 1,
        for_bolts: Some(4),
    },
    // The butcher. Even the horns do not get him far off the ground.
    FoeSpec {
        hp: 14,
        price: 9,
        size: 34_000,
        loot: (1_000, 8),
        role: Role::Leader,
        single: false,
        dwells: false,
        shoots: false,
        blind: false,
        stilts: false,
        moves: FoeAct::Walk,
        pace: BUTCHER_WALK,
        prowls: 0,
        begins: AT_THE_BEAST,
        blow: BUTCHER_BLOW,
        blow_wait: BUTCHER_WAIT,
        tossed: (TOSS_HARM_BUTCHER, TOSS_FLINGS.1 / 2),
        gets_up: true,
        staggers: true,
        fear: Fear::Freezes,
        bow_hits: BOW_HITS,
        for_bows: 3,
        for_bolts: Some(2),
    },
    // The war cart.
    FoeSpec {
        hp: 16,
        price: 12,
        size: 44_000,
        loot: (1_000, 12),
        role: Role::Leader,
        single: true,
        dwells: false,
        shoots: false,
        blind: false,
        stilts: false,
        moves: FoeAct::Roll,
        pace: CART_ROLL,
        prowls: 0,
        begins: (CART_AHEAD + CART_AIMS, CART_BEHIND + CART_AIMS),
        blow: (0, 0),
        blow_wait: 0,
        tossed: (TOSS_HARM, 0),
        gets_up: false,
        staggers: false,
        fear: Fear::None,
        bow_hits: BOW_HITS,
        for_bows: 3,
        for_bolts: Some(1),
    },
    // The crow.
    FoeSpec {
        hp: 1,
        price: 1,
        size: 10_000,
        loot: (0, 0),
        role: Role::Flock,
        single: false,
        dwells: false,
        shoots: false,
        blind: false,
        stilts: false,
        moves: FoeAct::Fly,
        pace: CROW_SPEED,
        prowls: 0,
        begins: AT_THE_BEAST,
        blow: (0, 0),
        blow_wait: 0,
        tossed: (TOSS_HARM, 0),
        gets_up: false,
        staggers: false,
        fear: Fear::Flees,
        bow_hits: BOW_HITS,
        for_bows: 2,
        for_bolts: None,
    },
    // The troll.
    FoeSpec {
        hp: 12,
        price: 10,
        size: 74_000,
        loot: (1_000, 12),
        role: Role::Leader,
        single: true,
        dwells: true,
        shoots: false,
        blind: false,
        stilts: false,
        moves: FoeAct::Idle,
        pace: 0,
        prowls: 0,
        begins: (TROLL_REACH.1, TROLL_REACH.1),
        blow: (0, 0),
        blow_wait: 0,
        tossed: (TOSS_HARM, 0),
        gets_up: false,
        staggers: true,
        fear: Fear::None,
        bow_hits: BOW_HITS,
        for_bows: 3,
        for_bolts: Some(2),
    },
    // The wyrm, which is there at once. See `wyrm.rs`.
    FoeSpec {
        hp: 60,
        price: 0,
        size: 180_000,
        loot: (1_000, 40),
        role: Role::Alone,
        single: true,
        dwells: false,
        shoots: false,
        blind: false,
        stilts: false,
        moves: FoeAct::Below,
        pace: WYRM_DIGS,
        prowls: 0,
        begins: (i32::MAX, i32::MAX),
        blow: (0, 0),
        blow_wait: 0,
        tossed: (0, 0),
        gets_up: false,
        staggers: false,
        fear: Fear::None,
        bow_hits: BOW_HITS,
        for_bows: 3,
        for_bolts: Some(0),
    },
    // The Hushed. What they hear and what the Ringer does is in `lands/ruins.rs`.
    FoeSpec {
        hp: 2,
        price: 3,
        size: 16_000,
        loot: (0, 0),
        role: Role::Flock,
        single: false,
        dwells: false,
        shoots: false,
        blind: true,
        stilts: false,
        moves: FoeAct::Walk,
        pace: HUSHED_WALK,
        prowls: HUSHED_PROWLS,
        begins: AT_THE_BEAST,
        blow: HUSHED_BLOW,
        blow_wait: HUSHED_WAIT,
        tossed: (TOSS_HARM, TOSS_FLINGS.1),
        gets_up: false,
        staggers: false,
        fear: Fear::Covers,
        bow_hits: BOW_HITS,
        for_bows: 2,
        for_bolts: None,
    },
    // The Ringer, as high as a house.
    FoeSpec {
        hp: 12,
        price: 8,
        size: 96_000,
        loot: (0, 0),
        role: Role::Leader,
        single: true,
        dwells: true,
        shoots: false,
        blind: false,
        stilts: false,
        moves: FoeAct::Sleep,
        pace: 0,
        prowls: 0,
        begins: (RINGER_HEARS, RINGER_HEARS),
        blow: (0, 0),
        blow_wait: 0,
        tossed: (TOSS_HARM, 0),
        gets_up: false,
        staggers: true,
        fear: Fear::None,
        bow_hits: BOW_HITS,
        for_bows: 3,
        for_bolts: Some(2),
    },
    // The Dry. When they get up and what the sun does to them is in `lands/dry.rs`. They
    // have saved something for the next day, and only whoever fights them gets it.
    FoeSpec {
        hp: 4,
        price: 3,
        size: 16_000,
        loot: DRY_LOOT,
        role: Role::Flock,
        single: false,
        dwells: false,
        shoots: false,
        blind: false,
        stilts: false,
        moves: FoeAct::Walk,
        pace: DRY_WALK,
        prowls: DRY_PROWLS,
        begins: AT_THE_BEAST,
        blow: DRY_BLOW,
        blow_wait: DRY_WAIT,
        tossed: (TOSS_HARM, TOSS_FLINGS.1),
        gets_up: false,
        staggers: false,
        fear: Fear::Freezes,
        bow_hits: BOW_HITS,
        for_bows: 2,
        for_bolts: None,
    },
    // The Hosts. What comes of their kindness is in `lands/hosts.rs`.
    FoeSpec {
        hp: 3,
        price: 3,
        size: 16_000,
        loot: (0, 0),
        role: Role::Band,
        single: false,
        dwells: false,
        shoots: false,
        blind: false,
        stilts: false,
        moves: FoeAct::Walk,
        pace: HOST_WALK,
        prowls: HOST_PROWLS,
        begins: AT_THE_BEAST,
        blow: (0, 0),
        blow_wait: 0,
        tossed: (TOSS_HARM, TOSS_FLINGS.1),
        gets_up: false,
        staggers: false,
        fear: Fear::Freezes,
        bow_hits: BOW_HITS,
        for_bows: 1,
        for_bolts: None,
    },
    // The Heron. How it fishes is in `lands/herons.rs`.
    FoeSpec {
        hp: 3,
        price: 4,
        size: 215_000,
        loot: (350, 4),
        role: Role::Band,
        single: false,
        dwells: false,
        shoots: false,
        blind: false,
        stilts: true,
        moves: FoeAct::Walk,
        pace: HERON_WALK,
        prowls: 0,
        begins: AT_THE_BEAST,
        blow: (0, 0),
        blow_wait: 0,
        tossed: (TOSS_HARM, 0),
        gets_up: false,
        staggers: false,
        fear: Fear::Freezes,
        bow_hits: BOW_HITS_RUNNER,
        for_bows: 1,
        for_bolts: None,
    },
    // The Old Heron, with a basket on her back.
    FoeSpec {
        hp: 14,
        price: 12,
        size: 225_000,
        loot: (1_000, 10),
        role: Role::Leader,
        single: true,
        dwells: false,
        shoots: false,
        blind: false,
        stilts: true,
        moves: FoeAct::Walk,
        pace: HERON_WALK,
        prowls: 0,
        begins: AT_THE_BEAST,
        blow: (0, 0),
        blow_wait: 0,
        tossed: (TOSS_HARM, 0),
        gets_up: false,
        staggers: true,
        fear: Fear::Freezes,
        bow_hits: BOW_HITS_RUNNER,
        for_bows: 0,
        for_bolts: Some(1),
    },
];

impl FoeKind {
    pub(crate) fn spec(self) -> &'static FoeSpec {
        &FOES[self.index()]
    }

    /// The buildings that are made for it: guards and pitch wait for whoever climbs up, and
    /// bows and bolts have their favourites. Nothing is made for those who only listen, for
    /// whoever fights them wakes the next.
    pub(crate) fn stopped_by(self) -> Vec<BuildingKind> {
        let FoeSpec { prowls, for_bows, for_bolts, blind, .. } = *self.spec();
        if blind {
            return Vec::new();
        }
        let made_for_it = [
            (BuildingKind::Guardhouse, prowls > 0),
            (BuildingKind::Kettle, prowls > 0),
            (BuildingKind::Nest, for_bows <= 2 && for_bolts.is_none_or(|rank| rank > 2)),
            (BuildingKind::Ballista, for_bolts.is_some_and(|rank| rank <= 2)),
        ];
        made_for_it.into_iter().filter(|(_, fits)| *fits).map(|(kind, _)| kind).collect()
    }

    /// Can come from behind.
    pub(crate) fn catches_up(self) -> bool {
        self.spec().pace > PACE_SPEED[Pace::Steady.index()]
    }
}
