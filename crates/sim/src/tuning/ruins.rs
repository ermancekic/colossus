//! The Fallen City in numbers. Noise is counted in thousandths of a permille,
//! like everything else that runs from 0 to [`FULL`]: 100 a tick are one permille
//! a second.

use super::FULL;
use crate::api::{Goods, SiteKind};

/// From here on nobody mends anything of their own accord, until it is quieter than
/// [`STIR_LOSES`], from the second on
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
pub const STIR_PACE: [i32; 4] = [-2_500, -1_500, 1_200, 4_500];
pub const STIR_DRUM: i32 = 600;
/// For each building site somebody hammers at, each house on a deck and each
/// gatherer at wood or stone.
pub const STIR_BUILDS: i32 = 500;
pub const STIR_CREAKS: i32 = 100;
pub const STIR_BREAKS: i32 = 150;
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
/// A blow among the houses, theirs or ours, and about how many ticks lie between
/// two blows of the same hand.
pub const NOISE_BLOW: i32 = 15_000;
pub const BLOW_EVERY: i32 = 10;

/// What a stop takes back, for the reckoning at the fork: from a warning until
/// nobody turns over any more.
pub const STOP_TAKES: i32 = 700_000;

/// On the first units of a land nothing bad happens. One should be able to look.
pub const LAND_PEACE: i32 = 400_000;
/// So close to the border nobody gets up any more: we would be gone. Whoever is
/// among us by then comes along, and goes on looking for so many ticks at most.
pub const HUSHED_LAST: i32 = 200_000;
pub const HUSHED_FOLLOW: u32 = 200;
/// From the end of the journey back to the gate. The picture has it there, and the
/// city ends there.
pub const GATE_BEFORE_END: i32 = 590_000;

// ----------------------------------------------------------- the Hushed

/// So many come out of their doors at first, and each time one more. There are at
/// least two groups of them, however small the town. The next ones come after so many
/// ticks, or a while after the last ones as soon as something is as loud as a cry.
pub const HUSHED_GROUP: i32 = 3;
/// Part of the danger of a leg that lies in its beds, permille: each of them brings
/// the next ones, so that they are worth more together.
pub const HUSHED_SHARE: i32 = 800;
pub const HUSHED_LEAST: i32 = 2 * HUSHED_GROUP + 1;
pub const HUSHED_NEXT: u32 = 150;
pub const HUSHED_SOON: u32 = 50;
/// Each of them comes out of the door nearest to one of these places, seen from
/// the beast's centre, or from the road itself if every door on that side is closer
/// to the beast or farther away than this. From a door that is taken they come one behind the
/// other.
pub const HUSHED_FROM: [i32; 4] = [330_000, -260_000, 380_000, -310_000];
pub const HUSHED_DOORS: std::ops::RangeInclusive<i32> = 160_000..=600_000;
pub const HUSHED_APART: i32 = 5_000;
/// Ticks to get up and out of the door, and to lie down again.
pub const HUSHED_RISES: u32 = 12;
pub const HUSHED_WALK: i32 = 3_600;
/// Among the houses, and up the flank without a hook, permille per tick.
pub const HUSHED_PROWLS: i32 = 1_500;
pub const HUSHED_CLIMBS: i32 = 25;
/// They hear a hammer, a fight or the drum from so far.
pub const HUSHED_HEARS: i32 = 90_000;
pub const HUSHED_BLOW: (i32, i32) = (400_000, 400_000);
pub const HUSHED_WAIT: i32 = 20;
/// Life they leave everybody on the first legs, see [`UNDEFIED_FROM`](super::UNDEFIED_FROM).
pub const HUSHED_LEAVES: i32 = 50_000;
/// Ticks one of them stands over somebody who has gone down, before the next one.
pub const HUSHED_STOOPS: u32 = 60;
/// And so many ticks until they hear the breath of somebody who lies there, once
/// nobody else is left to be heard. Not on the first legs.
pub const HUSHED_HEARKENS: u32 = 60;
/// Spirit it costs to have slain one of them, and all of them on one leg, permille.
pub const HUSHED_MOURNED: i32 = 15;
pub const HUSHED_MOURNED_MOST: i32 = 120;

// ----------------------------------------------------------- the open houses

/// What stands before the houses once nobody lives there any more: how much of it,
/// how far ahead of the beast's centre at least, and how far apart.
pub const FINDS: [(SiteKind, i32); 2] = [(SiteKind::Berries, 44), (SiteKind::Herbs, 14)];
pub const FIND_FROM: i32 = 400_000;
pub const FIND_GAP: i32 = 260_000;
/// From the middle of the house to where it lies, beside the door.
pub const FIND_BESIDE: i32 = -30_000;

// ------------------------------------------------- those who woke nobody

/// What somebody lets down to us from the last window, if nobody has got up because
/// of us. And we have slept well ourselves: joy, permille, and strength of the beast.
pub const QUIET_BASKET: Goods = [0, 0, 16, 6];
pub const QUIET_CHEERS: i32 = 60;
pub const QUIET_RESTS: i32 = 120_000;

// ---------------------------------------------------- those who sleepwalk

/// Once somebody creeps about, so many ticks lie between two of them.
pub const WALKER_EVERY: (i32, i32) = (250, 350);
/// And none in so many ticks after we have been told of the last watchman.
pub const WALKER_AFTER: u32 = 40;
/// He comes out of a door ahead of us, seen from the beast's centre, best of all from
/// the one nearest to the second.
pub const WALKER_DOORS: std::ops::RangeInclusive<i32> = 400_000..=720_000;
pub const WALKER_DOOR: i32 = 540_000;
/// So far he comes towards us before he goes back to bed. Walking on as before we
/// meet him on that way.
pub const WALKER_WAY: i32 = 160_000;
pub const WALKER_PACE: i32 = 1_200;
/// Our feet are beside him from so far, and so many ticks of loud steps wake him.
pub const WALKER_HEARS: i32 = 110_000;
pub const WALKER_HEEDS: u8 = 10;
/// He cries out.
pub const NOISE_WALKER: i32 = 250_000;

// ----------------------------------------------------------- the street

/// Room of a house, and of an arch with both of its pillars.
pub const HOUSE_ROOM: i32 = 134_000;
pub const ARCH_ROOM: i32 = 230_000;
/// Houses side by side at most, and how far they may stand from what is before them.
pub const HOUSES_IN_A_ROW: i32 = 2;
pub const STREET_SLACK: i32 = 40_000;
/// Behind one site in so many there is an arch, if it has the room: at most two on
/// a leg.
pub const ARCH_EVERY: u32 = 5;
/// From the middle of each house to its door. The pictures have it there.
pub const HOUSE_DOORS: [i32; 4] = [0, 35_000, 3_000, 0];
/// The look that comes after those of the houses.
pub const ARCH: usize = HOUSE_DOORS.len();
/// Room to both sides that is kept free around a site, the Ringer, something that
/// asks for a decision, the same if it is wide, and the border of the land.
pub const SITE_TAKES: i32 = 36_000;
pub const MARK_TAKES: i32 = 60_000;
pub const TALE_TAKES: i32 = 100_000;
pub const WIDE_TALE_TAKES: i32 = 150_000;
pub const BORDER_TAKES: i32 = 50_000;
/// The street can be seen from so far.
pub const STREET_SEEN: i32 = 1_100_000;

// ----------------------------------------------------------- the Ringer

/// He can be seen from here on. He wakes if it is louder than [`STIR_CREEPS`] when
/// we are this close, and hears a horn from as far.
pub const RINGER_SEEN: i32 = 1_100_000;
/// From here on we are told of him.
pub const RINGER_GREETS: i32 = 900_000;
/// Before the gate he does not sleep: he hears us from so much noise on. And so far
/// from the gate he stands at least.
pub const RINGER_LISTENS: i32 = 250_000;
pub const MARK_BEFORE_GATE: i32 = 250_000;
pub const RINGER_HEARS: i32 = 500_000;
/// So far behind us he stops ringing.
pub const RINGER_PAST: i32 = 150_000;
/// Ticks to get up, from one stroke to the next, and until the bell sounds: the first
/// time five seconds after he has heard us.
pub const RINGER_WAKES: u32 = 45;
pub const RINGER_RINGS: u32 = 50;
pub const RINGER_SOUNDS: u32 = 5;
pub const RINGER_REELS: u32 = 10;
/// Stone from his bell, and spirit it costs to have slain him, permille.
pub const RINGER_BELL: i32 = 12;
pub const RINGER_MOURNED: i32 = 60;
/// Joy of having got past him unheard, permille.
pub const RINGER_CHEERS: i32 = 50;

// ----------------------------------------------------- behind the curtain

/// The herbs let the child sleep for so long. Then everybody is glad of it.
pub const CHILD_SLEEPS: u32 = 2_400;
pub const CHILD_CHEERS: i32 = 90;

const _: () = assert!(STIR_LOSES < STIR_CREEPS && STIR_CALLS < STIR_WARNS && STIR_URGES < FULL);
