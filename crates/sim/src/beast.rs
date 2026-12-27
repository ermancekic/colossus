//! The beast: needs, mood, wishes and its own will.

use crate::Sim;
use crate::api::{
    BeastMotion, Downfall, Event, Good, Grudge, MoodCause, Offence, OutcomeKind, Pace, Reject, SkyPower, Wish,
};
use crate::people::Resident;
use crate::route::FrostStage;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct OpenWish {
    pub wish: Wish,
    pub left: u32,
    /// Ticks for which it has had what it wants. Only some wishes take time.
    #[serde(default)]
    pub enjoyed: u32,
}

impl OpenWish {
    pub fn new(wish: Wish) -> Self {
        OpenWish { wish, left: WISH_TICKS, enjoyed: 0 }
    }

    /// Ticks it wants to have it for, 0 for what is done at once.
    pub fn takes(&self) -> u32 {
        match self.wish {
            Wish::Rest => WISH_REST_TICKS,
            Wish::Stroll => WISH_STROLL_TICKS,
            Wish::Snack | Wish::Scratch | Wish::Horn => 0,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Beast {
    /// World position of its centre, milli-units.
    pub x: i32,
    pub speed: i32,
    /// Speed it would walk at right now, also while it stands by its own will.
    pub cruise: i32,
    pub pace: Pace,
    pub motion: BeastMotion,
    pub motion_age: u32,
    /// Planned ticks, 0 if open.
    pub motion_len: u32,
    pub satiety: i32,
    pub stamina: i32,
    pub health: i32,
    pub mood: i32,
    pub anger: i32,
    /// Lean and load it feels, permille, and the tilt that follows the lean.
    pub lean: i32,
    pub load: i32,
    pub tilt: i32,
    /// Care it still enjoys and deeds it remembers, thousandths of a permille.
    pub soothed: i32,
    pub memory: i32,
    /// What it holds against us, while its memory is a bad one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub grudge: Option<Grudge>,
    /// What has made it angry, until that has passed.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub offence: Option<Offence>,
    pub restless: bool,
    pub wish: Option<OpenWish>,
    pub wish_pause: u32,
    /// What it wished for the last time.
    pub last_wish: Option<Wish>,
    pub feed_wait: u32,
    /// Ticks until it may think of grass again.
    #[serde(default)]
    pub graze_wait: u32,
    /// Ticks since it was fed by hand and scratched.
    pub since_fed: u32,
    pub since_pet: u32,
    /// Ticks for which it still feels the scratch it had longed for.
    #[serde(default)]
    pub content: u32,
    pub bracing: bool,
    pub brace_left: u32,
    /// Health lost lately to each `Downfall`, in their order. What it dies of
    /// in the end is the greatest of them.
    pub harms: [i32; Downfall::ALL.len()],
}

/// `value` × `permille`, without overflow.
pub fn share(value: i32, permille: i32) -> i32 {
    (i64::from(value) * i64::from(permille) / 1_000) as i32
}

/// Permille of the way from `from` (0) to `to` (1000), in either direction.
pub fn way(value: i32, from: i32, to: i32) -> i32 {
    (i64::from(value - from) * 1_000 / i64::from(to - from)).clamp(0, 1_000) as i32
}

/// What the last part of a load costs on top, permille.
fn heavy(load: i32) -> i32 {
    share((load - HEAVY_FROM).max(0), HEAVY_COSTS)
}

/// Strength a step costs under this load, permille.
pub fn laden(load: i32) -> i32 {
    700 + load * 6 / 10 + heavy(load)
}

/// How much faster it tires under this load than under a moderate one, permille.
pub fn tires(load: i32) -> i32 {
    (laden(load) * 1_000 / laden(HEAVY_FROM) - 1_000).max(0)
}

/// Health that weariness costs per tick, in thousandths.
fn hurts_tired(stamina: i32) -> i32 {
    HURT_TIRED * way(stamina, HURT_TIRED_BELOW, 0)
}

impl Beast {
    pub fn new(wish_pause: u32) -> Self {
        Beast {
            x: 0,
            speed: PACE_SPEED[Pace::Steady.index()],
            cruise: PACE_SPEED[Pace::Steady.index()],
            pace: Pace::Steady,
            motion: BeastMotion::Walking,
            motion_age: 0,
            motion_len: 0,
            satiety: 820_000,
            stamina: 900_000,
            health: FULL,
            mood: 680_000,
            anger: 0,
            lean: 0,
            load: 0,
            tilt: 0,
            soothed: 0,
            memory: 0,
            grudge: None,
            offence: None,
            restless: false,
            wish: None,
            wish_pause,
            last_wish: None,
            feed_wait: 0,
            graze_wait: 0,
            since_fed: WISH_SATED,
            since_pet: WISH_SATED,
            content: 0,
            bracing: false,
            brace_left: 0,
            harms: [0; Downfall::ALL.len()],
        }
    }

    fn set_motion(&mut self, motion: BeastMotion, ticks: u32) {
        (self.motion, self.motion_age, self.motion_len) = (motion, 0, ticks);
    }

    /// Too weak for one more step, for a while.
    pub fn lie_down(&mut self) {
        self.set_motion(BeastMotion::Exhausted, 0);
    }

    /// Rolls to a halt at the end of the journey.
    pub fn come_to_rest(&mut self) {
        self.speed = (self.speed - ACCELERATION).max(0);
        self.x += self.speed;
        self.motion_age += 1;
        if self.speed == 0 && self.motion != BeastMotion::Resting {
            self.pace = Pace::Rest;
            self.set_motion(BeastMotion::Resting, 0);
        }
    }

    pub fn soothe(&mut self, permille: i32) {
        self.soothed = (self.soothed + permille * 1_000).min(SOOTHED_MAX * 1_000);
    }

    pub fn remember(&mut self, permille: i32) {
        self.memory = (self.memory + permille * 1_000).clamp(-MEMORY_MAX * 1_000, MEMORY_MAX * 1_000);
    }

    /// A bad memory, and what it is about.
    pub fn resent(&mut self, permille: i32, grudge: Grudge) {
        self.remember(-permille);
        self.grudge = Some(grudge);
    }

    pub fn calm(&mut self, anger: i32) {
        self.anger = (self.anger - anger).max(0);
    }

    /// `value`: satiety per piece, see `Sim::food_value`.
    pub fn eat(&mut self, food: i32, value: i32) {
        self.satiety = (self.satiety + food * value).min(FULL);
    }
}

impl Sim {
    /// What each `MoodCause` adds to or takes from the mood, permille, in the
    /// order of `MoodCause::ALL`. The mood heads for the base plus their sum.
    pub(crate) fn mood_causes(&self) -> [i32; MoodCause::ALL.len()] {
        let beast = &self.beast;
        let good = |value, from, most: i32| way(value, from, FULL) * most / 1_000;
        let bad = |value, from, to, most: i32| -(way(value, from, to) * most / 1_000);
        std::array::from_fn(|index| match MoodCause::ALL[index] {
            MoodCause::Fed => good(beast.satiety, 650_000, MOOD_FED) + bad(beast.satiety, 420_000, 0, MOOD_HUNGRY),
            MoodCause::Rested => good(beast.stamina, 650_000, MOOD_RESTED) + bad(beast.stamina, 350_000, 0, MOOD_TIRED),
            MoodCause::Balance => bad(beast.lean.abs(), LEAN_FREE, LEAN_FREE + LEAN_SPAN, MOOD_LEAN),
            MoodCause::Load => bad(beast.load, LOAD_FREE, LOAD_FREE + LOAD_SPAN, MOOD_LOAD),
            MoodCause::Pace => match (beast.motion, beast.pace) {
                (BeastMotion::Resting, _) => MOOD_PAUSE,
                (BeastMotion::Walking, Pace::Fast) if self.town.drums() => -MOOD_HASTE_DRUM,
                (BeastMotion::Walking, Pace::Fast) => -MOOD_HASTE,
                (BeastMotion::Walking, Pace::Slow) => MOOD_SLOW,
                _ => 0,
            },
            MoodCause::Soothed => beast.soothed / 1_000,
            MoodCause::Cold => -(self.cold() * MOOD_COLD / 1_000),
            MoodCause::Pain => bad(beast.health, 700_000, 0, MOOD_PAIN),
            MoodCause::Memory => beast.memory / 1_000,
            MoodCause::Cruelty => -(self.red.cruelty / 1_000),
            MoodCause::Weather => {
                self.weather().map_or(0, |front| share(MOOD_WEATHER[front.kind.index()], self.weather_power()))
            }
        })
    }

    /// What would do it good and is not there, the easiest first.
    pub(crate) fn mood_misses(&self) -> Option<MoodCause> {
        let now = self.mood_causes();
        let easy = [
            (MoodCause::Soothed, PET_SOOTHES),
            (MoodCause::Fed, MOOD_FED),
            (MoodCause::Rested, MOOD_RESTED),
            (MoodCause::Memory, WISH_GRANTED),
        ];
        easy.into_iter().find(|(cause, enough)| now[cause.index()] < enough / 2).map(|(cause, _)| cause)
    }

    /// The frost bites, or the night in the dunes.
    pub(crate) fn cold(&self) -> i32 {
        self.cold_in(0)
    }

    /// The same after so many ticks, if it stays where it is.
    fn cold_in(&self, ticks: u32) -> i32 {
        let frost = self.route.frost_speed() * ticks.cast_signed();
        self.route.cold(self.beast.x - frost).max(-self.warmth_in(ticks))
    }

    pub(crate) fn phase_beast(&mut self) {
        self.feel_weight();
        self.beast_needs();
        self.beast_health();
        self.beast_mood();
        self.wishes();
        self.own_will();
        self.walk_on();
    }

    pub(crate) fn feel_weight(&mut self) {
        self.feel_crowd();
        let comfort = self.comfort();
        let balance = self.balance();
        let beast = &mut self.beast;
        beast.lean = balance.lean(comfort);
        beast.load = balance.load(comfort);
        let gap = beast.lean - beast.tilt;
        beast.tilt += gap / 16 + gap.signum();
    }

    pub(crate) fn beast_needs(&mut self) {
        let cold = self.cold();
        let grass = if cold < 1_000 { share(GRASS, self.route.leg.biome.spec().grass) } else { 0 };
        let blocked = self.war.blocked();
        let strain = self.strain(self.beast.pace);
        let recovery = self.recovery();
        let climate = self.climate();
        let load = self.felt(self.beast.load.min(1_500));
        let grass = share(grass, self.food_value() * 1_000 / FOOD_VALUE);
        let beast = &mut self.beast;
        beast.feed_wait = beast.feed_wait.saturating_sub(1);
        beast.graze_wait = beast.graze_wait.saturating_sub(1);
        beast.since_fed = beast.since_fed.saturating_add(1);
        beast.since_pet = beast.since_pet.saturating_add(1);

        // Before the wyrm it stands and gets its breath back.
        let walking = beast.motion == BeastMotion::Walking && !blocked;
        let effort = if walking { beast.pace.index() } else { 0 };
        let hunger = climate.of(SkyPower::Hunger, HUNGER[effort]);
        beast.satiety = (beast.satiety - share(hunger, 800 + load * 4 / 10 + heavy(load) / 2)).max(0);
        if walking {
            beast.stamina = (beast.stamina - strain).max(0);
        }
        if blocked && beast.motion == BeastMotion::Walking {
            beast.stamina = (beast.stamina + RECOVERY / 2).min(FULL);
        }
        if matches!(beast.motion, BeastMotion::Resting | BeastMotion::Grazing | BeastMotion::Exhausted) {
            beast.stamina = (beast.stamina + recovery).min(FULL);
            if beast.motion != BeastMotion::Exhausted {
                beast.satiety = (beast.satiety + grass).min(FULL);
            }
            self.record.rested_ticks += 1;
        }
    }

    /// Strength it takes per tick to walk at this pace, here and now.
    pub(crate) fn strain(&self, pace: Pace) -> i32 {
        self.strain_with(pace, self.beast.stamina)
    }

    /// The same for a beast that has so much strength.
    fn strain_with(&self, pace: Pace, stamina: i32) -> i32 {
        let step = self.climate().of(SkyPower::Strain, self.usual_step(pace, stamina));
        self.toil(step, self.felt(self.beast.load.min(1_500)), self.route.leg.steep, self.cold())
    }

    /// Strength a step at this pace takes on even ground, under no load and in no weather.
    pub(crate) fn usual_step(&self, pace: Pace, stamina: i32) -> i32 {
        let usual = STRAIN[pace.index()];
        if pace == Pace::Fast { share(usual, self.haste_costs(stamina)) } else { usual }
    }

    /// What becomes of the strength for a step with this load, on such a road and in such
    /// a cold, permille.
    pub(crate) fn toil(&self, step: i32, load: i32, steep: i32, cold: i32) -> i32 {
        let beast = &self.beast;
        let chill = share(cold, self.hardy());
        let relief = if self.town.drums() { DRUM_RELIEF } else { 0 };
        let strain =
            1_000 + steep + LEAN_STRAIN * way(beast.lean.abs(), LEAN_FREE, 1_000) / 1_000 + COLD_STRAIN * chill / 1_000
                - relief;
        share(share(step, laden(load)), strain)
    }

    /// Ticks it could hurry from here on before weariness begins to hurt it.
    pub(crate) fn haste(&self) -> u32 {
        let stamina = self.beast.stamina;
        // Not everywhere a tired beast runs as easily as a strong one.
        let ticks = |strength: i32, with: i32| strength.max(0) / self.strain_with(Pace::Fast, with).max(1);
        let easy = ticks(stamina - HASTE_NEEDS, FULL);
        (easy + ticks(stamina.min(HASTE_NEEDS) - HURT_TIRED_BELOW, 0)).cast_unsigned()
    }

    /// Ticks until it goes on by itself, 0 if that is open.
    pub(crate) fn stands_for(&self) -> u32 {
        let beast = &self.beast;
        match beast.motion {
            BeastMotion::Exhausted if self.lands.desert.lies => self.lies_for(),
            BeastMotion::Exhausted => {
                let ticks = self.recovers_in(EXHAUSTED_UNTIL - beast.stamina);
                ticks + self.sinks_after(ticks)
            }
            _ => beast.motion_len.saturating_sub(beast.motion_age),
        }
    }

    /// Strength it wins back per tick while it stands or lies.
    pub(crate) fn recovery(&self) -> i32 {
        self.recovery_in(0)
    }

    /// The same after it has stayed there for so many ticks.
    pub(crate) fn recovery_in(&self, ticks: u32) -> i32 {
        let chill = share(self.cold_in(ticks), self.hardy());
        let lies = self.beast.motion == BeastMotion::Exhausted;
        let light = if lies { share(LIGHT_RAISES, way(self.beast.load, 1_000, 0)) } else { 0 };
        let recovery = self.climate_in(ticks).of(SkyPower::Recovery, RECOVERY);
        share(recovery, 1_000 - chill / 2 + light)
    }

    /// Ticks it has to stay where it is until it has won back so much, whatever hour it is
    /// by then.
    pub(crate) fn recovers_in(&self, strength: i32) -> u32 {
        let mut left = strength;
        let short = |ticks: &u32| {
            let is_short = left > 0;
            left -= self.recovery_in(*ticks);
            is_short
        };
        (0..DAY_TICKS).take_while(short).count() as u32
    }

    /// Health that whatever ails it costs per tick, in thousandths.
    fn ails(&self) -> [(Downfall, i32); 5] {
        let beast = &self.beast;
        let wounds = self.red.open_wounds().count_ones().cast_signed();
        [
            (Downfall::Hunger, HURT_HUNGER * way(beast.satiety, HURT_HUNGER_BELOW, 0)),
            (Downfall::Exhaustion, hurts_tired(beast.stamina)),
            (Downfall::Burden, HURT_LOAD * way(beast.load, HURT_LOAD_ABOVE, HURT_LOAD_ABOVE + 400)),
            (Downfall::Frost, share(HURT_COLD, self.hardy()) * way(self.cold(), HURT_COLD_ABOVE, 1_000)),
            (Downfall::Wounds, WOUND_HURTS * wounds * 1_000),
        ]
    }

    /// The same for all of it but some, whole points of health per tick.
    fn ails_but(&self, without: &[Downfall]) -> i32 {
        self.ails().iter().filter(|(cause, _)| !without.contains(cause)).map(|(_, hurt)| hurt / 1_000).sum()
    }

    /// Health that weariness still costs it before it has some strength again.
    fn weariness(&self, stamina: i32) -> i32 {
        let recovery = self.recovery().max(1);
        let ticks = (HURT_TIRED_BELOW - stamina).max(0) / recovery;
        (1..=ticks).map(|tick| hurts_tired(stamina + recovery * tick) / 1_000).sum()
    }

    /// Health it costs to drive it on now, until it has got over it: once no
    /// strength is left it runs on its life.
    pub(crate) fn goading(&self) -> i32 {
        let pace = if self.beast.pace == Pace::Rest { Pace::Steady } else { self.beast.pace };
        let strain = self.strain(pace);
        let after = |ticks: i32| (self.beast.stamina - strain * ticks).max(0);
        let ticks = GOAD_TICKS.cast_signed();
        let runs: i32 = (1..=ticks).map(|tick| hurts_tired(after(tick)) / 1_000).sum();
        // With nothing left it drops where it is. Otherwise it first has to come to a halt.
        let rolls = if after(ticks) == 0 { 0 } else { share(self.beast.cruise, GOAD_SPEED) / ACCELERATION };
        GOAD_HURTS + runs + rolls * hurts_tired(after(ticks)) / 1_000 + self.weariness(after(ticks))
    }

    /// Whether goading would be the end of it. It runs away from the frost, but
    /// from nothing else that ails it.
    pub(crate) fn dies_goaded(&self) -> bool {
        let ails = self.ails_but(&[Downfall::Exhaustion, Downfall::Frost]);
        self.beast.health <= self.goading() + ails * GOAD_TICKS.cast_signed()
    }

    /// Whether it would hardly outlive a wound that costs so much, even if it could
    /// rest at once.
    pub(crate) fn dies_bled(&self, harm: i32) -> bool {
        let ails = self.ails_but(&[Downfall::Exhaustion]);
        self.beast.health <= harm + self.weariness(self.beast.stamina) + ails * LAST_BREATHS
    }

    fn beast_health(&mut self) {
        let heal = share(HEAL, RED_HEALS[usize::from(self.stage())]);
        for harm in &mut self.beast.harms {
            *harm -= *harm / HARM_FADES + i32::from(*harm > 0);
        }
        let hurts = self.ails();
        let beast = &mut self.beast;
        if hurts.iter().all(|(_, hurt)| *hurt == 0) {
            beast.health = (beast.health + heal).min(FULL);
            return;
        }
        for (cause, hurt) in hurts {
            self.hurt_beast(hurt / 1_000, cause);
        }
    }

    /// Takes health away. It dies when none is left.
    pub(crate) fn hurt_beast(&mut self, health: i32, cause: Downfall) {
        let beast = &mut self.beast;
        beast.health = (beast.health - health).max(0);
        beast.harms[cause.index()] += health;
        if beast.health == 0 && beast.motion != BeastMotion::Dead {
            beast.set_motion(BeastMotion::Dead, 0);
            beast.speed = 0;
            self.finish(OutcomeKind::BeastDied);
        }
    }

    /// A wound dealt by raiders or hounds: it hurts, and it makes the beast angry.
    pub(crate) fn pain(&mut self, health: i32, cause: Downfall) {
        self.enrage(share(health, PAIN_ANGERS), Offence::Blows);
        self.hurt_beast(health, cause);
    }

    /// What enemies do is remembered before everything else, blows before hooks.
    pub(crate) fn enrage(&mut self, anger: i32, offence: Offence) {
        let beside_itself = matches!(self.beast.motion, BeastMotion::Bristling | BeastMotion::Shaking);
        if self.red.calm == 0 && !beside_itself {
            self.beast.anger = (self.beast.anger + anger).min(FULL);
            self.beast.offence = Some(self.beast.offence.map_or(offence, |before| before.min(offence)));
        }
    }

    /// The worst reason for its mood, as what it is angry about.
    fn worst_offence(&self) -> Option<Offence> {
        let causes = self.mood_causes();
        let (cause, weight) = MoodCause::ALL.iter().zip(causes).min_by_key(|(_, weight)| *weight)?;
        let offence = match cause {
            MoodCause::Fed => Offence::Hunger,
            MoodCause::Rested => Offence::Weariness,
            MoodCause::Balance => Offence::Lean,
            MoodCause::Load => Offence::Load,
            MoodCause::Pace => Offence::Haste,
            MoodCause::Cold => Offence::Cold,
            MoodCause::Pain => Offence::Pain,
            MoodCause::Memory => Offence::Memory,
            MoodCause::Cruelty => Offence::Cruelty,
            MoodCause::Weather => Offence::Weather,
            MoodCause::Soothed => return None,
        };
        (weight < 0).then_some(offence)
    }

    fn beast_mood(&mut self) {
        let calm = self.red.calm > 0;
        // No scratch makes up for a wound that still bleeds.
        let most = if self.red.open_wounds() > 0 { MOOD_WOUNDED } else { 1_000 };
        let target = (MOOD_BASE + self.mood_causes().iter().sum::<i32>()).clamp(0, most) * 1_000;
        let beast = &mut self.beast;
        beast.mood += (target - beast.mood) / MOOD_INERTIA;
        beast.content = beast.content.saturating_sub(1);
        if beast.content == 0 {
            beast.soothed -= beast.soothed / SOOTHED_FADES;
        }
        beast.memory -= beast.memory / MEMORY_FADES;

        if matches!(beast.motion, BeastMotion::Bristling | BeastMotion::Shaking) {
            return;
        }
        let grows = beast.mood < ANGER_BELOW && !calm;
        beast.anger = if grows {
            let gain = (ANGER_BELOW - beast.mood) / (ANGER_BELOW / 1_000) * (FULL / 1_000) / ANGER_TICKS;
            (beast.anger + gain).min(FULL)
        } else {
            (beast.anger - ANGER_COOLS).max(0)
        };
        if beast.anger >= RESTLESS_AT && !beast.restless {
            beast.restless = true;
            self.events.push(Event::Restless);
        } else if beast.anger < RESTLESS_AT / 5 {
            (beast.restless, beast.offence) = (false, None);
        }
        let enemies = matches!(self.beast.offence, Some(Offence::Blows | Offence::Hooks));
        if grows && !enemies && self.beast.anger >= RESTLESS_AT / 5 {
            self.beast.offence = self.worst_offence().or(self.beast.offence);
        }
    }

    // ---------------------------------------------------------- wishes

    fn wishes(&mut self) {
        let wants_rest = self.beast.wish.is_some_and(|open| open.wish == Wish::Rest);
        if wants_rest && self.beast.motion == BeastMotion::Exhausted {
            // Worn out it takes its rest by itself, and holds nothing against us.
            self.end_wish();
        }
        if !matches!(self.beast.motion, BeastMotion::Walking | BeastMotion::Resting) {
            return;
        }
        // Whoever fights or flees has no time for wishes, and the beast knows that.
        let hurried = self.in_danger() || self.route.frost != FrostStage::Far;
        let slows = |open: &OpenWish| matches!(open.wish, Wish::Rest | Wish::Stroll);
        if self.beast.wish.as_ref().is_some_and(|open| hurried || slows(open) && self.must_go_on()) {
            self.end_wish();
        }
        let Some(mut open) = self.beast.wish else {
            self.beast.wish_pause = self.beast.wish_pause.saturating_sub(1);
            if self.beast.wish_pause == 0 {
                let Some(wish) = self.think_of_wish().filter(|_| !hurried && !self.tales.asks()) else {
                    self.beast.wish_pause = WISH_AGAIN;
                    return;
                };
                (self.beast.wish, self.beast.last_wish) = (Some(OpenWish::new(wish)), Some(wish));
                self.events.push(Event::WishMade { wish });
            }
            return;
        };
        let has_it = match open.wish {
            Wish::Rest => self.beast.motion == BeastMotion::Resting,
            Wish::Stroll => self.beast.motion == BeastMotion::Walking && self.beast.pace == Pace::Slow,
            Wish::Snack | Wish::Scratch | Wish::Horn => false,
        };
        if has_it {
            // Its patience does not run out while it gets what it wants.
            open.enjoyed += 1;
            self.beast.wish = Some(open);
            if open.enjoyed >= open.takes() {
                self.grant_wish(open.wish);
            }
            return;
        }
        open.left -= 1;
        self.beast.wish = Some(open);
        if open.left == 0 {
            self.end_wish();
            let grudge = match open.wish {
                Wish::Rest => Grudge::NoRest,
                Wish::Snack => Grudge::NoTreat,
                Wish::Scratch => Grudge::NoScratch,
                Wish::Stroll => Grudge::NoStroll,
                Wish::Horn => Grudge::NoHorn,
            };
            self.beast.resent(WISH_IGNORED, grudge);
            self.events.push(Event::WishIgnored { wish: open.wish });
        }
    }

    /// Something it could really use, that we can give it now, and not the same
    /// as the last time.
    pub(crate) fn think_of_wish(&mut self) -> Option<Wish> {
        let beast = &self.beast;
        let tired = beast.motion == BeastMotion::Walking && beast.stamina < WISH_TIRED;
        let time = self.route.lead(beast.x) >= WISH_LEAD && !self.must_go_on();
        let hurries = !matches!(beast.pace, Pace::Steady | Pace::Fast) || beast.motion != BeastMotion::Walking;
        // The horn calls everybody home, so not while they are at work down there, nor
        // where somebody sleeps who must not hear it.
        let alone = self.people.iter().all(Resident::on_back) && !self.site_coming() && !self.listens();
        let served = self.stores.get(Good::Food) >= WISH_FOOD && beast.since_fed >= WISH_SATED;
        let eats = served && beast.satiety < WISH_HUNGRY;
        let weights = [
            (Wish::Rest, if tired && time { (FULL - beast.stamina) / 1_000 } else { 0 }),
            (Wish::Snack, if eats { (FULL - beast.satiety) / 1_000 } else { 0 }),
            (Wish::Scratch, if beast.since_pet >= WISH_SATED { 300 } else { 0 }),
            (Wish::Stroll, if time && !hurries { 200 } else { 0 }),
            (Wish::Horn, if alone { 150 } else { 0 }),
        ];
        let weights = weights.map(|(wish, weight)| (wish, if beast.last_wish == Some(wish) { 0 } else { weight }));
        let total: i32 = weights.iter().map(|(_, weight)| weight).sum();
        let mut roll = self.rng.range((0, total.max(1) - 1));
        let chosen = weights.into_iter().find(|(_, weight)| {
            roll -= weight;
            roll < 0
        });
        chosen.map(|(wish, _)| wish)
    }

    fn end_wish(&mut self) {
        self.beast.wish = None;
        self.beast.wish_pause = self.rng.range(WISH_PAUSE).cast_unsigned();
    }

    /// Something nice happened; good if the beast was longing for it.
    pub(crate) fn grant_wish(&mut self, wish: Wish) {
        if self.beast.wish.is_some_and(|open| open.wish == wish) {
            self.end_wish();
            self.beast.remember(WISH_GRANTED);
            self.beast.calm(FULL / 5);
            self.beast.stamina = (self.beast.stamina + WISH_GIFT).min(FULL);
            self.record.wishes_granted += 1;
            self.events.push(Event::WishGranted { wish });
            self.celebrate(60, 40);
        }
    }

    // -------------------------------------------------------- commands

    pub(crate) fn set_pace(&mut self, pace: Pace) -> Result<(), Reject> {
        // Whoever drives it on gets it away from the grass.
        let drives_on = pace == Pace::Fast && self.beast.motion == BeastMotion::Grazing;
        if self.beast.pace == pace && !drives_on {
            return Err(Reject::NoEffect);
        }
        if self.dreams() {
            return Err(Reject::BeastUnwilling);
        }
        self.beast.pace = pace;
        if drives_on {
            self.go_on();
        }
        if pace == Pace::Rest {
            // Whoever holds the beast stops driving it.
            self.red.goaded = 0;
        }
        self.events.push(Event::PaceChanged { pace });
        Ok(())
    }

    pub(crate) fn hand_feed(&mut self) -> Result<(), Reject> {
        if self.beast.feed_wait > 0 {
            return Err(Reject::NotYet { ticks: self.beast.feed_wait });
        }
        let value = self.food_value();
        let room = (FULL - self.beast.satiety) / value;
        let lies = self.beast.motion == BeastMotion::Exhausted;
        let treat = lies || self.beast.wish.is_some_and(|open| open.wish == Wish::Snack);
        let portion = if treat { room.max(1) } else { room }.min(FEED_PORTION);
        if portion == 0 {
            return Err(Reject::NoEffect);
        }
        let food = self.stores.take(Good::Food, portion);
        if food == 0 {
            return Err(Reject::NotEnough { missing: [0, 0, portion, 0] });
        }
        self.beast.eat(food, value);
        self.beast.calm(FEED_CALMS * food / FEED_PORTION);
        self.beast.soothe(FEED_SOOTHES * food / FEED_PORTION);
        if lies {
            self.beast.stamina = (self.beast.stamina + FEED_RAISES * food / FEED_PORTION).min(FULL);
        }
        (self.beast.feed_wait, self.beast.since_fed) = (FEED_WAIT, 0);
        self.record.eaten_by_beast += food;
        self.events.push(Event::Fed { food, by_keepers: false });
        self.grant_wish(Wish::Snack);
        Ok(())
    }

    /// Ticks until a scratch does any good again. Keepers see to the everyday
    /// ones; our own hand counts when the beast longs for it or needs comfort.
    pub(crate) fn pet_wait(&self) -> u32 {
        let beast = &self.beast;
        let longs = beast.wish.is_some_and(|open| open.wish == Wish::Scratch);
        let upset = beast.anger >= PET_NEEDED || beast.mood < ANGER_BELOW;
        let low = matches!(beast.motion, BeastMotion::Bristling | BeastMotion::Exhausted);
        let needs = longs || upset || low;
        let pause = if needs { PET_WAIT } else { PET_SELDOM };
        pause.saturating_sub(beast.since_pet).max(if needs { 0 } else { beast.content })
    }

    pub(crate) fn pet(&mut self) -> Result<(), Reject> {
        let ticks = self.pet_wait();
        if ticks > 0 {
            return Err(Reject::NotYet { ticks });
        }
        let help = if self.stage() > 0 { RED_SCRATCH } else { 1_000 };
        self.beast.calm(share(PET_CALMS, help));
        self.beast.soothe(share(PET_SOOTHES, help));
        if self.beast.motion == BeastMotion::Exhausted {
            self.beast.stamina = (self.beast.stamina + share(PET_RAISES, help)).min(FULL);
        }
        self.beast.since_pet = 0;
        if self.beast.wish.is_some_and(|open| open.wish == Wish::Scratch) {
            self.beast.content = CONTENT_TICKS;
        }
        self.events.push(Event::Petted);
        self.grant_wish(Wish::Scratch);
        Ok(())
    }

    pub(crate) fn brace(&mut self, on: bool) -> Result<(), Reject> {
        if self.beast.bracing == on {
            return Err(Reject::NoEffect);
        }
        self.beast.bracing = on;
        self.beast.brace_left = BRACE_TICKS;
        self.take_hold();
        Ok(())
    }

    // ------------------------------------------------------------ will

    /// What the player asks for, unless the beast has to stand by the wayside.
    pub(crate) fn wanted_pace(&self) -> Pace {
        match () {
            () if self.tales.holds(self.beast.x) => Pace::Rest,
            // It walks where it likes, and does not know that we are there.
            () if self.dreams() => Pace::Steady,
            () => self.beast.pace,
        }
    }

    fn own_will(&mut self) {
        let grass = self.route.leg.biome.spec().grass > 0;
        let goaded = self.red.goaded > 0;
        let pace = self.wanted_pace();
        // With axes in its back or teeth in its legs it does not think of grass, nor
        // with the frost at its tail.
        let attacked = self.war.raid.is_some() || self.hounds.hunting().next().is_some();
        let afraid = attacked || self.route.frost != FrostStage::Far;
        // Where one stop may cost us somebody it goes on as well.
        let calls = self.wood_calls() || self.in_deep();
        let grazes = grass && !afraid && !calls && !goaded && pace != Pace::Rest;
        let reason = self.war.raid.is_some() && !self.goes_to_bed() || self.is_overheard() || self.storms() || calls;
        // A storm is one long reason: whoever holds on may do so to its end. Nor does
        // anybody let go of a friend at the edge of the wood, or of anything in a deep.
        let tires = !self.dares_not_let_go() && !self.storms() && !calls;
        let sunk = self.lands.desert.lies;
        let beast = &mut self.beast;
        beast.motion_age += 1;
        if beast.bracing {
            beast.brace_left = beast.brace_left.saturating_sub(u32::from(tires));
            if !reason && !matches!(beast.motion, BeastMotion::Bristling | BeastMotion::Shaking) {
                beast.brace_left = beast.brace_left.min(BRACE_RELAXES);
            }
            beast.bracing = beast.brace_left > 0;
        }
        let over = beast.motion_len > 0 && beast.motion_age >= beast.motion_len;
        let decision = match beast.motion {
            BeastMotion::Dead => return,
            BeastMotion::Shaking => {
                if over {
                    self.end_shake();
                    self.go_on();
                } else {
                    self.shake();
                }
                return;
            }
            BeastMotion::Bristling => {
                if beast.anger < AVERTED_BELOW {
                    beast.anger = beast.anger.min(AVERTED_LEAVES);
                    self.record.shakes_averted += 1;
                    self.events.push(Event::ShakeAverted);
                    self.go_on();
                } else if over {
                    beast.set_motion(BeastMotion::Shaking, SHAKE_TICKS);
                    self.begin_shake();
                }
                return;
            }
            _ if beast.anger >= FULL => {
                beast.set_motion(BeastMotion::Bristling, BRISTLE_TICKS);
                self.events.push(Event::Bristles { ticks: BRISTLE_TICKS });
                return;
            }
            BeastMotion::Grazing if !over && grazes => return,
            BeastMotion::Exhausted if sunk || beast.stamina < EXHAUSTED_UNTIL => return,
            BeastMotion::Grazing | BeastMotion::Exhausted => {
                self.go_on();
                if self.beast.motion == BeastMotion::Walking {
                    self.events.push(Event::BeastDecides { motion: BeastMotion::Walking });
                }
                return;
            }
            BeastMotion::Walking | BeastMotion::Resting if beast.stamina == 0 && !goaded => (BeastMotion::Exhausted, 0),
            BeastMotion::Walking if grazes && beast.satiety < GRAZE_BELOW && beast.graze_wait == 0 => {
                beast.graze_wait = GRAZE_TICKS + GRAZE_PAUSE;
                (BeastMotion::Grazing, GRAZE_TICKS)
            }
            BeastMotion::Walking if pace == Pace::Rest && beast.speed == 0 => {
                beast.set_motion(BeastMotion::Resting, 0);
                return;
            }
            BeastMotion::Resting if pace != Pace::Rest => {
                beast.set_motion(BeastMotion::Walking, 0);
                return;
            }
            BeastMotion::Walking | BeastMotion::Resting => return,
        };
        beast.set_motion(decision.0, decision.1);
        self.events.push(Event::BeastDecides { motion: decision.0 });
    }

    /// Shakes itself because it was told to.
    pub(crate) fn shake_now(&mut self) {
        self.beast.set_motion(BeastMotion::Shaking, SHAKE_OFF_TICKS);
        self.begin_shake();
    }

    /// Whoever is goaded neither lies nor grazes.
    pub(crate) fn get_up(&mut self) {
        if matches!(self.beast.motion, BeastMotion::Grazing | BeastMotion::Exhausted | BeastMotion::Resting) {
            self.go_on();
        }
    }

    /// Back to what the player asked for.
    fn go_on(&mut self) {
        let motion = if self.wanted_pace() == Pace::Rest { BeastMotion::Resting } else { BeastMotion::Walking };
        self.beast.set_motion(motion, 0);
    }

    /// Speed at which it walks here and now, once it has got going.
    pub(crate) fn speed_at(&self, pace: Pace) -> i32 {
        let beast = &self.beast;
        let mut speed =
            share(self.climate().of(SkyPower::Pace, PACE_SPEED[pace.index()]), RED_SPEED[usize::from(self.stage())]);
        if self.red.goaded > 0 {
            speed = share(speed, GOAD_SPEED);
        }
        for left in [
            1_000 - SLOW_LEAN * way(beast.lean.abs(), LEAN_FREE, LEAN_FREE + LEAN_SPAN * 2) / 1_000,
            1_000 - SLOW_LOAD * way(beast.load, 1_000, 1_500) / 1_000,
            self.drags(beast.stamina),
            1_000 - SLOW_HUNGRY * way(beast.satiety, HUNGRY_BELOW, 0) / 1_000,
            1_000 - SLOW_CHAIN * self.war.chains.len().min(CHAINS_COUNT) as i32,
        ] {
            speed = share(speed, left);
        }
        // It cannot run with somebody on its legs.
        if pace == Pace::Fast && self.dry_cling() {
            speed = speed.min(PACE_SPEED[Pace::Slow.index()]);
        }
        self.route.leg.climbs(speed)
    }

    /// What weariness leaves of its speed, permille.
    pub(crate) fn drags(&self, stamina: i32) -> i32 {
        let slow = if self.red.goaded > 0 { 0 } else { share(SLOW_TIRED, self.hardy()) };
        1_000 - slow * way(stamina, TIRED_BELOW, 0) / 1_000
    }

    fn walk_on(&mut self) {
        let speed = self.speed_at(self.wanted_pace());
        let stomps = self.red.stomp > 0;
        let blocked = self.war.blocked();
        let beast = &mut self.beast;
        beast.cruise = speed;
        let walks = beast.motion == BeastMotion::Walking;
        let target = if walks && !stomps && !blocked { speed } else { 0 };
        // Out of its own will it stops at once, on request it rolls to a halt.
        // To stomp, or before the wyrm, it plants its hind legs.
        let brake = match (stomps || blocked, walks) {
            (true, _) => ACCELERATION * 7,
            (false, true) => ACCELERATION,
            (false, false) => ACCELERATION * 3,
        };
        beast.speed += (target - beast.speed).clamp(-brake, ACCELERATION);
        beast.x += beast.speed;
        self.record.distance = beast.x / 1_000;
    }
}
