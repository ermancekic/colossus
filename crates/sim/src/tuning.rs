//! Every number that decides how the game plays, in one place.
//!
//! Times are ticks (10 per second), lengths milli-units, speeds milli-units
//! per tick. Stats of the beast and of people run from 0 to [`FULL`], shares
//! are permille.

use crate::api::{BuildingKind, BuildingSpec, Goods, Job};

pub const FULL: i32 = 1_000_000;

// ------------------------------------------------------------- the back

pub const COLUMNS: u8 = 20;
pub const COLUMN: i32 = 16_000;
/// Left edge of column 0, seen from the beast's centre.
pub const BACK_LEFT: i32 = -160_000;
pub const TAIL: i32 = -200_000;
/// Height of the back over the ground and of a deck over the back.
pub const BACK_HEIGHT: i32 = 160_000;
pub const DECK_HEIGHT: i32 = 50_000;
/// Where the rope hangs, from the left edge of a lift.
pub const ROPE_OFFSET: i32 = 27_000;
/// Where the ladder stands, from the left edge of a deck.
pub const LADDER_OFFSET: i32 = 6_000;

// ----------------------------------------------------------------- beast

/// Speed per `Pace`. More speed beats the frost but makes gathering a race.
pub const PACE_SPEED: [i32; 4] = [0, 1_200, 2_000, 3_200];
/// Change of speed per tick. Low values make the beast feel heavy.
pub const ACCELERATION: i32 = 60;
/// Satiety lost per tick for each `Pace`.
pub const HUNGER: [i32; 4] = [104, 167, 208, 303];
/// Stamina lost per tick for each `Pace`.
pub const STRAIN: [i32; 4] = [0, 128, 278, 725];
/// Stamina won back per tick at rest: full after 90 seconds.
pub const RECOVERY: i32 = 1_111;
/// Satiety per tick from grass while standing in the meadow.
pub const GRASS: i32 = 500;

/// Largest slowdowns, permille of the speed.
pub const SLOW_LEAN: i32 = 350;
pub const SLOW_LOAD: i32 = 400;
pub const SLOW_TIRED: i32 = 250;
pub const SLOW_HUNGRY: i32 = 200;
/// Below these the slowdown for tired and hungry legs sets in.
pub const TIRED_BELOW: i32 = 300_000;
pub const HUNGRY_BELOW: i32 = 250_000;
/// Part of a highland leg's steepness that also costs speed.
pub const STEEP_SPEED_SHARE: i32 = 300;

/// Extra strain at full lean and at full cold, permille.
pub const LEAN_STRAIN: i32 = 900;
pub const COLD_STRAIN: i32 = 300;
/// Strain a drummer takes off, permille.
pub const DRUM_RELIEF: i32 = 200;

/// Health lost per tick with an empty stomach, no strength, full overload and full cold.
pub const HURT_HUNGER: i32 = 280;
pub const HURT_TIRED: i32 = 140;
pub const HURT_LOAD: i32 = 220;
pub const HURT_COLD: i32 = 670;
pub const HURT_HUNGER_BELOW: i32 = 150_000;
pub const HURT_TIRED_BELOW: i32 = 80_000;
/// Load in permille of comfort where the back starts to hurt.
pub const HURT_LOAD_ABOVE: i32 = 1_200;
/// Cold hurts only from here on, permille.
pub const HURT_COLD_ABOVE: i32 = 300;
/// Health won back per tick when nothing hurts.
pub const HEAL: i32 = 60;

/// Its own will: grazes below this satiety, for this long.
pub const GRAZE_BELOW: i32 = 120_000;
pub const GRAZE_TICKS: u32 = 200;
/// Lies down at zero stamina and gets up again here.
pub const EXHAUSTED_UNTIL: i32 = 350_000;

/// Hand-feeding: portion, satiety per piece, pause between two portions.
pub const FEED_PORTION: i32 = 12;
pub const FOOD_VALUE: i32 = 8_000;
pub const FEED_WAIT: u32 = 80;
pub const PET_WAIT: u32 = 100;
/// Anger that a full portion or a good scratch takes away. Both together avert a shake.
pub const FEED_CALMS: i32 = 120_000;
pub const PET_CALMS: i32 = 120_000;

// ------------------------------------------------------------------ mood

/// Mood when nothing speaks for or against it, permille.
pub const MOOD_BASE: i32 = 620;
/// Mood moves a 250th of the way to its target each tick: about 25 seconds.
pub const MOOD_INERTIA: i32 = 250;
/// Largest effect of each cause, permille.
pub const MOOD_FED: i32 = 60;
pub const MOOD_HUNGRY: i32 = 260;
pub const MOOD_RESTED: i32 = 40;
pub const MOOD_TIRED: i32 = 170;
pub const MOOD_LEAN: i32 = 240;
pub const MOOD_LOAD: i32 = 260;
pub const MOOD_HASTE: i32 = 130;
pub const MOOD_HASTE_DRUM: i32 = 60;
pub const MOOD_SLOW: i32 = 20;
pub const MOOD_PAUSE: i32 = 50;
pub const MOOD_COLD: i32 = 220;
pub const MOOD_PAIN: i32 = 220;
/// Bounds of the remembered good and bad deeds.
pub const SOOTHED_MAX: i32 = 160;
pub const MEMORY_MAX: i32 = 200;
/// Lean and load the beast does not mind, permille.
pub const LEAN_FREE: i32 = 120;
pub const LOAD_FREE: i32 = 850;
/// Lean and load beyond the free part where the effect is complete.
pub const LEAN_SPAN: i32 = 380;
pub const LOAD_SPAN: i32 = 450;
/// Care and memories fade by one part in so many per tick.
pub const SOOTHED_FADES: i32 = 600;
pub const MEMORY_FADES: i32 = 900;
pub const PET_SOOTHES: i32 = 70;
pub const FEED_SOOTHES: i32 = 30;

/// Anger grows below this mood, and fills up in this time at mood zero.
pub const ANGER_BELOW: i32 = 300_000;
pub const ANGER_TICKS: i32 = 350;
pub const ANGER_COOLS: i32 = 2_500;
/// The town is warned when anger passes this point.
pub const RESTLESS_AT: i32 = 250_000;
/// Below this the shake is averted.
pub const AVERTED_BELOW: i32 = 800_000;
pub const BRISTLE_TICKS: u32 = 70;
pub const SHAKE_TICKS: u32 = 35;
/// Nobody holds on longer than this at a stretch.
pub const BRACE_TICKS: u32 = 250;
/// The beast feels better after a good shake, permille of mood.
pub const SHAKE_RELIEF: i32 = 80;

/// Pause between wishes and time to grant one.
pub const WISH_PAUSE: (i32, i32) = (700, 1_300);
pub const WISH_TICKS: u32 = 300;
/// A rest counts as granted after standing this long.
pub const WISH_REST_TICKS: u32 = 60;
pub const WISH_GRANTED: i32 = 120;
pub const WISH_IGNORED: i32 = 60;

// --------------------------------------------------------------- shaking

/// Damage in permille: average and how far a throw may be off.
pub const SHAKE_DAMAGE: i32 = 380;
pub const SHAKE_SPREAD: i32 = 180;
pub const SHAKE_DECK: i32 = 1_700;
/// Extra at the very edge of the back.
pub const SHAKE_EDGE: i32 = 500;
pub const SHAKE_UNFINISHED: i32 = 1_500;
pub const SHAKE_BRACED: i32 = 250;
/// Chance to be thrown off when standing outside, permille.
pub const THROWN_BACK: i32 = 120;
pub const THROWN_DECK: i32 = 280;
pub const THROWN_BRACED: i32 = 10;

// ------------------------------------------------------ weight and stores

pub const GOODS_WEIGHT: Goods = [2, 5, 1, 1];
pub const PERSON_WEIGHT: i32 = 3;
/// What a healthy beast carries without trouble; a sick one carries less.
pub const COMFORT: i32 = 1_000;
pub const COMFORT_SICK: i32 = 700;
/// Distance at which the comfortable load would mean full lean, units.
pub const LEAN_ARM: i32 = 80;
/// Weight on decks that means full sway.
pub const SWAY_FULL: i32 = 400;

pub const START_GOODS: Goods = [44, 4, 64, 4];
pub const START_PEOPLE: usize = 6;
/// Food the keepers leave to the people unless told otherwise.
pub const START_RESERVE: u16 = 25;

// ------------------------------------------------------------- buildings

const fn spec(kind: BuildingKind, width: u8, cost: Goods, weight: i32, build_ticks: u32) -> BuildingSpec {
    BuildingSpec {
        kind,
        width,
        cost,
        weight,
        beds: 0,
        storage: 0,
        job: None,
        slots: 0,
        build_ticks,
        ground_only: false,
    }
}

/// In the order of [`BuildingKind::ALL`]. `build_ticks` is the time one pair
/// of hands needs.
pub static BUILDINGS: [BuildingSpec; 11] = [
    BuildingSpec { storage: 140, ground_only: true, ..spec(BuildingKind::Hearth, 3, [0; 4], 60, 100) },
    BuildingSpec { beds: 2, ..spec(BuildingKind::Tent, 2, [10, 0, 0, 0], 20, 150) },
    BuildingSpec { beds: 5, ..spec(BuildingKind::House, 3, [18, 14, 0, 0], 80, 500) },
    BuildingSpec { storage: 120, ..spec(BuildingKind::Store, 3, [16, 4, 0, 0], 35, 300) },
    BuildingSpec {
        job: Some(Job::Gatherer),
        slots: 3,
        ground_only: true,
        ..spec(BuildingKind::Lift, 2, [14, 0, 0, 0], 25, 300)
    },
    BuildingSpec { job: Some(Job::Gardener), slots: 2, ..spec(BuildingKind::Garden, 4, [14, 0, 0, 2], 60, 300) },
    BuildingSpec { job: Some(Job::Cook), slots: 1, ..spec(BuildingKind::Kitchen, 3, [14, 10, 0, 0], 50, 400) },
    BuildingSpec { job: Some(Job::Keeper), slots: 2, ..spec(BuildingKind::Lodge, 3, [16, 6, 0, 4], 40, 400) },
    BuildingSpec { job: Some(Job::Drummer), slots: 1, ..spec(BuildingKind::Drum, 2, [12, 2, 0, 0], 30, 300) },
    BuildingSpec { job: Some(Job::Scout), slots: 1, ..spec(BuildingKind::Lookout, 2, [10, 0, 0, 0], 15, 200) },
    BuildingSpec { ground_only: true, ..spec(BuildingKind::Deck, 4, [16, 0, 0, 0], 25, 300) },
];

pub fn spec_of(kind: BuildingKind) -> &'static BuildingSpec {
    &BUILDINGS[kind.index()]
}

/// More hands than this are in each other's way.
pub const BUILDERS: usize = 3;
/// Moving takes this share of the building time.
pub const MOVE_SHARE: u32 = 3;
/// Builders mend below this condition, permille.
pub const REPAIR_BELOW: i32 = 900;
/// One wood mends so much, permille, in so many ticks.
pub const REPAIR_STEP: i32 = 150;
pub const REPAIR_TICKS: i32 = 50;
/// Buildings in worse condition do not work.
pub const BROKEN_BELOW: i32 = 300;
/// The hearth is dug into the moss. It suffers but never flies off.
pub const HEARTH_HOLDS: i32 = 100;

/// Food per harvest, and growth per tick and gardener at full effort.
pub const GARDEN_HARVEST: i32 = 8;
pub const GARDEN_GROWS: i32 = 900;
/// How long the kettle stays warm after the cook has left.
pub const KITCHEN_WARM: u32 = 600;

/// Time between two acts of one keeper.
pub const KEEPER_TICKS: i32 = 120;
/// Keepers feed below this satiety, with this portion.
pub const KEEPER_FEEDS_BELOW: i32 = 750_000;
pub const KEEPER_PORTION: i32 = 8;
/// Keepers spend a herb on healing below this health.
pub const KEEPER_HEALS_BELOW: i32 = 950_000;
pub const HERB_HEALS: i32 = 30_000;
/// Effect of one brushing on care (permille) and anger; a herb doubles it.
pub const KEEPER_SOOTHES: i32 = 35;
pub const KEEPER_CALMS: i32 = 50_000;
/// A herb is only burnt to calm the beast when anger has got this far.
pub const KEEPER_HERB_ANGER: i32 = 300_000;

// ---------------------------------------------------------------- people

pub const WALK: i32 = 2_400;
pub const STROLL: i32 = 1_300;
pub const CARRY: i32 = 1_900;
/// Permille of a ladder per tick.
pub const LADDER: i32 = 50;
/// Permille of the rope per tick: 3 seconds down, 4 up.
pub const ROPE_DOWN: i32 = 34;
pub const ROPE_UP: i32 = 25;
/// Pause between two people on the same rope.
pub const ROPE_GAP: u32 = 9;

/// Running on the ground: fresh, with a load, out of breath.
pub const RUN: i32 = 4_600;
pub const RUN_LOADED: i32 = 3_800;
pub const RUN_WINDED: i32 = 2_400;
/// Pace of someone on the ground who has time.
pub const AMBLE: i32 = 3_000;
pub const BREATH: i32 = 250;

/// Lost per tick: a full stomach lasts 4 minutes, a good sleep 6.
pub const PEOPLE_HUNGER: i32 = 417;
pub const PEOPLE_TIRE: i32 = 280;
/// Extra hunger and tiredness at full cold, permille.
pub const PEOPLE_COLD: i32 = 800;
pub const EAT_BELOW: i32 = 450_000;
/// Meals: food, satiety from raw food and from the kitchen, duration.
pub const MEAL: i32 = 3;
pub const MEAL_VALUE: i32 = 500_000;
pub const MEAL_COOKED: i32 = 750_000;
pub const EAT_TICKS: i32 = 35;
/// Goes to bed below this; those without duty already at the second value.
pub const SLEEP_BELOW: i32 = 170_000;
pub const NAP_BELOW: i32 = 350_000;
/// Rest per tick: in bed from tired to fresh in 30 seconds, at the fire half of it.
pub const SLEEP_BED: i32 = 2_700;
pub const SLEEP_FIRE: i32 = 1_350;
pub const SLEEP_FIRE_UNTIL: i32 = 700_000;
/// Somebody without food dies after this time, one at a time.
pub const STARVE_TICKS: u32 = 750;
pub const LOSS_PAUSE: u32 = 200;
/// Below this need, nobody starts a trip or a building job.
pub const TOO_HUNGRY: i32 = 120_000;
pub const TOO_TIRED: i32 = 80_000;

/// Spirit moves a 350th of the way to its target each tick.
pub const SPIRIT_INERTIA: i32 = 350;
pub const SPIRIT_BASE: i32 = 600;
pub const SPIRIT_HOME: i32 = 100;
pub const SPIRIT_HOMELESS: i32 = 200;
pub const SPIRIT_COOKED: i32 = 100;
pub const SPIRIT_HUNGRY: i32 = 450;
pub const SPIRIT_TIRED: i32 = 200;
pub const SPIRIT_COLD: i32 = 350;
/// Bounds of shared joy after good news and grief after bad news.
pub const JOY_MAX: i32 = 200;
pub const GRIEF_MAX: i32 = 400;
pub const NEWS_FADES: i32 = 900;
pub const GRIEF_PER_LOSS: i32 = 130;
pub const GRIEF_PER_SHAKE: i32 = 60;
/// Somebody whose spirit is below this packs up, one at a time.
pub const GIVE_UP_BELOW: i32 = 40_000;
/// Tired and sad people work slower, each by up to this, permille.
pub const SLOW_WORK: i32 = 200;

// --------------------------------------------------------------- harvest

/// Load and ticks per piece for each `Good`.
pub const HAND: Goods = [5, 3, 6, 4];
pub const PICK_TICKS: Goods = [12, 20, 9, 12];
/// Gatherers climb down when a site is this close ahead of their rope.
pub const REACH_AHEAD: i32 = 340_000;
/// They get ready when it is this close.
pub const READY_AHEAD: i32 = 620_000;
/// They turn back while catching up with the rope still takes this long.
pub const TURN_BACK: i32 = 65;
/// Warning when this far behind the last rope and not getting closer in time.
pub const BEHIND_WARN: i32 = 130_000;
pub const BEHIND_TICKS: i32 = 110;
/// Lost when this far behind the tail.
pub const BEHIND_LOST: i32 = 420_000;
/// Travellers run for the rope when it is this close behind them.
pub const TRAVELLERS_START: i32 = 120_000;

// ----------------------------------------------------------------- route

pub const LEGS: u32 = 8;
/// Length per `Biome`, units.
pub const LEG_LENGTH: [(i32, i32); 2] = [(3_000, 3_800), (2_200, 2_700)];
/// The first leg of a journey, milli-units.
pub const FIRST_LEG: i32 = 3_400_000;
/// Extra strain per `Biome`, permille.
pub const STEEP: [i32; 2] = [0, 400];
/// Richness 0..=3 per `Biome` and `Good`, lowest and highest.
pub const RICHNESS: [[(i32, i32); 4]; 2] = [[(1, 3), (0, 1), (2, 3), (0, 2)], [(0, 2), (2, 3), (0, 1), (1, 3)]];
/// How often each `Good` turns up per point of richness.
pub const SITE_SHARE: Goods = [10, 9, 12, 6];
/// Units between two sites, and free road around a fork.
pub const SITE_GAP: (i32, i32) = (220, 380);
pub const SITE_MARGIN: i32 = 260;
/// Goods at a site per `SiteKind`, travellers in people.
pub const SITE_AMOUNT: [(i32, i32); 5] = [(16, 28), (22, 40), (10, 20), (8, 16), (1, 3)];
/// Chance that travellers camp on a leg, permille, and most camps per leg.
pub const TRAVELLERS_CHANCE: i32 = 800;
pub const TRAVELLERS_CAMPS: (i32, i32) = (1, 3);

/// How far sites are visible from the beast's centre, without and with a scout.
pub const SIGHT: i32 = 900_000;
pub const SIGHT_SCOUT: i32 = 2_200_000;
/// Forks are announced this much earlier than sites.
pub const FORK_SIGHT: i32 = 500_000;
/// The branch is taken when the muzzle reaches the signpost.
pub const FORK_LOCK: i32 = 340_000;
/// Behind this point nobody goes back for a site, even if the beast rests.
pub const SITE_PASSED: i32 = 380_000;
/// The journey ends this far before the gate, so that the beast comes to a
/// halt with its muzzle in front of it.
pub const GOAL_STOP: i32 = 370_000;
/// Sites are forgotten this far behind the beast's centre.
pub const SITE_FORGOTTEN: i32 = 900_000;
/// Assumed length of legs nobody has chosen yet, units.
pub const LEG_GUESS: i32 = 3_000;

// ----------------------------------------------------------------- frost

pub const FROST_START: i32 = 2_400_000;
pub const FROST_SPEED: i32 = 1_300;
/// Gains 1 unit per second in this time.
pub const FROST_FASTER_TICKS: u32 = 3_600;
/// It gets cold when the frost is this close to the tail.
pub const FROST_NEAR: i32 = 600_000;
pub const FROST_GONE: i32 = 800_000;
/// Once caught, the beast has to gain this much to count as free.
pub const FROST_LETS_GO: i32 = 60_000;
/// The frost never rolls further over the beast than this, so that haste can still save it.
pub const FROST_OVERLAP: i32 = 150_000;
/// The frost is this much faster on every further journey, permille.
pub const FROST_HARDER: i32 = 50;

// --------------------------------------------------------------- scoring

pub const SCORE_PERSON: i32 = 40;
/// For a beast in perfect shape.
pub const SCORE_BEAST: i32 = 400;
pub const SCORE_BUILDING: i32 = 12;
/// Per 10 weight of goods, and per 100 units of lead over the frost.
pub const SCORE_GOODS: i32 = 5;
pub const SCORE_LEAD: i32 = 6;
pub const SCORE_LEAD_MAX: i32 = 180;
/// Points for the second and the third leaf.
pub const LEAVES: [i32; 2] = [1_050, 1_550];
