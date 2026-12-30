//! The field guide tells the truth.

use crate::Sim;
use crate::api::*;
use crate::rng::Rng;
use crate::route::Leg;
use crate::tuning::*;

fn world(number: u32) -> Sim {
    Sim::new(&NewGame { seed: format!("guide {number}"), beast_name: "Shaggs".into(), known: vec![] })
}

#[test]
fn whoever_musters_in_a_land_stands_in_its_page_and_comes_no_sooner_than_told() {
    let Catalog { lands, foes, .. } = Sim::catalog();
    for land in &lands {
        for stage in land.from.max(2) - 1..LEGS {
            // In the city nobody musters, they wake up.
            for number in 0..if land.biome.spec().raiders.roaming > 0 { 12 } else { 0 } {
                let mut sim = world(number);
                (sim.route.leg.biome, sim.route.index) = (land.biome, stage);
                sim.route.leg.length = 9_000_000;
                let danger = sim.danger_here() * 5 / 4;
                let (band, _) = sim.muster(danger);
                for party in band {
                    let page = &foes[party.kind.index()];
                    assert!(land.foes.contains(&party.kind), "{:?} in {:?}", party.kind, land.biome);
                    assert!(page.lands.contains(&land.biome), "{:?} has no page for {:?}", party.kind, land.biome);
                    assert!(page.from <= stage + 1, "{:?} came on stretch {}", party.kind, stage + 1);
                }
            }
        }
    }
}

#[test]
fn every_foe_has_a_home_and_the_wyrm_shuns_the_water() {
    let Catalog { foes, lands, .. } = Sim::catalog();
    let page = |kind: FoeKind| &foes[kind.index()];
    for foe in &foes {
        assert!(!foe.lands.is_empty(), "nobody ever meets {:?}", foe.kind);
        assert!((1..=LEGS).contains(&foe.from));
    }
    assert!(!page(FoeKind::Wyrm).lands.contains(&Biome::Sea));
    assert_eq!(page(FoeKind::Wyrm).from, 5);
    assert_eq!(page(FoeKind::Troll).lands, [Biome::Highland]);
    assert_eq!(page(FoeKind::Ringer).lands, [Biome::Ruins]);
    assert_eq!(page(FoeKind::Dry).lands, [Biome::Desert]);
    assert_eq!(page(FoeKind::Hound).lands, [Biome::Meadow, Biome::Highland]);
    assert_eq!((page(FoeKind::OldHeron).from, page(FoeKind::Butcher).from), (4, 4));
    // Neither clan nor hounds go into the city.
    assert_eq!(lands[Biome::Ruins.index()].foes, [FoeKind::Wyrm, FoeKind::Hushed, FoeKind::Ringer]);
}

#[test]
fn every_leg_is_as_long_and_as_rich_as_the_page_of_its_land_says() {
    let mut rng = Rng::new([7, 11], 3);
    for LandFacts { biome, ticks: (least, most), yields, steep, .. } in Sim::catalog().lands {
        for _ in 0..200 {
            let leg = Leg::draw(&mut rng, biome, 0);
            assert!((least..=most).contains(&leg.ticks()), "{biome:?} takes {}", leg.ticks());
            assert!((steep.0..=steep.1).contains(&leg.steep));
            assert!(leg.yields.iter().zip(yields).all(|(there, (low, high))| (low..=high).contains(there)));
        }
    }
}

#[test]
fn a_garden_gives_about_what_the_guide_promises() {
    let Gist { garden, .. } = Sim::catalog().gist;
    assert!((11..=14).contains(&garden), "{garden} food a minute");
}
