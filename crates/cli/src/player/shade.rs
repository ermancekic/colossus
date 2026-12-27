//! How the players cross the Dune Sea: from shade to shade, with a rest where it is
//! worth one, and through the night without any.

use super::habits::Crossing;
use super::{Player, View};
use colossus_sim::api::{AlertCode, BeastMotion, Command, DayPart, FoeKind, Gauge, Good, LandHud, MarkHud, Pace};

/// In the sun they only stop for a beast that would not get any further, permille.
const SPENT: i32 = 60;
/// With the frost so many ticks behind nobody stops to cool down, or to gather strength
/// for the next stretch.
const NO_TIME: u32 = 200;
const SOME_TIME: u32 = 600;
/// Strength below which a rest in the shade is worth it anyway, and from which on it is
/// enough, permille.
const WEARY: i32 = 550;
const FRESH: i32 = 850;
/// Ticks before those under the mounds get up at which it is time to go.
const IN_TIME: u32 = 14;
/// Units before such a shade at which it is time to stop running.
const WALKS_PAST: i32 = 330;
/// The next shade is too far for the steady pace if it would be so hot by then, permille.
/// Strength below which nobody runs, because the sand does not bear a tired beast, and
/// with which somebody does just because it is worth it.
const TOO_HOT: i32 = 780;
const RUNS_WITH: i32 = 520;
const STRONG: i32 = 600;
/// Pieces of food per head with which nobody has to stop for some.
const FED: i32 = 2;
/// Ticks it is worth to wait for the dark, and lead that has to be left then.
const WAITS: u32 = 350;
const LEAD_LEFT: u32 = 450;

impl View<'_> {
    fn heat(&self) -> Option<&LandHud> {
        self.hud.land.as_ref().filter(|land| land.gauge == Gauge::Heat)
    }

    /// Somebody lies under the ribs we are walking through.
    fn beside_mounds(&self) -> bool {
        let taken = |mark: &MarkHud| 2 * mark.ahead.abs() < mark.width && mark.sleepers > Some(0);
        self.hud.route.marks.iter().any(taken)
    }

    /// Out in the sun a rest gives little strength and a lot of heat, beside the mounds it
    /// wakes somebody, and tonight it brings visitors, for whom not everybody is ready.
    pub(super) fn bakes(&self, ready: bool) -> bool {
        let bad = |land: &LandHud| land.out.is_none() && land.trend > 0 || land.tonight > 0 && !ready;
        (self.heat().is_some_and(bad) || self.beside_mounds()) && self.hud.beast.stamina > SPENT
    }

    /// Ticks until it is dark, by day.
    fn dark_in(&self) -> Option<u32> {
        let sky = &self.hud.sky;
        match sky.part {
            DayPart::Day if sky.left > 0 => Some(sky.left + 300),
            DayPart::Evening => Some(sky.left),
            _ => None,
        }
    }
}

impl Player {
    /// Whoever has only heard of it rests anywhere, until it is too hot already.
    pub(super) fn minds_the_sun(&self, view: &View) -> bool {
        let cool = self.habits.cool;
        cool.heeds >= 100 || cool.heeds > 0 && view.heat().is_some_and(|land| land.value >= cool.stops)
    }

    /// Rests wherever there is shade, and has it out with whoever comes for that.
    pub(super) fn fights_the_dry(&self) -> bool {
        self.habits.cool.crossing == Crossing::Shade
    }

    /// Rests under the ribs, and walks on into the light as soon as somebody has got up
    /// there. Who does not mind the beast does not mind how hot it gets.
    pub(super) fn keep_cool(&mut self, view: &View, todo: &mut Vec<Command>) {
        self.runs = false;
        let Some(land) = view.heat() else { return };
        let cool = self.habits.cool;
        if !self.random.chance(cool.heeds) {
            return;
        }
        let (hud, dry) = (view.hud, view.number(FoeKind::Dry) > 0);
        let fights = self.fights_the_dry();
        if dry && !fights && hud.beast.pace == Pace::Rest {
            (self.resting, self.still) = (false, false);
            todo.push(Command::SetPace { pace: Pace::Steady });
            return;
        }
        let mounds = view.beside_mounds();
        let blows = &hud.war.blows;
        if fights && mounds && blows.stomp == 0 && blows.under_hooves > 0 {
            todo.push(Command::Stomp);
        }
        self.still |= land.out.is_some() && self.stays(view, land, mounds || dry);
        let next = land.shade.as_ref().or(land.border.as_ref());
        let far = next.is_some_and(|next| next.value >= TOO_HOT);
        // In the dark it is cool, and whoever is quick meets nobody.
        let dark = land.light != Some(0);
        // The sand is hard, so whoever is strong runs if there is food for it, or no time.
        let fed = view.stock(Good::Food) > FED * view.people();
        let spares = cool.heeds >= 100 && hud.beast.stamina > STRONG && (fed || hud.frost.lead < SOME_TIME);
        let hurries = match cool.crossing {
            Crossing::Haste => true,
            Crossing::Night if dark => true,
            Crossing::Judged if spares => true,
            _ => far && land.value > cool.stops,
        };
        let past = land.shade.as_ref().is_some_and(|shade| shade.ahead < WALKS_PAST && shade.sleepers != Some(0));
        let road = !dry && (dark || land.out.is_none() && land.trend > 0) && !(self.minds_the_sand() && past);
        self.runs = hurries && road && hud.beast.stamina > RUNS_WITH;
    }

    /// Runs only while the beast is strong enough for it, and walks past whoever would hear
    /// it. Those who race everywhere mind neither.
    fn minds_the_sand(&self) -> bool {
        self.habits.travel.pace != Pace::Fast
    }

    /// Whether it is worth to stand in this shade, or to go on standing there.
    fn stays(&self, view: &View, land: &LandHud, taken: bool) -> bool {
        let (hud, cool) = (view.hud, self.habits.cool);
        let (beast, lead) = (&hud.beast, hud.frost.lead);
        let stands = beast.motion == BeastMotion::Resting;
        let fights = self.fights_the_dry();
        // Whoever is in a hurry stops only once the beast cannot run any more.
        let races = cool.crossing == Crossing::Haste && (beast.stamina > RUNS_WITH || !self.minds_the_sand());
        if races || land.tonight > 0 && !fights || lead < NO_TIME {
            return false;
        }
        let hot = land.value > if stands { cool.goes_on } else { cool.stops };
        if taken && !fights {
            // A few breaths, as long as nobody stirs.
            let trapped = hud.alerts.iter().any(|alert| alert.code == AlertCode::Trapped);
            return hot && land.stirs.is_none_or(|left| left > IN_TIME) && !trapped;
        }
        let weary = beast.stamina < if stands { FRESH } else { WEARY };
        let night = view.dark_in().is_some_and(|left| left < WAITS && lead > left + LEAD_LEFT);
        hot || weary && lead > SOME_TIME || night && !taken
    }
}
