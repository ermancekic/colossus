//! How the players take night and weather: they let the beast sleep when it is dark,
//! sit down by the fire, hold on before a gust, run through a storm, wait for the fog
//! with a rest and roar in it.

use super::{Player, View};
use colossus_sim::api::{BeastMotion, Command, DayPart, Weather, WeatherHud};

/// What comes in so many ticks is worth waiting for with a rest.
const SOON: u32 = 350;
/// Ticks the evening lasts, and how many of them walking takes for a permille of
/// strength.
const EVENING: u32 = 300;
const STEPS: i32 = 3;
/// Weather is worth a thought from so much of it on, permille.
const FELT: i32 = 500;
/// Strength the beast can spare for a run, permille.
const SPARE: i32 = 750;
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

    /// Below the first strength it is time to rest and above the second to walk on,
    /// permille. The night is made for that, so by day the beast only gets what it needs
    /// to see the evening. Nobody finds us in the fog, and no storm gets better from
    /// standing in it.
    pub(super) fn rests(&self, view: &View, usual: (i32, i32)) -> (i32, i32) {
        let (heed, sky) = (&self.habits.sky, &view.hud.sky);
        let (tired, fresh) = usual;
        if sky.sleeps > 0 && heed.sleeps_below > 0 && fresh > 0 {
            // Once it lies it sleeps its fill.
            return (heed.sleeps_below, i32::MAX);
        }
        if !heed.plans {
            return usual;
        }
        let night = match sky.part {
            DayPart::Day if sky.left > 0 => (sky.left + EVENING).cast_signed(),
            DayPart::Evening => sky.left.cast_signed(),
            _ => i32::MAX,
        };
        let soon = |kind| sky.weather.as_ref().is_some_and(|weather| weather.kind == kind && weather.begins < SOON);
        let waits = night < SOON.cast_signed() || soon(Weather::Storm) || soon(Weather::Fog);
        let tired = match () {
            () if view.in_weather(Weather::Fog).is_some() => tired * 3 / 2,
            () if waits => tired / 2,
            () => tired,
        };
        (tired, fresh.min(tired.saturating_add(night / STEPS)))
    }

    /// The sooner we are through a storm the fewer gusts tear at what stands high. That
    /// is worth a run while the beast has strength to spare and nobody is on the ground.
    pub(super) fn runs_through(&self, view: &View) -> bool {
        let may = view.hud.beast.stamina > SPARE && view.hud.people.on_ground == 0 && view.built_high();
        self.habits.sky.plans && may && view.in_weather(Weather::Storm).is_some()
    }

    /// Stands still because everybody is about to sit down by the fire. Whoever knows
    /// the nights does so when the beast lies down for them anyway.
    pub(super) fn waits_for_circle(&mut self, view: &View) -> bool {
        let (heed, sky) = (self.habits.sky, &view.hud.sky);
        let stands = view.hud.beast.motion == BeastMotion::Resting;
        let time = sky.circle.is_some() && (!heed.plans || sky.part == DayPart::Night);
        heed.sits && time && (stands || self.heeds())
    }

    /// Not everybody always thinks of the sky.
    fn heeds(&mut self) -> bool {
        self.random.chance(self.habits.sky.heeds)
    }
}
