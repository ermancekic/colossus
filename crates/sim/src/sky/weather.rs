//! Weather is a stretch of road that comes towards us. So it can be seen from far
//! away, and one may hurry through it or wait until it has passed.

use crate::Sim;
use crate::api::{Biome, Event, Pace, SkyPower, Weather, WeatherHud};
use crate::beast::{share, way};
use crate::rng::Rng;
use crate::route::Leg;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

/// No weather takes longer to pass, in ticks, not even for a beast that rests.
const LONGEST_PASS: u32 = 5_000;

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Front {
    pub kind: Weather,
    /// World positions of its edges, milli-units.
    pub from: i32,
    pub to: i32,
    state: FrontState,
    /// Ticks until the next gust, if it has any.
    pub(super) gust: u32,
    /// Ticks for which it stays open after a roar.
    #[serde(default)]
    pub(super) torn: u32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
enum FrontState {
    Unseen,
    /// It has been announced.
    Ahead,
    /// It has been felt.
    Here,
}

impl Front {
    pub fn new(kind: Weather, from: i32, to: i32) -> Self {
        Front { kind, from, to, state: FrontState::Unseen, gust: GUST_EVERY, torn: 0 }
    }

    /// What gathers over a leg when the way there is chosen, if anything.
    fn over(leg: &Leg, mut luck: Rng) -> Option<Self> {
        let mut roll = luck.range((0, 999));
        let (kind, _) = leg.biome.spec().weathers.iter().find(|(_, chance)| {
            roll -= chance;
            roll < 0
        })?;
        let from = leg.start + share(leg.length, luck.range(FRONT_FROM));
        // What belongs to a land stays there.
        Some(Front::new(*kind, from, (from + FRONT_LENGTH).min(leg.end())))
    }

    /// How strong it is at a place, permille.
    fn power_at(&self, x: i32) -> i32 {
        share(way((x - self.from).min(self.to - x), 0, FRONT_EDGE), way(self.torn.cast_signed(), FOG_CLOSES, 0))
    }

    /// One tick later.
    fn drift(&mut self) {
        (self.from, self.to) = (self.from - FRONT_DRIFTS, self.to - FRONT_DRIFTS);
        self.torn = self.torn.saturating_sub(1);
    }
}

impl Sim {
    /// The weather that can be seen or felt.
    pub(crate) fn weather(&self) -> Option<Front> {
        self.sky.front.filter(|front| front.state != FrontState::Unseen)
    }

    /// The weather we are in, however strong it is.
    pub(crate) fn felt_weather(&self) -> Option<Weather> {
        self.sky.front.filter(|front| front.state == FrontState::Here).map(|front| front.kind)
    }

    /// Nobody new sets out against us in this, or while we sit by the fire.
    pub(crate) fn sky_keeps_peace(&self) -> bool {
        self.gathers() || self.felt_weather().is_some_and(|kind| PEACEFUL[kind.index()])
    }

    /// How strongly we feel it, permille. The frost eats up every other weather.
    pub(crate) fn weather_power(&self) -> i32 {
        let x = self.beast.x;
        self.sky.front.map_or(0, |front| share(front.power_at(x), 1_000 - self.route.winter(x)))
    }

    /// How strong this weather is at a place after so many ticks from now, permille, as
    /// far as anybody can see it coming.
    pub(crate) fn weather_at(&self, kind: Weather, x: i32, ticks: u32) -> i32 {
        let Some(front) = self.weather().filter(|front| front.kind == kind) else { return 0 };
        let drifted = FRONT_DRIFTS * ticks.cast_signed();
        let front = Front { from: front.from - drifted, to: front.to - drifted, ..front };
        share(front.power_at(x), 1_000 - self.route.winter(self.beast.x))
    }

    /// Permille, negative against the way we walk.
    pub(crate) fn wind(&self) -> i32 {
        self.weather().map_or(0, |front| share(WIND[front.kind.index()], self.weather_power()))
    }

    pub(super) fn weather_hud(&self) -> Option<WeatherHud> {
        let x = self.beast.x;
        // Nothing of it is left once the frost is upon us.
        let front = self.weather().filter(|_| self.route.winter(x) < 1_000)?;
        let (begins, ends) = self.passes(front, LONGEST_PASS);
        Some(WeatherHud {
            kind: front.kind,
            power: self.weather_power(),
            ahead: (front.from - x).max(0) / 1_000,
            length: (front.to - front.from.max(x)) / 1_000,
            begins,
            ends,
            gust: self.next_gust(),
            torn: front.torn,
        })
    }

    /// Ticks until it is here and until it is behind us, at most so many, if the beast
    /// goes on as it does now. In the middle of it that may be slower than before.
    pub(super) fn passes(&self, mut front: Front, most: u32) -> (u32, u32) {
        let slowed = |front: &Front, x: i32| {
            let slows = WEATHERS[front.kind.index()].iter().find(|(what, _)| *what == SkyPower::Pace);
            let felt = share(front.power_at(x), 1_000 - self.route.winter(self.beast.x));
            1_000 + share(slows.map_or(0, |(_, change)| *change), felt)
        };
        let (mut x, mut speed) = (self.beast.x, self.beast.speed);
        let now = self.climate().of(SkyPower::Pace, 1_000);
        let usual = self.expected_speed() * 1_000 / now;
        let mut begins = None;
        for tick in 0..most {
            if begins.is_none() && front.from <= x {
                begins = Some(tick);
            }
            if front.to <= x {
                return (begins.unwrap_or(tick), tick);
            }
            front.drift();
            speed += (share(usual, slowed(&front, x)) - speed).clamp(-ACCELERATION, ACCELERATION);
            x += speed;
        }
        (begins.unwrap_or(most), most)
    }

    /// Whether clouds hang over a branch of the fork ahead.
    pub(crate) fn clouds_over(&self, option: usize) -> bool {
        let (route, number) = (&self.route, self.route.index + 1);
        let leg = &route.options[option];
        self.may_gather(leg, number) && Front::over(leg, route.luck_of_sky(route.path_behind(option), number)).is_some()
    }

    /// The first leg of all is a gentle one, the last of a journey leads into the
    /// light, and the wyrm needs nothing beside it. And the first dunes lie in the sun, so
    /// that everybody gets to know it before something takes it away.
    fn may_gather(&self, leg: &Leg, number: u32) -> bool {
        let known = |biome: Biome| {
            self.route.leg.biome == biome || self.record.passed.iter().any(|passage| passage.biome == biome)
        };
        let clear = leg.biome == Biome::Desert && !known(leg.biome);
        number > 0 && number + 1 < self.route.legs && number != self.war.wyrm_leg && !clear
    }

    /// As soon as we know which way we go, its weather is on the way as well.
    pub(super) fn gather_weather(&mut self) {
        let (leg, number) = self.route.newest_leg();
        if number <= self.sky.looked_at || self.sky.front.is_some() {
            return;
        }
        self.sky.looked_at = number;
        let luck = self.route.luck_of_sky(self.route.path(), number);
        // One that has not come in time waits on the next leg.
        let wyrm = self.war.plans.iter().any(|plan| plan.wyrm);
        let front = Front::over(&leg, luck).filter(|_| self.may_gather(&leg, number) && !wyrm);
        let front = front.map(|front| self.beside_tale(front, leg.end()));
        self.sky.front =
            front.filter(|front| front.from - self.beast.x >= FRONT_WARNS && front.to - front.from >= FRONT_LEAST);
    }

    /// Nobody has to decide anything by the wayside in the middle of it: then it
    /// comes before that or after it, wherever there is more room.
    fn beside_tale(&self, front: Front, leg_end: i32) -> Front {
        let Some(wayside) = self.tales.wayside else { return front };
        let x = self.beast.x;
        // Where an edge has to be now for us to meet it at this place, at the steady pace.
        let steady = PACE_SPEED[Pace::Steady.index()];
        let edge = |place: i32| x + share(place - x, (steady + FRONT_DRIFTS) * 1_000 / steady);
        let (opens, closed) = (edge(wayside.x - TALE_OPENS), edge(wayside.x + TALE_CLOSES));
        if front.to <= opens || closed <= front.from {
            return front;
        }
        let before = Front { from: (opens - FRONT_LENGTH).max(x + FRONT_WARNS), to: opens, ..front };
        let after = Front { from: closed, to: (closed + FRONT_LENGTH).min(leg_end), ..front };
        if before.to - before.from > after.to - after.from { before } else { after }
    }

    pub(super) fn move_weather(&mut self) {
        let Some(mut front) = self.sky.front else { return };
        front.drift();
        let kind = front.kind;
        let ahead = front.from - self.beast.x;
        let told = if self.sky_may_speak() { FRONT_SEEN } else { FRONT_URGES };
        if front.state == FrontState::Unseen && ahead <= told {
            front.state = FrontState::Ahead;
            let (ticks, _) = self.passes(front, LONGEST_PASS);
            self.events.push(Event::WeatherSighted { kind, ticks });
        }
        self.sky.front = Some(front);
        if front.state == FrontState::Ahead && self.weather_power() > 0 {
            self.sky.front = Some(Front { state: FrontState::Here, ..front });
            self.events.push(Event::WeatherBegins { kind });
        }
        match self.felt_weather() {
            Some(GUSTY) => self.blow(),
            Some(Weather::Sandstorm) => self.blow_sand(),
            _ => {}
        }
        if front.to <= self.beast.x {
            if front.state == FrontState::Here {
                let ends = self.count_damage(&front);
                self.events.push(ends);
                if front.kind == Weather::Sandstorm {
                    self.bare_wreck();
                }
            }
            self.sky.front = None;
        }
    }
}
