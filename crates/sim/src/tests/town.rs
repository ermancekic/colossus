//! Getting around in the town, food, hands and the rope.

use super::*;
use crate::rng::Rng;

/// A town with decks, houses and posts wherever they fit.
fn random_town(seed: u32) -> Sim {
    let mut sim = Sim::new(&NewGame { seed: format!("town {seed}"), beast_name: String::new(), known: vec![] });
    let mut dice = Rng::new([seed, 1], 9);
    for turn in 0..60 {
        // Decks first, so that there is an upper level to build on.
        let kind = if turn < 6 { BuildingKind::Deck } else { BuildingKind::ALL[1 + dice.below(15) as usize] };
        let (col, level) = (dice.below(20) as u8, dice.below(2) as u8);
        if sim.town.fits(kind, col, level, None).is_ok() {
            put(&mut sim, kind, col, level);
        }
    }
    // Some are being improved, decks as well.
    for building in &mut sim.town.buildings {
        if building.next_grade().is_some() && dice.below(3) == 0 {
            building.begin_improving();
        }
    }
    sim
}

#[test]
fn every_way_on_the_back_leads_there() {
    for seed in 0..200 {
        let mut sim = random_town(seed);
        let mut dice = Rng::new([seed, 2], 9);
        let mut person = sim.people[0];
        for _ in 0..12 {
            // Anywhere in some building, up to its very edge.
            let goal = &sim.town.buildings[dice.below(sim.town.buildings.len() as u32) as usize];
            let (x, level) = (goal.left() + dice.range((0, goal.width())), goal.level);
            let from = (person.x, person.level);
            let ticks = (0..700).find(|_| sim.go(&mut person, x, level, WALK));
            assert!(
                ticks.is_some(),
                "seed {seed}: from {from:?} to {:?}, stuck at {} {}",
                (x, level),
                person.x,
                person.h
            );
            assert_eq!((person.x, person.level), (x, level));
        }
        sim.people[0] = person;
    }
}

/// What somebody would see who watches one person: height over the back and place.
fn seen(person: &Resident) -> (i32, i32) {
    let height = match person.place {
        Place::Deck => 1_000,
        Place::Ladder => person.h,
        _ => 0,
    };
    (person.x, height)
}

#[test]
fn nobody_gets_stuck_or_starves_beside_full_stores() {
    for seed in 0..40 {
        let mut sim = random_town(seed);
        newcomers(&mut sim, 12);
        for person in &mut sim.people {
            person.fed = 460_000;
        }
        // Since when somebody who is on the way has not come any further.
        let mut stands: std::collections::BTreeMap<u32, ((i32, i32), u32)> = Default::default();
        for _ in 0..3_500 {
            sim.stores.amounts = [30, 10, 60, 4];
            (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (800_000, FULL, 0);
            sim.route.frost_x = sim.beast.x - 3_000_000;
            (sim.war.raid, sim.war.coming) = (None, None);
            sim.war.plans.clear();
            sim.hounds.pause = u32::MAX;
            sim.step();
            for person in sim.people.iter().filter(|person| person.stands_outside()) {
                let walks = matches!(person.doing, Doing::Walk | Doing::Climb | Doing::Limp | Doing::Run);
                let (at, since) = stands.entry(person.id).or_insert((seen(person), sim.tick));
                let now = seen(person);
                if !walks || (now.0 - at.0).abs() > 3_000 || (now.1 - at.1).abs() > 150 {
                    (*at, *since) = (now, sim.tick);
                }
                assert!(sim.tick - *since < 40, "seed {seed}: {person:?} gets nowhere");
                assert!(person.starving == 0, "seed {seed}: {person:?} starves");
            }
        }
    }
}

// ------------------------------------------------------------------- food

#[test]
fn the_famished_eat_before_they_do_anything_else() {
    for act in [Act::Sleep { at: None, x: 60_000 }, Act::Tend { who: 99, left: 30 }, Act::Stand { left: 500 }] {
        let mut sim = rich_game();
        run(&mut sim, 20);
        let person = &mut sim.people[0];
        (person.fed, person.rest, person.act) = (EAT_FIRST - 1, 100_000, act);
        run(&mut sim, 170);
        assert!(sim.people[0].fed > EAT_FIRST, "{act:?}: {:?}", sim.people[0]);
    }
    // Gatherers who come back hang up the rope and sit down to eat.
    let mut sim = rich_game();
    run(&mut sim, 20);
    let site = only_site(&mut sim, SiteKind::Berries, 200);
    sim.route.sites[0].amount = 60;
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    while !sim.people.iter().any(|person| person.place == Place::Ground) {
        sim.step();
    }
    let hungry = sim.people.iter().position(|person| person.place == Place::Ground).unwrap();
    sim.people[hungry].fed = 150_000;
    while sim.people[hungry].place != Place::Back {
        sim.step();
    }
    run(&mut sim, 150);
    assert!(sim.people[hungry].fed > EAT_FIRST, "{:?}", sim.people[hungry]);
}

#[test]
fn the_badly_wounded_eat_before_they_starve_in_bed() {
    let mut sim = rich_game();
    let home = put(&mut sim, BuildingKind::House, 16, 0);
    run(&mut sim, 20);
    let id = sim.people[0].id;
    let person = &mut sim.people[0];
    (person.x, person.level, person.place, person.home) = (-140_000, 0, Place::Back, Some(home));
    (person.life, person.fed, person.starving) = (DOWN_BELOW / 2, 0, STARVE_TICKS - 160);
    person.act = Act::Down { left: 5 };
    let events = run(&mut sim, 400);
    assert!(!events.iter().any(|event| matches!(event, Event::PersonLost { .. })), "{events:?}");
    let person = sim.person(id).unwrap();
    assert!(person.fed > EAT_FIRST, "{person:?}");
    assert!(matches!(person.act, Act::Recover { .. }), "and then to bed: {person:?}");
}

#[test]
fn the_last_food_is_for_those_who_need_it_most() {
    let mut sim = rich_game();
    sim.stores.amounts[2] = 2 * MEAL;
    for person in &mut sim.people {
        (person.fed, person.rest) = (EAT_BELOW - 1, FULL);
    }
    // One at the end of their strength far away, one wounded.
    (sim.people[4].fed, sim.people[4].x) = (60_000, -140_000);
    sim.people[5].life = 400_000;
    run(&mut sim, 200);
    assert!(sim.people[4].fed > 400_000 && sim.people[5].fed > EAT_BELOW, "{:?}", sim.people);
    assert_eq!(sim.stores.amounts[2], 0);
}

#[test]
fn worries_about_food_say_what_is_true() {
    let alert = |sim: &Sim, code| sim.hud().alerts.into_iter().find(|alert| alert.code == code);
    let mut sim = rich_game();
    let ids: Vec<u32> = sim.people.iter().map(|person| person.id).collect();
    for code in [AlertCode::FoodLow, AlertCode::NoFood, AlertCode::PeopleHungry, AlertCode::Starving] {
        assert_eq!(alert(&sim, code), None);
    }
    // Hungry, but there is food: nothing to be afraid of.
    (sim.people[1].fed, sim.people[3].fed) = (90_000, 40_000);
    let hungry = alert(&sim, AlertCode::PeopleHungry).unwrap();
    assert_eq!((hungry.level, hungry.subject, hungry.people), (1, Some(ids[3]), vec![ids[3], ids[1]]));
    assert_eq!(alert(&sim, AlertCode::Starving), None);
    sim.people[2].fed = 0;
    assert_eq!(alert(&sim, AlertCode::Starving).unwrap().people, [ids[2]]);

    let lasts = sim.hud().stores.food_lasts;
    sim.stores.amounts[2] = 8;
    assert!(sim.hud().stores.food_lasts < lasts / 5);
    assert_eq!((alert(&sim, AlertCode::FoodLow).unwrap().level, alert(&sim, AlertCode::NoFood)), (2, None));
    sim.stores.amounts[2] = 0;
    assert_eq!((alert(&sim, AlertCode::FoodLow), alert(&sim, AlertCode::NoFood).unwrap().level), (None, 3));
}

// ------------------------------------------------------------------ hands

#[test]
fn whoever_has_time_helps_to_build_and_goes_back_in_time() {
    let mut sim = rich_game();
    let house = put(&mut sim, BuildingKind::Guardhouse, 14, 0);
    newcomers(&mut sim, 3);
    run(&mut sim, 30);
    assert_eq!((sim.building(house).unwrap().workers.len(), sim.hud().people.idle), (3, 3));
    // Nobody but gatherers and guards is left.
    for person in sim.people.iter_mut().filter(|person| person.job.is_none()) {
        person.gone = Some(Loss::GaveUp);
    }
    run(&mut sim, 1);
    assert_eq!(sim.hud().people.idle, 0);
    sim.apply(&Command::Build { kind: BuildingKind::House, col: 0, level: 0 }).unwrap();
    run(&mut sim, 60);
    let site = sim.building_ids().last().unwrap();
    let info = sim.building(site).unwrap();
    assert_eq!(info.builders.len(), BUILDERS, "{info:?}");
    assert!(!sim.hud().alerts.iter().any(|alert| alert.code == AlertCode::NoBuilders));
    // A grove comes up: gatherers lay down their tools, and somebody climbs down for it.
    let grove = only_site(&mut sim, SiteKind::Grove, 460);
    sim.apply(&Command::MarkSite { site: grove, on: true }).unwrap();
    let events = run(&mut sim, 500);
    assert!(events.contains(&Event::SiteEmpty { site: grove }), "{events:?}");
}

#[test]
fn a_crew_that_takes_up_its_work_again_does_not_change_places() {
    let mut sim = rich_game();
    let house = put(&mut sim, BuildingKind::House, 14, 0);
    sim.town.get_mut(house).unwrap().hp = 1_000;
    run(&mut sim, 104);
    let crew: Vec<(u32, i32)> =
        sim.people.iter().filter(|person| person.builds() == Some(house)).map(|person| (person.id, person.x)).collect();
    assert_eq!((crew.len(), sim.tick % 5), (BUILDERS, 4));
    // Something calls them away, right before the next ones are sent there. Whoever was
    // the last to come is the first to be asked now.
    sim.people.reverse();
    for person in &mut sim.people {
        person.act = Act::Stand { left: 0 };
    }
    run(&mut sim, 1);
    for (id, stood) in crew {
        let person = sim.person(id).unwrap();
        assert!(matches!(person.act, Act::Build { x, .. } if (x - stood).abs() < 5_000), "{person:?} stood at {stood}");
    }
}

#[test]
fn a_weapon_gets_the_last_pair_of_hands_and_before_other_posts() {
    let mut sim = rich_game();
    run(&mut sim, 11);
    assert_eq!(sim.hud().people.idle, 3);
    let (garden, ballista) = (put(&mut sim, BuildingKind::Garden, 0, 0), put(&mut sim, BuildingKind::Ballista, 14, 0));
    run(&mut sim, 11);
    let workers = |sim: &Sim, id| sim.building(id).unwrap().workers.len();
    assert_eq!((workers(&sim, ballista), workers(&sim, garden), sim.hud().people.idle), (1, 1, 1));
    let nest = put(&mut sim, BuildingKind::Nest, 17, 0);
    run(&mut sim, 11);
    assert_eq!((workers(&sim, nest), workers(&sim, garden), sim.hud().people.idle), (1, 1, 0));
}

#[test]
fn a_building_site_without_hands_says_so_and_where_it_is() {
    let mut sim = rich_game();
    let garden = put(&mut sim, BuildingKind::Garden, 0, 0);
    for person in &mut sim.people {
        person.job = Some(garden);
    }
    sim.apply(&Command::Build { kind: BuildingKind::Tent, col: 14, level: 0 }).unwrap();
    let site = sim.building_ids().last().unwrap();
    let told = |sim: &Sim| {
        let alert = sim.hud().alerts.into_iter().find(|alert| alert.code == AlertCode::NoBuilders);
        alert.map_or(Vec::new(), |alert| alert.buildings)
    };
    run(&mut sim, NOBODY_BUILDS - 5);
    assert!(told(&sim).is_empty());
    run(&mut sim, 10);
    assert_eq!(told(&sim), [site]);
    sim.apply(&Command::SendHands { building: site }).unwrap();
    run(&mut sim, 1);
    assert!(told(&sim).is_empty());
}

#[test]
fn guards_go_back_to_their_post_when_an_attack_is_announced() {
    let mut sim = rich_game();
    let house = put(&mut sim, BuildingKind::Guardhouse, 14, 0);
    newcomers(&mut sim, 3);
    run(&mut sim, 20);
    let guards: Vec<u32> = sim.building(house).unwrap().workers.iter().map(|person| person.id).collect();
    sim.apply(&Command::Build { kind: BuildingKind::Tent, col: 0, level: 0 }).unwrap();
    let site = sim.building_ids().last().unwrap();
    for person in sim.people.iter_mut().filter(|person| guards.contains(&person.id)) {
        person.act = Act::Build { at: site, x: -150_000 };
    }
    run(&mut sim, 10);
    assert!(sim.people.iter().filter(|p| guards.contains(&p.id)).all(|person| person.builds() == Some(site)));
    sim.announce(vec![FoeCount { kind: FoeKind::Reaver, count: 3 }], false);
    run(&mut sim, 10);
    assert!(sim.people.iter().filter(|p| guards.contains(&p.id)).all(|person| person.builds().is_none()));
}

#[test]
fn building_sites_come_before_posts_and_the_freed_stay_free() {
    let mut sim = rich_game();
    let garden = put(&mut sim, BuildingKind::Garden, 0, 0);
    run(&mut sim, 11);
    assert_eq!(sim.building(garden).unwrap().workers.len(), 2);
    sim.apply(&Command::SetWorkers { building: garden, count: 0 }).unwrap();
    sim.stores.amounts = [60, 30, 40, 0];
    sim.apply(&Command::Build { kind: BuildingKind::House, col: 14, level: 0 }).unwrap();
    // Posts stand open all the while, and nobody is sent there.
    let lookout = put(&mut sim, BuildingKind::Lookout, 18, 0);
    put(&mut sim, BuildingKind::Deck, 4, 0);
    let lodge = put(&mut sim, BuildingKind::Lodge, 4, 1);
    let site = sim.town.buildings.iter().find(|building| !building.done()).unwrap().id;
    let crews = |sim: &Sim| [lookout, lodge].map(|id| sim.building(id).unwrap().workers.len());
    // The gatherers have to go to their rope, so all three free hands build.
    let grove = only_site(&mut sim, SiteKind::Grove, 450);
    sim.apply(&Command::MarkSite { site: grove, on: true }).unwrap();
    while sim.building(site).unwrap().progress < 1_000 {
        assert_eq!((sim.hud().people.idle, crews(&sim)), (3, [0, 0]));
        sim.route.sites[0].x = sim.beast.x + 450_000;
        run(&mut sim, 1);
    }
    sim.route.sites[0].marked = false;
    run(&mut sim, 11);
    assert_eq!(crews(&sim), [1, 0], "the two from the garden have just been called off");
    run(&mut sim, KEPT_FREE);
    assert_eq!(crews(&sim), [1, 1]);
}

#[test]
fn whoever_works_at_a_building_that_is_moved_puts_it_up_again() {
    let mut sim = rich_game();
    let kettle = put(&mut sim, BuildingKind::Kettle, 14, 0);
    run(&mut sim, 11);
    let guard = sim.building(kettle).unwrap().workers[0].id;
    // Everybody else is busy.
    for person in sim.people.iter_mut().filter(|person| person.id != guard) {
        person.job.get_or_insert(1);
        person.act = Act::Sleep { at: None, x: 0 };
    }
    let jobs = |sim: &Sim| sim.hud().people.jobs.into_iter().find(|job| job.job == Job::Guard).map(|job| job.filled);
    assert_eq!(jobs(&sim), Some(1));
    sim.apply(&Command::Move { building: kettle, col: 17, level: 0 }).unwrap();
    assert_eq!((sim.building(kettle).unwrap().workers.len(), jobs(&sim)), (0, None));
    run(&mut sim, 200);
    let info = sim.building(kettle).unwrap();
    assert_eq!(info.progress, 1_000, "{info:?}");

    // On a site the player can always take somebody away, also before it is done.
    let site = put(&mut sim, BuildingKind::Lodge, 0, 0);
    sim.people[0].job = Some(site);
    sim.town.get_mut(site).unwrap().work_left = 1_000;
    assert_eq!(sim.apply(&Command::SetWorkers { building: site, count: 0 }), Ok(()));
    assert!(sim.building(site).unwrap().workers.is_empty());
    assert_eq!(sim.apply(&Command::SetWorkers { building: site, count: 0 }), Err(Reject::NoEffect));
}

#[test]
fn a_crew_waits_while_foes_are_close_and_the_place_says_so() {
    let mut sim = rich_game();
    run(&mut sim, 20);
    let site = only_site(&mut sim, SiteKind::Grove, 300);
    sim.route.sites[0].amount = 60;
    sim.call_foes(&[FoeCount { kind: FoeKind::Reaver, count: 1 }], false);
    let x = sim.beast.x - CREW_WAITS + 20_000;
    sim.war.foes[0].x = x;
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    for _ in 0..40 {
        sim.war.foes[0].x = sim.beast.x - CREW_WAITS + 20_000;
        sim.step();
        assert!(sim.people.iter().all(Resident::on_back));
        assert_eq!(sim.site(site).unwrap().hindrance, Some(Hindrance::Danger));
    }
    sim.war.foes.clear();
    run(&mut sim, 60);
    assert!(sim.people.iter().any(|person| !person.on_back()), "then they go");
}

#[test]
fn a_place_tells_what_keeps_each_of_the_gatherers() {
    let mut sim = rich_game();
    run(&mut sim, 20);
    let site = only_site(&mut sim, SiteKind::Grove, 200);
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    let lift = sim.town.usable(BuildingKind::Lift).next().unwrap().id;
    let crew: Vec<usize> = (0..sim.people.len()).filter(|index| sim.people[*index].job == Some(lift)).collect();
    assert_eq!(crew.len(), 3);
    assert_eq!(sim.site(site).unwrap().absent.len(), 0, "they are free, and nobody has to be excused");
    sim.people[crew[0]].act = Act::Sleep { at: None, x: 0 };
    sim.people[crew[1]].act = Act::Haul { to: 1 };
    sim.people[crew[1]].carry = Some((Good::Wood, 5));
    sim.people[crew[2]].life = LIMPS_BELOW - 1;
    let info = sim.site(site).unwrap();
    assert_eq!((info.hands, info.hindrance), (0, Some(Hindrance::NoHands)));
    let told: Vec<(u32, Absence)> = info.absent.iter().map(|absent| (absent.person.id, absent.why)).collect();
    let why = [Absence::Sleeps, Absence::Brings, Absence::Hurt];
    assert_eq!(told, crew.iter().map(|index| sim.people[*index].id).zip(why).collect::<Vec<_>>());
}

#[test]
fn the_last_room_in_the_stores_is_not_for_what_there_is_plenty_of() {
    let mut sim = rich_game();
    run(&mut sim, 11);
    let capacity = sim.town.capacity();
    let site = only_site(&mut sim, SiteKind::Berries, 300);
    let told = |sim: &Sim| sim.site(site).unwrap().hindrance;
    sim.stores.amounts = [14, 0, capacity * 86 / 100 - 14, 0];
    assert_eq!(told(&sim), Some(Hindrance::Plenty));
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    run(&mut sim, 60);
    assert!(sim.people.iter().all(Resident::on_back));
    sim.route.sites[0].kind = SiteKind::Grove;
    assert_eq!(told(&sim), None);
    assert!((0..90).any(|_| {
        run(&mut sim, 1);
        sim.people.iter().any(|person| !person.on_back())
    }));
}

#[test]
fn hands_can_be_called_to_a_building_site() {
    let mut sim = rich_game();
    let garden = put(&mut sim, BuildingKind::Garden, 0, 0);
    let kitchen = put(&mut sim, BuildingKind::Kitchen, 17, 0);
    newcomers(&mut sim, 1);
    run(&mut sim, 21);
    let crews = |sim: &Sim| [garden, kitchen].map(|id| sim.building(id).unwrap().workers.len());
    assert_eq!(crews(&sim), [2, 1]);
    assert_eq!(sim.apply(&Command::SendHands { building: garden }), Err(Reject::NoEffect), "it stands already");
    sim.stores.amounts = [60, 30, 40, 0];
    sim.apply(&Command::Build { kind: BuildingKind::House, col: 14, level: 0 }).unwrap();
    let site = sim.building_ids().last().unwrap();
    assert!(sim.building(site).unwrap().wants_hands);
    sim.apply(&Command::SendHands { building: site }).unwrap();
    assert_eq!(crews(&sim), [1, 1], "one of two gardeners rather than the only cook");
    assert_eq!(sim.building(site).unwrap().builders.len(), 1);
    run(&mut sim, 6);
    let info = sim.building(site).unwrap();
    assert_eq!((info.builders.len(), info.wants_hands), (BUILDERS, false), "{info:?}");
    assert_eq!(sim.apply(&Command::SendHands { building: site }), Err(Reject::NoEffect));
}

#[test]
fn a_lookout_gets_its_scout_before_the_second_crew() {
    let mut sim = rich_game();
    let lift = put(&mut sim, BuildingKind::Lift, 13, 0);
    let lookout = put(&mut sim, BuildingKind::Lookout, 16, 0);
    newcomers(&mut sim, 1);
    run(&mut sim, 11);
    let workers = |id| sim.building(id).unwrap().workers.len();
    assert_eq!((workers(lookout), workers(lift)), (1, 2));
}

#[test]
fn a_crew_waits_at_the_rope_while_the_beast_stands_still_before_a_site() {
    let mut sim = rich_game();
    let site = only_site(&mut sim, SiteKind::Berries, 500);
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    let rope = sim.town.ropes().next().unwrap().1;
    while !sim.people.iter().any(|person| matches!(person.act, Act::ToLift { .. })) {
        run(&mut sim, 1);
    }
    // It stops to graze just before anybody could climb down.
    sim.route.sites[0].x = sim.beast.x + rope + REACH_AHEAD + 1_000;
    (sim.beast.satiety, sim.beast.speed) = (GRAZE_BELOW - 1, 0);
    run(&mut sim, 60);
    assert_eq!((sim.beast.motion, sim.beast.speed), (BeastMotion::Grazing, 0));
    let waiting = |sim: &Sim| sim.people.iter().filter(|p| matches!(p.act, Act::ToLift { .. })).count();
    assert!((0..40).all(|_| {
        run(&mut sim, 1);
        waiting(&sim) > 0
    }));
    let events = run(&mut sim, 600);
    assert!(events.contains(&Event::SiteEmpty { site }), "{events:?}");
}

// --------------------------------------------------------------- the rope

#[test]
fn the_last_rope_outlasts_every_shake_but_not_a_fire() {
    let mut sim = rich_game();
    let lift = sim.town.ropes().next().unwrap().0;
    let second = put(&mut sim, BuildingKind::Lift, 18, 0);
    sim.town.get_mut(second).unwrap().hp = 1;
    for _ in 0..12 {
        (sim.beast.mood, sim.beast.anger) = (0, FULL);
        run(&mut sim, BRISTLE_TICKS + SHAKE_TICKS + 5);
        assert!(sim.town.rope(lift).is_some(), "{:?}", sim.town.get(lift));
    }
    assert!(sim.town.get(second).is_none(), "only the last one is tied down");
    assert!(!sim.hud().alerts.iter().any(|alert| alert.code == AlertCode::NoLift));

    sim.throw_building(lift);
    sim.stores.amounts = [9, 0, 20, 0];
    for building in &mut sim.town.buildings {
        building.hp = 500_000;
    }
    let alert = sim.hud().alerts.into_iter().find(|alert| alert.code == AlertCode::NoLift).unwrap();
    assert_eq!((alert.level, alert.missing), (3, [9, 0, 0, 0]));
    run(&mut sim, 300);
    assert_eq!(sim.stores.amounts[0], 9, "repairs leave the wood for a new one");
    sim.stores.amounts[0] = 21;
    run(&mut sim, 300);
    assert_eq!(sim.stores.amounts[0], 18);
    let col = (0..19).find(|col| sim.town.fits(BuildingKind::Lift, *col, 0, None).is_ok()).unwrap();
    sim.apply(&Command::Build { kind: BuildingKind::Lift, col, level: 0 }).unwrap();
    run(&mut sim, 250);
    assert!(sim.town.ropes().next().is_some());
}

#[test]
fn a_rope_that_holds_nobody_is_tied_together_even_without_wood() {
    let mut sim = rich_game();
    let lift = sim.town.ropes().next().unwrap().0;
    sim.stores.amounts = [0, 0, 60, 0];
    for _ in 0..30 {
        sim.batter(lift, 400);
    }
    assert!(sim.town.ropes().next().is_none(), "they have broken it");
    assert!(sim.town.get(lift).is_some_and(Building::broken), "but it is still there");
    for person in &mut sim.people {
        (person.fed, person.rest, person.job) = (FULL, FULL, None);
    }
    run(&mut sim, 400);
    assert!(sim.town.rope(lift).is_some());
    // For everything else it takes wood.
    let hp = sim.town.get(lift).unwrap().hp;
    run(&mut sim, 200);
    assert_eq!(sim.town.get(lift).unwrap().hp, hp);
}

#[test]
fn nobody_climbs_down_into_the_frost_and_whoever_is_there_runs_home() {
    let near = |lead: u32| {
        let mut sim = rich_game();
        newcomers(&mut sim, 4);
        sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
        let site = only_site(&mut sim, SiteKind::Rock, 120);
        // Until everybody has found their work.
        run(&mut sim, 40);
        sim.apply(&Command::MarkSite { site, on: true }).unwrap();
        sim.route.frost_x = sim.beast.x + TAIL - sim.route.frost_speed() * lead.cast_signed();
        sim
    };
    let mut sim = near(FROST_KEEPS / 2);
    for _ in 0..FROST_KEEPS {
        run(&mut sim, 1);
        assert_eq!(sim.hindrance(&sim.route.sites[0]), Some(Hindrance::Frost));
        assert!(sim.people.iter().all(|person| person.on_back()));
    }
    // Those who are down already do not finish their work first.
    let mut sim = near(FROST_KEEPS + 260);
    let mut below = 0;
    while !sim.freezes_below() {
        run(&mut sim, 1);
        below = below.max(sim.people.iter().filter(|person| person.place == Place::Ground).count());
    }
    assert!(below > 0);
    let events = run(&mut sim, 60);
    assert!(sim.people.iter().all(|person| person.place != Place::Ground), "{events:?}");
    assert!(!events.iter().any(|event| matches!(event, Event::PersonLost { .. })));
}

// -------------------------------------------------------------- the beast

#[test]
fn wishes_come_seldom_and_never_at_a_bad_time() {
    let mut wanted = Vec::new();
    for seed in 0..4 {
        let mut sim = rich_game();
        sim.rng = Rng::new([seed, 0], 0);
        // However short the legs are, the goal is not reached meanwhile.
        sim.route.legs += LEGS;
        let mut wishes = Vec::new();
        for _ in 0..14_000 {
            (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (700_000, 700_000, 0);
            sim.stores.amounts[2] = 60;
            sim.route.frost_x = sim.beast.x - 3_000_000;
            sim.war.plans.clear();
            sim.hounds.pause = u32::MAX;
            sim.tales.wayside = None;
            sim.lands.ruins.stir = 0;
            for event in run(&mut sim, 1) {
                if let Event::WishMade { wish } = event {
                    wishes.push((sim.tick, wish));
                    assert_eq!(sim.apply(&granting(wish)), Ok(()), "a wish that cannot be granted");
                }
                if let Event::WishGranted { wish: Wish::Rest | Wish::Stroll } = event {
                    sim.apply(&Command::SetPace { pace: Pace::Steady }).unwrap();
                }
            }
        }
        assert!((9..=14).contains(&wishes.len()), "{wishes:?}");
        assert!(wishes.windows(2).all(|pair| pair[0].1 != pair[1].1), "{wishes:?}");
        wanted.extend(wishes.into_iter().map(|(_, wish)| wish));
    }
    for wish in Wish::ALL {
        assert!(wanted.contains(wish), "it never wants {wish:?}: {wanted:?}");
    }

    // Danger ends a wish, and nobody bears a grudge.
    let mut sim = rich_game();
    sim.beast.wish_pause = 1;
    run(&mut sim, 1);
    assert!(sim.beast.wish.is_some());
    sim.announce(vec![FoeCount { kind: FoeKind::Reaver, count: 3 }], false);
    let events = run(&mut sim, 5);
    assert!(sim.beast.wish.is_none() && sim.beast.memory == 0, "{events:?}");
    sim.beast.wish_pause = 1;
    run(&mut sim, 100);
    assert!(sim.beast.wish.is_none(), "nor does it make a new one");
    // Without food it does not ask for any, nor for a rest or a slow walk with the
    // frost at its heels, nor for the horn while somebody is down there.
    let mut sim = rich_game();
    sim.stores.amounts[2] = 5;
    (sim.beast.satiety, sim.beast.stamina, sim.beast.since_pet) = (300_000, 300_000, 0);
    sim.route.frost_x = sim.beast.x + TAIL - 1_000_000;
    sim.people[0].place = Place::Ground;
    assert_eq!(sim.think_of_wish(), None);
}

#[test]
fn a_scratch_counts_when_it_is_needed_not_by_habit() {
    let mut sim = rich_game();
    let wait = |sim: &Sim| sim.hud().beast.pet_wait;
    assert_eq!(wait(&sim), 0);
    sim.apply(&Command::Pet).unwrap();
    assert_eq!(wait(&sim), PET_SELDOM);
    assert_eq!(sim.apply(&Command::Pet), Err(Reject::NotYet { ticks: PET_SELDOM }));
    run(&mut sim, PET_WAIT);
    assert!(wait(&sim) > 0);
    for needs in [
        |sim: &mut Sim| sim.beast.anger = PET_NEEDED,
        |sim: &mut Sim| sim.beast.mood = ANGER_BELOW - 1,
        |sim: &mut Sim| sim.beast.motion = BeastMotion::Exhausted,
        |sim: &mut Sim| sim.beast.wish = Some(OpenWish::new(Wish::Scratch)),
    ] {
        let mut sim = sim.clone();
        needs(&mut sim);
        assert_eq!(sim.apply(&Command::Pet), Ok(()));
    }
}

#[test]
fn the_beast_minds_a_load_from_where_it_is_called_too_much() {
    let mut sim = rich_game();
    let minds = |sim: &Sim| sim.mood_causes()[MoodCause::Load.index()] < 0;
    let warned = |sim: &Sim| sim.hud().alerts.iter().any(|alert| alert.code == AlertCode::Overloaded);
    for load in [900, 1_000, 1_001, 1_100] {
        let missing = sim.comfort() * load / 1_000 - sim.balance().weight;
        sim.stores.amounts[2] += missing + 1;
        sim.feel_weight();
        assert_eq!((minds(&sim), warned(&sim)), (sim.beast.load > 1_001, sim.beast.load > 1_000), "{}", sim.beast.load);
    }
}

#[test]
fn nobody_grazes_under_axes() {
    let mut sim = rich_game();
    sim.beast.satiety = GRAZE_BELOW - 1;
    run(&mut sim, 1);
    assert_eq!(sim.beast.motion, BeastMotion::Grazing);
    sim.call_foes(&[FoeCount { kind: FoeKind::Reaver, count: 3 }], false);
    run(&mut sim, 2);
    assert_eq!(sim.beast.motion, BeastMotion::Walking, "it breaks off");
    run(&mut sim, 40);
    assert_eq!(sim.beast.motion, BeastMotion::Walking);
}

#[test]
fn food_a_scratch_and_a_light_load_bring_it_to_its_feet() {
    let lies = |weight: i32, helped: bool| {
        let mut sim = rich_game();
        for person in &mut sim.people {
            person.fed = FULL;
        }
        sim.stores.amounts = [0, 0, 100, 0];
        // Stones that nobody needs.
        sim.stores.amounts[1] = weight / GOODS_WEIGHT[1];
        put(&mut sim, BuildingKind::Store, 16, 0);
        sim.beast.stamina = 0;
        run(&mut sim, 60);
        let start = sim.tick;
        assert_eq!(sim.beast.motion, BeastMotion::Exhausted);
        assert_eq!(sim.hud().beast.helps.contains(&Help::Lighten), weight > 0);
        while sim.beast.motion == BeastMotion::Exhausted {
            let hud = sim.hud();
            assert!(hud.alerts.iter().any(|alert| alert.code == AlertCode::BeastTired && alert.level == 3));
            if helped {
                for (help, command) in [(Help::Feed, Command::Feed), (Help::Scratch, Command::Pet)] {
                    let offered = sim.hud().beast.helps.contains(&help);
                    assert_eq!(sim.apply(&command).is_ok(), offered, "{help:?}");
                }
            }
            sim.step();
        }
        assert!(sim.hud().beast.helps.is_empty());
        sim.tick - start
    };
    let (alone, light, helped) = (lies(1_000, false), lies(0, false), lies(0, true));
    assert!(alone > 300 && light < alone * 4 / 5 && helped < alone / 2, "{alone}, {light}, {helped}");
}

#[test]
fn people_who_walk_about_do_not_tilt_the_beast_at_once() {
    let mut sim = rich_game();
    newcomers(&mut sim, 12);
    run(&mut sim, 1_500);
    let before = sim.hud().load.lean;
    for person in sim.people.iter_mut().filter(|person| person.place == Place::Back) {
        (person.x, person.act) = (140_000, Act::Stand { left: 900 });
    }
    run(&mut sim, 20);
    let soon = sim.hud().load.lean;
    run(&mut sim, 800);
    let later = sim.hud().load.lean;
    assert!((soon - before).abs() < 12 && later > before + 40, "{before}, {soon}, {later}");
}

#[test]
fn a_weak_beast_carries_a_little_less_and_says_so() {
    let mut sim = rich_game();
    sim.beast.health = FULL;
    let (usual, load) = (sim.comfort(), sim.hud().load);
    assert_eq!((load.comfort, load.weakness), (usual, 0));
    sim.beast.health = 1_000;
    let load = sim.hud().load;
    assert!(load.comfort * 5 >= usual * 4 && (195..=200).contains(&load.weakness), "{load:?}");
}

// ----------------------------------------------------------------- the end

#[test]
fn a_lost_journey_says_why_and_is_worth_something() {
    let dies = |spoil: fn(&mut Sim)| {
        let mut sim = rich_game();
        sim.beast.health = 60_000;
        sim.route.index = 3;
        sim.record.wishes_granted = 2;
        for _ in 0..4_000 {
            spoil(&mut sim);
            sim.step();
            if let Some(end) = sim.outcome() {
                return end.clone();
            }
        }
        panic!("it lives");
    };
    let hungry = dies(|sim| (sim.beast.satiety, sim.beast.stamina) = (0, FULL));
    assert_eq!((hungry.kind, hungry.cause), (OutcomeKind::BeastDied, Some(Downfall::Hunger)));
    assert_eq!(dies(|sim| (sim.beast.satiety, sim.beast.stamina) = (FULL, 0)).cause, Some(Downfall::Exhaustion));
    assert_eq!(dies(|sim| sim.route.frost_x = sim.beast.x + TAIL).cause, Some(Downfall::Frost));
    assert_eq!(dies(|sim| sim.pain(20_000, Downfall::Foes)).cause, Some(Downfall::Foes));
    assert_eq!(dies(|sim| sim.pain(20_000, Downfall::Hounds)).cause, Some(Downfall::Hounds));
    assert_eq!(dies(|sim| sim.hurt_beast(20_000, Downfall::Wounds)).cause, Some(Downfall::Wounds));

    // Axes from two minutes ago are not what kills it now.
    let mut sim = rich_game();
    sim.pain(300_000, Downfall::Foes);
    run(&mut sim, 1_200);
    sim.beast.health = 60_000;
    while sim.outcome().is_none() {
        (sim.beast.satiety, sim.beast.anger) = (FULL, 0);
        sim.pain(1_000, Downfall::Hounds);
        run(&mut sim, 1);
    }
    assert_eq!(sim.outcome().unwrap().cause, Some(Downfall::Hounds));

    let points =
        |merit| hungry.tally.iter().find(|entry| entry.merit == merit).map(|entry| (entry.count, entry.points));
    assert_eq!(points(Merit::Stretches), Some((3, 3 * SCORE_STRETCH)));
    assert_eq!(points(Merit::Wishes), Some((2, 2 * SCORE_WISH)));
    assert_eq!(points(Merit::Beast), None, "what has not arrived does not count");
    assert_eq!(hungry.score, hungry.tally.iter().map(|entry| entry.points).sum::<i32>());
    assert_eq!(hungry.leaves, 0);

    let mut sim = rich_game();
    sim.people.clear();
    sim.step();
    assert_eq!(sim.outcome().unwrap().cause, Some(Downfall::NobodyLeft));
}

#[test]
fn points_add_up_when_the_journey_goes_on() {
    let mut sim = rich_game();
    (sim.record.raids, sim.record.wyrms, sim.record.decided) = (4, 1, 3);
    sim.finish(OutcomeKind::Arrived);
    let first = sim.outcome().unwrap().clone();
    assert_eq!(first.cause, None);
    sim.apply(&Command::TravelOn).unwrap();
    sim.record.decided += 1;
    sim.finish(OutcomeKind::Abandoned);
    let second = sim.outcome().unwrap().clone();
    let of = |merit| second.tally.iter().find(|entry| entry.merit == merit).map(|entry| (entry.count, entry.points));
    assert_eq!(of(Merit::Earlier), Some((1, first.score)));
    assert_eq!(of(Merit::Encounters), Some((1, SCORE_TALE)), "only what is new");
    assert_eq!((of(Merit::Raids), of(Merit::Wyrm)), (None, None));
    assert!(second.score > first.score);
}

// --------------------------------------------------------------- the frost

#[test]
fn the_lead_of_the_frost_is_one_calm_number() {
    let mut sim = rich_game();
    let mut before = sim.hud().frost.lead;
    assert!((1_550..1_800).contains(&before), "{before}");
    // Behind the next border there may be a land it goes around.
    sim.route.leg.length = 90_000_000;
    for _ in 0..3_000 {
        (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
        sim.step();
        let frost = sim.hud().frost;
        assert!(frost.lead.abs_diff(before) <= 3, "from {before} to {}", frost.lead);
        before = frost.lead;
    }
    assert_eq!(sim.hud().frost.trend, -1, "at the steady pace it falls back");
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    run(&mut sim, 200);
    assert_eq!(sim.hud().frost.trend, 1);
    // The warning and the first flakes come with 45 seconds left, then it bites.
    sim.route.frost_x = sim.beast.x + TAIL - 460 * sim.route.frost_speed();
    let near = |sim: &Sim| sim.hud().alerts.iter().any(|alert| alert.code == AlertCode::FrostNear);
    run(&mut sim, 5);
    assert!(!near(&sim) && sim.hud().frost.winter == 0);
    assert!(run(&mut sim, 10).contains(&Event::FrostNear));
    let frost = sim.hud().frost;
    assert!(near(&sim) && frost.winter > 0 && sim.cold() == 0 && frost.lead <= 450, "{frost:?}");
    run(&mut sim, 150);
    assert!(sim.cold() > 0 && sim.cold() < sim.hud().frost.winter);
}

// --------------------------------------------------------------- the road

#[test]
fn two_ways_always_differ_in_something_anybody_can_see() {
    let mut signs = 0;
    let mut numbers = std::collections::BTreeSet::new();
    // Three legs in a row are three lands, as soon as there are enough of them.
    let shunned = (Biome::ALL.len() - 2).min(2);
    for seed in 0..150 {
        let mut sim = Sim::new(&NewGame { seed: format!("fork {seed}"), beast_name: String::new(), known: vec![] });
        let mut walked = Vec::new();
        for leg in 0..LEGS - 1 {
            walked.insert(0, sim.route.leg.biome);
            sim.beast.x = sim.route.leg.end() - 1_000_000;
            let fork = sim.hud().route.fork.unwrap();
            let [one, other] = &fork.options[..] else { panic!("two ways") };
            assert!(one.yields.is_none() && !one.known.is_empty(), "{one:?}");
            assert_eq!([one, other].map(|way| way.grass), [one, other].map(|way| way.biome.spec().grass));
            assert_ne!(one.biome, other.biome, "never the same land twice");
            let seen = |way: &ForkOption| walked.iter().take(shunned).any(|land| *land == way.biome);
            assert!(!seen(one) && !seen(other), "{walked:?}, and now {:?} or {:?}", one.biome, other.biome);
            assert!(one.signs.iter().all(|sign| !other.signs.contains(sign)), "a hint for both ways is none");
            signs += u32::from(one.signs != other.signs);
            numbers.extend([one, other].map(|way| (way.ticks / 10, way.steep / 10)));
            sim.apply(&Command::ChooseRoute { option: (seed % 2) as u8 }).unwrap();
            sim.beast.x = sim.route.leg.end() - 1_000;
            run(&mut sim, 2);
            assert_eq!(sim.route.index, leg + 1);
        }
    }
    assert!(signs > 500, "{signs} of 1050 have different signs");
    assert!(numbers.len() > 500, "only {} different ways", numbers.len());
}

/// What a traveller may like about a land, more is better.
fn merits(land: Biome) -> Vec<i32> {
    let land = land.spec();
    let middle = |(least, most): (i32, i32)| least + most;
    let mut merits =
        vec![-middle(land.length), -middle(land.steep), -middle(land.gap), land.grass, land.travellers, land.delay];
    merits.extend(land.richness.map(middle));
    merits
}

#[test]
fn every_land_is_good_for_something() {
    for land in Biome::ALL {
        for other in Biome::ALL.iter().filter(|other| *other != land) {
            let better = merits(*land).into_iter().zip(merits(*other)).any(|(one, other)| one > other);
            assert!(better, "nobody would go through {land:?} instead of {other:?}");
        }
        let spec = land.spec();
        assert!(!spec.known().is_empty(), "{land:?} is known for nothing");
        for good in Good::ALL {
            assert_eq!(spec.sites[good.index()].spec().good, Some(*good), "{land:?}");
        }
    }
    // Two others at the first fork, or it would have to offer the first land again.
    let early = Biome::ALL.iter().filter(|land| **land != FIRST_LAND && land.spec().early).count();
    assert!(early >= (Biome::ALL.len() - 1).min(2));
}

#[test]
fn the_time_of_a_way_is_the_time_it_takes() {
    for (biome, steep) in Biome::ALL.iter().flat_map(|land| [land.spec().steep.0, 450].map(|steep| (land, steep))) {
        let mut sim = rich_game();
        (sim.route.leg.biome, sim.route.leg.steep) = (*biome, steep);
        run(&mut sim, 60);
        let (start, ticks) = (sim.beast.x, sim.route.leg.ticks());
        for _ in 0..200 {
            (sim.beast.satiety, sim.beast.stamina, sim.beast.health) = (FULL, FULL, FULL);
            sim.step();
        }
        let whole = sim.route.leg.length / ((sim.beast.x - start) / 200);
        assert!((whole - ticks.cast_signed()).abs() < ticks.cast_signed() / 50, "{whole} instead of {ticks}");
    }
}

#[test]
fn journeys_begin_differently_but_none_begins_hard() {
    let mut seen = std::collections::BTreeSet::new();
    for seed in 0..60 {
        let sim = Sim::new(&NewGame { seed: format!("start {seed}"), beast_name: String::new(), known: vec![] });
        let [wood, _, food, _] = sim.stores.amounts;
        assert!(wood >= 36 && food >= 50 && wood + food >= 100, "{:?}", sim.stores.amounts);
        let first: Vec<SiteKind> = sim.route.sites.iter().take(4).map(|site| site.kind).collect();
        for kind in [SiteKind::Berries, SiteKind::Grove, SiteKind::Travellers] {
            assert!(first.contains(&kind), "{first:?}");
        }
        assert!(matches!(first[0], SiteKind::Berries | SiteKind::Grove));
        seen.insert((first, sim.route.leg.length / 100_000));
    }
    assert!(seen.len() > 20, "only {} beginnings", seen.len());
}

#[test]
fn there_is_wood_all_along_the_first_two_legs() {
    let mut widest = 0;
    for seed in 0..60 {
        let mut sim = Sim::new(&NewGame { seed: format!("wood {seed}"), beast_name: String::new(), known: vec![] });
        sim.route.choice = Some((seed % 2) as u8);
        sim.beast.x = sim.route.leg.end() - FORK_LOCK;
        assert!(sim.route.options.iter().all(|leg| leg.yields[Good::Wood.index()] > 0));
        let wood = |sim: &Sim, from: i32| {
            let sites =
                sim.route.sites.iter().filter(|site| site.kind.spec().good == Some(Good::Wood) && site.x > from);
            sites.map(|site| site.x).collect::<Vec<i32>>()
        };
        let mut groves = wood(&sim, 0);
        run(&mut sim, 1);
        let next = sim.route.next.unwrap();
        groves.extend(wood(&sim, next.start));
        groves.extend([0, next.end()]);
        groves.sort_unstable();
        widest = groves.windows(2).map(|pair| pair[1] - pair[0]).max().unwrap().max(widest);
    }
    assert!(widest <= WOOD_WITHIN * 1_000, "{widest}");
}

#[test]
fn free_hands_go_for_wood_when_it_runs_short_and_the_gatherers_are_kept() {
    let mut sim = rich_game();
    run(&mut sim, 20);
    let site = only_site(&mut sim, SiteKind::Grove, 200);
    sim.route.sites[0].amount = 40;
    let berries =
        Site { id: 99, kind: SiteKind::Berries, marked: true, x: sim.beast.x + 150_000, ..sim.route.sites[0].clone() };
    sim.route.sites.insert(0, berries);
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    let lift = sim.town.usable(BuildingKind::Lift).next().unwrap().id;
    let went = |sim: &Sim, site: u32| sim.crew(site).map(|person| person.job).collect::<Vec<_>>();
    let mut awake = sim.clone();
    for person in &mut sim.people {
        let gathers = person.job == Some(lift);
        (person.x, person.act) = (0, if gathers { Act::Sleep { at: None, x: 0 } } else { Act::Stand { left: 9 } });
    }
    let mut poor = sim.clone();
    poor.stores.amounts[0] = WOOD_IS_SHORT - 1;
    assert_eq!((sim.site(site).unwrap().hands, poor.site(site).unwrap().hands), (0, 3));
    for sim in [&mut sim, &mut poor, &mut awake] {
        run(sim, 5);
    }
    assert!(went(&sim, site).is_empty(), "there is enough for now");
    assert_eq!(went(&poor, site), [None; 3], "not more than the lift has places");
    assert!(went(&poor, 99).is_empty(), "first what is missing");
    assert_eq!(went(&awake, site).len() + went(&awake, 99).len(), 3);
}

#[test]
fn a_site_comes_within_reach_once_and_is_then_over() {
    for pace in [Pace::Slow, Pace::Steady, Pace::Fast] {
        let mut sim = rich_game();
        sim.beast.pace = pace;
        run(&mut sim, 60);
        let site = only_site(&mut sim, SiteKind::Berries, 640);
        let mut told: Vec<Chance> = Vec::new();
        for _ in 0..900 {
            (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
            let Some(info) = sim.site(site) else { break };
            assert_eq!(info.comes_in.is_some(), info.chance == Chance::Coming, "{pace:?}");
            assert_eq!(info.leaves_in.is_some(), info.chance == Chance::Now, "{pace:?}");
            if told.last() != Some(&info.chance) {
                told.push(info.chance);
            }
            sim.step();
        }
        let expected: &[Chance] = match pace {
            // Nobody catches up with a beast in a hurry.
            Pace::Fast => &[Chance::Coming, Chance::Late, Chance::Gone],
            _ => &[Chance::Coming, Chance::Now, Chance::Late, Chance::Gone],
        };
        assert_eq!(told, expected, "{pace:?}");
    }
}

#[test]
fn a_crew_goes_wherever_the_place_says_it_can() {
    let mut sim = rich_game();
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    run(&mut sim, 60);
    let (_, rope) = sim.town.ropes().next().unwrap();
    // From the muzzle to a spot behind the tail, as far as any rope reaches.
    for ahead in (-900..900).step_by(20) {
        let mut sim = sim.clone();
        let site = only_site(&mut sim, SiteKind::Berries, ahead);
        sim.route.sites[0].amount = 40;
        sim.route.sites[0].marked = true;
        let promised = sim.site(site).unwrap().chance == Chance::Now;
        run(&mut sim, 60);
        let went = sim.crew(site).count() == 3;
        assert_eq!(went, promised, "{ahead} units ahead, the rope at {rope}");
        assert!(!promised || sim.site(site).unwrap().hindrance.is_none());
    }
}

#[test]
fn nobody_is_too_fast_while_it_lies_on_the_ground() {
    let mut sim = rich_game();
    sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
    run(&mut sim, 60);
    let site = only_site(&mut sim, SiteKind::Grove, 300);
    sim.route.sites[0].amount = 60;
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    assert_eq!(sim.site(site).unwrap().hindrance, Some(Hindrance::TooFast));
    (sim.beast.motion, sim.beast.motion_age, sim.beast.stamina) = (BeastMotion::Exhausted, 0, 0);
    let info = sim.site(site).unwrap();
    assert_eq!((info.chance, info.hindrance), (Chance::Now, None));
    run(&mut sim, 120);
    assert_eq!(sim.people.iter().filter(|person| !person.on_back()).count(), 3, "they go");
    while sim.stands_for() > GOES_ON {
        run(&mut sim, 1);
    }
    assert_eq!(sim.beast.motion, BeastMotion::Exhausted);
    assert_eq!(sim.site(site).unwrap().hindrance, Some(Hindrance::TooFast), "it is about to get up");
    run(&mut sim, 600);
    assert_eq!(sim.record.people_lost, 0);
}

#[test]
fn the_time_to_the_goal_does_not_hang_on_the_pace_of_the_moment() {
    let mut sim = rich_game();
    let told = |sim: &Sim| (sim.hud().route.journey_left, sim.hud().route.journey_ticks);
    let (left, ticks) = told(&sim);
    assert_eq!(ticks, (left * 1_000 / PACE_SPEED[Pace::Steady.index()]).cast_unsigned());
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    run(&mut sim, 60);
    let standing = told(&sim);
    run(&mut sim, 20);
    assert_eq!(told(&sim), standing);
}

#[test]
fn nobody_is_left_over_at_a_post_that_an_older_save_still_had() {
    let fixtures = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../tests/fixtures");
    let files =
        [fixtures.clone(), fixtures.join("old")].into_iter().flat_map(|folder| std::fs::read_dir(folder).unwrap());
    let mut closed = 0;
    for path in files.map(|file| file.unwrap().path()).filter(|path| path.to_string_lossy().ends_with(".colossus.json"))
    {
        let text = std::fs::read_to_string(&path).unwrap();
        let sim = Sim::load(&text).unwrap();
        let raw: serde_json::Value = serde_json::from_str(&text).unwrap();
        for (building, before) in sim.town.buildings.iter().zip(raw["state"]["town"]["buildings"].as_array().unwrap()) {
            let slots = building.spec().slots;
            assert!(building.wanted <= slots, "{path:?}: {:?} wants {}", building.kind, building.wanted);
            assert!(sim.workers(building.id) <= usize::from(slots), "{path:?}: {:?}", building.kind);
            closed += usize::from(before["wanted"].as_u64().unwrap() > u64::from(slots));
        }
    }
    assert!(closed > 0, "one of them is from a time with more posts");
}
