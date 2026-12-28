//! The Sporewood in numbers: what grows on our roofs, what it is to be in bloom, and
//! what the edge of the wood costs. The rules are in `lands/fungal.rs` and
//! `lands/hosts.rs`.

use super::Changes;
use crate::api::SkyPower;

/// Under the hats one does not see far.
pub const HATS: Changes = &[(SkyPower::Sight, -250)];

/// Chance that a clean roof sprouts, permille a second: while we walk, and while the
/// beast stands.
pub const CAP_SPROUTS: [i32; 2] = [12, 30];
/// Ticks from the first sprout until a cap is ripe, red, and gone in a cloud.
pub const CAP_RIPE: u32 = 180;
pub const CAP_RED: u32 = 300;
pub const CAP_BURSTS: u32 = 420;
/// So many roofs one pair of free hands keeps clean on the way.
pub const ROOFS_PER_HAND: i32 = 4;
/// Ticks it takes to cut one, what it is as a meal, and below every third one there are
/// herbs.
pub const TRIM_TICKS: i32 = 40;
pub const CAP_FOOD: i32 = 3;
pub const HERBS_EVERY: u32 = 3;
pub const CAP_HERBS: i32 = 2;
/// How far the cloud goes, and the chance that somebody in it is in bloom, permille.
pub const CAP_REACH: i32 = 24_000;
pub const CAP_BLOOMS: i32 = 500;
/// Chance that somebody who has gathered down there comes back in bloom, permille.
pub const SPORES: i32 = 250;
/// Cold from which on no cap lives, permille.
pub const CAP_FREEZES: i32 = 250;

/// Whoever is in bloom works so much better, permille.
pub const BLOOM_WORKS: i32 = 300;
/// They stop so often to listen to the wood, and for so long, ticks.
pub const LISTENS_EVERY: u32 = 230;
pub const LISTENS_FOR: u32 = 18;
/// Herbs for one of them, and what the end of it leaves of food and sleep at most, and
/// takes of the spirit.
pub const BLOOM_HERBS: i32 = 2;
pub const BLOOM_LEAVES_FED: i32 = 200_000;
pub const BLOOM_LEAVES_REST: i32 = 150_000;
pub const BLOOM_TAKES_SPIRIT: i32 = 250_000;
/// Ticks beyond the border until it falls off, one after the other.
pub const BLOOM_FALLS: (i32, i32) = (100, 400);

/// So many units before its end the wood calls, and so many before it the last of all
/// other things has happened: nobody comes up any more, and nobody asks us anything.
pub const EDGE_CALLS: i32 = 400_000;
pub const EDGE_NEAR: i32 = 700_000;
/// So long they only stand there and listen before they go: time to take them in our arms.
pub const EDGE_LISTENS: u32 = 30;
/// So far before it the Hosts still come: they climb slowly, sit down, and want to stay a
/// while, and once the wood calls they go home.
pub const HOSTS_NEED: i32 = 1_500_000;
/// And so much earlier they set out, because something else may still ask for an answer then.
pub const HOSTS_SLACK: i32 = 400_000;
/// Ticks for which an arm around somebody is enough. After that one of them tears away
/// every so many ticks.
pub const EDGE_HOLDS: u32 = 220;
pub const EDGE_TEARS: u32 = 10;
/// How close one has to be to hold somebody, and where one stands then.
pub const HOLD_REACH: i32 = 12_000;
pub const HOLD_SIDE: i32 = 7_000;
/// Room for each pair, so that one can tell who holds whom.
pub const PAIR_TAKES: i32 = 26_000;

/// Whoever stays goes back so far between the stems, and turns around.
pub const STAYS_BACK: i32 = 45_000;

/// The Hosts take their time, on the road, on the flank and among the houses.
pub const HOST_WALK: i32 = 1_500;
pub const HOST_CLIMBS: i32 = 13;
pub const HOST_PROWLS: i32 = 1_200;
/// Units between two who climb side by side.
pub const HOST_APART: i32 = 16_000;
/// Ticks they have an arm around somebody until they are in bloom, and sit there after it.
pub const HOST_EMBRACES: u32 = 50;
pub const HOST_RESTS: i32 = 30;
/// Where they sit, beside somebody.
pub const HOST_SIDE: i32 = 8_000;
/// How far the cloud goes when one of them dies among the houses, and the chance to be in
/// bloom in it, permille.
pub const HOST_REACH: i32 = 40_000;
pub const HOST_BLOOMS: i32 = 500;
/// They hold on to us and to nothing else: chance that a shake throws one of them off.
pub const SHAKES_HOSTS: i32 = 850;

/// So many sit for longer at the table than the others.
pub const TABLE_BLOOMS: usize = 4;
/// What forty red caps do to a hungry beast, and for how many ticks it dreams of them.
pub const CAPS_FEED: i32 = 400_000;
pub const DREAM_TICKS: u32 = 400;

/// Ticks one of our dead lies on the back until the moss begins, and until they get up.
pub const MOSS_FROM: u32 = 150;
pub const DEAD_RISE: u32 = 400;
