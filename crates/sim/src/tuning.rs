//! Every number that decides how the game plays, in one place.
//!
//! Times are ticks (10 per second), lengths milli-units, speeds milli-units
//! per tick. Stats of the beast and of people run from 0 to [`FULL`], shares
//! are permille.

mod bonds;
mod desert;
mod foes;
mod fungal;
mod illness;
mod lands;
mod ruins;
mod sea;
mod sky;
mod tales;
mod upgrades;

use crate::api::{BuildingKind, BuildingSpec, Good, Goods, Job, SiteKind};
pub use bonds::*;
pub use desert::*;
pub use foes::*;
pub use fungal::*;
pub use illness::*;
pub use lands::*;
pub use ruins::*;
pub use sea::*;
pub use sky::*;
pub use tales::*;
pub use upgrades::*;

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
pub const HUNGER: [i32; 4] = [104, 167, 208, 430];
/// Stamina lost per tick for each `Pace`.
pub const STRAIN: [i32; 4] = [0, 138, 308, 1_720];
/// Stamina won back per tick at rest: full after 90 seconds.
pub const RECOVERY: i32 = 1_111;
/// Satiety per tick from the best grass there is, while the beast stands in it.
pub const GRASS: i32 = 500;

/// Largest slowdowns, permille of the speed.
pub const SLOW_LEAN: i32 = 350;
pub const SLOW_LOAD: i32 = 400;
pub const SLOW_TIRED: i32 = 250;
pub const SLOW_HUNGRY: i32 = 200;
/// Below these the slowdown for tired and hungry legs sets in.
pub const TIRED_BELOW: i32 = 300_000;
pub const HUNGRY_BELOW: i32 = 250_000;
/// Part of a leg's steepness that also costs speed.
pub const STEEP_SPEED_SHARE: i32 = 300;

/// Every load costs strength and food. From the first on, permille of what it
/// carries gladly, it costs so much more, permille, and half as much more food.
pub const HEAVY_FROM: i32 = 800;
pub const HEAVY_COSTS: i32 = 5_500;

/// Extra strain at full lean and at full cold, permille.
/// With less strength than this it takes a few steps more and lies down.
pub const LAST_STEPS: i32 = 50_000;
pub const LEAN_STRAIN: i32 = 900;
pub const COLD_STRAIN: i32 = 300;
/// Strain a drummer takes off, permille.
pub const DRUM_RELIEF: i32 = 150;
/// Whoever is called to arms strikes home so much more often to the beat, permille.
pub const DRUM_ARMS: i32 = 2_500;
/// And from every camp that hears it one more comes along. It is heard from so far away, and
/// they have to be there before we can see the camp.
pub const DRUM_HEARD: (i32, i32) = (520_000, 950_000);

/// Health lost per tick with an empty stomach, no strength, full overload and full cold.
pub const HURT_HUNGER: i32 = 280;
pub const HURT_TIRED: i32 = 900;
pub const HURT_LOAD: i32 = 220;
pub const HURT_COLD: i32 = 670;
pub const HURT_HUNGER_BELOW: i32 = 150_000;
pub const HURT_TIRED_BELOW: i32 = 80_000;
/// Load in permille of comfort where the back starts to hurt.
pub const HURT_LOAD_ABOVE: i32 = 1_200;
/// Cold hurts only from here on, permille.
pub const HURT_COLD_ABOVE: i32 = 300;
/// Health won back per tick when nothing hurts.
pub const HEAL: i32 = 36;
/// What has hurt the beast is forgotten by one part in so many per tick: what is
/// older than a minute and a half hardly counts.
pub const HARM_FADES: i32 = 450;

/// Its own will: grazes below this satiety, for this long, and not again before
/// this pause is over.
pub const GRAZE_BELOW: i32 = 120_000;
pub const GRAZE_TICKS: u32 = 200;
pub const GRAZE_PAUSE: u32 = 450;
/// Lies down at zero stamina and gets up again here. Every full portion of food
/// and every scratch brings it there sooner. So does a light load: this much
/// faster without any, permille.
pub const EXHAUSTED_UNTIL: i32 = 450_000;
pub const FEED_RAISES: i32 = 50_000;
pub const PET_RAISES: i32 = 30_000;
pub const LIGHT_RAISES: i32 = 800;
/// From this load on it is worth to throw something off, permille of comfort.
pub const LIGHT_ENOUGH: i32 = 350;

/// Hand-feeding: portion, satiety per piece, pause between two portions.
pub const FEED_PORTION: i32 = 12;
pub const FOOD_VALUE: i32 = 8_000;
pub const FEED_WAIT: u32 = 80;
/// Pause between two scratches while it needs them, and when all is well.
pub const PET_WAIT: u32 = 100;
pub const PET_SELDOM: u32 = 400;
/// The scratch it has longed for does it good for so long, without fading.
pub const CONTENT_TICKS: u32 = 1_500;
/// Anger from which on it needs them.
pub const PET_NEEDED: i32 = 100_000;
/// Anger that a full portion or a good scratch takes away. Both together avert a shake.
pub const FEED_CALMS: i32 = 130_000;
pub const PET_CALMS: i32 = 80_000;

// ------------------------------------------------------------------ mood

/// Mood when nothing speaks for or against it, permille.
pub const MOOD_BASE: i32 = 400;
/// Mood moves a 250th of the way to its target each tick: about 25 seconds.
pub const MOOD_INERTIA: i32 = 250;
/// Largest effect of each cause, permille.
pub const MOOD_FED: i32 = 60;
pub const MOOD_HUNGRY: i32 = 300;
pub const MOOD_RESTED: i32 = 40;
pub const MOOD_TIRED: i32 = 280;
pub const MOOD_LEAN: i32 = 240;
pub const MOOD_LOAD: i32 = 260;
pub const MOOD_HASTE: i32 = 300;
pub const MOOD_HASTE_DRUM: i32 = 180;
pub const MOOD_SLOW: i32 = 20;
pub const MOOD_PAUSE: i32 = 50;
pub const MOOD_COLD: i32 = 220;
pub const MOOD_PAIN: i32 = 220;
/// Bounds of the remembered good and bad deeds.
pub const SOOTHED_MAX: i32 = 110;
pub const MEMORY_MAX: i32 = 200;
/// Lean and load the beast does not mind, permille. For the load it is the
/// same border everywhere: what it carries gladly.
pub const LEAN_FREE: i32 = 120;
pub const LOAD_FREE: i32 = 1_000;
/// Lean and load beyond the free part where the effect is complete.
pub const LEAN_SPAN: i32 = 380;
pub const LOAD_SPAN: i32 = 300;
/// Care and memories fade by one part in so many per tick.
pub const SOOTHED_FADES: i32 = 600;
pub const MEMORY_FADES: i32 = 900;
pub const PET_SOOTHES: i32 = 60;
pub const FEED_SOOTHES: i32 = 30;

/// Anger grows below this mood, and fills up in this time at mood zero.
pub const ANGER_BELOW: i32 = 400_000;
pub const ANGER_TICKS: i32 = 450;
pub const ANGER_COOLS: i32 = 500;
/// The town is warned when anger passes this point.
pub const RESTLESS_AT: i32 = 250_000;
/// Below this the shake is averted.
pub const AVERTED_BELOW: i32 = 800_000;
/// Anger left when a shake has been averted.
pub const AVERTED_LEAVES: i32 = 500_000;
/// Anger for the health a blow or a bite costs, permille, and for every hook
/// that catches in its flank.
pub const PAIN_ANGERS: i32 = 11_000;
pub const HOOK_ANGERS: i32 = 80_000;
pub const BRISTLE_TICKS: u32 = 70;
pub const SHAKE_TICKS: u32 = 35;
/// Nobody holds on longer than this at a stretch.
pub const BRACE_TICKS: u32 = 250;
/// And no longer than this while there is nothing to hold on for.
pub const BRACE_RELAXES: u32 = 100;
/// Raging takes this much of its strength.
pub const SHAKE_STRAIN: i32 = 300_000;
/// The beast feels better after a good shake, permille of mood.
pub const SHAKE_RELIEF: i32 = 80;

/// Pause between wishes and time to grant one. When there is nothing it could
/// wish for, it thinks again after the third.
pub const WISH_PAUSE: (i32, i32) = (950, 1_300);
pub const WISH_TICKS: u32 = 300;
pub const WISH_AGAIN: u32 = 100;
/// Nobody longs for what they have had this recently.
pub const WISH_SATED: u32 = 400;
/// It wants a rest or a snack only below this, and a rest only while the frost
/// is at least this far behind, in ticks.
pub const WISH_TIRED: i32 = 800_000;
pub const WISH_HUNGRY: i32 = 850_000;
pub const WISH_LEAD: u32 = 900;
/// Food the stores must hold before it asks for some.
pub const WISH_FOOD: i32 = 20;
/// A rest counts as granted after standing this long, a slow walk after this.
pub const WISH_REST_TICKS: u32 = 60;
pub const WISH_STROLL_TICKS: u32 = 120;
pub const WISH_GRANTED: i32 = 160;
/// Strength it draws from being understood. Without it a wish costs more time
/// than it is worth.
pub const WISH_GIFT: i32 = 100_000;
pub const WISH_IGNORED: i32 = 50;

// --------------------------------------------------------------- shaking

/// Damage in permille: average and how far a throw may be off.
pub const SHAKE_DAMAGE: i32 = 380;
pub const SHAKE_SPREAD: i32 = 180;
pub const SHAKE_DECK: i32 = 1_700;
/// Extra at the very edge of the back.
pub const SHAKE_EDGE: i32 = 500;
pub const SHAKE_UNFINISHED: i32 = 1_500;
pub const SHAKE_BRACED: i32 = 300;
/// Chance to be thrown off when standing outside, permille.
pub const THROWN_BACK: i32 = 120;
pub const THROWN_DECK: i32 = 280;
pub const THROWN_BRACED: i32 = 10;

// ------------------------------------------------------ weight and stores

pub const GOODS_WEIGHT: Goods = [2, 3, 1, 1];
/// What lies in a Storehouse is stacked flat and tied down. It presses with this part of its
/// weight, permille.
pub const STOWED: i32 = 500;
/// Beams and nails are sorted there, and nothing is wasted: whatever we build costs so much
/// less, permille.
pub const THRIFT: i32 = 250;
pub const PERSON_WEIGHT: i32 = 3;
/// What a healthy beast carries without trouble, and the part of it, permille,
/// that is left to a dying one.
pub const COMFORT: i32 = 1_000;
pub const COMFORT_SICK: i32 = 800;
/// Where the people stand is averaged over about this many ticks: the beast
/// does not mind that they walk about.
pub const CROWD_SETTLES: i64 = 300;
/// Distance at which the comfortable load would mean full lean, units.
pub const LEAN_ARM: i32 = 80;
/// Weight on decks that means full sway.
pub const SWAY_FULL: i32 = 400;

/// How a journey may begin: what is in the stores, how rich the first leg is
/// and what lies by the road first. None is harder than the others: there is
/// always wood and food right away, and then the first company.
pub struct Opening {
    pub goods: Goods,
    pub yields: Goods,
    pub sites: &'static [SiteKind],
}
pub static OPENINGS: [Opening; 6] = [
    Opening {
        goods: [44, 4, 64, 4],
        yields: [2, 1, 3, 1],
        sites: &[SiteKind::Berries, SiteKind::Grove, SiteKind::Travellers],
    },
    Opening {
        goods: [38, 4, 70, 4],
        yields: [3, 1, 2, 1],
        sites: &[SiteKind::Grove, SiteKind::Travellers, SiteKind::Berries],
    },
    Opening {
        goods: [40, 12, 60, 2],
        yields: [2, 0, 3, 2],
        sites: &[SiteKind::Grove, SiteKind::Berries, SiteKind::Herbs, SiteKind::Travellers],
    },
    Opening {
        goods: [48, 2, 56, 8],
        yields: [2, 2, 3, 0],
        sites: &[SiteKind::Berries, SiteKind::Rock, SiteKind::Grove, SiteKind::Travellers],
    },
    Opening {
        goods: [36, 8, 68, 6],
        yields: [3, 1, 3, 0],
        sites: &[SiteKind::Grove, SiteKind::Grove, SiteKind::Travellers, SiteKind::Berries],
    },
    Opening {
        goods: [52, 6, 50, 4],
        yields: [1, 1, 3, 2],
        sites: &[SiteKind::Berries, SiteKind::Berries, SiteKind::Travellers, SiteKind::Grove],
    },
];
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
        unique: false,
    }
}

/// In the order of [`BuildingKind::ALL`]. `build_ticks` is the time one pair
/// of hands needs.
pub static BUILDINGS: [BuildingSpec; 16] = [
    BuildingSpec { storage: 140, ground_only: true, unique: true, ..spec(BuildingKind::Hearth, 3, [0; 4], 60, 100) },
    BuildingSpec { beds: 2, ..spec(BuildingKind::Tent, 2, [10, 0, 0, 0], 20, 150) },
    BuildingSpec { beds: 5, ..spec(BuildingKind::House, 3, [18, 14, 0, 0], 60, 500) },
    BuildingSpec { storage: 120, ..spec(BuildingKind::Store, 3, [16, 4, 0, 0], 30, 300) },
    BuildingSpec {
        job: Some(Job::Gatherer),
        slots: 3,
        ground_only: true,
        ..spec(BuildingKind::Lift, 2, [18, 0, 0, 0], 30, 300)
    },
    BuildingSpec { job: Some(Job::Gardener), slots: 2, ..spec(BuildingKind::Garden, 4, [14, 0, 0, 2], 50, 300) },
    BuildingSpec { job: Some(Job::Cook), slots: 1, ..spec(BuildingKind::Kitchen, 3, [14, 6, 0, 0], 35, 400) },
    BuildingSpec { job: Some(Job::Keeper), slots: 1, ..spec(BuildingKind::Lodge, 3, [14, 4, 0, 2], 35, 400) },
    BuildingSpec { job: Some(Job::Drummer), slots: 1, ..spec(BuildingKind::Drum, 2, [12, 2, 0, 0], 25, 300) },
    BuildingSpec { job: Some(Job::Scout), slots: 1, ..spec(BuildingKind::Lookout, 2, [10, 0, 0, 0], 15, 200) },
    BuildingSpec { ground_only: true, ..spec(BuildingKind::Deck, 4, [16, 0, 0, 0], 25, 300) },
    BuildingSpec { ground_only: true, unique: true, ..spec(BuildingKind::Altar, 3, [12, 6, 0, 0], 55, 350) },
    BuildingSpec { job: Some(Job::Guard), slots: 3, ..spec(BuildingKind::Guardhouse, 3, [16, 4, 0, 0], 50, 400) },
    BuildingSpec { job: Some(Job::Bowman), slots: 2, ..spec(BuildingKind::Nest, 2, [16, 0, 0, 0], 45, 300) },
    BuildingSpec { job: Some(Job::Guard), slots: 1, ..spec(BuildingKind::Ballista, 3, [20, 12, 0, 0], 50, 450) },
    BuildingSpec { job: Some(Job::Guard), slots: 1, ..spec(BuildingKind::Kettle, 2, [8, 8, 0, 0], 45, 300) },
];

pub fn spec_of(kind: BuildingKind) -> &'static BuildingSpec {
    &BUILDINGS[kind.index()]
}

/// More hands than this are in each other's way.
pub const BUILDERS: usize = 3;
/// Whoever the player has taken from a post stays free at least for so long.
pub const KEPT_FREE: u32 = 300;
/// Gatherers go back to their rope when a chosen site is this close.
pub const LAY_DOWN_TOOLS: i32 = 480_000;
/// Moving takes this share of the building time.
pub const MOVE_SHARE: u32 = 3;
/// Builders mend below this condition, permille.
pub const REPAIR_BELOW: i32 = 900;
/// One wood mends so much, permille, in so many ticks.
pub const REPAIR_STEP: i32 = 150;
pub const REPAIR_TICKS: i32 = 50;
/// Buildings in worse condition do not work.
pub const BROKEN_BELOW: i32 = 300;
/// The hearth is dug into the moss. It suffers but never flies off. The last
/// lift is tied to the horns and stays in use.
pub const HEARTH_HOLDS: i32 = 100;
pub const LIFT_HOLDS: i32 = BROKEN_BELOW;
/// Enemies may break it, but whatever happens it does not come off: without a rope there is
/// no wood, and without wood no rope.
pub const LIFT_STAYS: i32 = 50;
/// So many tie it together again then.
pub const ROPE_CREW: usize = 2;

/// Food per harvest, and growth per tick and gardener at full effort.
pub const GARDEN_HARVEST: i32 = 10;
pub const GARDEN_GROWS: i32 = 1_100;
/// How long the kettle stays warm after the cook has left.
pub const KITCHEN_WARM: u32 = 600;

/// Time between two acts of one keeper.
pub const KEEPER_TICKS: i32 = 80;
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
/// After a death nobody smiles for so long.
pub const GRIM_TICKS: u32 = 150;
/// From the death of the wyrm until the town can believe it, how long it cheers
/// then, and how close they stand.
pub const GAPE_TICKS: i32 = 62;
pub const SHOUT_TICKS: i32 = 55;
pub const GAPE_GAP: i32 = 9_000;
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
pub const PEOPLE_HUNGER: i32 = 380;
pub const PEOPLE_TIRE: i32 = 280;
/// Extra hunger and tiredness at full cold, permille.
pub const PEOPLE_COLD: i32 = 800;
pub const EAT_BELOW: i32 = 450_000;
/// Meals: food, and as much from the pot of a cook, the satiety from either, duration.
pub const MEAL: i32 = 3;
pub const MEAL_COOKED: i32 = 2;
pub const MEAL_VALUE: i32 = 500_000;
/// Life that a warm one gives back.
pub const COOKED_HEALS: i32 = 120_000;
/// The beast gets warm mash then, which fills it so much better, permille.
pub const MASH: i32 = 1_250;
pub const EAT_TICKS: i32 = 35;
/// There is a warning when the food lasts for less than this.
pub const FOOD_IS_LOW: u32 = 900;
/// Below this a meal comes before everything but a fight, and those who have
/// had enough for now leave the last food to the others.
pub const EAT_FIRST: i32 = 250_000;
/// Goes to bed below this; those without duty already at the second value.
pub const SLEEP_BELOW: i32 = 170_000;
pub const NAP_BELOW: i32 = 350_000;
/// Rest per tick: in bed from tired to fresh in 30 seconds, at the fire half of it.
pub const SLEEP_BED: i32 = 2_700;
pub const SLEEP_FIRE: i32 = 1_350;
pub const SLEEP_FIRE_UNTIL: i32 = 700_000;
/// Somebody without food dies after this time, one at a time.
pub const STARVE_TICKS: u32 = 1_000;
pub const LOSS_PAUSE: u32 = 200;
/// Below this somebody counts as hungry, and below the second nobody starts a
/// trip or a building job.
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

/// What lies by the road and how it is gathered.
pub struct SiteSpec {
    /// `None`: people, who come along by themselves.
    pub good: Option<Good>,
    /// Fewest and most pieces, or people.
    pub amount: (i32, i32),
    /// What one pair of hands carries, and ticks per piece.
    pub hand: i32,
    pub pick: i32,
}

const fn site(good: Good, amount: (i32, i32), hand: i32, pick: i32) -> SiteSpec {
    SiteSpec { good: Some(good), amount, hand, pick }
}

/// In the order of [`SiteKind::ALL`].
pub static SITES: [SiteSpec; SiteKind::ALL.len()] = [
    site(Good::Wood, (30, 46), 5, 12),
    site(Good::Food, (30, 48), 6, 9),
    site(Good::Stone, (12, 24), 3, 20),
    site(Good::Herbs, (8, 16), 4, 12),
    SiteSpec { good: None, amount: (1, 3), hand: 0, pick: 0 },
];

impl SiteKind {
    pub(crate) fn spec(self) -> &'static SiteSpec {
        &SITES[self.index()]
    }
}

/// Nobody climbs down any more when the frost needs no longer than this to the tail, ticks.
pub const FROST_KEEPS: u32 = 60;
/// Gatherers climb down when a site is this close ahead of their rope.
pub const REACH_AHEAD: i32 = 340_000;
/// With a scout who tells them where to run they set out so much earlier.
pub const SCOUT_AHEAD: i32 = 110_000;
/// And fill their hands so much faster, permille.
pub const SCOUT_PICKS: i32 = 1_300;
/// A building site that waits so long for hands is told.
pub const NOBODY_BUILDS: u32 = 100;
/// They get ready when it is this close.
pub const READY_AHEAD: i32 = 620_000;
/// They turn back while catching up with the rope still takes this long.
pub const TURN_BACK: i32 = 65;
/// A beast that lies or grazes stands still for them until so shortly before it goes on.
pub const GOES_ON: u32 = 60;
/// Warning when this far behind the last rope and not getting closer in time.
pub const BEHIND_WARN: i32 = 130_000;
pub const BEHIND_TICKS: i32 = 110;
/// Lost when this far behind the tail.
pub const BEHIND_LOST: i32 = 420_000;
/// Nobody climbs down any more while foes on foot come from behind and are this
/// close, or from ahead at all.
pub const CREW_WAITS: i32 = 450_000;
/// When the stores are this full, permille, the last room is kept for what there
/// is less of than half of everything.
pub const NEARLY_FULL: i32 = 850;
/// With less wood than this in the stores those without a task go for it, too, as
/// long as fewer than so many are on the way to a site.
pub const WOOD_IS_SHORT: i32 = 20;
pub const HELPERS: usize = 3;
/// Travellers run for the rope of a walking beast when it is this close behind them.
pub const TRAVELLERS_START: i32 = 120_000;

// ----------------------------------------------------------------- route

pub const LEGS: u32 = 8;
/// Chance that a road is calm or that crows circle over it, and how dangerous
/// it is then, compared with the others, permille.
pub const CALM_ROAD: (i32, i32) = (300, 700);
pub const CROWS_ROAD: (i32, i32) = (300, 1_250);
/// While the town is built, in the first two legs, a road has at least so much
/// wood, and from one grove to the next it is never further than this, units.
pub const WOOD_AT_FIRST: i32 = 1;
pub const WOOD_WITHIN: i32 = 1_400;
/// How often each `Good` turns up per point of richness.
pub const SITE_SHARE: Goods = [10, 9, 12, 6];
/// Units of free road around a fork: on the far side up to so much more.
pub const SITE_MARGIN: i32 = 260;
pub const SITE_MARGIN_MORE: i32 = 100;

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
pub const GOAL_STOP: i32 = 352_000;
/// Sites are forgotten this far behind the beast's centre.
pub const SITE_FORGOTTEN: i32 = 900_000;

// ----------------------------------------------------------------- frost

pub const FROST_START: i32 = 2_400_000;
/// Lead at the start of a further journey, with a full town on the back.
pub const FROST_AGAIN: i32 = 5_200_000;
/// Whoever travels on has wintered in the valley. The stores hold at least so much, as
/// far as there is room, and the beast is at least this well, permille.
pub const VALLEY_STORES: Goods = [30, 10, 70, 8];
pub const VALLEY_HEALS: i32 = 900;
pub const FROST_SPEED: i32 = 1_450;
/// Gains 1 unit per second in this time.
pub const FROST_FASTER_TICKS: u32 = 2_550;
/// The town is warned when the frost needs less than this many ticks to the
/// tail, and from the third on the cold begins to bite.
pub const FROST_NEAR: i32 = 450;
pub const FROST_GONE: i32 = 600;
pub const FROST_BITES: i32 = 330;
/// Once caught, the beast has to gain this much to count as free.
pub const FROST_LETS_GO: i32 = 60_000;
/// The frost never rolls further over the beast than this, so that haste can still save it.
pub const FROST_OVERLAP: i32 = 150_000;
/// The frost is this much faster on every further journey, permille.
pub const FROST_HARDER: i32 = 110;
/// Whether it gains on the beast is averaged over about this many ticks, and
/// a difference in speed below the second is neither gaining nor falling back.
pub const FROST_TREND: i32 = 60;
pub const FROST_KEEPS_UP: i32 = 150;

// --------------------------------------------------------------- scoring

/// For what has been done on the way, arrived or not.
pub const SCORE_STRETCH: i32 = 25;
pub const SCORE_TALE: i32 = 10;
pub const SCORE_WISH: i32 = 5;
pub const SCORE_RAID: i32 = 10;
pub const SCORE_WYRM: i32 = 100;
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

// ----------------------------------------------------------- the Red Way

/// Letting blood: food won, health lost, pause until the next time.
pub const BLEED_FOOD: i32 = 24;
pub const BLEED_HURTS: i32 = 80_000;
pub const BLEED_WAIT: u32 = 800;
/// A fresh wound bleeds this long and costs so much health per tick, 1.2 % in all.
pub const WOUND_TICKS: u32 = 1_200;
pub const WOUND_HURTS: i32 = 10;
/// Letting blood while a wound is open: food and harm for each of them, up to
/// two, permille. And the best mood a wounded beast can be in: uneasy.
pub const FRESH_FOOD: i32 = 650;
pub const FRESH_HURTS: i32 = 1_300;
pub const MOOD_WOUNDED: i32 = 560;
/// Hounds can follow the trail for so long after the last drop.
pub const TRAIL_TICKS: u32 = 600;
/// Goading: duration, speed in permille of the chosen pace, health lost, pause.
pub const GOAD_TICKS: u32 = 200;
pub const GOAD_SPEED: i32 = 1_500;
pub const GOAD_HURTS: i32 = 40_000;
pub const GOAD_WAIT: u32 = 700;
/// Whoever would be dead within so many ticks of a wound dies of it.
pub const LAST_BREATHS: i32 = 100;
/// Kneeling at the altar before it is done, and pause between two offerings.
pub const KNEEL_TICKS: i32 = 30;
pub const OFFER_WAIT: u32 = 1_000;
/// Calm: time in which anger cannot grow. Warmth: how far the frost falls
/// back. Flesh: health and satiety won.
pub const CALM_TICKS: u32 = 900;
pub const WARMTH_REACH: i32 = 700_000;
pub const FLESH_VALUE: i32 = 250_000;

/// Red that bleeding, goading and offering add, of [`FULL`].
pub const BLEED_RED: i32 = 66_000;
pub const GOAD_RED: i32 = 35_000;
pub const OFFER_RED: i32 = 120_000;
/// Mood lost by each of them, permille, its bound and how fast it is forgotten.
pub const BLEED_CRUEL: i32 = 70;
pub const GOAD_CRUEL: i32 = 60;
pub const OFFER_CRUEL: i32 = 30;
pub const CRUELTY_MAX: i32 = 340;
pub const CRUELTY_FADES: i32 = 2_400;
/// Red fades by 24 permille a minute, once the last deed is this old and the
/// beast is fed, rested and tended at least this well.
pub const RED_FADES: i32 = 40;
pub const RED_FADES_AFTER: u32 = 1_200;
pub const RED_FED: i32 = 450_000;
pub const RED_RESTED: i32 = 350_000;
/// Care it still enjoys, permille: one scratch lasts for about half a minute.
pub const RED_TENDED: i32 = 20;
/// Red at which the stages begin, permille, and how far below them they end.
pub const STAGES: [i32; 3] = [195, 500, 800];
pub const STAGE_HOLDS: i32 = 60;

/// What is left per stage of the healing that comes by itself, permille. A red
/// beast lives on what it is given.
pub const RED_HEALS: [i32; 4] = [1_000, 500, 0, 0];
/// Speed per stage, permille.
pub const RED_SPEED: [i32; 4] = [1_000, 1_000, 1_030, 1_080];
/// From stage 1: people work faster out of fear, scratching helps less, permille.
pub const FEAR_HASTE: i32 = 1_100;
pub const RED_SCRATCH: i32 = 500;
/// From stage 2: what plants are worth, damage of shaking, and satiety from a crushed hound.
pub const RED_PLANTS: i32 = 500;
pub const RED_SHAKE: i32 = 1_400;
pub const HOUND_MEAL: i32 = 60_000;
/// Stage 3: what is left of the effects of cold and weariness, permille.
pub const RED_HARDY: i32 = 250;
/// From stage 2 attackers stop and stare for so many ticks when they first see it.
pub const RED_STARES: (i32, i32) = (6, 22);
/// Danger it draws per stage, permille, and how much of a big town's part of it
/// even the smallest town gets.
pub const RED_DRAWS: [i32; 4] = [1_000, 1_200, 1_400, 1_650];
pub const RED_PREY: [i32; 4] = [0, 200, 500, 900];
/// Stage 3: time between two demands for a life, and the warning.
pub const CRAVING_TICKS: u32 = 700;
/// It never begins to ask while somebody is among the houses, nor so soon after that.
pub const CRAVING_WAITS: u32 = 30;
pub const DEMAND_TICKS: u32 = 250;
/// Every enemy it crushes keeps its craving down for so long, up to a bound.
pub const QUENCH_TICKS: u32 = 200;
pub const QUENCH_MOST: u32 = 1_300;
/// On the ground the beast takes whom its mouth can reach, milli-units from its centre.
pub const DEVOUR_REACH: (i32, i32) = (150_000, 420_000);
/// Ticks for which nothing angers it after that.
pub const SATED_TICKS: u32 = 60;
/// Satiety from somebody it has taken itself.
pub const DEVOUR_VALUE: i32 = 200_000;
/// Grief when somebody is offered or devoured, permille per stage. From stage 2
/// on some are devoted to the beast.
pub const GRIEF_PER_LIFE: [i32; 4] = [230, 230, 120, 90];

// ---------------------------------------------------------------- hounds

/// Feet of the beast, hind and fore, milli-units from its centre.
pub const HIND_FEET: i32 = -104_000;
pub const FORE_FEET: i32 = 118_000;

/// A stomp: ticks until the forelegs come down and until the beast walks on,
/// stamina it costs, and pause until the next one.
pub const STOMP_RISE: i32 = 6;
pub const STOMP_SETTLES: i32 = 5;
pub const STOMP_STRAIN: i32 = 25_000;
pub const STOMP_WAIT: u32 = 80;
/// It crushes everything around the forelegs, milli-units from the centre.
pub const STOMP_REACH: (i32, i32) = (50_000, 190_000);
/// Our own people in its reach lie on the ground for so long.
pub const STOMP_DAZES: i32 = 18;
/// Crushing this many at one blow makes the town cheer.
pub const STOMP_CHEER: u32 = 2;

/// Hounds are drawn by a frost this close to the tail, by blood and by a red beast.
pub const HOUND_FROST: i32 = 1_400_000;
/// Time in danger until the next pack. Without danger some still roam from the
/// second leg on: then only every so many-th tick counts. Few enough, as they keep to
/// grass and rock, and that is not even half of the way.
pub const HOUND_PAUSE: (i32, i32) = (1_000, 1_900);
pub const HOUND_ROAMS: u32 = 4;
/// Size of a pack.
pub const PACK: (i32, i32) = (4, 7);
/// After so many packs in a row others attack first.
pub const PACKS_IN_A_ROW: u32 = 2;
/// They howl this long before they come into sight, this far behind the centre.
pub const HOWL_TICKS: u32 = 50;
pub const HOUND_FROM: i32 = 800_000;
pub const HOUND_GAP: i32 = 15_000;
pub const HOUND_RUN: i32 = 4_400;
pub const HOUND_FLEES: i32 = 4_800;
/// They go for people on the ground this close to them, otherwise for the legs.
pub const HOUND_SCENT: i32 = 650_000;
/// The leap: distance, ticks, and how near the target must be when it lands.
pub const LEAP_FROM: i32 = 24_000;
pub const LEAP_TICKS: u32 = 5;
pub const LEAP_SPEED: i32 = 7_000;
pub const LEAP_HITS: i32 = 10_000;
/// A bite lasts so long. Then the hound falls back and waits for the others,
/// and the pack attacks again together after a while.
pub const BITE_TICKS: u32 = 9;
pub const CHARGE_PAUSE: (i32, i32) = (25, 55);
/// Where they wait: behind the forelegs and out of the reach of a stomp. Then
/// the distance between two.
pub const LURK_AT: i32 = -20_000;
pub const LURK_GAP: i32 = 17_000;
/// Health one bite into the leg costs.
pub const LEG_BITE: i32 = 9_000;
/// Life a bite takes: the second one kills. In between they are safe for a moment.
pub const HOUND_BITE: i32 = 520_000;
pub const SPARED_TICKS: u32 = 11;
/// Travellers have more time between the two bites, and the town grieves less for them.
pub const STRANGER_SPARED: u32 = 30;
pub const STRANGER_NEAR: i32 = 330_000;
pub const GRIEF_PER_STRANGER: i32 = 40;
/// Who has been bitten is weak and needs a bed: rest left at most.
pub const BITTEN_REST: i32 = 450_000;
/// A hound this close is upon them.
pub const HOUND_FEAR: i32 = 30_000;
/// They give up this long after reaching the beast, or if they cannot reach it.
pub const HUNT_TICKS: u32 = 400;
pub const CHASE_TICKS: u32 = 900;
/// Out of sight behind the beast.
pub const HOUND_GONE: i32 = 1_000_000;

// ------------------------------------------------------- wounds and death

/// Below this somebody limps and works slowly, below the second they go down.
pub const LIMPS_BELOW: i32 = 600_000;
pub const DOWN_BELOW: i32 = 300_000;
/// Whoever lies wounded gets up again here.
pub const RECOVERED: i32 = 720_000;
/// Work and walking slower when badly wounded, permille.
pub const SLOW_HURT: i32 = 450;
pub const RUN_LIMPING: i32 = 2_900;
/// Lies where they have fallen for so long.
pub const DOWN_TICKS: i32 = 40;
/// How far beside somebody those stand who carry them, and how close they have to be to
/// have got hold of them.
pub const BEARER_SIDE: i32 = 11_000;
pub const BEARER_REACH: i32 = 15_000;
/// Ticks somebody lies there and waits for them before they set out alone.
pub const BEARERS_LATE: i32 = 60;
/// Life won back per tick: awake, asleep, lying wounded by the fire and in bed.
pub const LIFE_AWAKE: i32 = 45;
pub const LIFE_ASLEEP: i32 = 260;
pub const LIFE_FIRE: i32 = 320;
pub const LIFE_BED: i32 = 640;
/// Behind the thick walls of a House wounds heal so much faster, permille.
pub const HOUSE_HEALS: i32 = 1_500;
/// Kneeling of a keeper by the wounded, what one herb does, and a clean cloth alone.
pub const TEND_TICKS: i32 = 30;
pub const HERB_LIFE: i32 = 340_000;
pub const BANDAGE_LIFE: i32 = 120_000;
/// Hunger takes life down to this, death by hunger comes later.
pub const STARVING_HURTS: i32 = 1_500;
pub const STARVED_LIFE: i32 = 420_000;
/// Nothing falls faster than this per tick.
pub const FALL_LIMIT: i32 = -23_000;
/// A fall from the back.
pub const FALL_HURTS: (i32, i32) = (140_000, 330_000);
/// Part of a blow that gets past the shield of a guard, permille.
pub const GUARD_SHIELD: i32 = 350;

/// Spirit lost when badly wounded, while mourning a friend, and per unburied dead.
pub const SPIRIT_HURT: i32 = 200;
pub const SPIRIT_MOURNS: i32 = 180;
pub const SPIRIT_UNBURIED: i32 = 90;
/// Mourning for a friend, and kneeling beside the body.
pub const MOURN_TICKS: u32 = 1_200;
pub const FAREWELL_TICKS: i32 = 110;
/// Wrapping a body, carrying it, and lowering it on the rope, permille per tick.
pub const SHROUD_TICKS: i32 = 35;
pub const BEAR: i32 = 1_300;
pub const LOWERS: i32 = 20;
/// Whoever lies longer than this draws the crows.
pub const UNBURIED_TICKS: u32 = 600;
/// A burial takes this much of the shared grief, permille.
pub const GRIEF_BURIED: i32 = 50;
/// Bodies and cairns are forgotten this far behind the beast.
pub const BODY_GONE: i32 = 1_100_000;

// ------------------------------------------------------------------ fire

/// Fire a torch or a spark starts with, of [`FULL`].
pub const TORCH_FIRE: i32 = 160_000;
/// Growth per tick, and health of the building it eats per tick at full height.
pub const FIRE_GROWS: i32 = 2_400;
pub const FIRE_EATS: i32 = 2_600;
/// From here on nobody can stay inside, and from here on it leaps to others.
pub const FIRE_ROARS: i32 = 420_000;
pub const FIRE_LEAPS: i32 = 550_000;
/// Chance per tick to leap at full height, permille, and how far.
pub const FIRE_SPREADS: i32 = 7;
pub const FIRE_REACH: i32 = 12_000;
pub const FIRE_HURTS: (i32, i32) = (120_000, 260_000);
/// One pair of hands takes this much per tick. More hands find no room.
pub const DOUSE: i32 = 3_600;
pub const DOUSERS: usize = 4;

/// Burning the road: wood for the first time on a journey, more for every further
/// time, pause, and by how many ticks the frost falls back, in how many ticks.
pub const BURN_WOOD: i32 = 25;
pub const BURN_WOOD_MORE: i32 = 6;
pub const BURN_WAIT: u32 = 900;
pub const BURN_GAIN: u32 = 250;
pub const FROST_SHIES: i32 = 40;
/// Before the wyrm nobody gets on, and the frost comes only at this part of its
/// speed. The hot blood of the slain one drives it back by so many ticks.
pub const FROST_CREEPS: i32 = 3;
pub const WYRM_BLOOD: u32 = 200;
/// Repairs leave the wood for it while the frost needs less than so many ticks.
pub const KEEPS_FIRE_WOOD: u32 = 900;
/// Without wood a building can go into the fire, but only in real need: the
/// beast lies worn out, or the frost needs less than so many ticks. Grief for it.
pub const BURN_NEED: u32 = 450;
pub const GRIEF_PER_HOME: i32 = 60;
/// It burns like the wood that is in it, which is so many times what one would get back.
/// If that is less than the fire takes by now, the frost falls back less far and the wall
/// is down sooner: nobody lives on burning Tents.
pub const BURN_TIMBER: i32 = 2;
/// The wall of fire: how long it stands, and at least if it is a small one, how far
/// behind the tail its middle is, and from there to its ends.
pub const ROAD_FIRE_TICKS: u32 = 200;
pub const ROAD_FIRE_LEAST: u32 = 60;
pub const ROAD_FIRE_BEHIND: i32 = 95_000;
pub const ROAD_FIRE_HALF: i32 = 65_000;
/// Harm to everybody hostile in it, every so many ticks, and the room between
/// those who wait before it.
pub const ROAD_FIRE_HARM: i32 = 3;
pub const ROAD_FIRE_BITES: u32 = 10;
pub const ROAD_FIRE_ROOM: i32 = 9_000;

// ------------------------------------------------------------- attackers

/// Danger per leg of a journey. The first one is peaceful, and the last one is fought out
/// before the gate.
pub const DANGER: [i32; 8] = [0, 13, 30, 62, 112, 172, 246, 284];
/// More on every further journey.
pub const DANGER_HARDER: i32 = 34;
/// And none of its legs is quieter than this one was, counting from 0.
pub const CALMEST_AGAIN: u32 = 2;
/// Part of the danger that a town of the first size draws, permille. One of
/// the second size draws all of it.
pub const SMALL_PREY: i32 = 450;
pub const PREY: (i32, i32) = (8, 16);
/// Chance that a leg sees an attack at all, permille.
pub const RAID_CHANCE: [i32; 8] = [0, 1_000, 850, 900, 850, 900, 900, 850];
/// Chance of a second attack per leg, permille, and its share of the danger.
pub const SECOND_RAID: [i32; 8] = [0, 0, 0, 0, 150, 200, 250, 0];
pub const SECOND_DANGER: i32 = 650;
/// Where on the leg they are announced, permille of its length.
pub const ONLY_RAID: (i32, i32) = (250, 600);
pub const FIRST_RAID: (i32, i32) = (80, 250);
pub const LATE_RAID: (i32, i32) = (580, 720);
/// Warning before the first of them are at the beast.
pub const RAID_WARNING: (i32, i32) = (200, 250);
/// Chance that the first attack of a journey is only a scout, permille, and how
/// much stronger the next one is if he gets away.
pub const SCOUT_CHANCE: i32 = 750;
pub const SCOUT_TELLS: i32 = 250;
/// Time to breathe after a danger before the next one is announced, and in the
/// last two legs.
pub const PEACE: u32 = 600;
pub const PEACE_LATE: u32 = 350;
/// They give up after this time, twice as much if their leader has not fought
/// yet, or when so few are left, permille.
pub const RAID_PATIENCE: u32 = 700;
pub const LOSE_HEART: u32 = 400;
/// A roar is enough for them when only so many more are left, permille.
pub const ROAR_BREAKS: u32 = 150;
/// From this leg on, counting from 0, an attack of at least so many comes in two
/// waves. The second one is so many ticks behind, and that soon there when the
/// first one is beaten.
pub const WAVES_FROM: u32 = 6;
pub const WAVES_OF: u32 = 7;
pub const WAVE_GAP: (i32, i32) = (280, 380);
pub const WAVE_HURRIES: u32 = 40;
/// The same once their leader has fallen, and more for each stage of red above
/// the first.
pub const LEADERLESS: u32 = 650;
pub const RED_DREAD: u32 = 60;
/// Part of all that in a town without a post for guards or archers, permille.
pub const UNDEFIED: u32 = 300;
/// And the first leg on which that counts, from 0.
pub const UNDEFIED_FROM: u32 = 3;
/// He has fought once he has struck so many blows.
pub const LEADER_BLOWS: u8 = 2;
/// Fighters who come at least, per leg.
pub const BAND: [i32; 8] = [3, 3, 3, 3, 3, 4, 4, 4];
/// Fighters on foot at most. More danger brings big ones instead.
pub const BAND_MOST: i32 = 12;
/// Most crows of one flock.
pub const FLOCK_MOST: i32 = 9;
/// They come in groups of so many, at most so many groups, one after the other
/// in so many ticks, and with more room between them from ahead, where they are
/// at the horns at once.
pub const GROUP: i32 = 2;
pub const GROUPS_MOST: i32 = 3;
pub const GROUP_GAP: (i32, i32) = (45, 75);
pub const GROUP_GAP_AHEAD: (i32, i32) = (75, 110);
/// Joy when an attack was beaten without a loss.
pub const PRIDE: i32 = 90;
/// Nobody shoots before this leg, counting from 0.
pub const SHOOTERS_FROM: u32 = 2;
/// Legs on which the wyrm may wait, counting from 0. Whoever has missed it meets it on a later one.
pub const WYRM_LEGS: (i32, i32) = (4, 6);
/// On the last leg whoever attacks has to be announced at least so far before the gate, or
/// there is no road left to fight on. From further before it on they wait for no more than
/// the end of another fight.
pub const GATE_LAST_CALL: i32 = 850_000;
pub const GATE_IN_TIME: i32 = 1_500_000;
/// Closer to the gate than this no pack howls any more. It needs some 770 units until it is at our legs,
/// and behind the gate the journey still goes on for `GATE_BEFORE_END`.
pub const GATE_LAST_HOWL: i32 = 500_000;
/// On this leg a band comes for certain, unless one has been here before.
pub const BAND_BY: usize = 3;

/// A piece of loot in pieces of each `Good`, permille.
pub const LOOT_WORTH: Goods = [1_000, 600, 1_500, 400];
/// Numbers of hounds among all foes start here.
pub const HOUND_IDS: u32 = 1_000_000_000;

/// They appear this far from the beast's centre, ahead and behind, and vanish
/// at the last distance.
pub const FOE_FROM: i32 = 760_000;
pub const FOE_BEHIND: i32 = 520_000;
/// Whoever lives by the road stands this far ahead when an attack is announced:
/// out of sight, and further than the beast gets until the others show up.
pub const DWELLS_AHEAD: i32 = 1_120_000;
/// Between two of a group.
pub const FOE_GAP: i32 = 30_000;
pub const FOE_GONE: i32 = 1_150_000;
/// Whoever is cut off by a fire, or this far behind and gets no nearer, gives up
/// after so many ticks. Nobody fights from further away.
pub const ASTRAY_FROM: i32 = CART_BEHIND + CART_AIMS;
pub const ASTRAY_TICKS: u32 = 100;
/// From here on they are close: in sight, and in reach of horns and engines.
pub const FOE_NEAR: i32 = 500_000;
/// Running for their lives, and what a fall takes.
pub const FOE_FLEES: i32 = 3_900;
pub const FOE_FALLS: i32 = 2;
/// They go for our people on the ground this close to them.
pub const FOE_NOTICES: i32 = 330_000;
/// Reach of axes and spears, and how far to the sides anybody walks on the back.
pub const ARM: i32 = 13_000;
pub const BACK_END: i32 = 152_000;
/// The muzzle of the beast, from its centre.
pub const MUZZLE: i32 = 275_000;
/// A blow makes the big ones stagger from this harm on.
pub const HARM_STAGGERS: i32 = 3;

/// Where they climb, units from the centre, and how far stores draw them there.
pub const CLIMBS: (i32, i32) = (-138, 138);
pub const TEMPTS: i32 = 45_000;
/// How much the fire, a Storehouse and the spears of a Guardhouse draw them, where chance alone
/// makes up to 60 of a difference.
pub const TEMPTING_HEARTH: i32 = 45;
pub const TEMPTING_STORE: i32 = 20;
pub const TEMPTING_GUARDS: i32 = -35;
pub const REAVER_RUN: i32 = 3_900;
pub const REAVER_WALK: i32 = 2_300;
/// Winding up the hook, its flight, and climbing, permille of the flank per tick.
pub const HOOK_LOOSE: u32 = 7;
pub const HOOK_FLIES: u32 = 8;
pub const REAVER_CLIMBS: i32 = 18;
/// A scout is in and out again before the guards have found their boots.
pub const SCOUT_WALK: i32 = 3_800;
pub const SCOUT_CLIMBS: i32 = 26;
/// What is left of the chance to hit him, permille.
pub const SCOUT_DODGES: i32 = 400;
/// Life one blow takes, and ticks between two.
pub const REAVER_BLOW: (i32, i32) = (300_000, 460_000);
/// A blow against somebody on the ground, permille of the usual one.
pub const ROAD_BLOW: i32 = 1_700;
pub const REAVER_WAIT: i32 = 15;
pub const CHEER_TICKS: u32 = 14;
/// Chance that a reaver who has killed somebody has had enough, permille, and as
/// long as the attacks are only a warning, see [`UNDEFIED_FROM`].
pub const REAVER_SATED: i32 = 400;
pub const REAVER_SATED_EARLY: i32 = 900;
/// Throwing a torch: duration, distance, and how many each of them carries.
pub const TORCH_TICKS: u32 = 14;
pub const TORCH_REACH: i32 = 42_000;
pub const REAVER_FIRES: u8 = 3;
pub const ROB_TICKS: u32 = 28;
pub const ROB_LOAD: i32 = 14;

pub const ARCHER_RUN: i32 = 3_300;
/// Where they keep, behind the tail or before the head.
pub const ARCHER_BEHIND: i32 = 265_000;
pub const ARCHER_AHEAD: i32 = 345_000;
pub const ARCHER_GAP: i32 = 17_000;
/// They only shoot when this close to their place, and only this far.
pub const ARCHER_AIMS: i32 = 90_000;
pub const ARCHER_REACH: i32 = 430_000;
pub const ARCHER_LOOSE: u32 = 9;
/// They leave when the quiver is empty.
pub const ARCHER_ARROWS: u8 = 8;
pub const ARCHER_WAIT: (i32, i32) = (28, 48);
/// Chance to aim well, permille, how near the arrow must come down, life it takes.
pub const ARCHER_HITS: i32 = 450;
pub const ARROW_ROOM: i32 = 15_000;
pub const ARROW_HURTS: (i32, i32) = (260_000, 480_000);

pub const BUTCHER_WALK: i32 = 3_800;
/// Hacking into a leg: blow, end, reach, health it costs the beast.
pub const HEW_HITS: u32 = 13;
pub const HEW_TICKS: u32 = 27;
pub const HEW_REACH: i32 = 44_000;
pub const HEW_HURTS: i32 = 24_000;
pub const BUTCHER_BLOW: (i32, i32) = (480_000, 800_000);
pub const BUTCHER_WAIT: i32 = 26;

pub const CART_ROLL: i32 = 3_100;
pub const CART_AHEAD: i32 = 385_000;
pub const CART_BEHIND: i32 = 325_000;
pub const CART_AIMS: i32 = 60_000;
pub const CART_LOOSE: u32 = 9;
pub const CART_WAIT: (i32, i32) = (80, 120);
pub const CART_CHAINS: usize = 2;
pub const HARPOON_HURTS: i32 = 16_000;
/// Where the harpoons hit, from the centre.
pub const FLANK_END: i32 = 146_000;
/// Each chain slows the beast down by so much, permille, up to this many of them.
pub const SLOW_CHAIN: i32 = 220;
pub const CHAINS_COUNT: usize = 3;
/// Ticks of work for one pair of hands to strike off a chain, in thousandths.
pub const CHAIN_HOLDS: i32 = 90_000;
pub const CUTTERS: usize = 2;
/// What haste takes off every chain per tick: fifteen seconds tear a fresh one.
pub const CHAIN_TEARS: i32 = 600;

pub const CROW_SPEED: i32 = 8_500;
pub const CROW_HEIGHT: i32 = 285_000;
pub const CROW_GONE: i32 = 520_000;
pub const CROW_WAIT: (i32, i32) = (45, 100);
/// Chance to go for the food instead of a person, permille.
pub const CROW_THIEF: i32 = 450;
pub const CROW_VISITS: u8 = 4;
pub const PECK_TICKS: u32 = 12;
pub const CROW_PECKS: i32 = 70_000;
pub const CROW_STEALS: i32 = 2;

/// A troll throws while the beast is within these distances, seen from the beast.
pub const TROLL_REACH: (i32, i32) = (-260_000, 600_000);
pub const TROLL_LIFTS: u32 = 10;
pub const TROLL_WAIT: (i32, i32) = (38, 60);
/// Food that keeps a troll busy.
pub const TROLL_MEAL: i32 = 20;
/// Condition a boulder costs a building, permille, and life around it.
pub const BOULDER_HARM: (i32, i32) = (180, 330);
pub const BOULDER_HURTS: (i32, i32) = (260_000, 560_000);
pub const BOULDER_ROOM: i32 = 20_000;

/// Mood each wound by a foe costs, permille.
pub const BLOW_STINGS: i32 = 14;

// ------------------------------------------------------------- the wyrm

/// Where it stands before the beast, and where it lies beneath it.
pub const WYRM_POST: i32 = 395_000;
pub const WYRM_UNDER: i32 = 90_000;
pub const WYRM_DIGS: i32 = 9_000;
/// Trembling before the first burst, and the length of each phase.
pub const WYRM_TREMBLES: u32 = 40;
pub const WYRM_BURSTS: u32 = 14;
pub const WYRM_SWAYS: (i32, i32) = (25, 45);
pub const WYRM_REARS: u32 = 30;
/// The strike lands at the first and is over at the second.
pub const WYRM_HITS: u32 = 5;
pub const WYRM_STRIKES: u32 = 14;
pub const WYRM_REELS: u32 = 26;
pub const WYRM_DIVES: u32 = 14;
pub const WYRM_BELOW: u32 = 60;
/// From here on, seen from the centre, its mound is under the hooves.
pub const WYRM_HOOVES: i32 = 150_000;
/// It dives after this many strikes, and leaves for good after so many.
pub const WYRM_ROUND: u8 = 2;
pub const WYRM_ENOUGH: u8 = 6;
/// Chance to go for the neck instead of the town, permille.
pub const WYRM_BITES_NECK: i32 = 500;
/// Health a strike costs the beast, life and condition it costs the town.
pub const WYRM_HURTS: i32 = 50_000;
pub const WYRM_MAULS: (i32, i32) = (450_000, 1_100_000);
pub const WYRM_WRECKS: i32 = 340;
/// It reaches the town from the neck back to here.
pub const WYRM_REACHES: i32 = 20_000;
/// Chance to fall when it rams the belly, permille.
pub const WYRM_SHAKES: i32 = 90;
/// Harm by the horns: while it rears, at any other time. By the hooves.
pub const WYRM_COUNTERED: i32 = 18;
pub const WYRM_BUTTED: i32 = 3;
pub const WYRM_CRUSHED: i32 = 14;
/// What its death does for the mood of the beast, permille, and what its
/// flesh gives in satiety and strength.
pub const WYRM_TRIUMPH: i32 = 100;
pub const WYRM_MEAL: i32 = 350_000;

// ------------------------------------------------------------- the blows

/// A beast that keepers look after is ready for the next blow sooner, permille of the usual
/// pause.
pub const LODGE_BLOWS: i32 = 670;

/// A toss: ticks until the horns hit and until the head is up again, strength
/// it costs, pause, reach from the centre, harm, and how the lighter ones fly.
pub const TOSS_RISE: i32 = 7;
pub const TOSS_SETTLES: i32 = 8;
pub const TOSS_STRAIN: i32 = 20_000;
pub const TOSS_WAIT: u32 = 200;
pub const TOSS_REACH: (i32, i32) = (225_000, 430_000);
pub const TOSS_HARM: i32 = 8;
/// A Butcher is too heavy for more than this. With the fall it leaves him enough
/// life for the two stomps that everybody is told about.
pub const TOSS_HARM_BUTCHER: i32 = 4;
/// It catches at most so many.
pub const TOSS_MOST: usize = 4;
pub const TOSS_FLINGS: (i32, i32) = (7_000, 13_000);
/// A roar: when it is heard, how long it lasts, pause, mood it costs, reach,
/// and how long everybody stands frozen.
pub const ROAR_SOUNDS: i32 = 5;
pub const ROAR_LASTS: i32 = 16;
pub const ROAR_WAIT: u32 = 400;
pub const ROAR_COSTS: i32 = 25;
pub const ROAR_REACH: i32 = 620_000;
pub const ROAR_FREEZES: u32 = 40;
/// Shaking on command: duration, strength, pause, part of the usual damage in
/// permille, and mood it costs.
pub const SHAKE_OFF_TICKS: u32 = 25;
pub const SHAKE_OFF_STRAIN: i32 = 50_000;
pub const SHAKE_OFF_WAIT: u32 = 600;
pub const ORDERED_SHAKE: i32 = 800;
pub const ORDER_COSTS: i32 = 70;
/// Chance that a shake throws off climbers and those among the houses, permille.
pub const SHAKES_CLIMBERS: i32 = 400;
pub const SHAKES_BOARDERS: i32 = 200;
pub const STOMP_HARM: i32 = 7;
/// Worn out on the ground it only kicks those right at its forelegs: reach from
/// the centre, harm, health it costs, pause. And it roars hoarsely: reach, health,
/// pause.
pub const KICK_REACH: (i32, i32) = (66_000, 150_000);
pub const KICK_HARM: i32 = 4;
pub const KICK_HURTS: i32 = 15_000;
pub const KICK_WAIT: u32 = 120;
pub const HOARSE_REACH: i32 = ROAR_REACH / 2;
pub const HOARSE_HURTS: i32 = 15_000;
pub const HOARSE_WAIT: u32 = 600;
/// Anger a stomp works off while it bristles. With a scratch that averts the shake.
pub const STOMP_CALMS: i32 = 130_000;

// ------------------------------------------------------------ the defense

/// Running to arms, to a fire or into hiding.
pub const GUARD_RUN: i32 = 3_100;
/// Chance to hit and ticks between two blows, with a spear and with a rake.
pub const GUARD_HITS: i32 = 850;
pub const GUARD_WAIT: i32 = 7;
pub const MILITIA_HITS: i32 = 220;
pub const MILITIA_WAIT: i32 = 17;
/// A climber can be struck from this height on, permille of the flank.
pub const HEAD_SHOWS: i32 = 880;
/// Foes near a nest come first: archers have no shields.
pub const NEST_GUARD: i32 = 40_000;
/// How far guards walk from their house, and how long they stop.
pub const PATROL: i32 = 130_000;
pub const PATROL_STOPS: (i32, i32) = (15, 45);
/// People without arms hide when a foe is this close, for so long at a time.
pub const HIDES_FROM: i32 = 75_000;
pub const HIDE_TICKS: i32 = 90;

/// Bows: pause, chance to aim well, reach from the back and what a deck adds.
pub const BOW_WAIT: i32 = 25;
pub const BOW_HITS: i32 = 620;
/// The same against a reaver who runs, and against hounds and a scout.
pub const BOW_HITS_RUNNER: i32 = 380;
pub const BOW_HITS_QUICK: i32 = 200;
pub const BOW_REACH: i32 = 330_000;
pub const BOW_DECK_REACH: i32 = 120_000;
/// The ballista: ticks to wind it up, chance to aim well, harm, reach.
pub const BALLISTA_LOADS: i32 = 75;
pub const BOLT_HITS: i32 = 800;
pub const BOLT_HARM: i32 = 5;
pub const BALLISTA_REACH: i32 = 640_000;
/// The kettle: ticks to heat it, reach to both sides, height a climber must
/// have reached, harm.
pub const KETTLE_HEATS: i32 = 200;
pub const KETTLE_REACH: i32 = 96_000;
pub const KETTLE_FROM: i32 = 550;
pub const KETTLE_HARM: i32 = 3;
