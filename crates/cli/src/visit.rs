//! `colossus visit`: a save some seconds before something happens in a land, so
//! that nobody has to play for a quarter of an hour to test it. Players who go
//! there whenever they can try one world after the other. The rules stay as they are.

use crate::bots::{begin, seed};
use crate::player::{CAREFUL, CARELESS_NURSE, HAPPY_TOWN, Habits, Player, RED, Route, WARLIKE};
use colossus_sim::api::{Biome, BloomSource, CapsHud, DayPart, DeepHud, Encounter, Event, FoeKind, Hud, Weather};
use colossus_sim::{Sim, TICKS_PER_SECOND};
use std::collections::VecDeque;

/// Whether it is happening right now, in the land that is looked for.
type Happens = fn(&[Event], &Hud) -> bool;

/// Lands in which something can happen.
const ANYWHERE: &[Biome] = Biome::ALL;
const RUINS: &[Biome] = &[Biome::Ruins];
const DESERT: &[Biome] = &[Biome::Desert];
const WOOD: &[Biome] = &[Biome::Fungal];
const SEA: &[Biome] = &[Biome::Sea];
const RAINY: &[Biome] = &[Biome::Meadow, Biome::Highland, Biome::Ruins];
const OPEN: &[Biome] = &[Biome::Meadow, Biome::Highland];
/// What is the same everywhere and takes long to find.
const MEADOW: &[Biome] = &[Biome::Meadow];
const MISTY: &[Biome] = &[Biome::Highland, Biome::Ruins];

/// Everything that can be visited, and where. To add something, add a line.
const OCCASIONS: [(&str, &[Biome], Happens); 58] = [
    ("begin", ANYWHERE, |events, _| events.iter().any(|event| matches!(event, Event::LegBegins { .. }))),
    ("middle", ANYWHERE, |_, hud| hud.route.leg_left <= hud.route.leg_length / 2),
    ("fork", ANYWHERE, |events, _| events.contains(&Event::ForkAhead)),
    ("raid", ANYWHERE, |events, _| attacks(events)),
    ("tale", ANYWHERE, |events, _| events.iter().any(|event| matches!(event, Event::EncounterOpens { .. }))),
    ("evening", ANYWHERE, |events, _| turns(events, DayPart::Evening)),
    ("night", ANYWHERE, |events, _| turns(events, DayPart::Night)),
    ("morning", ANYWHERE, |events, _| turns(events, DayPart::Morning)),
    ("rain", RAINY, |events, _| events.contains(&Event::WeatherBegins { kind: Weather::Rain })),
    ("storm", OPEN, |events, _| events.contains(&Event::WeatherBegins { kind: Weather::Storm })),
    ("fog", MISTY, |events, _| events.contains(&Event::WeatherBegins { kind: Weather::Fog })),
    // Somebody at a camp coughs, the first of us begins to, half of the town does.
    ("cough", ANYWHERE, |_, hud| hud.route.sites.iter().any(|site| site.ill > 0 && site.ahead < 1_200)),
    ("fever", ANYWHERE, |events, _| events.iter().any(|event| matches!(event, Event::FellIll { .. }))),
    ("outbreak", MEADOW, |_, hud| hud.fever.as_ref().is_some_and(|fever| fever.ill * 5 >= hud.people.count * 2)),
    ("blanket", MEADOW, |events, _| {
        events.iter().any(|event| matches!(event, Event::BlanketFolded { stays: false, .. }))
    }),
    ("again", MEADOW, |events, _| events.iter().any(|event| matches!(event, Event::MetAgain { .. }))),
    ("lazar", MEADOW, |events, _| events.contains(&Event::EncounterOpens { kind: Encounter::LazarHouse })),
    ("stir", RUINS, |events, _| events.iter().any(|event| matches!(event, Event::LandWarns { .. }))),
    ("walker", RUINS, |events, _| events.contains(&Event::SleepwalkerComes)),
    ("awake", RUINS, |events, hud| !last(hud) && events.iter().any(|event| matches!(event, Event::HushedWake { .. }))),
    ("ringer", RUINS, |events, hud| !last(hud) && events.contains(&Event::RingerWakes)),
    // The last attack: there he does not sleep, and he does not come alone.
    ("gate", RUINS, |events, hud| last(hud) && events.contains(&Event::RingerWakes)),
    ("sun", DESERT, |events, _| events.iter().any(|event| matches!(event, Event::LandWarns { .. }))),
    ("shade", DESERT, |_, hud| hud.land.as_ref().is_some_and(|land| land.out.is_some())),
    ("mounds", DESERT, |_, hud| hud.route.marks.iter().any(|mark| mark.sleepers > Some(0))),
    ("awake", DESERT, |events, _| events.iter().any(|event| matches!(event, Event::DryRise { .. }))),
    ("mirage", DESERT, |_, hud| hud.route.sites.iter().any(|site| site.mirage)),
    ("dune", DESERT, |events, _| opens(events, Encounter::SomebodyWeKnow)),
    ("seller", DESERT, |events, _| opens(events, Encounter::WaterSeller)),
    ("sled", DESERT, |events, _| opens(events, Encounter::WrongDirection)),
    ("ship", DESERT, |events, _| opens(events, Encounter::TheShip)),
    ("storm", DESERT, |events, _| events.contains(&Event::WeatherBegins { kind: Weather::Sandstorm })),
    ("gate", DESERT, |events, hud| last(hud) && attacks(events)),
    ("sprout", WOOD, |_, hud| caps(hud).is_some_and(|caps| caps.growing > 0)),
    ("red", WOOD, |_, hud| caps(hud).is_some_and(|caps| caps.red > 0)),
    ("bloom", WOOD, |events, _| {
        events.iter().any(|event| matches!(event, Event::CapBursts { names, .. } if !names.is_empty()))
    }),
    ("hosts", WOOD, |_, hud| hud.war.climbing > 0),
    ("embrace", WOOD, |events, _| {
        events.iter().any(|event| matches!(event, Event::Blooms { source: BloomSource::Host, .. }))
    }),
    ("edge", WOOD, |events, _| events.iter().any(|event| matches!(event, Event::WoodCalls { .. }))),
    ("table", WOOD, |events, _| opens(events, Encounter::LaidTable)),
    ("beds", WOOD, |events, _| opens(events, Encounter::NobodyDiesHere)),
    ("ring", WOOD, |events, _| opens(events, Encounter::GapInTheRing)),
    ("caps", WOOD, |events, _| opens(events, Encounter::RedCaps)),
    ("gate", WOOD, |events, hud| last(hud) && attacks(events)),
    // Too heavy for a deep that is close, and in it with the first wave ahead.
    ("mark", SEA, |_, hud| deep(hud).is_some_and(|deep| deep.over >= 40 && (1..200).contains(&deep.ticks))),
    ("deep", SEA, |events, _| events.iter().any(|event| matches!(event, Event::DeepBegins { over: 40.. }))),
    ("wave", SEA, |events, _| {
        events.iter().any(|event| matches!(event, Event::Wave { goods, .. } if goods.iter().sum::<i32>() >= 4))
    }),
    ("overboard", SEA, |events, _| events.iter().any(|event| matches!(event, Event::Swims { .. }))),
    ("heron", SEA, |_, hud| hud.war.here.iter().any(|foes| foes.kind == FoeKind::Heron)),
    ("hooked", SEA, |events, _| events.iter().any(|event| matches!(event, Event::Hooked { .. }))),
    ("old", SEA, |_, hud| hud.war.here.iter().any(|foes| foes.kind == FoeKind::OldHeron)),
    ("flotsam", SEA, |_, hud| hud.route.sites.iter().any(|site| site.drifts && (0..500).contains(&site.ahead))),
    ("town", SEA, |events, _| opens(events, Encounter::EverythingTheyHad)),
    ("chair", SEA, |events, _| opens(events, Encounter::GoodChair)),
    ("light", SEA, |events, _| opens(events, Encounter::KeepsTheLight)),
    ("great", SEA, |events, _| opens(events, Encounter::ItPasses)),
    ("gate", SEA, |events, hud| last(hud) && attacks(events)),
    // Just behind its border, where it falls off.
    ("after", MEADOW, |events, _| events.iter().any(|event| matches!(event, Event::BloomFalls { .. }))),
];

fn caps(hud: &Hud) -> Option<&CapsHud> {
    hud.land.as_ref()?.caps.as_ref()
}

fn deep(hud: &Hud) -> Option<&DeepHud> {
    hud.land.as_ref()?.deep.as_ref()
}

fn attacks(events: &[Event]) -> bool {
    events.iter().any(|event| matches!(event, Event::RaidComing { .. } | Event::RaidBegins { .. }))
}

fn opens(events: &[Event], tale: Encounter) -> bool {
    events.contains(&Event::EncounterOpens { kind: tale })
}

fn turns(events: &[Event], to: DayPart) -> bool {
    events.iter().any(|event| matches!(event, Event::DayTurns { part, .. } if *part == to))
}

fn last(hud: &Hud) -> bool {
    hud.route.leg + 1 == hud.route.legs
}

/// Who tries. Some things only happen to some of them.
const VISITORS: [Habits; 5] = [CAREFUL, WARLIKE, RED, CARELESS_NURSE, HAPPY_TOWN];
/// Ticks between the save and the occasion.
const LEAD: u32 = 5 * TICKS_PER_SECOND;
/// Ticks between two saves that are kept.
const EVERY: u32 = 10;
/// Worlds that are tried.
const WORLDS: u32 = 200;
/// Ticks after which a journey is given up.
const LONGEST: u32 = 36_000;

/// The save, and where it was found.
pub fn find(land: &str, occasion: &str, first: u32) -> Result<(Sim, String), String> {
    let lands = Biome::ALL.iter().map(|land| (format!("{land:?}").to_lowercase(), *land));
    let land = named("land", lands, land)?;
    let there = OCCASIONS.into_iter().filter(|(_, lands, _)| lands.contains(&land));
    let happens = named("such occasion there", there.map(|(name, _, happens)| (name.into(), happens)), occasion)?;
    // Whoever seeks a land comes to it on the same legs every time. A die knows others.
    let ways = [Route::Seek(land), Route::Whim];
    for world in first..first + WORLDS {
        for (visitor, way) in VISITORS.iter().flat_map(|visitor| ways.map(|way| (visitor, way))) {
            if let Some(sim) = journey(visitor.going(way), world, land, happens) {
                let (minutes, seconds) = (sim.tick() / 600, sim.tick() % 600 / 10);
                let leg = sim.hud().route.leg + 1;
                let place = format!("world bot-{world}, {}, leg {leg}, {minutes}:{seconds:02}", visitor.name);
                return Ok((sim, place));
            }
        }
    }
    Err(format!("nobody has come to this in {WORLDS} worlds"))
}

/// What is called so, or an error that lists all there is.
fn named<T>(what: &str, all: impl IntoIterator<Item = (String, T)>, name: &str) -> Result<T, String> {
    let mut names = Vec::new();
    for (known, value) in all {
        if known == name {
            return Ok(value);
        }
        names.push(known);
    }
    Err(format!("there is no {what}: {name}. Known: {}", names.join(", ")))
}

/// Watches a game for the occasion.
struct Lookout {
    land: Biome,
    happens: Happens,
    /// The beast is in this land.
    there: bool,
    /// It was happening before.
    before: bool,
}

impl Lookout {
    fn new(sim: &Sim, land: Biome, happens: Happens) -> Self {
        Lookout { land, happens, there: sim.hud().route.biome == land, before: false }
    }

    /// To be asked after every tick. True when it begins to happen.
    fn sees(&mut self, sim: &mut Sim) -> bool {
        let events = sim.take_events();
        for event in &events {
            if let Event::LegBegins { biome, .. } = event {
                self.there = *biome == self.land;
            }
        }
        let now = self.there && (self.happens)(&events, &sim.hud());
        let before = std::mem::replace(&mut self.before, now);
        now && !before
    }
}

/// `None` if it does not happen in this world.
fn journey(habits: Habits, world: u32, land: Biome, happens: Happens) -> Option<Sim> {
    let mut sim = begin(world);
    let mut player = Player::new(habits, seed(world));
    let mut lookout = Lookout::new(&sim, land, happens);
    let mut saves = VecDeque::from([sim.clone()]);
    while sim.outcome().is_none() && sim.tick() < LONGEST {
        for command in player.commands(&sim) {
            // What is refused changes nothing.
            let _ = sim.apply(&command);
        }
        sim.step();
        // The first leg is the same everywhere, and nothing has been built yet.
        if lookout.sees(&mut sim)
            && sim.hud().route.leg > 0
            && let Some(save) = saves.front().filter(|save| comes(save, land, happens))
        {
            return Some(save.clone());
        }
        if sim.tick().is_multiple_of(EVERY) {
            saves.push_back(sim.clone());
            if saves.len() > (LEAD / EVERY) as usize {
                saves.pop_front();
            }
        }
    }
    None
}

/// It also happens if nobody does anything from here on.
fn comes(save: &Sim, land: Biome, happens: Happens) -> bool {
    let mut sim = save.clone();
    let mut lookout = Lookout::new(&sim, land, happens);
    (0..2 * LEAD).any(|_| {
        sim.step();
        lookout.sees(&mut sim)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_land_can_be_visited_shortly_before_everything() -> Result<(), String> {
        for land in Biome::ALL {
            for (name, _, happens) in OCCASIONS.iter().filter(|(_, lands, _)| lands.contains(land)) {
                let (sim, place) = find(&format!("{land:?}").to_lowercase(), name, 0)?;
                let sim = Sim::load(&sim.save()).map_err(|error| format!("{place}: {error:?}"))?;
                assert!(sim.outcome().is_none() && comes(&sim, *land, *happens), "{land:?}, {name}: {place}");
            }
        }
        assert!(find("nowhere", "begin", 0).is_err() && find("meadow", "ringer", 0).is_err());
        Ok(())
    }
}
