//! The Shallow Sea in numbers: what a deep lets pass, what its waves take, how long
//! somebody swims, and what the Herons reach. The rules are in `lands/sea.rs` and
//! `lands/herons.rs`.

use super::Changes;
use crate::api::SkyPower;

/// The water carries so much of what is on the beast, permille, and a rest gives more
/// strength there.
pub const BUOYANCY: i32 = 600;
pub const FLOATS: Changes = &[(SkyPower::Recovery, 100)];
/// Red fades so much faster in salt water, permille.
pub const SALT: i32 = 3_000;
/// What is left of a speed on the ground where one has to row, permille.
pub const ROWS: i32 = 740;

/// From the middle of a deep to both ends.
pub const DEEP_HALF: i32 = 210_000;
/// What each deep of a leg lets pass dry when we get there at the steady pace, permille of
/// the comfortable load: less every time.
pub const DEEP_HOLDS: [(i32, i32); 2] = [(650, 710), (520, 580)];
/// It is ebb tide: that rises by one permille in so many ticks.
pub const EBB_TICKS: u32 = 5;
/// Where in a deep the waves come, permille of the way through it.
pub const WAVES_AT: [i32; 3] = [220, 480, 740];
/// Whoever stands or dawdles there gets another one after so many ticks.
pub const WAVE_AGAIN: u32 = 80;
/// An encounter stands so far beyond the end of one, at least.
pub const TALE_AFTER_DEEP: i32 = 200_000;
/// Nobody sets out in a boat so close to a deep, units before it.
pub const DEEP_NEAR: i32 = 60_000;
/// And so close the beast no longer wants a rest or a slow walk.
pub const DEEP_CALLS: i32 = 300_000;

/// So long before a deep we are told that we are too heavy for it, ticks.
pub const DEEP_TOLD: u32 = 600;

/// What each wave takes of the goods that stand on the back, and of the condition of the
/// buildings there, for each permille that we are too heavy, permille.
pub const WAVE_TAKES: [i32; 3] = [3_000, 1_500, 1_500];
pub const WAVE_BREAKS: [i32; 3] = [0, 2_500, 2_000];
/// Only the last one brings anything down: before that so much holds, permille.
pub const WAVE_LEAVES: i32 = 150;
/// Whatever stands at the edge of the back takes so much more, permille.
pub const WAVE_EDGE: i32 = 500;
/// From so much on the last one tears off what stands outermost, permille.
pub const WAVE_TEARS: i32 = 100;
/// Chance that somebody who stands on the back and does not hold on goes overboard, for
/// each permille that we are too heavy, and at most, permille.
pub const WAVE_WASHES: i32 = 1_500;
pub const WAVE_WASHES_MOST: i32 = 400;
/// How deep they fall then: a splash, and they swim.
pub const WASHED_FROM: i32 = 12_000;

/// The beast goes under with all that on its back: health it loses to each wave for every
/// permille that we are too heavy, permille.
pub const WAVE_CHOKES: i32 = 180;

/// How fast somebody swims, so that nobody gets back to a beast that just walks on, for how
/// many ticks, and how far they are warned before that.
pub const SWIMS: i32 = 1_900;
pub const SWIM_TICKS: u32 = 400;
pub const SWIM_WARNS: u32 = 150;

/// Units between two things that drift by, and what is in them.
pub const FLOTSAM_GAP: (i32, i32) = (330, 520);
pub const FLOTSAM: (i32, i32) = (3, 6);

/// Units they need before the next deep or the shore, or they would hardly be here before
/// they have to stop again. And so much water ahead for the first of them to stand in.
pub const HERONS_NEED: i32 = 750_000;
/// As high as masts they are seen sooner than anybody else would tell us, and are here so many
/// ticks after that.
pub const HERONS_COME: (i32, i32) = (100, 130);
pub const HERONS_STAND: i32 = 200_000;
/// Tempo of a Heron, and how far from us one of them turns in.
pub const HERON_WALK: i32 = 3_400;
/// How high its basket hangs, and how far ahead of what it wants it stands.
pub const HERON_HEIGHT: i32 = 200_000;
pub const HERON_ARM: i32 = 34_000;
/// Units between two of them on the way to us.
pub const HERON_GAP: i32 = 64_000;
/// Ticks between the first steps of two of them.
pub const HERON_APART: i32 = 25;
/// Ticks the hook goes out, when it has got something, and how long it takes to haul it in.
pub const HERON_REACHES: u32 = 14;
pub const HERON_HOOKS: u32 = 9;
pub const HERON_HAULS: u32 = 30;
/// Ticks between two pulls, pieces of a good in one of them, and pulls before it has enough.
pub const HERON_WAIT: (i32, i32) = (25, 45);
pub const HERON_LOOT: i32 = 6;
pub const HERON_PULLS: u8 = 3;
/// Where no goods stand up there the hook goes further down every other time, for half of
/// that. Otherwise it tears at the roof: so much of its condition, permille.
pub const HERON_TEARS: i32 = 130;
/// How close to the hook somebody has to be to be the better catch, and the chance that
/// they do not see it coming, permille: out there, and behind a window.
pub const HERON_GRABS: i32 = 26_000;
pub const HERON_CATCHES: i32 = 450;
pub const HERON_CATCHES_INSIDE: i32 = 200;
/// A stomp in the water makes a wave that topples whoever walks on stilts, that far from
/// the forelegs, and takes so much of their life.
pub const STOMP_WAVE: i32 = 150_000;
/// Chance that somebody we believed lost sits in the basket of the old one, permille.
pub const BASKET_FINDS: i32 = 500;

/// Nobody keeps the light any more.
pub const UNLIT: Changes = &[(SkyPower::Sight, -250)];
/// What the chair weighs.
pub const CHAIR_WEIGHT: i32 = 60;
/// What our own goods buy from the sea: so much more every deep of this leg lets pass.
pub const TIDE_GIFT: i32 = 100;
/// The wave of somebody who comes up to see who was calling is as large as that of a deep
/// for which we are so much too heavy, permille.
pub const GREAT_WAVE: i32 = 120;
