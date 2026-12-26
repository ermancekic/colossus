//! Weather is a stretch of road that comes towards us. So it can be seen from far
//! away, and one may hurry through it or wait until it has passed.

use crate::Sim;
use crate::api::{Event, Pace, Weather, WeatherHud};
use crate::beast::{share, way};
use crate::rng::Rng;
use crate::route::Leg;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Front {
    pub kind: Weather,
    /// World positions of its edges, milli-units.
    pub from: i32,
    pub to: i32,
    state: FrontState,
    /// Ticks until the next gust, if it has any.
    gust: u32,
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
        Front { kind, from, to, state: FrontState::Unseen, gust: GUST_EVERY }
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
        way((x - self.from).min(self.to - x), 0, FRONT_EDGE)
    }
}

impl Sim {
    /// The weather that can be seen or felt.
    pub(crate) fn weather(&self) -> Option<Front> {
        self.sky.front.filter(|front| front.state != FrontState::Unseen)
    }

    /// How strongly we feel it, permille. The frost eats up every other weather.
    pub(crate) fn weather_power(&self) -> i32 {
        let x = self.beast.x;
        self.sky.front.map_or(0, |front| share(front.power_at(x), 1_000 - self.route.winter(x)))
    }

    /// Permille, negative against the way we walk.
    pub(crate) fn wind(&self) -> i32 {
        self.weather().map_or(0, |front| share(WIND[front.kind.index()], self.weather_power()))
    }

    pub(super) fn weather_hud(&self) -> Option<WeatherHud> {
        let front = self.weather()?;
        let x = self.beast.x;
        let ahead = (front.from - x).max(0);
        Some(WeatherHud {
            kind: front.kind,
            power: self.weather_power(),
            ahead: ahead / 1_000,
            length: (front.to - front.from.max(x)) / 1_000,
            begins: self.meets_in(ahead),
            ends: self.meets_in(front.to - x),
            gust: self.next_gust(),
        })
    }

    /// Ticks until the next gust, if it comes before the storm is over.
    pub(crate) fn next_gust(&self) -> Option<u32> {
        let front = self.sky.front.filter(|front| front.kind == GUSTY && front.state == FrontState::Here)?;
        (front.gust < self.meets_in(front.to - self.beast.x)).then_some(front.gust)
    }

    /// Ticks until something that comes along with the weather is here, if the beast
    /// goes on as it does now.
    fn meets_in(&self, away: i32) -> u32 {
        (away.max(0) / (self.expected_speed() + FRONT_DRIFTS)).cast_unsigned()
    }

    /// Whether clouds hang over a branch of the fork ahead.
    pub(crate) fn clouds_over(&self, option: usize) -> bool {
        let (route, number) = (&self.route, self.route.index + 1);
        let leg = &route.options[option];
        self.may_gather(number) && Front::over(leg, route.luck_of_sky(route.path_behind(option), number)).is_some()
    }

    /// The first leg of all is a gentle one, the last of a journey leads into the
    /// light, and the wyrm needs nothing beside it.
    fn may_gather(&self, number: u32) -> bool {
        number > 0 && number + 1 < self.route.legs && number != self.war.wyrm_leg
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
        let front = Front::over(&leg, luck).filter(|_| self.may_gather(number) && !wyrm);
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

    fn blow(&mut self) {
        let Some(front) = &mut self.sky.front else { return };
        front.gust -= 1;
        if front.gust == 0 {
            front.gust = GUST_EVERY;
            self.events.push(Event::Gust { hurt: 0, held: self.beast.bracing });
        }
    }

    pub(super) fn move_weather(&mut self) {
        let Some(mut front) = self.sky.front else { return };
        (front.from, front.to) = (front.from - FRONT_DRIFTS, front.to - FRONT_DRIFTS);
        let kind = front.kind;
        let ahead = front.from - self.beast.x;
        if front.state == FrontState::Unseen && ahead <= FRONT_SEEN {
            front.state = FrontState::Ahead;
            self.events.push(Event::WeatherSighted { kind, ticks: self.meets_in(ahead) });
        }
        self.sky.front = Some(front);
        if front.state == FrontState::Ahead && self.weather_power() > 0 {
            self.sky.front = Some(Front { state: FrontState::Here, ..front });
            self.events.push(Event::WeatherBegins { kind });
        }
        if front.state == FrontState::Here && kind == GUSTY {
            self.blow();
        }
        if front.to <= self.beast.x {
            self.sky.front = None;
            if front.state == FrontState::Here {
                self.events.push(Event::WeatherEnds { kind });
            }
        }
    }
}
