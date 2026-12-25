//! How the test players meet an attack.

use super::Pilot;
use colossus_sim::Sim;
use colossus_sim::api::*;

impl Pilot {
    /// Posts of the defense come before the last gatherers.
    pub(super) fn man_posts(&self, sim: &mut Sim) {
        let town: Vec<BuildingInfo> = sim.building_ids().filter_map(|id| sim.building(id)).collect();
        let short = town.iter().any(|b| {
            let enough = if b.kind == BuildingKind::Guardhouse { 3 } else { 1 };
            let post = matches!(b.kind, BuildingKind::Guardhouse | BuildingKind::Nest | BuildingKind::Ballista);
            post && b.progress == 1_000 && b.workers.len() < enough
        });
        let lifts: Vec<&BuildingInfo> = town.iter().filter(|b| b.kind == BuildingKind::Lift).collect();
        let gatherers: usize = lifts.iter().map(|lift| lift.workers.len()).sum();
        let spare = lifts.iter().max_by_key(|lift| lift.workers.len()).filter(|_| short && gatherers > 3);
        if let Some(lift) = spare {
            let _ = sim.apply(&Command::SetWorkers { building: lift.id, count: lift.workers.len() as u8 - 1 });
        }
    }

    pub(super) fn wage_war(&mut self, sim: &mut Sim, hud: &Hud) {
        let war = &hud.war;
        let number = |kind| war.here.iter().find(|foes| foes.kind == kind).map_or(0, |foes| foes.count);
        let climbers = number(FoeKind::Reaver);
        let boarders = war.aboard + war.climbing;
        // Against those who come up without hooks everybody has to help: every blow of
        // the beast would only wake more of them.
        let listened = hud.land.as_ref().is_some_and(|land| land.awake);
        let arms = climbers > 0 || listened && boarders > 0;
        if war.arms != arms {
            let _ = sim.apply(&Command::Arms { on: arms });
        }
        if war.coming.is_some() && hud.people.on_ground > 0 && sim.tick().is_multiple_of(50) {
            let _ = sim.apply(&Command::Recall);
        }
        // Nobody has their eyes everywhere: a glance at the battle every three seconds.
        if !self.strikes || listened || !sim.tick().is_multiple_of(30) {
            return;
        }
        let mut blow = |command, ready, worth| {
            if ready && worth {
                let _ = sim.apply(&command);
            }
        };
        let blows = &war.blows;
        blow(Command::Toss, blows.toss == 0, blows.before_horns > 0);
        blow(Command::Stomp, blows.stomp == 0, blows.under_hooves > 0);
        blow(Command::Roar, blows.roar == 0, number(FoeKind::Crow) > 3 || boarders > 2);
        let troll = number(FoeKind::Troll) > 0 && hud.stores.amounts[Good::Food.index()] > 90;
        blow(Command::Discard { good: Good::Food, amount: 20 }, troll, true);
        // Hold on first, then shake.
        let shake = blows.shake_off == 0 && boarders > 1 && hud.beast.stamina > 250;
        blow(Command::Brace { on: true }, shake, true);
        blow(Command::ShakeOff, shake, true);
        let shaking = hud.beast.motion == BeastMotion::Shaking;
        let danger = hud.beast.motion == BeastMotion::Bristling;
        blow(Command::Brace { on: false }, hud.beast.bracing, !shaking && !danger && !shake);
    }
}
