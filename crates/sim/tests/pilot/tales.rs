//! How the test players answer an encounter: they add up what the card tells.

use super::Pilot;
use colossus_sim::Sim;
use colossus_sim::api::*;

impl Pilot {
    pub(super) fn answer(&self, sim: &mut Sim, hud: &Hud) {
        let Some(card) = hud.encounter.as_ref().filter(|card| card.state == WaysideState::Open) else { return };
        let open = card.choices.iter().enumerate().filter(|(_, choice)| choice.blocked.is_none());
        if let Some((index, _)) = open.max_by_key(|(_, choice)| worth(hud, choice)) {
            let _ = sim.apply(&Command::Decide { choice: index as u8 });
        }
    }
}

fn worth(hud: &Hud, choice: &ChoiceHud) -> i32 {
    let people = hud.people.count as i32;
    // One piece counts more the fewer there are.
    let need = |good: usize, enough: i32| if hud.stores.amounts[good] < enough { 3 } else { 1 };
    let price = [need(0, 30), need(1, 15), need(2, people * 5), need(3, 6)];
    let goods: i32 = (0..4).map(|good| (choice.goods[good] - choice.cost[good]) * price[good]).sum();
    let room = hud.people.beds as i32 - people;
    let company = choice.people.0.min(room + 1) * 40;
    let chased = if hud.frost.distance < 1_000 { 4 } else { 1 };
    let body = choice.health * if hud.beast.health < 500 { 1 } else { 0 } / 2;
    let feelings = (choice.spirit + choice.mood) / 5 - choice.red / 5;
    let danger: i32 = choice.foes.iter().map(|foes| foes.count as i32 * 12).sum();
    let gains = goods + company + body + feelings + (choice.frost / 20 - choice.stand as i32 / 16) * chased;
    let luck = choice.odds.unwrap_or(1_000);
    gains
        - danger * if choice.odds.is_some() { 1_000 - luck } else { 1_000 } / 1_000
        - if choice.life.is_some() { 120 } else { 0 }
}
