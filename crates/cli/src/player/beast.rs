//! Care for the beast: food, comfort, pace and way, and what the altar offers.

use super::habits::{Altar, Route};
use super::{Player, View};
use colossus_sim::TICKS_PER_SECOND;
use colossus_sim::api::{
    AlertCode, BeastMotion, Boon, Command, ForkOption, Good, MarkHud, MarkState, Pace, RoadSign, Wish,
};

/// Permille of grass from which on a rest fills the beast in good time.
const PASTURE: i32 = 600;
/// Lead that goes by while it grazes, units.
const MEAL_TAKES: i32 = 300;

impl Player {
    /// The beast bristles: food, a scratch and everybody holds on.
    pub(super) fn calm_the_beast(&mut self, view: &View, todo: &mut Vec<Command>) {
        let beast = &view.hud.beast;
        if !self.habits.care.calms {
            return;
        }
        match beast.motion {
            BeastMotion::Bristling => {
                if beast.feed_wait == 0 && view.stock(Good::Food) > 0 {
                    todo.push(Command::Feed);
                }
                if beast.pet_wait == 0 {
                    todo.push(Command::Pet);
                }
                if todo.is_empty() && !beast.bracing {
                    todo.push(Command::Brace { on: true });
                }
            }
            BeastMotion::Shaking if !beast.bracing => todo.push(Command::Brace { on: true }),
            BeastMotion::Shaking => {}
            _ if beast.bracing && !self.still && !self.leans && !view.is_wading() => {
                todo.push(Command::Brace { on: false });
            }
            _ => {}
        }
    }

    pub(super) fn care(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (care, beast) = (&self.habits.care, &view.hud.beast);
        let wishes = |wish| care.grants_wishes && beast.wish.as_ref().is_some_and(|open| open.wish == wish);
        let spare = view.stock(Good::Food) > care.leaves * view.people();
        let starving = beast.satiety < care.feeds_below / 3 && view.stock(Good::Food) > view.people();
        let hungry = beast.satiety < care.feeds_below || wishes(Wish::Snack) && care.feeds_below > 0;
        if beast.feed_wait == 0 && (hungry && spare || starving) {
            todo.push(Command::Feed);
        }
        let grumpy = beast.mood < care.scratches_below || beast.anger > 0 && care.scratches_below > 0;
        if beast.pet_wait == 0 && (grumpy || wishes(Wish::Scratch)) {
            todo.push(Command::Pet);
        }
        // The Ringer waits for the horn, everybody else there would wake from it.
        let bell = |mark: &MarkHud| mark.state == MarkState::Active;
        let sneaks = self.sneaks(view);
        if wishes(Wish::Horn) && !sneaks || sneaks && view.hud.route.marks.iter().any(bell) {
            todo.push(Command::Recall);
        }
    }

    pub(super) fn set_pace(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (travel, hud) = (self.habits.travel, view.hud);
        let circle = self.waits_for_circle(view);
        let beast = &hud.beast;
        let lead = hud.frost.distance;
        let chased = lead < travel.flees;
        // The frost gets faster, so the lead has to last for the rest of the way.
        let spare = lead - travel.flees - 200 - hud.route.journey_left / 16;
        let ahead = spare > 0;
        let (tired, fresh) = if ahead { self.rests(view, travel.rests) } else { travel.rests };
        let grazes = self.habits.care.feeds_below > 0
            && hud.route.grass >= PASTURE
            && beast.satiety < self.habits.care.feeds_below * 6 / 10;
        let wishes = |wish| self.habits.care.grants_wishes && beast.wish.as_ref().is_some_and(|open| open.wish == wish);
        // Never while somebody shoots at a standing target.
        let fights = !hud.war.here.is_empty();
        // A meal is worth a stop if there is time for the whole of it.
        let begins = beast.stamina < if chased { tired / 2 } else { tired } || spare > MEAL_TAKES && grazes;
        let bakes = self.minds_the_sun(view) && view.bakes(self.fights_the_dry())
            || self.walks_through(view)
            || view.is_wading();
        let begins = begins && !bakes;
        let goes_on = beast.stamina < if ahead { fresh } else { travel.rests.1 * 6 / 10 } || ahead && grazes;
        let goes_on = goes_on && !bakes;
        self.resting = fresh > 0 && !fights && lead > 250 && (begins || self.resting && goes_on);
        // To grant a wish it is enough to stand for a moment, and for a story, too.
        let pauses = ahead && !fights && (wishes(Wish::Rest) || circle);

        let behind = hud.alerts.iter().any(|alert| alert.code == AlertCode::FallingBehind);
        let pace = match () {
            () if view.is_wading() => Pace::Steady,
            () if self.resting || self.still || self.ebbs || pauses => Pace::Rest,
            () if self.habits.tide.fetches && view.somebody_swims() && lead > 300 => Pace::Rest,
            () if behind && travel.waits && lead > 500 => {
                if beast.stage > 1 {
                    Pace::Slow
                } else {
                    Pace::Steady
                }
            }
            () if self.soft && !chased => Pace::Slow,
            () if chased && beast.stamina > 250 => Pace::Fast,
            () if self.runs || ahead && self.runs_through(view) => Pace::Fast,
            () if wishes(Wish::Stroll) && ahead && !fights => Pace::Slow,
            // Nobody can gather from a beast in haste.
            () if view.stock(Good::Food) < 2 * view.people() => Pace::Steady,
            () => travel.pace,
        };
        if pace != beast.pace {
            todo.push(Command::SetPace { pace });
        }
    }

    pub(super) fn choose_route(&mut self, view: &View, todo: &mut Vec<Command>) {
        let hud = view.hud;
        let Some(fork) = hud.route.fork.as_ref().filter(|fork| fork.choice.is_none()) else { return };
        // People think about it for a while.
        if fork.ahead > 700 {
            return;
        }
        let route = self.habits.travel.route;
        if route == Route::Whim {
            let option = self.random.below(fork.options.len()) as u8;
            todo.push(Command::ChooseRoute { option });
            return;
        }
        let value = |way: &ForkOption| match route {
            Route::Short => (true, -way.ticks.cast_signed()),
            Route::Mild => (true, way.grass - way.steep + 10 * harvest(way, Good::Food)),
            Route::Seek(land) => (way.biome == land, worth(view, way)),
            Route::Shun(land) => (way.biome != land, worth(view, way)),
            Route::Tour => (!self.walked.contains(&way.biome), worth(view, way)),
            Route::Judged | Route::Whim => (true, worth(view, way)),
        };
        let best = (0..fork.options.len()).max_by_key(|index| value(&fork.options[*index]));
        todo.push(Command::ChooseRoute { option: best.unwrap_or(0) as u8 });
    }

    /// The deeds at the altar.
    pub(super) fn do_deeds(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (hud, altar) = (view.hud, self.habits.altar);
        let (beast, deeds) = (&hud.beast, &hud.deeds);
        if !deeds.altar || altar == Altar::Never || beast.motion == BeastMotion::Shaking {
            return;
        }
        let (reckless, once) = (altar == Altar::Reckless, altar == Altar::Once);
        let sturdy = beast.health > if reckless { 80 } else { 500 };
        let walks = beast.pace != Pace::Rest && beast.motion != BeastMotion::Bristling;
        // Blood instead of berries, a goad instead of a rest.
        let short = view.stock(Good::Food) < 9 * view.people();
        let weary = beast.stamina < 450 || hud.frost.distance < 1_500;
        let devoted = altar == Altar::Lives && beast.health > 700;
        if !once && sturdy && deeds.bleed_wait == 0 && (short || reckless || devoted) {
            todo.push(Command::Bleed);
        }
        if !once && sturdy && deeds.goad_wait == 0 && walks && (reckless || weary && beast.anger < 300) {
            todo.push(Command::Goad);
        }
        let boon = match () {
            () if beast.motion == BeastMotion::Bristling || beast.anger > 700 => Boon::Calm,
            () if hud.frost.distance < 250 => Boon::Warmth,
            () if beast.health < 400 => Boon::Flesh,
            () if beast.demand.is_none() && !reckless && !once => return,
            () if beast.health.min(beast.satiety) < 750 => Boon::Flesh,
            () => *self.random.pick(&[Boon::Calm, Boon::Warmth]).unwrap_or(&Boon::Calm),
        };
        let few = if reckless { 2 } else { 5 };
        if deeds.offer_wait == 0 && deeds.offering.is_none() && view.people() > few && !(once && self.offered) {
            self.offered = true;
            todo.push(Command::Offer { resident: None, boon });
        }
    }
}

/// What a way promises us right now, as far as the signpost tells: goods and grass
/// against time and toil. The unit is a second of walking.
fn worth(view: &View, way: &ForkOption) -> i32 {
    let (hud, beast) = (view.hud, &view.hud.beast);
    let goods = |good: &Good| {
        let found = harvest(way, *good);
        let lacking = found.min((plenty(view, *good) - view.stock(*good)).max(0));
        // What we have plenty of already is still worth a little.
        lacking + (found - lacking) / 5
    };
    // It grazes while it rests, and a hungry one more gladly.
    let grass = way.grass * (1_000 - beast.satiety) / 20_000;
    let gains = Good::ALL.iter().map(goods).sum::<i32>() + grass;
    // On the last leg only half of it is still of use.
    let gains = if hud.route.leg + 2 < hud.route.legs { gains } else { gains / 2 };
    let climbs = if beast.stamina < 450 { 2 } else { 1 };
    let toil = (way.ticks / TICKS_PER_SECOND).cast_signed() * (1_000 + way.steep * climbs) / 1_000;
    let hurry = if hud.frost.distance < 1_000 { 3 } else { 1 };
    // The beast rests there anyway, so that half of the stops cost nothing.
    // What the frost loses there is won.
    let catch =
        way.catch.as_ref().map_or(0, |catch| ((catch.ticks + catch.rest) / 2).cast_signed() - catch.gain.cast_signed())
            / TICKS_PER_SECOND.cast_signed();
    let sign = |sign| i32::from(way.signs.contains(&sign));
    gains - (toil + catch) * hurry + 10 * sign(RoadSign::Smoke) + 15 * (sign(RoadSign::Calm) - sign(RoadSign::Crows))
}

/// So much of a good keeps a town going for a while.
fn plenty(view: &View, good: Good) -> i32 {
    match good {
        Good::Wood => 40,
        Good::Stone => 20,
        Good::Food => 7 * view.people(),
        Good::Herbs => 10,
    }
}

/// Pieces of a good a town usually brings home from such a way: judged by what the
/// lookout sees, otherwise by what the land is known for.
fn harvest(way: &ForkOption, good: Good) -> i32 {
    let usual = if way.known.contains(&good) { 25 } else { 8 };
    // Tenths of a level.
    let rich = way.yields.map_or(usual, |yields| 10 * yields[good.index()]);
    // On 3000 units, for each level.
    let pieces = match good {
        Good::Wood => 9,
        Good::Stone => 8,
        Good::Food => 28,
        Good::Herbs => 4,
    };
    pieces * rich * way.length / 30_000
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::bots::{begin, seed};
    use crate::player::CAREFUL;
    use colossus_sim::api::Biome;

    /// The lands of every fork on a journey, and the one that was taken.
    fn forks(route: Route) -> Vec<(Vec<Biome>, Biome)> {
        let (mut sim, mut player) = (begin(1), Player::new(CAREFUL.going(route), seed(1)));
        let mut forks = Vec::new();
        while sim.outcome().is_none() {
            for command in player.commands(&sim) {
                if let Command::ChooseRoute { option } = command
                    && let Some(fork) = sim.hud().route.fork
                {
                    let lands: Vec<Biome> = fork.options.iter().map(|way| way.biome).collect();
                    let taken = lands[usize::from(option)];
                    forks.push((lands, taken));
                }
                let _ = sim.apply(&command);
            }
            sim.step();
        }
        forks
    }

    #[test]
    fn a_land_is_sought_wherever_it_is_on_offer_and_shunned_wherever_there_is_another() {
        for land in Biome::ALL {
            let (sought, shunned) = (forks(Route::Seek(*land)), forks(Route::Shun(*land)));
            assert!(sought.len() > 1 && shunned.len() > 1);
            assert!(sought.iter().all(|(lands, taken)| taken == land || !lands.contains(land)), "{sought:?}");
            assert!(
                shunned.iter().all(|(lands, taken)| taken != land || lands.iter().all(|l| l == land)),
                "{shunned:?}"
            );
        }
    }

    #[test]
    fn a_tour_goes_where_it_has_not_been() {
        let mut walked = vec![begin(1).hud().route.biome];
        for (lands, taken) in forks(Route::Tour) {
            assert!(!walked.contains(&taken) || lands.iter().all(|land| walked.contains(land)), "{lands:?}, {taken:?}");
            walked.push(taken);
        }
        assert!(walked.len() > 2);
    }
}
