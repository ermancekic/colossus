//! Good neighbours, and what each building does that no other one does.

use super::*;

/// Finished, with everybody at the post from the start, and that they stay there.
fn staffed(sim: &mut Sim, kind: BuildingKind, col: u8, level: u8) -> u32 {
    let id = put(sim, kind, col, level);
    let slots = spec_of(kind).slots;
    let building = sim.town.get_mut(id).unwrap();
    (building.wanted, building.active) = (slots, 1_000_000);
    for person in sim.people.iter_mut().filter(|person| person.job.is_none()).take(slots.into()) {
        (person.job, person.x, person.fed, person.rest) = (Some(id), 0, FULL, FULL);
    }
    id
}

/// A town that has nothing yet but the fire, with enough people for any post.
fn empty_back() -> Sim {
    let mut sim = rich_game();
    newcomers(&mut sim, 6);
    sim.town.buildings.retain(|building| building.kind == BuildingKind::Hearth);
    sim.people.iter_mut().for_each(|person| (person.job, person.home) = (None, None));
    sim
}

/// Nobody gets hungry, tired or angry, and nothing else happens.
fn calm_run(sim: &mut Sim, ticks: u32) -> Vec<Event> {
    let mut events = Vec::new();
    for _ in 0..ticks {
        (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
        sim.people.iter_mut().for_each(|person| (person.fed, person.rest) = (FULL, FULL));
        events.extend(run(sim, 1));
    }
    events
}

// -------------------------------------------------------------- neighbours

#[test]
fn only_those_who_touch_on_the_same_boards_are_neighbours() {
    let bonds = |col: u8, level: u8| {
        let mut sim = empty_back();
        put(&mut sim, BuildingKind::Deck, 12, 0);
        put(&mut sim, BuildingKind::Deck, 16, 0);
        let garden = put(&mut sim, BuildingKind::Garden, 12, 1);
        staffed(&mut sim, BuildingKind::Kitchen, col, level);
        sim.building(garden).unwrap().bonds.iter().map(|info| info.bond).collect::<Vec<Bond>>()
    };
    assert_eq!(bonds(16, 1), [Bond::Fresh], "wall to wall");
    assert_eq!(bonds(17, 1), [], "a step away");
    assert_eq!(bonds(16, 0), [], "below the boards");
}

#[test]
fn the_preview_shows_every_bond_before_anything_is_built() {
    let mut seen = Vec::new();
    for row in &BONDS {
        for (helper, helped) in row.helpers.iter().flat_map(|one| row.helped.iter().map(move |other| (*one, *other))) {
            let mut sim = empty_back();
            let there = match helper {
                BuildingKind::Hearth => sim.town.buildings[0].id,
                _ => staffed(&mut sim, helper, 0, 0),
            };
            let end = sim.town.get(there).unwrap().columns().end;
            let told = |sim: &Sim, col: u8| sim.placement(helped, None).spots[usize::from(col)].bonds.clone();
            let expected = [BondInfo { bond: row.bond, with: there, works: true }];
            // It is only there where they touch.
            assert_eq!(told(&sim, end), expected, "{helper:?} and {helped:?}");
            assert!(told(&sim, end + 1).is_empty(), "{helper:?} and {helped:?}");
            let id = staffed(&mut sim, helped, end, 0);
            assert_eq!(sim.building(id).unwrap().bonds, expected);
            assert_eq!(sim.building(there).unwrap().bonds[0], BondInfo { with: id, ..expected[0].clone() });
            assert!(sim.town.is_helped(id, row.bond) && !sim.town.is_helped(there, row.bond));
            seen.push(row.bond);
        }
    }
    seen.dedup();
    assert_eq!(seen, Bond::ALL, "in the order of the table");
}

#[test]
fn whoever_builds_beside_a_good_neighbour_is_told_once() {
    let mut sim = rich_game();
    // The lift stands on the columns 11 and 12.
    let lift = sim.town.buildings.iter().find(|building| building.kind == BuildingKind::Lift).unwrap().id;
    sim.apply(&Command::Build { kind: BuildingKind::Store, col: 13, level: 0 }).unwrap();
    let store = sim.town.buildings.last().unwrap().id;
    let bonded = |events: &[Event]| -> Vec<Event> {
        events.iter().filter(|event| matches!(event, Event::Bonded { .. })).cloned().collect()
    };
    let x = BACK_LEFT + 13 * COLUMN;
    let told = Event::Bonded {
        id: store,
        kind: BuildingKind::Store,
        with: lift,
        other: BuildingKind::Lift,
        bond: Bond::Hoist,
        x,
    };
    assert_eq!(bonded(&calm_run(&mut sim, 400)), [told]);
    assert_eq!(bonded(&calm_run(&mut sim, 400)), []);
}

#[test]
fn nobody_helps_from_a_ruin_or_from_an_empty_post() {
    let mut sim = empty_back();
    let kitchen = staffed(&mut sim, BuildingKind::Kitchen, 0, 0);
    let garden = put(&mut sim, BuildingKind::Garden, 3, 0);
    let works = |sim: &Sim| sim.building(garden).unwrap().bonds[0].works;
    assert!(works(&sim) && sim.town.is_helped(garden, Bond::Fresh));
    sim.town.get_mut(kitchen).unwrap().active = 0;
    assert!(!works(&sim) && !sim.town.is_helped(garden, Bond::Fresh), "nobody cooks");
    let helper = sim.town.get_mut(kitchen).unwrap();
    (helper.active, helper.hp) = (100, 1);
    assert!(!works(&sim), "it is in ruins");
}

#[test]
fn loads_are_bigger_beside_a_storehouse() {
    let most = |store: bool| {
        let mut sim = rich_game();
        if store {
            put(&mut sim, BuildingKind::Store, 13, 0);
        }
        let site = only_site(&mut sim, SiteKind::Grove, 330);
        (sim.route.sites[0].amount, sim.route.sites[0].max) = (40, 40);
        sim.apply(&Command::MarkSite { site, on: true }).unwrap();
        let mut most = 0;
        for _ in 0..600 {
            sim.step();
            most = most
                .max(sim.people.iter().filter_map(|person| person.carry).map(|(_, amount)| amount).max().unwrap_or(0));
        }
        most
    };
    let hand = SiteKind::Grove.spec().hand;
    assert_eq!((most(false), most(true)), (hand, hand + HOIST_MORE));
}

#[test]
fn what_a_neighbour_hastens_is_ready_sooner() {
    let growth = |kind: BuildingKind, helper: Option<BuildingKind>| {
        let mut sim = empty_back();
        let col = 3;
        let id = staffed(&mut sim, kind, col, 0);
        if let Some(helper) = helper {
            staffed(&mut sim, helper, col - spec_of(helper).width, 0);
        }
        // Until somebody is there.
        calm_run(&mut sim, 200);
        sim.town.get_mut(id).unwrap().growth = 0;
        calm_run(&mut sim, 30);
        sim.town.get(id).unwrap().growth
    };
    for (kind, helper, haste) in [
        (BuildingKind::Ballista, BuildingKind::Store, BOLTS_HASTE),
        (BuildingKind::Kettle, BuildingKind::Kitchen, EMBERS_HASTE),
    ] {
        let (alone, helped) = (growth(kind, None), growth(kind, Some(helper)));
        assert!(alone > 0 && (helped * 1_000 / alone - haste).abs() < 20, "{kind:?}: {helped} instead of {alone}");
    }
}

#[test]
fn a_garden_gives_more_beside_a_cook_and_herbs_beside_keepers() {
    let harvests = |helper: Option<BuildingKind>| {
        let mut sim = empty_back();
        staffed(&mut sim, BuildingKind::Garden, 3, 0);
        if let Some(helper) = helper {
            staffed(&mut sim, helper, 0, 0);
        }
        (sim.stores.amounts, sim.sky.time) = ([0; 4], DAY[0]);
        let mut won = [0; 4];
        for event in calm_run(&mut sim, 6_000) {
            if let Event::Delivered { good, amount, .. } = event {
                won[good.index()] = won[good.index()].max(amount);
            }
        }
        (won[Good::Food.index()], won[Good::Herbs.index()])
    };
    assert_eq!(harvests(None), (GARDEN_HARVEST, 0));
    assert_eq!(harvests(Some(BuildingKind::Kitchen)), (GARDEN_HARVEST + FRESH_MORE, 0));
    assert_eq!(harvests(Some(BuildingKind::Lodge)), (GARDEN_HARVEST, 1));
}

#[test]
fn whoever_sleeps_beside_the_fire_is_rested_sooner_and_heals_behind_thick_walls() {
    // The hearth stands on the columns 8 to 10.
    let night = |kind: BuildingKind, col: u8| {
        let mut sim = empty_back();
        let home = put(&mut sim, kind, col, 0);
        sim.people.truncate(1);
        let person = &mut sim.people[0];
        (person.home, person.rest, person.fed) = (Some(home), 0, FULL);
        run(&mut sim, 200);
        sim.people[0].rest
    };
    assert!(night(BuildingKind::Tent, 11) > night(BuildingKind::Tent, 12) + 50_000);
    let bed = |kind: BuildingKind| {
        let mut sim = empty_back();
        let home = put(&mut sim, kind, 12, 0);
        sim.people.truncate(1);
        let x = sim.town.get(home).unwrap().center();
        let person = &mut sim.people[0];
        (person.home, person.life, person.fed, person.x) = (Some(home), DOWN_BELOW - 1, FULL, x);
        person.act = Act::Recover { at: Some(home), x };
        run(&mut sim, 200);
        sim.people[0].life - DOWN_BELOW
    };
    let (tent, house) = (bed(BuildingKind::Tent), bed(BuildingKind::House));
    assert!((house * 1_000 / tent - HOUSE_HEALS).abs() < 50, "{house} and {tent}");
}

// -------------------------------------------------------------- storehouse

#[test]
fn goods_in_a_storehouse_press_with_half_their_weight() {
    let mut sim = empty_back();
    sim.stores.amounts = [70, 0, 70, 0];
    let weigh = |sim: &Sim| sim.balance().weight;
    let before = weigh(&sim);
    assert_eq!(sim.hud().stores.presses, 1_000);
    // At the same distance on both sides, so that only the weight counts.
    let store = put(&mut sim, BuildingKind::Store, 12, 0);
    let (goods, part) = (70 * 2 + 70, 120 * 1_000 / 260);
    let inside = share_of(goods, part);
    let own = spec_of(BuildingKind::Store).weight;
    assert!((weigh(&sim) - (before + own - inside / 2)).abs() <= 2, "{} after {before}", weigh(&sim));
    assert!((sim.building(store).unwrap().weight - (own + inside / 2)).abs() <= 2);
    assert!((sim.hud().stores.presses - (1_000 - part / 2)).abs() <= 1);
}

fn share_of(value: i32, permille: i32) -> i32 {
    value * permille / 1_000
}

#[test]
fn with_a_storehouse_everything_is_cheaper_and_nobody_gets_rich_by_changing_their_mind() {
    let mut sim = rich_game();
    let price = |sim: &Sim, kind: BuildingKind| sim.hud().prices[kind.index()];
    let usual = spec_of(BuildingKind::Guardhouse).cost;
    assert_eq!(price(&sim, BuildingKind::Guardhouse), usual);
    put(&mut sim, BuildingKind::Store, 13, 0);
    let now = price(&sim, BuildingKind::Guardhouse);
    assert_eq!(now, [12, 3, 0, 0]);
    assert_eq!(sim.placement(BuildingKind::Guardhouse, None).cost, now);
    // What is called off again gives back what it has cost, and no more.
    let before = sim.stores.amounts;
    sim.apply(&Command::Build { kind: BuildingKind::Guardhouse, col: 17, level: 0 }).unwrap();
    assert_eq!(sim.stores.amounts, [before[0] - 12, before[1] - 3, before[2], before[3]]);
    let site = sim.town.buildings.last().unwrap().id;
    sim.apply(&Command::Demolish { building: site }).unwrap();
    assert_eq!(sim.stores.amounts, before);
    // To improve something costs less as well.
    let tent = sim.town.buildings.iter().find(|building| building.kind == BuildingKind::Tent).unwrap().id;
    assert_eq!(sim.improvement(tent).unwrap().spec.cost, [10, 0, 0, 0]);
}

#[test]
fn a_building_site_gives_back_what_was_paid_for_it_whatever_it_would_cost_by_now() {
    let mut sim = rich_game();
    let order = |sim: &mut Sim| {
        sim.apply(&Command::Build { kind: BuildingKind::Guardhouse, col: 17, level: 0 }).unwrap();
        sim.town.buildings.last().unwrap().id
    };
    let (dear, cheap) = (spec_of(BuildingKind::Guardhouse).cost, [12, 3, 0, 0]);
    // Ordered before the Storehouse was there, and called off after.
    let site = order(&mut sim);
    let store = put(&mut sim, BuildingKind::Store, 13, 0);
    assert_eq!(sim.building(site).unwrap().refund, dear);
    // And also after somebody has closed the game meanwhile.
    let mut sim = Sim::load(&sim.save()).unwrap();
    assert_eq!(sim.building(site).unwrap().refund, dear);
    sim.apply(&Command::Demolish { building: site }).unwrap();
    // Ordered with one, and called off without.
    let site = order(&mut sim);
    sim.apply(&Command::Demolish { building: store }).unwrap();
    assert_eq!(sim.building(site).unwrap().refund, cheap);
    // Once it stands, half of what it is worth comes back, as ever.
    sim.work_on(site, 0, i32::MAX);
    let house = sim.town.get(site).unwrap();
    assert!(house.done() && house.paid.is_none());
    assert_eq!(sim.building(site).unwrap().refund, dear.map(|amount| amount / 2));
}

// ----------------------------------------------- drum, lookout, lodge, cook

#[test]
fn a_drum_calls_one_more_from_every_camp_before_anybody_sees_it() {
    for drum in [false, true] {
        let mut sim = empty_back();
        put(&mut sim, BuildingKind::Lift, 14, 0);
        if drum {
            staffed(&mut sim, BuildingKind::Drum, 0, 0);
        }
        let site = only_site(&mut sim, SiteKind::Travellers, 1_000);
        (sim.route.sites[0].amount, sim.route.sites[0].max, sim.route.leg.length) = (2, 2, 90_000_000);
        sim.guests.clear();
        sim.pitch_camps();
        let mut grew_at = None;
        while sim.route.sites[0].x - sim.beast.x > 450_000 {
            let before = sim.route.sites[0].amount;
            calm_run(&mut sim, 1);
            if sim.route.sites[0].amount > before {
                assert!(grew_at.replace(sim.route.sites[0].x - sim.beast.x).is_none(), "only once");
            }
        }
        let waiting = sim.guests.iter().filter(|guest| guest.site == site).count();
        assert_eq!((sim.route.sites[0].amount, waiting), if drum { (3, 3) } else { (2, 2) });
        assert_eq!(grew_at.is_some(), drum);
        assert!(grew_at.is_none_or(|away| away > DRUM_HEARD.0));
    }
}

#[test]
fn a_scout_sends_gatherers_out_sooner_and_fills_their_hands_faster() {
    let mut sim = empty_back();
    let usual = sim.reach_ahead();
    staffed(&mut sim, BuildingKind::Lookout, 0, 0);
    assert_eq!((usual, sim.reach_ahead()), (REACH_AHEAD, REACH_AHEAD + SCOUT_AHEAD));
    let picks = |scout: bool| {
        let mut sim = rich_game();
        if scout {
            staffed(&mut sim, BuildingKind::Lookout, 0, 0);
        }
        let site = only_site(&mut sim, SiteKind::Rock, 200);
        sim.route.sites[0].amount = 60;
        sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
        sim.apply(&Command::MarkSite { site, on: true }).unwrap();
        while !sim.people.iter().any(|person| matches!(person.act, Act::Gather { .. })) {
            calm_run(&mut sim, 1);
        }
        let start = sim.tick;
        while sim.people.iter().all(|person| person.carry.is_none()) {
            calm_run(&mut sim, 1);
        }
        sim.tick - start
    };
    assert!(picks(true) * 5 < picks(false) * 4 + 5, "{} instead of {}", picks(true), picks(false));
}

#[test]
fn nobody_shoots_at_whoever_is_on_duty_up_on_a_tower() {
    for kind in [BuildingKind::Drum, BuildingKind::Lookout] {
        let mut sim = empty_back();
        staffed(&mut sim, kind, 0, 0);
        calm_run(&mut sim, 100);
        let person = *sim.people.iter().find(|person| person.job.is_some()).unwrap();
        assert!(person.stands_outside() && sim.is_behind_boards(&person), "{kind:?}: {:?}", person.act);
        let off_duty = Resident { act: Act::Stand { left: 0 }, ..person };
        assert!(!sim.is_behind_boards(&off_duty));
    }
}

#[test]
fn a_warm_meal_heals_and_takes_less_food() {
    let meal = |cook: bool| {
        let mut sim = empty_back();
        if cook {
            staffed(&mut sim, BuildingKind::Kitchen, 0, 0);
            calm_run(&mut sim, 30);
        }
        sim.stores.amounts = [0, 0, 50, 0];
        let index = sim.people.iter().position(|person| person.job.is_none()).unwrap();
        let eater = sim.people[index];
        sim.people.retain(|person| person.id == eater.id || person.job.is_some());
        sim.people.iter_mut().for_each(|person| (person.fed, person.rest) = (FULL, FULL));
        let person = sim.people.iter_mut().find(|person| person.id == eater.id).unwrap();
        (person.fed, person.life, person.x) = (EAT_BELOW / 2, 700_000, 0);
        while sim.person(eater.id).unwrap().fed < EAT_BELOW {
            let life = sim.person(eater.id).unwrap().life;
            sim.step();
            let after = sim.person(eater.id).unwrap();
            if after.fed > EAT_BELOW {
                return (50 - sim.stores.amounts[2], after.life - life >= COOKED_HEALS);
            }
        }
        unreachable!()
    };
    assert_eq!((meal(false), meal(true)), ((MEAL, false), (MEAL_COOKED, true)));
}

#[test]
fn keepers_dress_a_wound_without_herbs_but_with_them_it_closes_faster() {
    let tended = |herbs: i32| {
        let mut sim = empty_back();
        staffed(&mut sim, BuildingKind::Lodge, 0, 0);
        put(&mut sim, BuildingKind::Tent, 5, 0);
        calm_run(&mut sim, 20);
        sim.stores.amounts[Good::Herbs.index()] = herbs;
        let id = sim.people.iter().find(|person| person.job.is_none()).unwrap().id;
        sim.hurt(id, 800_000, Loss::Slain, None);
        let start = sim.tick;
        let told = |events: Vec<Event>| events.iter().any(|event| matches!(event, Event::Tended { .. }));
        while !told(calm_run(&mut sim, 1)) {
            assert!(sim.tick - start < 2_000);
        }
        (sim.person(id).unwrap().life, sim.stores.amounts[Good::Herbs.index()])
    };
    let ((cloth, none), (herb, left)) = (tended(0), tended(5));
    assert_eq!((none, left), (0, 4));
    assert!(cloth > 200_000 + BANDAGE_LIFE / 2 && herb > cloth + BANDAGE_LIFE, "{herb} with a herb, {cloth} without");
}

#[test]
fn when_all_are_called_the_cook_comes_as_well_but_nobody_leaves_a_weapon_or_the_drum() {
    let mut sim = empty_back();
    let called = |sim: &mut Sim, kind: BuildingKind| {
        let post = staffed(sim, kind, 0, 0);
        let person = *sim.people.iter().find(|person| person.job == Some(post)).unwrap();
        let answers = [false, true].map(|arms| {
            sim.war.arms = arms;
            sim.armed(&person)
        });
        sim.town.buildings.retain(|building| building.id != post);
        sim.people.iter_mut().for_each(|person| person.job = None);
        answers
    };
    for kind in [BuildingKind::Garden, BuildingKind::Kitchen, BuildingKind::Lodge, BuildingKind::Lift] {
        assert_eq!(called(&mut sim, kind), [false, true], "{kind:?}");
    }
    for kind in [BuildingKind::Drum, BuildingKind::Lookout, BuildingKind::Nest, BuildingKind::Kettle] {
        assert_eq!(called(&mut sim, kind), [false, false], "{kind:?}");
    }
    assert_eq!(called(&mut sim, BuildingKind::Guardhouse), [true, true]);
}

#[test]
fn a_beast_that_is_looked_after_strikes_again_sooner() {
    let pause = |keepers: bool| {
        let mut sim = empty_back();
        if keepers {
            staffed(&mut sim, BuildingKind::Lodge, 0, 0);
        }
        sim.apply(&Command::Stomp).unwrap();
        sim.apply(&Command::Roar).unwrap();
        (sim.hud().war.blows.stomp, sim.hud().war.blows.roar)
    };
    assert_eq!(pause(false), (STOMP_WAIT, ROAR_WAIT));
    let sooner = |ticks: u32| ticks * LODGE_BLOWS.cast_unsigned() / 1_000;
    assert_eq!(pause(true), (sooner(STOMP_WAIT), sooner(ROAR_WAIT)));
}

#[test]
fn warm_mash_fills_the_beast_better() {
    let fed = |cook: bool| {
        let mut sim = empty_back();
        if cook {
            staffed(&mut sim, BuildingKind::Kitchen, 0, 0);
        }
        sim.beast.satiety = 300_000;
        sim.apply(&Command::Feed).unwrap();
        sim.beast.satiety - 300_000
    };
    assert_eq!((fed(false), fed(true)), (FEED_PORTION * FOOD_VALUE, FEED_PORTION * FOOD_VALUE * MASH / 1_000));
}
