//! What must hold in every game at any time.

use colossus_sim::Sim;
use colossus_sim::api::{BuildingInfo, BuildingKind, Hud};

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
