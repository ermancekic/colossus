//! How the players meet hounds and attackers.

use super::{Player, View};
use colossus_sim::api::{BeastMotion, Command, FoeKind, Good};

/// Wood that is left for other things after a fire against foes.
const WOOD_TO_SPARE: i32 = 30;
/// Lead over the frost at which even a building goes into the fire, ticks.
const LAST_CHANCE: u32 = 200;
/// Ticks between two blasts of the horn.
const HORN_PAUSE: u32 = 200;

impl Player {
    /// The blows of the beast, each when it would hit something.
    pub(super) fn strike(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (hud, war) = (view.hud, &view.hud.war);
        if !self.habits.strikes || war.here.is_empty() {
            return;
        }
        if view.listeners().is_some() && war.wyrm.is_none() {
            // Every blow wakes the next ones. Whoever wants that has it done with a
            // roar, and saves the strength of the beast.
            if !self.sneaks(view) && war.blows.roar == 0 && view.boarders() > 0 {
                todo.push(Command::Roar);
            }
            return;
        }
        let (blows, beast) = (&war.blows, &hud.beast);
        let on_ground = hud.people.on_ground > 0;
        // Where it lies worn out a blow costs health, and that must last.
        let spent = beast.motion == BeastMotion::Exhausted && beast.health < 200;
        let rears = war.wyrm.as_ref().is_some_and(|wyrm| wyrm.toss_now.is_some());
        let beneath = war.wyrm.as_ref().is_some_and(|wyrm| wyrm.stomp_now.is_some());
        // The horns wait for the wyrm while it is there.
        if blows.toss == 0 && (rears || war.wyrm.is_none() && blows.before_horns > 0) {
            todo.push(Command::Toss);
        }
        let hounds = view.number(FoeKind::Hound);
        let big = view.number(FoeKind::Butcher) > 0;
        let worth = blows.under_hooves >= 2 || blows.under_hooves > 0 && (big || hounds <= 1);
        if blows.stomp == 0 && !spent && (beneath || war.wyrm.is_none() && worth) {
            todo.push(Command::Stomp);
        }
        let bitten = hounds > 2 && on_ground && hud.hounds.distance.is_some_and(|away| away < 100);
        if blows.roar == 0 && !spent && (view.number(FoeKind::Crow) > 2 || view.boarders() > 2 || bitten) {
            todo.push(Command::Roar);
        }
        let steady = matches!(beast.motion, BeastMotion::Walking | BeastMotion::Resting) && beast.stamina > 250;
        if blows.shake_off == 0 && view.boarders() > 1 && steady {
            if beast.bracing {
                todo.push(Command::ShakeOff);
            } else {
                todo.extend([Command::Brace { on: true }, Command::ShakeOff]);
            }
        }
        // Food before its feet keeps a troll busy.
        if view.number(FoeKind::Troll) > 0 && view.stock(Good::Food) > 20 + 4 * view.people() {
            todo.push(Command::Discard { good: Good::Food, amount: 20 });
        }
    }

    /// Everybody up before anything with teeth gets to them.
    pub(super) fn call_back(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (hud, now) = (view.hud, view.hud.tick);
        if !self.habits.town.recalls || hud.people.on_ground == 0 || now < self.recalled + HORN_PAUSE {
            return;
        }
        if view.hunted() {
            self.recalled = now;
            todo.push(Command::Recall);
        }
    }

    /// Wood against the frost, and against what comes from behind.
    pub(super) fn burn_road(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (hud, burn) = (view.hud, &view.hud.deeds.burn);
        if self.habits.burns_below == 0 {
            return;
        }
        if let Some(fuel) = &burn.fuel {
            // A house for half a minute: only when nothing else is left.
            let lies = hud.beast.motion == BeastMotion::Exhausted;
            if hud.frost.lead < if lies { LAST_CHANCE * 2 } else { LAST_CHANCE } {
                todo.push(Command::BurnRoad { building: Some(fuel.id) });
            }
        }
        if burn.blocked.is_some() {
            return;
        }
        let near = |away: i32| (120..700).contains(&away);
        let hounds = hud.hounds.coming.is_some() || hud.hounds.distance.is_some_and(near);
        let raid = hud.war.coming.as_ref().is_some_and(|raid| !raid.ahead && !raid.scout && raid.ticks < 80);
        let spare = view.stock(Good::Wood) >= burn.wood + WOOD_TO_SPARE;
        if hud.frost.lead < self.habits.burns_below || spare && (raid || hounds && hud.people.on_ground > 0) {
            todo.push(Command::BurnRoad { building: None });
        }
    }

    pub(super) fn call_to_arms(&mut self, view: &View, todo: &mut Vec<Command>) {
        let climbers = (view.number(FoeKind::Reaver) > 0 || view.boarders() > 0) && !self.sneaks(view);
        if self.habits.strikes && view.hud.war.arms != climbers {
            todo.push(Command::Arms { on: climbers });
        }
    }
}
