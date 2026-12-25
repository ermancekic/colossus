//! One game as a diary, for looking closer.

use super::{Hands, Style, journey};
use colossus_sim::Sim;
use colossus_sim::api::{BeastMotion, Command, Event, Hud, NewGame};

/// Ticks between two lines about the state.
const EVERY: u32 = 300;

fn state(hud: &Hud) -> String {
    let beast = &hud.beast;
    let [wood, stone, food, herbs] = hud.stores.amounts;
    format!(
        "leg {} {:?} left {:5}  frost {:5}  {:?}/{:?}  fed {:4} strong {:4} health {:4} mood {:4} anger {:4} red {:3}  load {:4} lean {:4}  people {:2}/{:2} idle {} down {} hungry {} spirit {:3}  wood {wood} stone {stone} food {food} herbs {herbs}",
        hud.route.leg + 1,
        hud.route.biome,
        hud.route.journey_left,
        hud.frost.distance,
        beast.pace,
        beast.motion,
        beast.satiety,
        beast.stamina,
        beast.health,
        beast.mood,
        beast.anger,
        beast.red,
        hud.load.weight * 1_000 / hud.load.comfort,
        hud.load.lean,
        hud.people.count,
        hud.people.beds,
        hud.people.idle,
        hud.people.on_ground,
        hud.people.hungry,
        hud.people.spirit,
    )
}

/// Steps, bites and sacks would fill the diary.
fn told(event: &Event) -> bool {
    journey::matters(event) && !matches!(event, Event::Wounded { .. } | Event::BeastStruck { .. })
}

pub fn game(style: &Style, world: u32) {
    let mut sim = Sim::new(&NewGame { seed: format!("bot-{world}"), beast_name: "Shaggs".into(), known: vec![] });
    let mut hands = Hands::new(style, journey::seed(world));
    let clock = |tick: u32| format!("{:2}:{:02}", tick / journey::MINUTE, tick % journey::MINUTE / 10);
    while sim.outcome().is_none() && sim.tick() < 60 * journey::MINUTE {
        for command in hands.commands(&sim) {
            let answer = sim.apply(&command);
            let dull = matches!(command, Command::MarkSite { .. } | Command::Feed | Command::Pet);
            if !dull || answer.is_err() {
                println!(
                    "{}    > {command:?} {}",
                    clock(sim.tick()),
                    answer.err().map_or(String::new(), |why| format!("{why:?}"))
                );
            }
        }
        sim.step();
        for event in sim.take_events().iter().filter(|event| told(event)) {
            println!("{}  {event:?}", clock(sim.tick()));
        }
        if sim.tick().is_multiple_of(EVERY) || sim.hud().beast.motion == BeastMotion::Dead {
            println!("{}  == {}", clock(sim.tick()), state(&sim.hud()));
        }
    }
}
