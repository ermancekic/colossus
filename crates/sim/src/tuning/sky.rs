//! Day, night and weather in numbers. What they change stands in tables, as
//! permille more or less than usual; the rules read it through `climate.rs`.

use super::{BROKEN_BELOW, DOWN_BELOW, LIMPS_BELOW};
use crate::api::{DayPart, SkyPower, Weather};

/// Ticks of each part of the day, in the order of [`DayPart::ALL`]. Whoever works
/// all day is tired after about as long as this.
pub const DAY: [u32; DayPart::ALL.len()] = [300, 1_800, 300, 900];
pub const DAY_TICKS: u32 = DAY[0] + DAY[1] + DAY[2] + DAY[3];
/// The night falls in the last ticks of the evening and lifts in its own last
/// ones, so that every morning, and with it every journey, begins in the light.
pub const NIGHT_FALLS: u32 = 200;
pub const NIGHT_LIFTS: u32 = 200;
/// On the last leg it is day again by this part of the way, permille.
pub const LIGHT_BY: i32 = 600;

/// More or less than usual, permille.
pub type Changes = &'static [(SkyPower, i32)];
/// What the night changes when it is quite dark: it is made for a rest. The second
/// is spared to both sides by whatever burns.
pub static NIGHT: Changes = &[(SkyPower::Sight, -300), (SkyPower::Recovery, 400)];
pub static DARKNESS: Changes = &[(SkyPower::Aim, -300)];
/// What every night in a row costs that a beast has not slept, and how many count.
/// It has slept once it has stood for so many ticks of one.
pub static SLEEPLESS: Changes = &[(SkyPower::Strain, 80)];
pub const SLEEPLESS_MOST: u32 = 3;
pub const BEAST_SLEEPS: u32 = 250;

/// What each weather changes in the middle of it.
pub static WEATHERS: [Changes; Weather::ALL.len()] = [
    // Rain puts out what burns, soaks every rope and drowns every noise.
    &[(SkyPower::Rope, -330), (SkyPower::Fire, -1_500), (SkyPower::Garden, 500), (SkyPower::Noise, -500)],
    // A storm shakes what stands on decks, see below.
    &[(SkyPower::Sway, 600), (SkyPower::Pace, -100)],
    // In the fog nobody finds us, but we have to feel our way.
    &[(SkyPower::Sight, -650), (SkyPower::Aim, -500), (SkyPower::Pace, -150)],
    // In the sand no arrow finds anybody.
    &[(SkyPower::Sight, -500), (SkyPower::Aim, -1_000), (SkyPower::Garden, -1_000), (SkyPower::Pace, -100)],
];
/// What each of them adds to or takes from the mood of the beast, permille.
pub const MOOD_WEATHER: [i32; Weather::ALL.len()] = [-20, -60, 0, -60];
/// In the middle of these nobody new sets out against us.
pub const PEACEFUL: [bool; Weather::ALL.len()] = [false, true, true, true];

// ---------------------------------------------------------------- night

/// From so much darkness on, permille, attackers are nothing but torches, until
/// they are this close or a scout can tell.
pub const DARK: i32 = 500;
pub const TORCHES_TELL: i32 = 330_000;
/// More hounds roam at night: then every so many-th tick counts.
pub const HOUND_ROAMS_DARK: u32 = 2;
/// At night whoever has no watch to keep lies down below this. Guards, archers and
/// scouts sleep before it instead: in so many last ticks of the day, below the second.
pub const NIGHT_SLEEP_BELOW: i32 = 600_000;
pub const WATCH_SLEEP_BELOW: i32 = 650_000;
pub const WATCH_SLEEPS: u32 = 900;

/// The evening circle: how long the beast has to stand for it, how far into the
/// night there is still time, spirit it gives, permille, and how long they sit.
pub const CIRCLE_STANDS: u32 = 150;
pub const CIRCLE_LATEST: u32 = 300;
pub const CIRCLE_CHEERS: i32 = 80;
pub const CIRCLE_SITS: (i32, i32) = (150, 260);
/// If more than one in so many starves, nobody wants to hear a story.
pub const CIRCLE_STARVES: usize = 3;

/// A single light by the road: chance for one in a night, permille, ticks into the
/// night, and how far ahead it is seen.
pub const LIGHT_CHANCE: i32 = 750;
pub const LIGHT_AFTER: (i32, i32) = (40, 240);
pub const LIGHT_AHEAD: (i32, i32) = (900_000, 1_300_000);
/// From here on we see for ourselves, and there it is behind us.
pub const LIGHT_TELLS: i32 = 450_000;
pub const LIGHT_BEHIND: i32 = 500_000;
/// Room between it and anything behind it that asks for an answer.
pub const LIGHT_APART: i32 = 300_000;
/// Spirit from a tree full of fireflies, permille.
pub const FIREFLIES_CHEER: i32 = 30;

// -------------------------------------------------------------- weather

/// How long a stretch of weather is, over which part of it at both ends it grows
/// and fades, and how fast it comes down the road towards us per tick.
/// Where there is too little room it is shorter, but nothing below the second is
/// worth a word.
pub const FRONT_LENGTH: i32 = 1_200_000;
pub const FRONT_LEAST: i32 = 400_000;
pub const FRONT_EDGE: i32 = 150_000;
pub const FRONT_DRIFTS: i32 = 800;
/// Where on a leg it begins when the way there is chosen, permille of its length.
pub const FRONT_FROM: (i32, i32) = (350, 600);
/// It can be seen on the road from so far away, and never shows up any closer than
/// the second. While something else asks for us it is only told from the third on.
pub const FRONT_SEEN: i32 = 1_800_000;
pub const FRONT_WARNS: i32 = 800_000;
pub const FRONT_URGES: i32 = 500_000;
/// The wind that comes with it, permille. It blows from where it comes.
pub const WIND: [i32; Weather::ALL.len()] = [-350, -1_000, 0, -900];

/// What is left in the rain of the way the frost shies back from a fire on the
/// road, permille.
pub const RAIN_LEAVES: i32 = 500;

/// Which weather comes in gusts, and how many ticks lie between two of them. After
/// something else has asked for us there are at least so many until the next.
pub const GUSTY: Weather = Weather::Storm;
pub const GUST_EVERY: u32 = 140;
pub const GUST_WARNS: u32 = 50;
/// Condition a gust costs everything on decks that stands firm, permille, and more
/// with every leg. The more they sway the more it is, up to twice as much, and
/// while all hold on only this part of it. Nothing breaks from it.
pub const GUST_HARMS: i32 = 90;
pub const GUST_HARDER: i32 = 18;
pub const GUST_BRACED: i32 = 300;
pub const GUST_LEAVES: i32 = BROKEN_BELOW;
/// Chance that it throws somebody down who is out on a deck or on a rope and does
/// not hold on, permille.
pub const GUST_THROWS: i32 = 90;

/// A roar tears the fog open for so long, and it closes again in the last ticks.
pub const FOG_TORN: u32 = 100;
pub const FOG_CLOSES: i32 = 20;

/// Life that sand takes per tick from everybody on the ground. It lets go of them
/// before they go down.
pub const SAND_HURTS: i32 = 700;
pub const SAND_LEAVES: i32 = DOWN_BELOW + 50_000;
/// Below this they turn back before they can only limp, and the most it takes from
/// travellers on their way to the rope.
pub const SAND_TURNS: i32 = LIMPS_BELOW + 100_000;
pub const SAND_WEARS: i32 = 300_000;
