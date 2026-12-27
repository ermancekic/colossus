//! A player without a plan: tries everything the game offers, sometimes
//! sensibly, sometimes not. Good for finding differences and crashes.

use crate::random::Random;
use colossus_sim::Sim;
use colossus_sim::api::{Boon, BuildingKind, Command, Good, Pace, Spot};

/// Longest pause between two commands in ticks.
const PATIENCE: usize = 25;

pub struct Fickle {
    random: Random,
    /// Ticks until the next command.
    pause: usize,
}

impl Fickle {
    pub fn new(seed: u64) -> Self {
        Fickle { random: Random::new(seed), pause: 0 }
    }

    /// What to do before the next tick.
    pub fn command(&mut self, sim: &Sim) -> Option<Command> {
        if self.pause > 0 {
            self.pause -= 1;
            return None;
        }
        self.pause = self.random.below(PATIENCE);
        Some(self.whim(sim))
    }

    fn whim(&mut self, sim: &Sim) -> Command {
        let random = &mut self.random;
        match random.below(100) {
            0..25 => {
                let sites = sim.hud().route.sites;
                let site = random.pick(&sites).map_or((99_999, true), |site| (site.id, !site.marked));
                Command::MarkSite { site: site.0, on: site.1 }
            }
            25 | 26 => Command::Decide { choice: random.below(4) as u8 },
            27..37 => {
                let kind = *random.pick(BuildingKind::ALL).unwrap_or(&BuildingKind::Tent);
                let (col, level) = self.spot(&sim.placement(kind, None).spots);
                Command::Build { kind, col, level }
            }
            37 => {
                let fuel = sim.hud().deeds.burn.fuel;
                Command::BurnRoad { building: fuel.map(|fuel| fuel.id) }
            }
            38 => Command::Toss,
            39 => Command::Roar,
            40 => Command::ShakeOff,
            41 => Command::Arms { on: random.chance(60) },
            42 | 43 => Command::Bleed,
            44 => Command::Goad,
            45 | 46 => {
                let people = Vec::from_iter(sim.resident_ids());
                let resident = random.pick(&people).copied().filter(|_| random.chance(50));
                Command::Offer { resident, boon: *random.pick(Boon::ALL).unwrap_or(&Boon::Calm) }
            }
            47..50 => Command::Stomp,
            50..55 => {
                let building = self.building(sim);
                let kind = sim.building(building).map_or(BuildingKind::Tent, |info| info.kind);
                let (col, level) = self.spot(&sim.placement(kind, Some(building)).spots);
                Command::Move { building, col, level }
            }
            55..57 => Command::Demolish { building: self.building(sim) },
            57..62 => Command::SetWorkers { building: self.building(sim), count: self.random.below(5) as u8 },
            62 | 63 => Command::Improve { building: self.building(sim) },
            64 if random.chance(50) => {
                let house = sim.hud().fever.and_then(|fever| fever.house);
                Command::Isolate { building: house.unwrap_or_else(|| self.building(sim)), on: self.random.chance(70) }
            }
            64 => Command::SendHands { building: self.site(sim) },
            65..73 => Command::Feed,
            73..79 => Command::Pet,
            79..85 => Command::SetPace { pace: *random.pick(Pace::ALL).unwrap_or(&Pace::Steady) },
            85..90 => Command::ChooseRoute { option: random.below(3) as u8 },
            90..92 => Command::Recall,
            92..95 => Command::Brace { on: random.chance(40) },
            95..97 => Command::SetReserve { food: random.below(60) as u16 },
            97..99 => Command::Discard {
                good: *random.pick(Good::ALL).unwrap_or(&Good::Wood),
                amount: random.below(8) as u16,
            },
            _ => Command::TravelOn,
        }
    }

    /// Mostly a free spot, now and then any.
    fn spot(&mut self, spots: &[Spot]) -> (u8, u8) {
        let free: Vec<&Spot> = spots.iter().filter(|spot| spot.blocked.is_none()).collect();
        if free.is_empty() || self.random.chance(10) {
            return (self.random.below(24) as u8, self.random.below(3) as u8);
        }
        self.random.pick(&free).map_or((0, 0), |spot| (spot.col, spot.level))
    }

    /// A building that waits for hands, as long as there is one.
    fn site(&mut self, sim: &Sim) -> u32 {
        let waits = |id: &u32| sim.building(*id).is_some_and(|building| building.wants_hands);
        let sites: Vec<u32> = sim.building_ids().filter(waits).collect();
        self.random.pick(&sites).copied().unwrap_or_else(|| self.building(sim))
    }

    fn building(&mut self, sim: &Sim) -> u32 {
        self.random.pick(&Vec::from_iter(sim.building_ids())).map_or(99_999, |id| *id)
    }
}
