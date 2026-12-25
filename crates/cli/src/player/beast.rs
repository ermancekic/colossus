//! Care for the beast: food, comfort, pace and way, and what the altar offers.

use super::habits::{Altar, Route};
use super::{Player, View};
use colossus_sim::api::{
    AlertCode, BeastMotion, Boon, Command, ForkOption, Good, MarkHud, MarkState, Pace, RoadSign, Wish,
};

/// Units from which he hears the horn for certain.
const RINGER_HEARS: i32 = 480;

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
            _ if beast.bracing => todo.push(Command::Brace { on: false }),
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
        // The Ringer waits for the same.
        let bell = |mark: &MarkHud| mark.state == MarkState::Active && mark.ahead < RINGER_HEARS;
        if wishes(Wish::Horn) || view.hud.route.marks.iter().any(bell) {
            todo.push(Command::Recall);
        }
    }

    pub(super) fn set_pace(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (travel, hud) = (self.habits.travel, view.hud);
        let beast = &hud.beast;
        let lead = hud.frost.distance;
        let chased = lead < travel.flees;
        // The frost gets faster, so the lead has to last for the rest of the way.
        let ahead = lead > travel.flees + 200 + hud.route.journey_left / 16;
        let (tired, fresh) = travel.rests;
        let grazes = self.habits.care.feeds_below > 0
            && hud.route.grass > 0
            && beast.satiety < self.habits.care.feeds_below * 6 / 10;
        let wishes = |wish| self.habits.care.grants_wishes && beast.wish.as_ref().is_some_and(|open| open.wish == wish);
        // Never while somebody shoots at a standing target.
        let fights = !hud.war.here.is_empty();
        let begins = beast.stamina < if chased { tired / 2 } else { tired } || ahead && grazes;
        let goes_on = beast.stamina < if ahead { fresh } else { fresh * 6 / 10 };
        self.resting = fresh > 0 && !fights && lead > 250 && (begins || self.resting && goes_on);
        // To grant a wish it is enough to stand for a moment.
        let pauses = wishes(Wish::Rest) && ahead && !fights;

        let behind = hud.alerts.iter().any(|alert| alert.code == AlertCode::FallingBehind);
        let pace = match () {
            () if self.resting || pauses => Pace::Rest,
            () if behind && travel.waits && lead > 500 => {
                if beast.stage > 1 {
                    Pace::Slow
                } else {
                    Pace::Steady
                }
            }
            () if chased && beast.stamina > 250 => Pace::Fast,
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
        // To the best grass, or the short way.
        let grass = match self.habits.travel.route {
            Route::Short => false,
            Route::Mild => true,
            Route::Whim => *self.random.pick(&[true, false]).unwrap_or(&true),
            Route::Judged => {
                let fed = hud.beast.satiety > 550 && view.stock(Good::Food) > 7 * view.people();
                let chased = hud.frost.distance < 1_000;
                !(fed || chased) || hud.beast.stamina <= 450
            }
        };
        let sign = |option: &ForkOption, sign| i32::from(option.signs.contains(&sign));
        let rich = |option: &ForkOption| {
            let goods = option.yields.map_or(0, |yields| yields.iter().sum::<i32>());
            goods + sign(option, RoadSign::Smoke) + 2 * (sign(option, RoadSign::Calm) - sign(option, RoadSign::Crows))
        };
        let best = (0..fork.options.len()).max_by_key(|index| {
            let option = &fork.options[*index];
            if grass { (option.grass, rich(option)) } else { (0, -option.ticks.cast_signed()) }
        });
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
