//! What sets the players apart. Everything a player does is decided by the
//! same code in `player/`, these tables say how well, how often and how gladly.

use super::bloom::{DAZED, DREAMY, HAPPY, TIDY, Wood};
use super::tide::{HEEDLESS, LUBBER, SAILOR, Tide};
use colossus_sim::api::{Biome, BuildingKind, Pace};

/// How well somebody watches. Nobody sees everything, and every click takes a moment.
#[derive(Clone, Copy)]
pub struct Attention {
    /// Ticks between two looks at the game, fewest and most, while all is quiet.
    pub calm: (u32, u32),
    /// The same while something attacks or burns.
    pub danger: (u32, u32),
    /// Ticks from seeing something to the click.
    pub reaction: (u32, u32),
    /// Clicks per look at most.
    pub hands: usize,
    /// Chance to miss a matter that asks for something, percent per look.
    pub overlooks: usize,
}

/// Looking after the beast. Stats are permille.
#[derive(Clone, Copy)]
pub struct Care {
    /// Feeds by hand below this satiety, as long as so many pieces per head are left.
    pub feeds_below: i32,
    pub leaves: i32,
    pub scratches_below: i32,
    pub grants_wishes: bool,
    /// Feeds, scratches and holds on when the beast bristles.
    pub calms: bool,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Route {
    /// Weighs what the signpost tells against what we lack.
    Judged,
    /// The quickest way, whatever it costs.
    Short,
    /// Flat and through grass and berries, however long it takes.
    Mild,
    /// Rolls a die.
    Whim,
    /// Through this land wherever it is on offer, or never as long as there is
    /// another way. Judges where that leaves a choice.
    Seek(Biome),
    Shun(Biome),
    /// Lands it has not seen yet come first.
    Tour,
}

#[derive(Clone, Copy)]
pub struct Travel {
    /// Rests below this strength and walks on above the second.
    pub rests: (i32, i32),
    pub pace: Pace,
    /// Hurries when the frost is closer than so many units.
    pub flees: i32,
    /// Slows down for those who fall behind.
    pub waits: bool,
    pub route: Route,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Gathering {
    /// What is needed, as long as the way back is safe.
    Needed,
    /// Every site there is.
    Everything,
    /// Wood and stone first, food when it runs out.
    Timber,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Spots {
    /// Where the beast hardly leans.
    Balanced,
    /// Wherever it looks nice.
    Anywhere,
    /// One after the other, from the tail forward.
    InARow,
}

#[derive(Clone, Copy)]
pub struct Town {
    pub gathers: Gathering,
    pub recalls: bool,
    pub spots: Spots,
    /// Chance to look for good neighbours when placing something, percent.
    pub neighbours: usize,
    /// Builds up to this load, permille of what the beast carries gladly.
    pub heaviest: i32,
    /// Throws away what nobody needs above this load.
    pub lightens: i32,
    /// What to build, in this order, and how many of it there should be by then.
    pub plan: &'static [(BuildingKind, usize)],
    /// What to improve with wood that nothing else needs, the best first.
    pub improves: &'static [BuildingKind],
}

/// How somebody answers a card by the wayside.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Taste {
    /// Adds up what the card tells.
    Weighs,
    /// Follows the heart, a bit differently every time.
    Feels,
    /// Whatever fills the stores.
    Takes,
    /// Rather a fight than a price.
    Fights,
    /// Blood is a currency.
    Bleeds,
    Whim,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Altar {
    Never,
    /// Builds it, offers one life in need and leaves it at that.
    Once,
    /// Lives off the beast on purpose, but wants to arrive.
    Lives,
    /// Every deed whenever it works.
    Reckless,
}

/// Goes quietly where somebody listens. All values are permille of the noise that
/// wakes them.
#[derive(Clone, Copy)]
pub struct Stealth {
    /// Stands still from here on, and walks on below the second.
    pub stops: i32,
    pub goes_on: i32,
    /// Has everybody hold on while the beast stands, not only once somebody is up.
    pub holds: bool,
    /// Sends the drummers away for so long.
    pub mutes: bool,
}

/// How somebody crosses the dunes.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Crossing {
    /// Rests where nobody lies, and takes a few breaths where somebody does.
    Judged,
    /// Runs from shade to shade, and stops in none as long as the beast can run.
    Haste,
    /// Rests in every shade and fights whoever lies there.
    Shade,
    /// Waits for the evening in the free shade and walks through the night.
    Night,
}

#[derive(Clone, Copy)]
pub struct Cool {
    pub crossing: Crossing,
    /// Heat from which on a rest under the ribs is worth it, and at which it goes on,
    /// permille.
    pub stops: i32,
    pub goes_on: i32,
    /// Chance to think of it, percent per look.
    pub heeds: usize,
}

/// What somebody makes of night and weather.
#[derive(Clone, Copy)]
pub struct Heed {
    /// Rests at night below this strength, permille. 0: a night is like a day.
    pub sleeps_below: i32,
    /// Plans every rest around the night and the weather that comes.
    pub plans: bool,
    /// Stands still in the evening until everybody has sat by the fire.
    pub sits: bool,
    /// Has everybody hold on from so many ticks before a gust, 0 for never.
    pub holds: u32,
    /// Tears the fog open.
    pub roars: bool,
    /// Chance to think of any of this, percent per look.
    pub heeds: usize,
}

/// What somebody does about the Gray Fever.
#[derive(Clone, Copy)]
pub struct Nursing {
    /// Hangs the yellow rag once so many cough, 0 for never.
    pub rag_from: u32,
    /// Leaves the keepers with the sick, and puts up a lodge for them if there is none.
    pub tends: bool,
    pub lodges: bool,
    /// Calls travellers although one of them coughs.
    pub dares: bool,
}

#[derive(Clone, Copy)]
pub struct Habits {
    /// Name in the report.
    pub name: &'static str,
    pub attention: Attention,
    pub care: Care,
    pub travel: Travel,
    pub town: Town,
    /// Uses the blows of the beast, and calls free hands to arms.
    pub strikes: bool,
    /// `None`: is as loud as ever, and fights whoever wakes from it.
    pub stealth: Option<Stealth>,
    pub cool: Cool,
    pub wood: Wood,
    pub tide: Tide,
    pub sky: Heed,
    /// Burns the road when the frost is only so many ticks behind, or when
    /// something comes from behind and there is wood to spare.
    pub burns_below: u32,
    pub taste: Taste,
    pub altar: Altar,
    pub nursing: Nursing,
}

use BuildingKind::{
    Altar as BloodAltar, Ballista, Deck, Drum, Garden, Guardhouse, House, Kettle, Kitchen, Lift, Lodge, Lookout, Nest,
    Store, Tent,
};

const PRACTISED: Attention = Attention { calm: (10, 22), danger: (5, 10), reaction: (3, 6), hands: 2, overlooks: 5 };
const BUSY: Attention = Attention { calm: (14, 32), danger: (8, 16), reaction: (4, 9), hands: 2, overlooks: 14 };
const SLOW: Attention = Attention { calm: (30, 80), danger: (18, 40), reaction: (8, 20), hands: 1, overlooks: 20 };

/// Knows how to do it, and has only heard of it.
const QUIET: Option<Stealth> = Some(Stealth { stops: 650, goes_on: 150, holds: true, mutes: true });
const CLUMSY: Option<Stealth> = Some(Stealth { stops: 850, goes_on: 450, holds: false, mutes: false });
/// Heeds nobody until they stand between us, and only then does what the game advises.
pub const LATE: Option<Stealth> = Some(Stealth { stops: i32::MAX, goes_on: i32::MAX, holds: false, mutes: false });

/// Knows where to rest, has only noticed that it is hot, and does not care.
const SHADED: Cool = Cool { crossing: Crossing::Judged, stops: 250, goes_on: 40, heeds: 100 };
const SUNBURNT: Cool = Cool { stops: 600, goes_on: 300, heeds: 35, ..SHADED };
const BAKED: Cool = Cool { heeds: 0, ..SHADED };

/// Makes the most of it, and has only noticed that there is something.
const WEATHERED: Heed = Heed { sleeps_below: 700, plans: true, sits: true, holds: 30, roars: true, heeds: 100 };
const SURPRISED: Heed = Heed { sleeps_below: 450, plans: false, sits: true, holds: 30, roars: true, heeds: 30 };

/// Knows what to do, finds it out late, and lets it run its course.
const NURSE: Nursing = Nursing { rag_from: 1, tends: true, lodges: false, dares: false };
/// Knows it as well, and takes whoever asks.
pub const DARING: Nursing = Nursing { rag_from: 1, tends: true, lodges: false, dares: true };
const PUZZLED: Nursing = Nursing { rag_from: 4, tends: true, lodges: false, dares: true };
const HEARTLESS: Nursing = Nursing { rag_from: 0, tends: false, lodges: false, dares: true };

pub const CAREFUL: Habits = Habits {
    name: "careful",
    attention: PRACTISED,
    care: Care { feeds_below: 700, leaves: 2, scratches_below: 700, grants_wishes: true, calms: true },
    travel: Travel { rests: (280, 900), pace: Pace::Steady, flees: 600, waits: true, route: Route::Judged },
    town: Town {
        gathers: Gathering::Needed,
        recalls: true,
        spots: Spots::Balanced,
        neighbours: 100,
        heaviest: 820,
        lightens: 1_000,
        plan: &[
            (Tent, 3),
            (Nest, 1),
            // Something has to grow before everybody stands guard, or there is no hand left for it.
            (Garden, 1),
            (Lift, 2),
            (Guardhouse, 1),
            // Everything after it is cheaper, and the ropes bring more beside it.
            (Store, 1),
            (Kettle, 1),
            (Lift, 3),
            (Kitchen, 1),
            (House, 1),
            (Lodge, 1),
            (Drum, 1),
            (Ballista, 1),
            (House, 2),
            (Lookout, 1),
            (Garden, 2),
            (Nest, 2),
        ],
        improves: &[House, Tent, Lift, Garden, Deck],
    },
    strikes: true,
    stealth: QUIET,
    cool: SHADED,
    wood: TIDY,
    tide: SAILOR,
    sky: WEATHERED,
    burns_below: 700,
    taste: Taste::Weighs,
    altar: Altar::Never,
    nursing: NURSE,
};

const NEWCOMER: Habits = Habits {
    name: "newcomer",
    attention: SLOW,
    care: Care { feeds_below: 540, leaves: 3, scratches_below: 500, grants_wishes: true, calms: true },
    travel: Travel { rests: (200, 800), pace: Pace::Steady, flees: 400, waits: true, route: Route::Whim },
    town: Town {
        gathers: Gathering::Needed,
        recalls: true,
        spots: Spots::Anywhere,
        neighbours: 50,
        heaviest: 1_100,
        lightens: 1_300,
        plan: &[
            (Tent, 3),
            (Garden, 1),
            (Guardhouse, 1),
            (Lookout, 1),
            (Nest, 1),
            (Kitchen, 1),
            (Lift, 2),
            (House, 1),
            (Drum, 1),
            (Garden, 2),
            (Lodge, 1),
            (Store, 1),
            (House, 2),
        ],
        improves: &[Tent, Garden, Deck, House, Lift],
    },
    strikes: true,
    stealth: CLUMSY,
    cool: SUNBURNT,
    wood: DAZED,
    tide: LUBBER,
    sky: SURPRISED,
    burns_below: 450,
    taste: Taste::Feels,
    altar: Altar::Never,
    nursing: PUZZLED,
};

const GREEDY: Habits = Habits {
    name: "greedy",
    attention: BUSY,
    stealth: CLUMSY,
    care: Care { feeds_below: 600, ..CAREFUL.care },
    town: Town {
        gathers: Gathering::Everything,
        recalls: false,
        spots: Spots::Balanced,
        neighbours: 50,
        heaviest: 1_200,
        lightens: 1_100,
        plan: &[
            (Tent, 3),
            (Lift, 2),
            (Nest, 1),
            (Lift, 3),
            (Guardhouse, 1),
            (Drum, 1),
            (Store, 1),
            (Lodge, 1),
            (House, 1),
            (Garden, 1),
            (Kitchen, 1),
            (Store, 2),
            (House, 2),
        ],
        improves: &[Lift, House],
    },
    taste: Taste::Takes,
    nursing: Nursing { dares: true, ..NURSE },
    ..CAREFUL
};

const RACER: Habits = Habits {
    name: "racer",
    attention: BUSY,
    stealth: None,
    care: Care { ..CAREFUL.care },
    travel: Travel { rests: (250, 800), pace: Pace::Fast, flees: 600, waits: false, route: Route::Judged },
    town: Town { improves: &[Deck, Lift], ..CAREFUL.town },
    cool: Cool { crossing: Crossing::Haste, ..SHADED },
    // No time to read, and none to nurse anybody.
    taste: Taste::Whim,
    nursing: Nursing { rag_from: 0, ..PUZZLED },
    burns_below: 200,
    ..CAREFUL
};

pub const NEGLECTFUL: Habits = Habits {
    name: "town only",
    attention: BUSY,
    stealth: CLUMSY,
    care: Care { feeds_below: 450, leaves: 3, scratches_below: 0, grants_wishes: false, calms: false },
    travel: Travel { rests: (150, 600), pace: Pace::Steady, flees: 300, waits: true, route: Route::Judged },
    town: Town {
        plan: &[
            (Tent, 3),
            (Garden, 1),
            (House, 1),
            (Kitchen, 1),
            (Guardhouse, 1),
            (Lift, 2),
            (Store, 1),
            (Garden, 2),
            (House, 2),
            (Nest, 1),
            (Lookout, 1),
        ],
        improves: &[House, Tent, Garden],
        ..CAREFUL.town
    },
    burns_below: 0,
    cool: BAKED,
    wood: DREAMY,
    tide: HEEDLESS,
    sky: Heed { sleeps_below: 0, sits: false, ..SURPRISED },
    ..CAREFUL
};

const BUILDER: Habits = Habits {
    name: "builder",
    attention: BUSY,
    stealth: CLUMSY,
    care: Care { feeds_below: 600, ..CAREFUL.care },
    travel: Travel { route: Route::Mild, ..CAREFUL.travel },
    town: Town {
        gathers: Gathering::Timber,
        heaviest: 1_300,
        lightens: 1_400,
        plan: &[
            (Lift, 2),
            (Tent, 3),
            (Lift, 3),
            (House, 1),
            (Garden, 1),
            (Drum, 1),
            (Kitchen, 1),
            (House, 2),
            (Store, 1),
            (Lookout, 1),
            (Guardhouse, 1),
            (Lodge, 1),
            (Nest, 1),
            (House, 3),
            (Garden, 2),
            (Kettle, 1),
            (Ballista, 1),
            (Store, 2),
            (House, 4),
            (Tent, 9),
        ],
        improves: &[House, Deck, Tent, Garden, Lift],
        ..CAREFUL.town
    },
    burns_below: 200,
    ..CAREFUL
};

pub const WARLIKE: Habits = Habits {
    name: "warlike",
    stealth: None,
    care: Care { feeds_below: 480, scratches_below: 550, ..CAREFUL.care },
    town: Town {
        plan: &[
            (Nest, 1),
            (Tent, 3),
            (Guardhouse, 1),
            (Lift, 2),
            (Kettle, 1),
            (Ballista, 1),
            (Drum, 1),
            (House, 1),
            (Guardhouse, 2),
            (Lodge, 1),
            (Nest, 2),
            (Garden, 1),
            (Kitchen, 1),
            (Ballista, 2),
        ],
        improves: &[Deck, House, Tent],
        ..CAREFUL.town
    },
    taste: Taste::Fights,
    ..CAREFUL
};

pub const RED: Habits = Habits {
    name: "red way",
    town: Town {
        plan: &[
            (BloodAltar, 1),
            (Lift, 2),
            (Tent, 3),
            (Guardhouse, 1),
            (Nest, 1),
            (Lift, 3),
            (House, 1),
            (Lodge, 1),
            (Kettle, 1),
            (Kitchen, 1),
            (House, 2),
            (Ballista, 1),
        ],
        improves: &[Tent, House],
        ..CAREFUL.town
    },
    taste: Taste::Bleeds,
    altar: Altar::Lives,
    ..CAREFUL
};

const RECKLESS: Habits = Habits {
    name: "bloodlust",
    attention: BUSY,
    stealth: None,
    care: Care { feeds_below: 300, leaves: 6, scratches_below: 0, grants_wishes: false, calms: true },
    travel: Travel { rests: (40, 300), pace: Pace::Fast, flees: 600, waits: false, route: Route::Short },
    town: Town {
        gathers: Gathering::Everything,
        recalls: false,
        plan: &[(BloodAltar, 1), (Tent, 3), (Lift, 2), (Guardhouse, 1), (House, 1), (Store, 1), (House, 2)],
        improves: &[],
        ..CAREFUL.town
    },
    altar: Altar::Reckless,
    nursing: HEARTLESS,
    ..RED
};

/// Has a fine town and stops caring for the beast altogether.
pub const CARELESS: Habits = Habits {
    care: Care { feeds_below: 0, leaves: 9, scratches_below: 0, grants_wishes: false, calms: false },
    travel: Travel { rests: (0, 0), pace: Pace::Fast, flees: 0, waits: false, route: Route::Short },
    cool: BAKED,
    wood: DREAMY,
    tide: HEEDLESS,
    burns_below: 0,
    ..CAREFUL
};

/// Everybody who plays with a plan. The report adds the one who clicks anything
/// and the one who does nothing.
pub const STYLES: [Habits; 9] = [CAREFUL, NEWCOMER, GREEDY, RACER, NEGLECTFUL, BUILDER, WARLIKE, RED, RECKLESS];

/// What the game calls a land, for the report.
pub fn land_name(land: Biome) -> &'static str {
    match land {
        Biome::Meadow => "Meadowlands",
        Biome::Highland => "High Fells",
        Biome::Ruins => "Fallen City",
        Biome::Desert => "Dune Sea",
        Biome::Fungal => "Sporewood",
        Biome::Sea => "Shallow Sea",
    }
}

impl Habits {
    /// The same player with another way to choose at a fork.
    pub fn going(self, route: Route) -> Self {
        Habits { travel: Travel { route, ..self.travel }, ..self }
    }
}

/// The careful player who always goes through one land, or never, and the one who
/// wants to see all of them.
pub fn travellers() -> Vec<Habits> {
    // A handful of names for the whole run.
    let careful = |name: String, route| Habits { name: name.leak(), ..CAREFUL.going(route) };
    let always = |land: &Biome| careful(format!("always {}", land_name(*land)), Route::Seek(*land));
    let never = |land: &Biome| careful(format!("never {}", land_name(*land)), Route::Shun(*land));
    let lands = Biome::ALL.iter();
    let mut all: Vec<Habits> = lands.clone().map(always).collect();
    // Of two lands, never one is always the other.
    all.extend(lands.filter(|_| Biome::ALL.len() > 2).map(never));
    all.push(careful("many lands".into(), Route::Tour));
    all
}

/// Quietly, quiet too late or loudly through every city there is, with a town that has
/// just enough guards, with one full of weapons and with one that has none.
pub fn manners() -> [Habits; 9] {
    let through = |name, stealth, habits: Habits| Habits { name, stealth, ..habits.going(Route::Seek(Biome::Ruins)) };
    [
        through("careful, quiet", QUIET, CAREFUL),
        through("careful, late", LATE, CAREFUL),
        through("careful, loud", None, CAREFUL),
        through("warlike, quiet", QUIET, WARLIKE),
        through("warlike, late", LATE, WARLIKE),
        through("warlike, loud", None, WARLIKE),
        through("unarmed, quiet", QUIET, UNARMED),
        through("unarmed, late", LATE, UNARMED),
        through("unarmed, loud", None, UNARMED),
    ]
}

/// The careful player who likes it in the wood.
pub const HAPPY_TOWN: Habits = Habits { name: "careful and happy", wood: HAPPY, ..CAREFUL };

/// The careful player who lets a fever run its course.
pub const CARELESS_NURSE: Habits = Habits { name: "does nothing about the fever", nursing: HEARTLESS, ..CAREFUL };

/// Four ways to meet the fever, each in a careful town, in one full of weapons and in
/// that of a newcomer. All of them call everybody they see, so that it comes aboard.
pub fn nurses() -> [Habits; 12] {
    let met = |name, rag_from, tends, habits: Habits| {
        let nursing = Nursing { rag_from, tends, lodges: tends && rag_from == 0, dares: true };
        Habits { name, nursing, ..habits }
    };
    [
        met("careful, rag", 1, true, CAREFUL),
        met("careful, rag late", 4, true, CAREFUL),
        met("careful, only herbs", 0, true, CAREFUL),
        met("careful, nothing", 0, false, CAREFUL),
        met("warlike, rag", 1, true, WARLIKE),
        met("warlike, rag late", 4, true, WARLIKE),
        met("warlike, only herbs", 0, true, WARLIKE),
        met("warlike, nothing", 0, false, WARLIKE),
        met("newcomer, rag", 1, true, NEWCOMER),
        met("newcomer, rag late", 4, true, NEWCOMER),
        met("newcomer, only herbs", 0, true, NEWCOMER),
        met("newcomer, nothing", 0, false, NEWCOMER),
    ]
}

/// In haste, from shade to shade or at night through every dune there is, with the same
/// three towns.
pub fn crossings() -> [Habits; 9] {
    let through = |name, crossing, habits: Habits| {
        let cool = Cool { crossing, ..SHADED };
        Habits { name, cool, ..habits.going(Route::Seek(Biome::Desert)) }
    };
    [
        through("careful, in haste", Crossing::Haste, CAREFUL),
        through("careful, calm", Crossing::Shade, CAREFUL),
        through("careful, at night", Crossing::Night, CAREFUL),
        through("warlike, in haste", Crossing::Haste, WARLIKE),
        through("warlike, calm", Crossing::Shade, WARLIKE),
        through("warlike, at night", Crossing::Night, WARLIKE),
        through("unarmed, in haste", Crossing::Haste, UNARMED),
        through("unarmed, calm", Crossing::Shade, UNARMED),
        through("unarmed, at night", Crossing::Night, UNARMED),
    ]
}

/// The careful player without a single weapon.
pub const UNARMED: Habits = Habits {
    name: "builds no defense",
    town: Town {
        plan: &[
            (Tent, 3),
            (Lift, 2),
            (Lift, 3),
            (Drum, 1),
            (Lodge, 1),
            (Garden, 1),
            (House, 1),
            (Kitchen, 1),
            (Store, 1),
            (House, 2),
            (Lookout, 1),
            (Garden, 2),
        ],
        ..CAREFUL.town
    },
    ..CAREFUL
};

/// The careful player with exactly one habit changed.
pub const DECISIONS: [Habits; 15] = [
    Habits { name: "never rests", travel: Travel { rests: (0, 0), ..CAREFUL.travel }, ..CAREFUL },
    Habits { name: "never feeds", care: Care { feeds_below: 0, ..CAREFUL.care }, ..CAREFUL },
    Habits { name: "always hurries", travel: Travel { pace: Pace::Fast, ..CAREFUL.travel }, ..CAREFUL },
    Habits { name: "ignores the balance", town: Town { spots: Spots::InARow, ..CAREFUL.town }, ..CAREFUL },
    UNARMED,
    Habits {
        name: "goes without a pitch kettle",
        town: Town {
            plan: &[
                (Tent, 3),
                (Nest, 1),
                (Lift, 2),
                (Guardhouse, 1),
                (Lift, 3),
                (Drum, 1),
                (Lodge, 1),
                (Garden, 1),
                (House, 1),
                (Kitchen, 1),
                (Store, 1),
                (Ballista, 1),
                (House, 2),
                (Lookout, 1),
                (Garden, 2),
                (Nest, 2),
            ],
            ..CAREFUL.town
        },
        ..CAREFUL
    },
    Habits {
        name: "never calls anybody back",
        town: Town { recalls: false, ..CAREFUL.town },
        travel: Travel { waits: false, ..CAREFUL.travel },
        ..CAREFUL
    },
    Habits {
        name: "walks through every night",
        sky: Heed { sleeps_below: 0, plans: false, sits: false, ..WEATHERED },
        ..CAREFUL
    },
    Habits { name: "ignores the weather", sky: Heed { holds: 0, roars: false, ..WEATHERED }, ..CAREFUL },
    Habits { name: "ignores the heat", cool: BAKED, ..CAREFUL },
    Habits { name: "holds nobody at the edge of the wood", wood: DREAMY, ..CAREFUL },
    Habits { name: "goes heavy into every deep", tide: HEEDLESS, ..CAREFUL },
    Habits { name: "always takes the short way", travel: Travel { route: Route::Short, ..CAREFUL.travel }, ..CAREFUL },
    CARELESS_NURSE,
    Habits {
        name: "gives one life at the Blood Altar",
        altar: Altar::Once,
        town: Town {
            plan: &[
                (Tent, 3),
                (Nest, 1),
                (BloodAltar, 1),
                (Lift, 2),
                (Guardhouse, 1),
                (Lift, 3),
                (Drum, 1),
                (Lodge, 1),
                (Garden, 1),
                (House, 1),
                (Kettle, 1),
                (Kitchen, 1),
                (Store, 1),
                (Ballista, 1),
                (House, 2),
                (Lookout, 1),
                (Garden, 2),
                (Nest, 2),
            ],
            ..CAREFUL.town
        },
        ..CAREFUL
    },
];
