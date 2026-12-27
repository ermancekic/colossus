//! How the players take night and weather: they sleep when it is dark, sit down by
//! the fire, hold on before a gust, roar in the fog and rest while others cannot
//! find them.

use super::{Player, View};
use colossus_sim::api::{BeastMotion, Command, DayPart, Weather, WeatherHud};

/// So many ticks before nightfall a rest can wait for it.
const SOON: u32 = 350;
/// Weather is worth a thought from so much of it on, permille.
const FELT: i32 = 500;
/// Nobody spends a roar on the fog while the beast is in a worse mood, permille.
const CONTENT: i32 = 420;

impl View<'_> {
    /// The weather around us, if it is this one.
    pub(super) fn in_weather(&self, kind: Weather) -> Option<&WeatherHud> {
        self.hud.sky.weather.as_ref().filter(|weather| weather.kind == kind && weather.power >= FELT)
    }

    /// Something of ours stands where the wind gets hold of it.
    fn built_high(&self) -> bool {
        self.town().iter().any(|building| building.level > 0)
    }
}

impl Player {
    /// Everybody holds on in the last moments before a gust, and works on after it.
    pub(super) fn mind_the_wind(&mut self, view: &View, todo: &mut Vec<Command>) {
        let gust = view.hud.sky.weather.as_ref().and_then(|weather| weather.gust);
        let holds = self.habits.sky.holds;
        self.leans = gust.is_some_and(|left| left <= holds) && view.built_high() && self.heeds();
        if self.leans && !view.hud.beast.bracing {
            todo.push(Command::Brace { on: true });
        }
    }

    pub(super) fn roar_at_fog(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (beast, blows) = (&view.hud.beast, &view.hud.war.blows);
        let closed = view.in_weather(Weather::Fog).is_some_and(|fog| fog.torn == 0);
        let walks = beast.motion == BeastMotion::Walking && beast.mood > CONTENT;
        let may = blows.roar == 0 && !blows.refused[2] && !self.sneaks(view);
        if self.habits.sky.roars && closed && walks && may && self.heeds() {
            todo.push(Command::Roar);
        }
    }

    /// Below this strength it is time to rest, permille: at night long before by day,
    /// and in the evening not yet if it can wait. Where nobody can find us in the fog
    /// a rest is never wrong.
    pub(super) fn rests_below(&self, view: &View, usual: i32) -> i32 {
        let sky = &view.hud.sky;
        let sleeps = self.habits.sky.sleeps_below;
        match sky.part {
            _ if sleeps == 0 => usual,
            DayPart::Night => usual.max(sleeps),
            DayPart::Evening => usual / 2,
            DayPart::Day if sky.left < SOON => usual / 2,
            _ if view.in_weather(Weather::Fog).is_some() => usual * 3 / 2,
            _ => usual,
        }
    }

    /// Stands still because everybody is about to sit down by the fire.
    pub(super) fn waits_for_circle(&mut self, view: &View) -> bool {
        self.habits.sky.sits && view.hud.sky.circle.is_some() && self.heeds()
    }

    /// Not everybody always thinks of the sky.
    fn heeds(&mut self) -> bool {
        self.random.chance(self.habits.sky.heeds)
    }
}
