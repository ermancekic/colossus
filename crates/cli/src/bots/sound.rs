//! What must hold in every game at any time.

use colossus_sim::Sim;
use colossus_sim::api::{BuildingInfo, BuildingKind, Doing, Event, Good, Hud, Loss, Place};
use colossus_sim::frame::{Head, ResidentSlot};
use std::collections::BTreeMap;

/// Ticks between two looks at the people.
const LOOK: u32 = 10;
/// Nobody who is on the way may stand still for longer.
const STUCK: u32 = 80;
/// Whoever has had food in reach for so long cannot starve.
const SERVED: u32 = 600;
/// Permille of life below which somebody crawls to their bed, right past the food,
/// and only gets up for it from there (`Sim::recover`). They may starve on the way.
const CRAWLS: i32 = 300;

/// Panics with what is wrong.
pub fn check(sim: &Sim, hud: &Hud) {
    let (goods, beast) = (&hud.stores, &hud.beast);
    assert!(goods.amounts.iter().all(|amount| *amount >= 0) && goods.used <= goods.capacity, "{goods:?}");
    for value in [beast.satiety, beast.stamina, beast.health, beast.mood, beast.anger, beast.red, hud.people.spirit] {
        assert!((0..=1_000).contains(&value), "{beast:?}, spirit {}", hud.people.spirit);
    }
    let town: Vec<BuildingInfo> = sim.building_ids().filter_map(|id| sim.building(id)).collect();
    assert_eq!(town.iter().filter(|building| building.kind == BuildingKind::Hearth).count(), 1);
    let mut taken = [[false; 20]; 2];
    for building in &town {
        assert!(building.workers.len() <= usize::from(building.slots), "{building:?}");
        assert!((1..=1_000).contains(&building.hp), "{building:?}");
        if building.kind == BuildingKind::Deck {
            continue;
        }
        let width = Sim::catalog().buildings[building.kind.index()].width;
        for column in building.col..building.col + width {
            let place = &mut taken[usize::from(building.level)][usize::from(column)];
            assert!(!std::mem::replace(place, true), "two buildings on column {column}: {town:?}");
        }
    }
    let people: Vec<_> = sim.resident_ids().filter_map(|id| sim.resident(id)).collect();
    assert_eq!(people.len(), hud.people.count as usize);
    for person in &people {
        assert!((1..=1_000).contains(&person.health), "{person:?}");
    }
    let alive = sim.book().iter().filter(|name| name.fate.is_none()).count();
    assert_eq!(alive, people.len(), "the Book of Names is wrong");
}

/// What only shows over time: everybody gets where they want to go, and nobody
/// starves beside full stores.
#[derive(Default)]
pub struct Watch {
    /// Where everybody on their way was when they last got any further, and when.
    ways: BTreeMap<i32, (i32, i32, u32)>,
    /// Tick since which there has always been something to eat, and who could not
    /// reach it at the last look: on the road, on a rope, or too badly wounded.
    served: Option<u32>,
    away: Vec<u32>,
}

impl Watch {
    /// To be called after every tick, with what has happened in it.
    pub fn look(&mut self, sim: &Sim, events: &[Event]) {
        let now = sim.tick();
        for event in events {
            if let Event::PersonLost { name, loss: Loss::Starved, .. } = event {
                let served = self.served.map_or(0, |since| now - since);
                let away = sim.book().iter().any(|entry| entry.name == *name && self.away.contains(&entry.id));
                assert!(served < SERVED || away, "{name} starves beside full stores at tick {now}");
            }
        }
        if !now.is_multiple_of(LOOK) {
            return;
        }
        let frame = sim.frame();
        let food = sim.hud().stores.amounts[Good::Food.index()] >= 6;
        self.served = if food { self.served.or(Some(now)) } else { None };
        let start = frame[Head::ResidentsAt as usize] as usize;
        let count = frame[Head::ResidentsLen as usize] as usize;
        let mut ways = BTreeMap::new();
        self.away.clear();
        for person in frame[start..].chunks(ResidentSlot::STRIDE).take(count) {
            let slot = |slot: ResidentSlot| person[slot as usize];
            if slot(ResidentSlot::Health) < CRAWLS {
                self.away.push(slot(ResidentSlot::Id) as u32);
            }
            let height = match Place::ALL[slot(ResidentSlot::Place) as usize] {
                Place::Back => 0,
                Place::Deck => 1_000,
                Place::Ladder => slot(ResidentSlot::H),
                Place::Inside => continue,
                Place::Ground | Place::Rope | Place::Air => {
                    self.away.push(slot(ResidentSlot::Id) as u32);
                    continue;
                }
            };
            let moves = matches!(
                Doing::ALL[slot(ResidentSlot::Doing) as usize],
                Doing::Walk | Doing::Run | Doing::Climb | Doing::Limp | Doing::Bear
            );
            if !moves {
                continue;
            }
            let (id, x) = (slot(ResidentSlot::Id), slot(ResidentSlot::X));
            let (was, stood, since) = self.ways.get(&id).copied().unwrap_or((x, height, now));
            let further = (x - was).abs() > 3_000 || (height - stood).abs() > 150;
            assert!(further || now - since < STUCK, "{:?} gets nowhere at tick {now}", sim.resident(id as u32));
            ways.insert(id, if further { (x, height, now) } else { (was, stood, since) });
        }
        self.ways = ways;
    }
}
