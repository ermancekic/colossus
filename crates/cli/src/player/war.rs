//! How the players meet hounds and attackers.

use super::{Player, View};
use colossus_sim::api::{BeastMotion, Command, FoeKind, Good};

/// Ticks between two blasts of the horn.
const HORN_PAUSE: u32 = 200;

impl Player {
    /// The blows of the beast, each when it would hit something.
    pub(super) fn strike(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (hud, war) = (view.hud, &view.hud.war);
        if !self.habits.strikes || war.here.is_empty() {
            return;
        }
        let (blows, beast) = (&war.blows, &hud.beast);
        let on_ground = hud.people.on_ground > 0;
        let rears = war.wyrm.as_ref().is_some_and(|wyrm| wyrm.toss_now.is_some());
        let beneath = war.wyrm.as_ref().is_some_and(|wyrm| wyrm.stomp_now.is_some());
        // The horns wait for the wyrm while it is there.
        if blows.toss == 0 && (rears || war.wyrm.is_none() && blows.before_horns > 0) {
            todo.push(Command::Toss);
        }
        let hounds = view.number(FoeKind::Hound);
        let big = view.number(FoeKind::Butcher) > 0;
        let worth = blows.under_hooves >= 2 || blows.under_hooves > 0 && (big || hounds <= 1);
        if blows.stomp == 0 && (beneath || war.wyrm.is_none() && worth) {
            todo.push(Command::Stomp);
        }
        let bitten = hounds > 2 && on_ground && hud.hounds.distance.is_some_and(|away| away < 100);
        if blows.roar == 0 && (view.number(FoeKind::Crow) > 2 || war.aboard > 2 || bitten) {
            todo.push(Command::Roar);
        }
        let steady = matches!(beast.motion, BeastMotion::Walking | BeastMotion::Resting) && beast.stamina > 250;
        if blows.shake_off == 0 && war.aboard > 1 && steady {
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
        let hunts = |kind: FoeKind| matches!(kind, FoeKind::Reaver | FoeKind::Butcher | FoeKind::Wyrm);
        // From behind they need a while, from ahead they are there at once.
        let coming = hud
            .war
            .coming
            .as_ref()
            .is_some_and(|raid| raid.ahead && raid.ticks < 80 && raid.foes.iter().any(|foes| hunts(foes.kind)));
        let here = hud.war.here.iter().any(|foes| hunts(foes.kind));
        let hounds = hud.hounds.distance.is_some_and(|away| away < 330);
        if coming || here || hounds {
            self.recalled = now;
            todo.push(Command::Recall);
        }
    }

    pub(super) fn call_to_arms(&mut self, view: &View, todo: &mut Vec<Command>) {
        let war = &view.hud.war;
        let climbers = view.number(FoeKind::Reaver) > 0 || war.aboard > 0;
        if self.habits.strikes && war.arms != climbers {
            todo.push(Command::Arms { on: climbers });
        }
    }
}
