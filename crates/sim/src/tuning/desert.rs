//! The Dune Sea in numbers. Heat is counted in thousandths of a permille, like
//! everything else that runs from 0 to [`FULL`]: 100 a tick are one permille a second.

use super::{Changes, FOE_GONE, FULL, PACE_SPEED, READY_AHEAD};
use crate::api::SkyPower;

/// From here on every step takes more strength and everybody is hungrier, up to the
/// most at [`FULL`]. Moss gardens wilt from the second on.
pub const HEAT_TELLS: i32 = 300_000;
pub const HEAT_WILTS: i32 = 500_000;
/// There is a warning, somebody drops every now and then, nobody climbs down any
/// more, and it is nearly too late. At [`FULL`] the beast lies down.
pub const HEAT_WARNS: i32 = 600_000;
pub const HEAT_FELLS: i32 = 700_000;
pub const HEAT_KEEPS: i32 = 800_000;
pub const HEAT_URGES: i32 = 900_000;
/// It gets up again here, and cools down so fast until then: ten seconds.
pub const HEAT_RISES: i32 = 850_000;
pub const HEAT_LIES: i32 = -1_500;

/// Heat per tick in the sun while the beast stands, and what each `Pace` adds. For the
/// same way haste costs less than the steady pace.
pub const HEAT_SUN: i32 = 1_000;
pub const HEAT_PACE: [i32; 4] = [0, 300, 600, 1_200];
/// Under the ribs, standing and walking. Whoever is hot has to stand there longer than
/// those under the mounds take to get up, and whoever only ever walks through them does
/// not get behind the dunes without harm.
pub const HEAT_SHADE: [i32; 2] = [-5_000, -1_000];
/// At night, in a sandstorm, close to the frost and everywhere beyond the dunes.
pub const HEAT_COOLS: i32 = -3_000;
/// The clouds of the frost are a shade as long as it needs less than so many ticks.
pub const FROST_SHADES: u32 = 750;

/// What it changes at its worst, and what the sun does to a rest.
pub const HEATED: Changes = &[(SkyPower::Strain, 800), (SkyPower::Hunger, 500)];
pub const WILTED: Changes = &[(SkyPower::Garden, -1_000)];
pub const SUNLIT: Changes = &[(SkyPower::Recovery, -600)];
/// Strength haste takes on the hard sand, permille of what it takes anywhere else: while
/// the beast still has so much of it, and once it breaks through the crust with every step.
pub const DUNES_HASTE: [i32; 2] = [350, 2_500];
pub const HASTE_NEEDS: i32 = 500_000;
/// Strength the beast should have left behind the dunes, or it is told at the fork that it
/// is too tired for them, unless so many ticks of rest are enough for that. And the same
/// where the next shade begins.
pub const CROSSED_WITH: i32 = 200_000;
pub const WORTH_A_REST: u32 = 50;
pub const ARRIVES_WITH: i32 = 10_000;
/// The night is for walking: every step is easy, and nobody is thirsty. But the beast does
/// not close an eye as long as somebody is on the way to it. And it is cold: permille of
/// the greatest cold there is, and no more than the gardens bear.
pub const DUNES_AT_NIGHT: Changes = &[(SkyPower::Strain, -700), (SkyPower::Hunger, -500)];
pub const WAKEFUL: Changes = &[(SkyPower::Recovery, -800)];
pub const DUNES_CHILL: i32 = 200;

/// Ticks until the first one drops, between two of them, and life they have left.
pub const FAINT_FIRST: u32 = 30;
pub const FAINT_EVERY: u32 = 120;
pub const FAINT_LEAVES: i32 = 350_000;

// ------------------------------------------------------------- the ribs

/// From the middle of the ribs to both ends of their shade.
pub const RIBS_HALF: i32 = 120_000;
/// Without a scout nobody can tell from further away whether somebody lies there.
pub const MOUNDS_KNOWN: i32 = READY_AHEAD;
/// Whatever asks for an answer stands so far behind the ribs before it, so that the
/// beast does not have to stop under them.
pub const TALE_FROM_RIBS: i32 = 340_000;
/// Archers find us there only so often, permille.
pub const RIBS_HIDE: i32 = 500;

// -------------------------------------------------------------- the Dry

/// Danger that lies in the shade, permille of what a leg has anywhere else, and what
/// of that belongs to the first group. The second one is larger by so many at least.
/// It is much, because nobody has to wake them.
pub const DRY_SHARE: i32 = 1_300;
pub const DRY_FIRST: i32 = 400;
pub const DRY_GROUP: (i32, i32) = (4, 14);
pub const DRY_MORE: i32 = 2;
/// The same before the gate, if we come there at night.
pub const DRY_GATE: (i32, i32) = (9, 14);
/// They lie under their mounds from here on. Further away nobody is kept.
pub const DRY_LIES: i32 = 1_020_000;
/// Ticks the beast stands beside them until they get up, and how close somebody
/// gathers for the same. At night whoever comes this close is enough.
pub const DRY_WAKES: u32 = 50;
pub const DRY_HEARS: i32 = 100_000;
pub const DRY_SCENTS: i32 = 300_000;
/// A beast in a hurry is heard so far ahead: they are up when it gets there.
pub const DRY_HEARS_HOOVES: i32 = 200_000;
/// At night the first ones set out after so many ticks and the next after so many
/// more, and nobody comes from further away than this.
pub const DRY_SETS_OUT: u32 = 40;
pub const DRY_NEXT: u32 = 240;
pub const DRY_COMES: i32 = 520_000;
/// Room between two of them on the road, so that no single blow meets them all.
pub const DRY_APART: i32 = 45_000;
/// Out of the sand, along the road, up the legs, permille per tick, and among the
/// houses. A beast that walks at its steady pace leaves them behind, a slow one does not.
pub const DRY_RISES: u32 = 12;
pub const DRY_WALK: i32 = 1_600;
/// So far behind its centre they have lost it.
pub const DRY_LOSES: i32 = 260_000;
pub const DRY_CLIMBS: i32 = 20;
pub const DRY_PROWLS: i32 = 1_500;
/// Ticks on the knees, food it takes, and the life it gives.
pub const DRY_DRINKS: u32 = 30;
pub const DRY_THIRST: i32 = 10;
pub const DRY_SWELLS: i32 = 2;
/// Chance that one of them still carries something, permille, and pieces of it.
pub const DRY_LOOT: (i32, i32) = (150, 6);
pub const DRY_BLOW: (i32, i32) = (250_000, 350_000);
pub const DRY_WAIT: i32 = 22;
/// Ticks in the light until they turn to dust: thirsty, and when they have drunk.
pub const DRY_LASTS: [u8; 2] = [30, 150];
/// It is light enough for that below this darkness, permille.
pub const DRY_DARK: i32 = 500;
/// How long the dust takes to fall.
pub const DRY_CRUMBLES: u32 = 12;
/// Ticks they stand at the edge of the shade and look after us, until they lie down again.
pub const DRY_SETTLES: u32 = 60;
/// The first light of the morning comes towards us from so far ahead, so fast per tick,
/// and is behind the last of them after so many. Nobody outlasts it.
pub const DAWN_FROM: i32 = 600_000;
pub const DAWN_RUNS: i32 = 45_000;
pub const DAWN_LASTS: u32 = 40;

// ----------------------------------------------------------- the mirages

/// So many on a leg, and how close it takes to see that there is nothing.
pub const MIRAGES: (i32, i32) = (1, 2);
pub const MIRAGE_FADES: i32 = 300_000;
/// Ticks until whoever has gone down believes it, and spirit it costs, permille.
pub const MIRAGE_FOOLS: i32 = 40;
pub const MIRAGE_SADDENS: i32 = 20;

// ----------------------------------------------------------- the storm

/// How far ahead of us a sandstorm leaves a wreck, and the wood in it.
pub const WRECK_AHEAD: i32 = 480_000;
pub const WRECK_WOOD: i32 = 16;

const _: () = assert!(HEAT_WARNS < HEAT_FELLS && HEAT_RISES < FULL && HEAT_FELLS < HEAT_RISES);
const _: () = assert!(DRY_LIES + RIBS_HALF < FOE_GONE);
const _: () = assert!(DAWN_RUNS * DAWN_LASTS as i32 >= DAWN_FROM + FOE_GONE);
const _: () = assert!(PACE_SPEED[1] < DRY_WALK && DRY_WALK < PACE_SPEED[2] * 9 / 10);
