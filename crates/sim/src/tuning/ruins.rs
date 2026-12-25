//! The Fallen City in numbers. Noise is counted in thousandths of a permille,
//! like everything else that runs from 0 to [`FULL`]: 100 a tick are one permille
//! a second.

use super::FULL;

/// From here on nobody mends anything of their own accord, from the second on
/// they turn over in their beds, from the third on it is nearly too late. At
/// [`FULL`] they get up.
pub const STIR_CREEPS: i32 = 400_000;
pub const STIR_WARNS: i32 = 700_000;
pub const STIR_URGES: i32 = 900_000;
/// Those who are up lose us below this, and as long as it is louder than the
/// second more of them come.
pub const STIR_LOSES: i32 = 300_000;
pub const STIR_CALLS: i32 = 500_000;

/// Noise per tick: standing or lying, and walking at each `Pace`. The first only
/// while everybody holds on besides.
pub const STIR_BREATH: i32 = -6_000;
pub const STIR_PACE: [i32; 4] = [-2_500, -800, 1_200, 4_500];
pub const STIR_DRUM: i32 = 600;
/// For each building site somebody hammers at, each house on a deck, each
/// gatherer at wood or stone and everybody who strikes.
pub const STIR_BUILDS: i32 = 500;
pub const STIR_CREAKS: i32 = 100;
pub const STIR_BREAKS: i32 = 150;
pub const STIR_FIGHTS: i32 = 1_500;
/// A beast that is crimson or worse, or goaded.
pub const STIR_GROWLS: i32 = 600;

/// Noise that is made all at once.
pub const NOISE_HORN: i32 = 250_000;
pub const NOISE_STOMP: i32 = 200_000;
pub const NOISE_TOSS: i32 = 120_000;
pub const NOISE_ROAR: i32 = 350_000;
pub const NOISE_SHAKE: i32 = 600_000;
/// One of ours has been hurt.
pub const NOISE_SCREAM: i32 = 200_000;
pub const NOISE_BELL: i32 = 180_000;

/// Of what makes noise all the time a town can have so much and still get through.
pub const STIR_SUITS: i32 = 2;

/// On the first units of a land nothing bad happens. One should be able to look.
pub const LAND_PEACE: i32 = 400_000;

// ----------------------------------------------------------- the Hushed

/// So many come out of their doors at once, and the next ones after so many ticks.
pub const HUSHED_GROUP: (i32, i32) = (3, 4);
pub const HUSHED_NEXT: u32 = 150;
/// Where these doors are, seen from the beast's centre, one after the other.
pub const HUSHED_DOORS: [i32; 4] = [330_000, -260_000, 380_000, -310_000];
pub const HUSHED_RISES: u32 = 12;
pub const HUSHED_WALK: i32 = 3_600;
/// Among the houses, and up the flank without a hook, permille per tick.
pub const HUSHED_PROWLS: i32 = 1_500;
pub const HUSHED_CLIMBS: i32 = 25;
/// They hear a hammer, a fight or the drum from so far.
pub const HUSHED_HEARS: i32 = 90_000;
pub const HUSHED_BLOW: (i32, i32) = (400_000, 400_000);
pub const HUSHED_WAIT: i32 = 20;
/// Whoever stands this close to one that listens is touched with this chance in a
/// second, permille.
pub const HUSHED_GRASP: i32 = 14_000;
pub const HUSHED_TOUCHES: i32 = 15;

// ----------------------------------------------------------- the Ringer

/// He can be seen from here on. He wakes if it is louder than [`STIR_CREEPS`] when
/// we are this close, and hears a horn from as far.
pub const RINGER_SEEN: i32 = 1_100_000;
pub const RINGER_HEARS: i32 = 500_000;
/// So far behind us he stops ringing.
pub const RINGER_PAST: i32 = 150_000;
/// Ticks to get up, from one stroke to the next, and until the bell sounds.
pub const RINGER_WAKES: u32 = 12;
pub const RINGER_RINGS: u32 = 50;
pub const RINGER_SOUNDS: u32 = 5;
pub const RINGER_REELS: u32 = 10;
/// Stone from his bell, and spirit it costs to have slain him, permille.
pub const RINGER_BELL: i32 = 12;
pub const RINGER_MOURNED: i32 = 60;

// ----------------------------------------------------- behind the curtain

/// The herbs let the child sleep for so long. Then everybody is glad of it.
pub const CHILD_SLEEPS: u32 = 2_400;
pub const CHILD_CHEERS: i32 = 90;

const _: () = assert!(STIR_LOSES < STIR_CREEPS && STIR_CALLS < STIR_WARNS && STIR_URGES < FULL);
