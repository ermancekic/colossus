//! Saves for looking at a land: a careful journey that has just come into it.

use crate::player::{CAREFUL, Player};
use colossus_sim::Sim;
use colossus_sim::api::{Biome, Command, NewGame};

/// Journeys tried until one of them gets there.
const JOURNEYS: u32 = 40;
/// Units behind the border: the clouds have opened, and nothing has happened yet.
const LOOKED: i32 = 150;

/// `stretch`: the first one, counting from 1, on which it may lie.
pub fn make(land: &str, stretch: u32) -> Result<Sim, String> {
    let named = |biome: &Biome| format!("{biome:?}").to_lowercase() == land;
    let Some(biome) = Biome::ALL.iter().copied().find(named) else {
        return Err(format!("there is no land called {land}: {:?}", Biome::ALL).to_lowercase());
    };
    (0..JOURNEYS)
        .find_map(|journey| travel(journey, biome, stretch))
        .ok_or_else(|| format!("no journey comes to {land} on stretch {stretch} or later"))
}

fn travel(journey: u32, land: Biome, stretch: u32) -> Option<Sim> {
    let options = NewGame { seed: format!("visit-{journey}"), beast_name: "Shaggs".into(), known: vec![] };
    let mut sim = Sim::new(&options);
    let mut player = Player::new(CAREFUL, journey.into());
    while sim.outcome().is_none() {
        for command in player.commands(&sim) {
            let _ = sim.apply(&command);
        }
        let route = sim.hud().route;
        // Only the last fork before it is ours to decide.
        let ahead = route.fork.filter(|_| route.leg + 2 >= stretch);
        let there = ahead.and_then(|fork| fork.options.iter().position(|option| option.biome == land));
        if let Some(option) = there {
            let _ = sim.apply(&Command::ChooseRoute { option: option as u8 });
        }
        sim.step();
        if route.biome == land && route.leg + 1 >= stretch && route.leg_length - route.leg_left >= LOOKED {
            return Some(sim);
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_land_can_be_visited_early_and_late() {
        for land in Biome::ALL {
            let name = format!("{land:?}").to_lowercase();
            for stretch in [2, 4] {
                let route = make(&name, stretch).expect("a save").hud().route;
                assert!(route.biome == *land && route.leg + 1 >= stretch, "{route:?}");
            }
        }
        assert!(make("moon", 1).is_err());
    }
}
