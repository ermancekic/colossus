//! One test per rule that players rely on.

mod bonds;
mod desert;
mod fever;
mod fungal;
mod guide;
mod night;
mod ruins;
mod sea;
mod sky;
mod town;
mod upgrades;
mod war;
mod weather;

use crate::Sim;
use crate::api::*;
use crate::beast::OpenWish;
use crate::foes::Foe;
use crate::hounds::Hounds;
use crate::people::{Act, Resident};
use crate::route::Site;
use crate::town::Building;
use crate::tuning::*;

fn game() -> Sim {
    Sim::new(&NewGame { seed: "rules".into(), beast_name: "Shaggs".into(), known: vec![] })
}

/// A game without needs in the way: full stores and a strong beast.
fn rich_game() -> Sim {
    let mut sim = game();
    sim.stores.amounts = [40, 30, 50, 10];
    sim.beast.satiety = FULL;
    sim.beast.stamina = FULL;
    sim
}

fn run(sim: &mut Sim, ticks: u32) -> Vec<Event> {
    for _ in 0..ticks {
        sim.step();
    }
    sim.take_events()
}

/// Puts up a finished building for free.
fn put(sim: &mut Sim, kind: BuildingKind, col: u8, level: u8) -> u32 {
    sim.town.fits(kind, col, level, None).unwrap();
    let id = sim.town.place(kind, col, level);
    sim.town.get_mut(id).unwrap().work_left = 0;
    id
}

fn newcomers(sim: &mut Sim, count: u32) {
    for _ in 0..count {
        let (id, name, look) = sim.new_person();
        sim.people.push(Resident::new(id, name, look, 0));
    }
}

/// The only site by the road, `ahead` units before the beast's centre.
fn only_site(sim: &mut Sim, kind: SiteKind, ahead: i32) -> u32 {
    let template = sim.route.sites[0].clone();
    sim.guests.clear();
    let site = Site { kind, x: sim.beast.x + ahead * 1_000, amount: 3, max: 3, marked: false, ..template };
    let id = site.id;
    sim.route.sites = vec![site];
    sim.pitch_camps();
    id
}

// ------------------------------------------------------------------ beast

/// What the beds of a garden gain in one tick with everybody at work who has a post there.
fn fastest_growth(sim: &mut Sim, garden: u32, step: impl Fn(&mut Sim)) -> i32 {
    let growth = |sim: &Sim| sim.town.get(garden).unwrap().growth;
    let gains = (0..300).map(|_| {
        let before = growth(sim);
        step(sim);
        growth(sim) - before
    });
    gains.max().unwrap()
}

#[test]
fn mood_heads_for_the_sum_of_its_causes() {
    let mut sim = rich_game();
    sim.beast.wish_pause = u32::MAX;
    sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
    sim.beast.mood = 200_000;
    for _ in 0..900 {
        // Only the pace changes anything, and a shake would be a relief.
        (sim.beast.satiety, sim.beast.stamina, sim.beast.health) = (600_000, 600_000, FULL);
        sim.beast.anger = 0;
        sim.step();
    }
    let sum: i32 = sim.mood_causes().iter().sum();
    let hud = sim.hud().beast;
    assert_eq!(hud.causes, [Cause { cause: MoodCause::Pace, weight: -MOOD_HASTE }]);
    assert!((hud.mood - MOOD_BASE - sum).abs() <= 5, "{} instead of {}", hud.mood, MOOD_BASE + sum);
}

#[test]
fn the_beast_tells_what_it_misses() {
    let mut sim = rich_game();
    sim.beast.soothed = 0;
    assert_eq!(sim.hud().beast.misses, Some(MoodCause::Soothed));
    sim.apply(&Command::Pet).unwrap();
    sim.beast.satiety = 500_000;
    assert_eq!(sim.hud().beast.misses, Some(MoodCause::Fed));
    (sim.beast.satiety, sim.beast.stamina) = (FULL, FULL);
    assert_eq!(sim.hud().beast.misses, Some(MoodCause::Memory));
    sim.beast.remember(WISH_GRANTED);
    assert_eq!(sim.hud().beast.misses, None);
}

#[test]
fn a_grudge_says_what_it_is_about() {
    let mut sim = rich_game();
    assert_eq!(sim.hud().beast.grudge, None);
    sim.beast.wish = Some(OpenWish { left: 1, ..OpenWish::new(Wish::Rest) });
    sim.step();
    assert_eq!(sim.hud().beast.grudge, Some(Grudge::NoRest));
    sim.beast.remember(WISH_GRANTED);
    assert_eq!(sim.hud().beast.grudge, None, "a kindness makes up for it");
}

#[test]
fn anger_knows_where_it_comes_from_until_it_has_passed() {
    let mut sim = rich_game();
    let told = |sim: &Sim| sim.hud().beast.offence;
    // It has been driven too hard, and what is wrong now does not count any more.
    sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
    (sim.beast.mood, sim.beast.anger) = (0, RESTLESS_AT);
    sim.step();
    assert_eq!(told(&sim), Some(Offence::Haste));
    sim.apply(&Command::SetPace { pace: Pace::Slow }).unwrap();
    sim.beast.mood = FULL;
    sim.step();
    assert_eq!(told(&sim), Some(Offence::Haste));
    // Blows are worse than hooks, and both are worse than any mood.
    sim.enrage(HOOK_ANGERS, Offence::Hooks);
    sim.pain(1_000, Downfall::Foes);
    sim.enrage(HOOK_ANGERS, Offence::Hooks);
    sim.beast.mood = 0;
    sim.step();
    assert_eq!(told(&sim), Some(Offence::Blows));
    (sim.beast.mood, sim.beast.anger) = (FULL, 0);
    sim.step();
    assert_eq!(told(&sim), None);
}

#[test]
fn a_hungry_beast_grazes_and_a_weary_one_lies_down() {
    let mut sim = rich_game();
    sim.beast.satiety = GRAZE_BELOW - 1;
    let events = run(&mut sim, 1);
    assert!(events.contains(&Event::BeastDecides { motion: BeastMotion::Grazing }));
    run(&mut sim, GRAZE_TICKS + 1);
    assert_eq!(sim.beast.motion, BeastMotion::Walking);
    assert!(sim.beast.satiety > GRAZE_BELOW);

    let grazed = |sim: &mut Sim, ticks| {
        sim.beast.satiety = GRAZE_BELOW - 1;
        run(sim, ticks).contains(&Event::BeastDecides { motion: BeastMotion::Grazing })
    };
    assert!(!grazed(&mut sim, GRAZE_PAUSE - 10), "not again at once");
    sim.route.frost_x = sim.beast.x + TAIL;
    assert!(!grazed(&mut sim, 40), "fear is stronger than hunger");
    sim.route.frost_x -= 2_000_000;
    assert!(grazed(&mut sim, 20) && sim.beast.motion == BeastMotion::Grazing);
    sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
    assert_eq!(sim.beast.motion, BeastMotion::Walking);
    assert!(!grazed(&mut sim, GRAZE_PAUSE));
    sim.apply(&Command::SetPace { pace: Pace::Steady }).unwrap();

    (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL / 2, 0, 0);
    run(&mut sim, 2);
    assert_eq!(sim.beast.motion, BeastMotion::Exhausted);
    let left = sim.hud().beast.motion_left;
    assert!((230..400).contains(&left), "{left} ticks with a light load");
    run(&mut sim, left - 20);
    assert_eq!(sim.beast.motion, BeastMotion::Exhausted, "it takes its time");
    run(&mut sim, 30);
    assert_eq!(sim.beast.motion, BeastMotion::Walking);
}

#[test]
fn rest_fills_strength_in_about_ninety_seconds() {
    let mut sim = rich_game();
    sim.beast.stamina = 0;
    sim.beast.speed = 0;
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    run(&mut sim, 930);
    assert!(sim.beast.stamina > 990_000, "{}", sim.beast.stamina);
}

#[test]
fn granted_wishes_please_and_ignored_ones_hurt() {
    for wish in Wish::ALL.iter().copied() {
        for (granted, sign) in [(true, 1), (false, -1)] {
            let mut sim = rich_game();
            sim.beast.satiety = 500_000;
            sim.beast.wish = Some(OpenWish::new(wish));
            if granted {
                sim.apply(&granting(wish)).unwrap();
            }
            let events = run(&mut sim, WISH_TICKS + 1);
            let expected = if granted { Event::WishGranted { wish } } else { Event::WishIgnored { wish } };
            assert!(events.contains(&expected), "{events:?}");
            assert_eq!(sim.beast.memory.signum(), sign);
        }
    }
    let mut sim = rich_game();
    assert_eq!(sim.apply(&Command::Recall), Err(Reject::NoEffect), "nobody blows the horn for nothing");
}

#[test]
fn a_beast_that_lies_worn_out_does_not_ask_for_a_rest() {
    let mut sim = rich_game();
    (sim.beast.wish, sim.beast.stamina) = (Some(OpenWish::new(Wish::Rest)), 0);
    let mut events = run(&mut sim, 2);
    assert_eq!((sim.beast.motion, sim.beast.wish.is_none()), (BeastMotion::Exhausted, true));
    while sim.beast.motion == BeastMotion::Exhausted {
        events.extend(run(&mut sim, 1));
    }
    events.extend(run(&mut sim, WISH_TICKS));
    assert!(!events.iter().any(|event| matches!(event, Event::WishIgnored { .. })), "{events:?}");
    assert_eq!((sim.beast.memory, sim.beast.grudge), (0, None));
}

#[test]
fn a_scratch_it_has_longed_for_lasts_much_longer() {
    let left = |longs: bool| {
        let mut sim = rich_game();
        sim.beast.wish = longs.then(|| OpenWish::new(Wish::Scratch));
        sim.apply(&Command::Pet).unwrap();
        run(&mut sim, 1_000);
        (sim.beast.soothed / 1_000, sim.pet_wait() > 0)
    };
    let (usual, longed_for) = (left(false), left(true));
    assert!(usual.0 < PET_SOOTHES / 4 && !usual.1, "{usual:?}");
    assert!(longed_for.0 > PET_SOOTHES * 9 / 10 && longed_for.1, "{longed_for:?}");
}

/// What a player does for a wish.
fn granting(wish: Wish) -> Command {
    match wish {
        Wish::Snack => Command::Feed,
        Wish::Scratch => Command::Pet,
        Wish::Rest => Command::SetPace { pace: Pace::Rest },
        Wish::Stroll => Command::SetPace { pace: Pace::Slow },
        Wish::Horn => Command::Recall,
    }
}

#[test]
fn petting_and_feeding_together_avert_a_shake() {
    let mut sim = rich_game();
    sim.beast.satiety = 500_000;
    (sim.beast.mood, sim.beast.anger) = (0, FULL);
    assert!(run(&mut sim, 1).contains(&Event::Bristles { ticks: BRISTLE_TICKS }));
    sim.apply(&Command::Pet).unwrap();
    run(&mut sim, 1);
    assert_eq!(sim.beast.motion, BeastMotion::Bristling, "one of them is not enough");
    sim.apply(&Command::Feed).unwrap();
    assert!(run(&mut sim, 2).contains(&Event::ShakeAverted));
    assert_eq!(sim.record.shakes, 0);
}

/// Damage in permille after one shake: average of level 0 and the tent at the very edge.
fn shake(brace: bool, seed: &str) -> (i32, i32) {
    let mut sim = Sim::new(&NewGame { seed: seed.into(), beast_name: String::new(), known: vec![] });
    let edge = put(&mut sim, BuildingKind::Tent, 18, 0);
    (sim.beast.mood, sim.beast.anger) = (0, FULL);
    run(&mut sim, 40);
    if brace {
        sim.apply(&Command::Brace { on: true }).unwrap();
    }
    while sim.record.shakes == 0 || sim.beast.motion == BeastMotion::Shaking {
        sim.step();
    }
    let lost = |id| 1_000 - sim.building(id).map_or(0, |building| building.hp);
    (sim.building_ids().map(lost).sum::<i32>() / sim.building_ids().count() as i32, lost(edge))
}

#[test]
fn holding_on_saves_the_town_and_the_edge_suffers_most() {
    let seeds: Vec<String> = (0..20).map(|n| n.to_string()).collect();
    let mean = |brace| {
        let results: Vec<_> = seeds.iter().map(|seed| shake(brace, seed)).collect();
        let count = results.len() as i32;
        (results.iter().map(|r| r.0).sum::<i32>() / count, results.iter().map(|r| r.1).sum::<i32>() / count)
    };
    let (loose, braced) = (mean(false), mean(true));
    assert!((380..560).contains(&loose.0), "{loose:?}");
    assert!(braced.0 * 3 < loose.0, "{braced:?} {loose:?}");
    assert!(loose.1 > loose.0);
}

#[test]
fn raging_costs_strength_and_so_does_a_full_back() {
    let mut sim = rich_game();
    (sim.beast.mood, sim.beast.anger) = (0, FULL);
    run(&mut sim, BRISTLE_TICKS);
    let before = sim.beast.stamina;
    run(&mut sim, SHAKE_TICKS + 1);
    assert_eq!(sim.record.shakes, 1);
    let spent = before - sim.beast.stamina;
    assert!((SHAKE_STRAIN - 20_000..=SHAKE_STRAIN + 20_000).contains(&spent), "{spent}");

    // The last part of what it carries gladly costs more than the first.
    let spent = |load: i32| {
        let mut sim = rich_game();
        for _ in 0..100 {
            sim.beast.load = load;
            sim.beast_needs();
        }
        FULL - sim.beast.stamina
    };
    let (light, usual, full) = (spent(HEAVY_FROM - 300), spent(HEAVY_FROM), spent(HEAVY_FROM + 300));
    assert!(full - usual > 2 * (usual - light), "{light} {usual} {full}");
}

#[test]
fn a_falling_deck_takes_everything_on_it_along() {
    let mut sim = rich_game();
    let deck = put(&mut sim, BuildingKind::Deck, 13, 0);
    let house = put(&mut sim, BuildingKind::House, 13, 1);
    let below = put(&mut sim, BuildingKind::Tent, 14, 0);
    let person = &mut sim.people[0];
    (person.place, person.level, person.x) = (Place::Deck, 1, 60_000);
    // Nothing but the deck is loose.
    for building in &mut sim.town.buildings {
        building.shaken = building.id != deck;
    }
    sim.town.get_mut(deck).unwrap().hp = 1_000;
    sim.beast.motion = BeastMotion::Shaking;
    sim.beast.motion_len = SHAKE_TICKS;
    let events = run(&mut sim, SHAKE_TICKS + 1);
    let lost: Vec<u32> =
        events.iter().filter_map(|e| if let Event::BuildingLost { id, .. } = e { Some(*id) } else { None }).collect();
    assert_eq!(lost, [house, deck]);
    assert!(sim.building(below).is_some());
    assert_eq!(sim.people[0].fallen, Some(Loss::Fell));
    // They run after the beast and climb back up.
    let events = run(&mut sim, 200);
    assert!(events.iter().any(|event| matches!(event, Event::CaughtUp { .. })), "{events:?}");
}

// ------------------------------------------------------------------- town

#[test]
fn placement_tells_what_building_does() {
    let mut sim = rich_game();
    let before = sim.placement(BuildingKind::House, None);
    let spot = before.spots.iter().find(|spot| (spot.col, spot.level) == (15, 0)).unwrap().clone();
    assert_eq!(spot.blocked, None);
    sim.apply(&Command::Build { kind: BuildingKind::House, col: 15, level: 0 }).unwrap();
    let load = sim.hud().load;
    assert_eq!((load.lean, load.weight * 1_000 / load.comfort, load.tires), (spot.lean, spot.load, spot.tires));

    let blocked = |kind, col, level| {
        let spots = sim.placement(kind, None).spots;
        spots.iter().find(|spot| (spot.col, spot.level) == (col, level)).unwrap().blocked.clone()
    };
    assert_eq!(blocked(BuildingKind::Tent, 16, 0), Some(Reject::Occupied));
    assert_eq!(blocked(BuildingKind::Tent, 19, 0), Some(Reject::OutOfBounds));
    assert_eq!(blocked(BuildingKind::Tent, 0, 1), Some(Reject::NeedsDeck));
    assert_eq!(blocked(BuildingKind::Hearth, 0, 0), Some(Reject::AlreadyThere));
    // A deck stands above what is already there.
    assert_eq!(blocked(BuildingKind::Deck, 15, 0), None);
}

#[test]
fn what_hangs_on_the_back_says_so_on_a_deck() {
    let mut sim = rich_game();
    put(&mut sim, BuildingKind::Deck, 0, 0);
    let on_deck = |sim: &Sim, kind| {
        let spots = sim.placement(kind, None).spots;
        spots.iter().find(|spot| (spot.col, spot.level) == (0, 1)).unwrap().blocked.clone()
    };
    assert_eq!(on_deck(&sim, BuildingKind::Tent), None);
    for kind in [BuildingKind::Lift, BuildingKind::Altar, BuildingKind::Deck] {
        assert_eq!(on_deck(&sim, kind), Some(Reject::GroundOnly), "{kind:?}");
    }
}

#[test]
fn building_costs_goods_and_needs_free_hands() {
    let mut sim = rich_game();
    sim.apply(&Command::Build { kind: BuildingKind::Store, col: 14, level: 0 }).unwrap();
    assert_eq!(sim.stores.amounts, [24, 26, 50, 10]);
    let capacity = sim.town.capacity();
    let events = run(&mut sim, 200);
    assert!(events.iter().any(|event| matches!(event, Event::BuildingDone { kind: BuildingKind::Store, .. })));
    assert_eq!(sim.town.capacity(), capacity + 120);
    let refused = sim.apply(&Command::Build { kind: BuildingKind::House, col: 0, level: 0 });
    assert_eq!(refused, Ok(()));
    let refused = sim.apply(&Command::Build { kind: BuildingKind::House, col: 17, level: 0 });
    // With a Storehouse, where nothing is wasted.
    assert!(matches!(refused, Err(Reject::NotEnough { missing: [2, 0, 0, 0] })), "{refused:?}");
}

#[test]
fn a_moved_store_keeps_its_goods_and_costs_only_time() {
    let mut sim = rich_game();
    let store = put(&mut sim, BuildingKind::Store, 14, 0);
    sim.stores.amounts = [100, 50, 80, 20];
    sim.apply(&Command::Move { building: store, col: 0, level: 0 }).unwrap();
    assert_eq!(sim.stores.amounts, [100, 50, 80, 20]);
    let info = sim.building(store).unwrap();
    assert_eq!((info.col, info.progress, info.trouble), (0, 667, Some(Trouble::Unfinished)));
    run(&mut sim, 150);
    assert_eq!(sim.building(store).unwrap().progress, 1_000);
}

#[test]
fn some_things_cannot_be_removed() {
    let mut sim = rich_game();
    sim.stores.amounts = [40, 0, 0, 0];
    let deck = put(&mut sim, BuildingKind::Deck, 0, 0);
    let tent = put(&mut sim, BuildingKind::Tent, 1, 1);
    let demolish = |sim: &mut Sim, building| sim.apply(&Command::Demolish { building });
    assert_eq!(demolish(&mut sim, 1), Err(Reject::CannotRemove));
    assert_eq!(demolish(&mut sim, deck), Err(Reject::CannotRemove));
    assert_eq!(demolish(&mut sim, tent), Ok(()));
    assert!(matches!(sim.events.last(), Some(Event::BuildingLost { thrown: false, back: [5, 0, 0, 0], .. })));
    assert_eq!(demolish(&mut sim, deck), Ok(()));
    assert_eq!(sim.stores.amounts[0], 40 + 5 + 8);
    // Nobody pulls up the last rope while somebody is down there.
    let lift = sim.town.ropes().next().unwrap().0;
    let person = &mut sim.people[0];
    (person.place, person.act) = (Place::Ground, Act::Home);
    assert_eq!(demolish(&mut sim, lift), Err(Reject::RopeInUse));
}

#[test]
fn new_buildings_take_workers_but_leave_one_pair_of_hands() {
    let mut sim = rich_game();
    run(&mut sim, 11);
    assert_eq!(sim.hud().people.idle, 3);
    let garden = put(&mut sim, BuildingKind::Garden, 0, 0);
    run(&mut sim, 11);
    assert_eq!(sim.building(garden).unwrap().workers.len(), 2);
    let second = put(&mut sim, BuildingKind::Garden, 14, 0);
    run(&mut sim, 11);
    assert_eq!(sim.building(second).unwrap().trouble, Some(Trouble::NoWorkers));
    let idle = |sim: &Sim| sim.hud().alerts.into_iter().find(|alert| alert.code == AlertCode::Idle);
    assert!(idle(&sim).is_some_and(|alert| alert.buildings.contains(&second) && !alert.buildings.contains(&garden)));
    assert_eq!(sim.hud().people.idle, 1);
    let unmanned = |sim: &Sim| sim.hud().alerts.iter().find(|a| a.code == AlertCode::Idle).and_then(|a| a.subject);
    assert_eq!(unmanned(&sim), Some(second));
    // The player may send the last one, but there is nobody after that.
    sim.apply(&Command::SetWorkers { building: second, count: 1 }).unwrap();
    assert_eq!(sim.building(second).unwrap().workers.len(), 1);
    assert_eq!(unmanned(&sim), None);
    assert_eq!(sim.apply(&Command::SetWorkers { building: second, count: 2 }), Err(Reject::NoHands));
    sim.apply(&Command::SetWorkers { building: garden, count: 0 }).unwrap();
    run(&mut sim, 20);
    assert_eq!(sim.building(garden).unwrap().workers.len(), 0);
}

#[test]
fn keepers_feed_the_beast_but_not_from_the_reserve() {
    let mut sim = rich_game();
    let lodge = put(&mut sim, BuildingKind::Lodge, 14, 0);
    sim.beast.satiety = 500_000;
    sim.stores.amounts[2] = 40;
    sim.apply(&Command::SetReserve { food: 35 }).unwrap();
    sim.apply(&Command::SetWorkers { building: lodge, count: 1 }).unwrap();
    for person in &mut sim.people {
        person.fed = FULL;
    }
    let events = run(&mut sim, 500);
    let fed: i32 = events
        .iter()
        .filter_map(|event| if let Event::Fed { food, by_keepers: true } = event { Some(*food) } else { None })
        .sum();
    assert_eq!(fed, 5);
}

#[test]
fn a_scout_sees_further_and_knows_the_branches() {
    let mut sim = rich_game();
    let furthest = |sim: &Sim| sim.hud().route.sites.last().unwrap().ahead;
    assert!(furthest(&sim) <= 900);
    let lookout = put(&mut sim, BuildingKind::Lookout, 14, 0);
    sim.apply(&Command::SetWorkers { building: lookout, count: 1 }).unwrap();
    run(&mut sim, 100);
    assert!(furthest(&sim) > 1_800);

    sim.beast.x = sim.route.leg.end() - 1_200_000;
    let branch = |sim: &Sim| sim.hud().route.fork.unwrap().options[0].clone();
    assert!(branch(&sim).yields.is_some());
    sim.apply(&Command::Demolish { building: lookout }).unwrap();
    assert_eq!((branch(&sim).yields, branch(&sim).travellers), (None, None));
}

// ------------------------------------------------------------------ ground

#[test]
fn gatherers_bring_home_what_they_find() {
    let mut sim = rich_game();
    let wood = sim.stores.amounts[0];
    let site = only_site(&mut sim, SiteKind::Grove, 330);
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    let events = run(&mut sim, 500);
    assert!(events.contains(&Event::SiteEmpty { site }));
    assert_eq!(sim.stores.amounts[0], wood + 3);
    assert!(sim.people.iter().all(Resident::on_back));
}

#[test]
fn haste_leaves_people_behind_and_a_stop_saves_them() {
    for stop in [true, false] {
        let mut sim = rich_game();
        let site = only_site(&mut sim, SiteKind::Rock, 200);
        sim.route.sites[0].amount = 60;
        sim.apply(&Command::MarkSite { site, on: true }).unwrap();
        while !sim.people.iter().any(|person| matches!(person.act, Act::Gather { .. })) {
            sim.step();
        }
        for person in &mut sim.people {
            person.breath = 30;
        }
        sim.beast.speed = 3_200;
        sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
        while !sim.hud().alerts.iter().any(|alert| alert.code == AlertCode::FallingBehind) {
            sim.step();
        }
        if stop {
            sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
        }
        let mut events = Vec::new();
        for _ in 0..900 {
            // A beast that can go on like this, or it lies down and they catch up.
            (sim.beast.stamina, sim.beast.anger) = (FULL, 0);
            events.extend(run(&mut sim, 1));
        }
        let lost = events.iter().any(|e| matches!(e, Event::PersonLost { loss: Loss::LeftBehind, .. }));
        let saved = events.iter().any(|e| matches!(e, Event::CaughtUp { .. }));
        assert_eq!((lost, saved), (!stop, stop), "{events:?}");
    }
}

#[test]
fn the_horn_calls_everybody_back() {
    let mut sim = rich_game();
    assert_eq!(sim.apply(&Command::Recall), Err(Reject::NoEffect));
    let site = only_site(&mut sim, SiteKind::Grove, 200);
    sim.route.sites[0].amount = 60;
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    while !sim.people.iter().any(|person| matches!(person.act, Act::Gather { .. })) {
        sim.step();
    }
    // One close by and one far off, both chosen.
    let mut sites = vec![sim.route.sites[0].clone(), sim.route.sites[0].clone()];
    (sites[0].id, sites[0].x) = (site + 1, sim.beast.x + 400_000);
    (sites[1].id, sites[1].x) = (site + 2, sim.beast.x + 800_000);
    sim.route.sites.extend(sites);
    sim.apply(&Command::Recall).unwrap();
    assert!(sim.people.iter().all(|person| !matches!(person.act, Act::Gather { .. } | Act::ToSite { .. })));
    assert_eq!(sim.route.sites.iter().map(|site| site.marked).collect::<Vec<_>>(), [false, false, true]);
    sim.route.sites.truncate(2);
    run(&mut sim, 150);
    assert!(sim.people.iter().all(Resident::on_back));
}

#[test]
fn sites_that_have_passed_cannot_be_marked() {
    let mut sim = rich_game();
    let site = only_site(&mut sim, SiteKind::Grove, -390);
    run(&mut sim, 1);
    assert_eq!(sim.apply(&Command::MarkSite { site, on: true }), Err(Reject::OutOfReach));
}

#[test]
fn travellers_join_when_there_are_beds() {
    let mut sim = rich_game();
    let site = only_site(&mut sim, SiteKind::Travellers, 250);
    assert_eq!(sim.apply(&Command::MarkSite { site, on: true }), Err(Reject::NoBeds));
    // Two beds too few for the six of them, so two of the three newcomers fit.
    put(&mut sim, BuildingKind::Tent, 0, 0);
    put(&mut sim, BuildingKind::Tent, 2, 0);
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    let events = run(&mut sim, 600);
    let joined = events.iter().find_map(|e| if let Event::Joined { names } = e { Some(names.len()) } else { None });
    assert_eq!(joined, Some(2), "{events:?}");
    assert_eq!(sim.people.len(), 8);
    assert!(events.contains(&Event::TurnedAway { count: 1, rag: false }));
}

// ------------------------------------------------------------------ people

#[test]
fn travellers_come_to_a_beast_that_rests() {
    let mut sim = rich_game();
    put(&mut sim, BuildingKind::Tent, 0, 0);
    put(&mut sim, BuildingKind::Tent, 2, 0);
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    run(&mut sim, 40);
    let (_, rope) = sim.town.ropes().next().unwrap();
    let site = only_site(&mut sim, SiteKind::Travellers, (rope + REACH_AHEAD) / 1_000 - 30);
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    assert_eq!(sim.site(site).unwrap().chance, Chance::Now);
    let events = run(&mut sim, 200);
    let joined = events.iter().find_map(|e| if let Event::Joined { names } = e { Some(names.len()) } else { None });
    assert_eq!((joined, sim.beast.motion), (Some(2), BeastMotion::Resting), "{events:?}");
}

#[test]
fn travellers_can_be_called_while_the_tent_for_them_is_being_built() {
    let mut sim = rich_game();
    let site = only_site(&mut sim, SiteKind::Travellers, 640);
    sim.route.sites[0].amount = 3;
    let spots = sim.placement(BuildingKind::Tent, None).spots;
    let free: Vec<u8> = spots.iter().filter(|spot| spot.blocked.is_none()).map(|spot| spot.col).collect();
    let build = |sim: &mut Sim, col| sim.apply(&Command::Build { kind: BuildingKind::Tent, col, level: 0 });
    // Two beds too few for the six of them: the first tent brings no free one.
    build(&mut sim, free[0]).unwrap();
    assert_eq!((sim.site(site).unwrap().hindrance, sim.site(site).unwrap().bed), (Some(Hindrance::NoBeds), None));
    assert_eq!(sim.apply(&Command::MarkSite { site, on: true }), Err(Reject::NoBeds));
    let second = *free.iter().find(|col| **col >= free[0] + 2).unwrap();
    build(&mut sim, second).unwrap();
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    run(&mut sim, 40);
    let info = sim.site(site).unwrap();
    assert_eq!((info.marked, info.hands, info.hindrance), (true, 0, None));
    let bed = info.bed.unwrap();
    let told = bed.ticks.unwrap();
    assert!(bed.kind == BuildingKind::Tent && (20..400).contains(&told), "{bed:?}");
    let events = run(&mut sim, 500);
    assert!(sim.site(site).is_none_or(|site| site.bed.is_none() || site.hands > 0), "no more tents are on the way");
    let joined = events.iter().filter_map(|event| match event {
        Event::Joined { names } => Some(names.len()),
        _ => None,
    });
    assert_eq!(joined.sum::<usize>(), 2, "as many as there are beds: {events:?}");
}

#[test]
fn hungry_people_eat_and_starve_without_food() {
    let mut sim = rich_game();
    sim.people[0].fed = 100_000;
    run(&mut sim, 200);
    assert!(sim.people[0].fed > 400_000);
    assert!(sim.stores.amounts[2] < 50);

    sim.stores.amounts[2] = 0;
    for person in &mut sim.people {
        person.fed = 0;
    }
    let events = run(&mut sim, STARVE_TICKS + 1);
    let starved = events.iter().filter(|e| matches!(e, Event::PersonLost { loss: Loss::Starved, .. })).count();
    assert_eq!(starved, 1, "one after the other, so that food can still save the rest");
}

#[test]
fn a_kitchen_on_a_small_deck_feeds_everybody() {
    let mut sim = rich_game();
    put(&mut sim, BuildingKind::Deck, 16, 0);
    let kitchen = put(&mut sim, BuildingKind::Kitchen, 16, 1);
    newcomers(&mut sim, 10);
    sim.apply(&Command::SetWorkers { building: kitchen, count: 1 }).unwrap();
    run(&mut sim, 200);
    sim.stores.amounts = [0, 0, 100, 0];
    for person in &mut sim.people {
        (person.fed, person.rest, person.cooked) = (300_000, FULL, false);
    }
    run(&mut sim, 500);
    let served = sim.people.iter().filter(|person| person.cooked && person.fed > 600_000).count();
    assert_eq!(served, sim.people.len());
    assert_eq!(sim.stores.amounts[2], 100 - MEAL_COOKED * served as i32);
}

#[test]
fn tired_people_sleep_in_their_beds() {
    let mut sim = rich_game();
    run(&mut sim, 11);
    let sleeper = sim.people.iter().position(|person| person.home.is_some()).unwrap();
    sim.people[sleeper].rest = 50_000;
    run(&mut sim, 250);
    assert_eq!((sim.people[sleeper].place, sim.people[sleeper].doing), (Place::Inside, Doing::Sleep));
    run(&mut sim, 250);
    assert!(sim.people[sleeper].rest > 800_000);
}

#[test]
fn people_without_hope_climb_down_and_leave() {
    let mut sim = rich_game();
    sim.people[2].spirit = 0;
    sim.grief = GRIEF_MAX * 1_000;
    while sim.people.len() == 6 {
        assert!(sim.tick < 400);
        sim.step();
    }
    let gave_up = |event: &Event| matches!(event, Event::PersonLost { loss: Loss::GaveUp, .. });
    assert!(sim.take_events().iter().any(gave_up));
    assert!(sim.guests.iter().any(|guest| guest.site == 0), "they can be seen walking away");
}

#[test]
fn everybody_holds_on_when_told_to() {
    let mut sim = rich_game();
    run(&mut sim, 5);
    sim.apply(&Command::Brace { on: true }).unwrap();
    run(&mut sim, 2);
    assert!(sim.people.iter().all(|person| person.doing == Doing::HoldOn));
    run(&mut sim, BRACE_RELAXES);
    assert!(!sim.beast.bracing, "with nothing to hold on for they let go by themselves");
    sim.beast.motion = BeastMotion::Bristling;
    sim.beast.motion_len = 2 * BRACE_TICKS;
    sim.beast.anger = FULL;
    sim.apply(&Command::Brace { on: true }).unwrap();
    run(&mut sim, BRACE_TICKS - 5);
    assert!(sim.beast.bracing, "the beast is about to shake");
    run(&mut sim, 5);
    assert!(!sim.beast.bracing, "nobody can hold on for ever");
}

// ------------------------------------------------------------------- route

#[test]
fn the_beast_chooses_when_the_player_does_not() {
    let mut sim = rich_game();
    sim.beast.x = sim.route.leg.end() - FORK_LOCK - 1_000;
    let prefers = sim.hud().route.fork.unwrap().beast_prefers;
    let events = run(&mut sim, 2);
    assert!(
        events.iter().any(|e| matches!(e, Event::ForkTaken { option, by_beast: true, .. } if *option == prefers)),
        "{events:?}"
    );
    assert_eq!(sim.apply(&Command::ChooseRoute { option: 0 }), Err(Reject::NoFork));
}

#[test]
fn the_same_way_is_the_same_world() {
    let walk = |feed: bool| {
        let mut sim = rich_game();
        sim.apply(&Command::ChooseRoute { option: 1 }).unwrap();
        let mut sites = std::collections::BTreeMap::new();
        for _ in 0..4_000 {
            (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (500_000, FULL, 0);
            if feed {
                let _ = sim.apply(&Command::Feed);
            }
            sim.step();
            sites.extend(sim.route.sites.iter().map(|site| (site.id, (site.x, site.max))));
        }
        sites
    };
    let (one, two) = (walk(false), walk(true));
    let both = one.iter().filter(|(id, _)| two.contains_key(id));
    assert!(both.clone().count() > 15 && both.clone().all(|(id, site)| two[id] == *site), "{one:?} {two:?}");
}

#[test]
fn the_frost_kills_slowly_and_can_be_shaken_off() {
    let mut sim = rich_game();
    newcomers(&mut sim, 6);
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    sim.route.frost_x = sim.beast.x + TAIL + 10_000;
    let events = run(&mut sim, 600);
    assert!(events.contains(&Event::FrostHere));
    assert!((500_000..800_000).contains(&sim.beast.health), "{}", sim.beast.health);
    assert!((9..=11).contains(&sim.people.len()), "{} left", sim.people.len());
    sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
    let mut events = Vec::new();
    for _ in 0..1_500 {
        sim.beast.stamina = FULL;
        events.extend(run(&mut sim, 1));
    }
    assert!(events.contains(&Event::FrostGone));
}

#[test]
fn after_the_arrival_the_journey_can_go_on() {
    let mut sim = rich_game();
    assert_eq!(sim.apply(&Command::TravelOn), Err(Reject::NoEffect));
    sim.route.legs = 1;
    sim.route.options.clear();
    sim.beast.x = sim.route.leg.end() - GOAL_STOP - 1_000;
    let events = run(&mut sim, 3);
    assert!(events.contains(&Event::Ended { kind: OutcomeKind::Arrived }));
    assert!(sim.outcome().unwrap().leaves >= 1);
    assert_eq!(sim.apply(&Command::Feed), Err(Reject::GameOver));
    let people = sim.people.len();
    run(&mut sim, 3_000);
    assert_eq!((sim.people.len(), sim.beast.motion), (people, BeastMotion::Resting));
    sim.route.legs = 8;
    (sim.stores.amounts, sim.beast.health, sim.beast.satiety) = ([40, 0, 3, 0], 200_000, 0);
    sim.people[0].life = 1_000;
    (sim.sky.time, sim.sky.sleepless) = (2_500, 2);
    sim.apply(&Command::TravelOn).unwrap();
    assert!(sim.outcome().is_none());
    // The first one set out at the first light as well.
    assert_eq!((sim.hud().sky.part, sim.hud().sky.sleepless), (DayPart::Morning, 0));
    // A winter in the valley: whoever had more keeps it.
    assert_eq!((sim.stores.amounts, sim.beast.satiety), ([40, 10, 70, 8], FULL));
    assert_eq!((sim.beast.health, sim.people[0].life), (VALLEY_HEALS * 1_000, FULL));
    assert!(sim.route.frost_distance(sim.beast.x) >= FROST_START);
    sim.apply(&Command::SetPace { pace: Pace::Steady }).unwrap();
    let events = run(&mut sim, 250);
    assert!(events.iter().any(|event| matches!(event, Event::LegBegins { .. })));
}

#[test]
fn the_beast_knows_how_long_it_can_hurry() {
    let mut sim = rich_game();
    sim.beast.stamina = 400_000;
    sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
    run(&mut sim, 1);
    let told = sim.hud().beast.haste;
    let mut ticks = 0;
    while sim.beast.stamina > HURT_TIRED_BELOW {
        run(&mut sim, 1);
        ticks += 1;
    }
    assert!(told.abs_diff(ticks) <= 5, "{told} instead of {ticks}");
}

#[test]
fn there_is_always_a_next_step_to_one_more_bed() {
    let mut sim = rich_game();
    let next = |sim: &Sim| sim.hud().people.next_bed;
    assert_eq!(next(&sim), NextBed::Tent);
    let fill = |sim: &mut Sim, kind: BuildingKind, level: u8| {
        for col in 0..COLUMNS {
            if sim.town.fits(kind, col, level, None).is_ok() {
                put(sim, kind, col, level);
            }
        }
    };
    fill(&mut sim, BuildingKind::Tent, 0);
    assert_eq!(next(&sim), NextBed::Improve, "no ground is left, but wood makes a tent larger");
    let tents = |sim: &mut Sim, change: fn(&mut Building)| {
        sim.town.buildings.iter_mut().filter(|building| building.kind == BuildingKind::Tent).for_each(change);
    };
    tents(&mut sim, |tent| tent.grade = 1);
    assert_eq!(next(&sim), NextBed::Deck, "all the air above is free");
    fill(&mut sim, BuildingKind::Deck, 0);
    assert_eq!(next(&sim), NextBed::Tent);
    fill(&mut sim, BuildingKind::Tent, 1);
    tents(&mut sim, |tent| tent.grade = 1);
    assert_eq!(next(&sim), NextBed::House, "beside one of the tents a column is free");
    tents(&mut sim, |tent| tent.kind = BuildingKind::Drum);
    assert_eq!(next(&sim), NextBed::Nothing);
}

// ------------------------------------------------------------- the Red Way

/// A town with an altar and nobody in a hurry to do anything else.
fn red_game() -> Sim {
    let mut sim = rich_game();
    put(&mut sim, BuildingKind::Altar, 14, 0);
    sim
}

/// As if this had taken some legs.
fn redden(sim: &mut Sim, permille: i32) {
    for _ in STAGES {
        sim.red.raised_on = None;
        sim.redden(permille * 1_000 - sim.red.level);
    }
}

/// A pack at a place seen from the beast's centre, units.
fn pack(sim: &mut Sim, count: u32, x: i32) {
    sim.hounds = Hounds::new(1);
    sim.red.trail = 10;
    sim.war.quiet = PEACE;
    for _ in 0..=HOWL_TICKS {
        sim.step();
    }
    sim.take_events();
    let hound = sim.hounds.pack[0];
    sim.hounds.pack = (0..count).map(|turn| hound.at(turn + 1, sim.beast.x + x * 1_000)).collect();
    sim.hounds.set_size(count);
}

#[test]
fn no_deed_without_an_altar_and_only_one_altar() {
    let mut sim = rich_game();
    for deed in [Command::Bleed, Command::Goad, Command::Offer { resident: None, boon: Boon::Calm }] {
        assert_eq!(sim.apply(&deed), Err(Reject::NoAltar));
    }
    assert_eq!(sim.apply(&Command::Stomp), Ok(()));
    sim.stores.amounts = [40, 30, 0, 0];
    sim.apply(&Command::Build { kind: BuildingKind::Altar, col: 14, level: 0 }).unwrap();
    assert_eq!(sim.stores.amounts, [28, 24, 0, 0]);
    assert_eq!(sim.apply(&Command::Bleed), Err(Reject::NoAltar), "it has to be finished");
    let again = sim.apply(&Command::Build { kind: BuildingKind::Altar, col: 0, level: 0 });
    assert_eq!(again, Err(Reject::AlreadyThere));
}

#[test]
fn letting_blood_feeds_the_town_and_leaves_a_wound() {
    let mut sim = red_game();
    sim.stores.amounts = [20, 20, 50, 0];
    sim.apply(&Command::Bleed).unwrap();
    let hud = sim.hud();
    assert_eq!(
        (hud.stores.amounts[2], hud.beast.health, hud.beast.red, hud.beast.wounds),
        (50 + BLEED_FOOD, 1_000 - BLEED_HURTS / 1_000, BLEED_RED / 1_000, 1)
    );
    assert_eq!(sim.apply(&Command::Bleed), Err(Reject::NotYet { ticks: BLEED_WAIT }));
    run(&mut sim, WOUND_TICKS + 1);
    assert_eq!((sim.red.open_wounds(), sim.red.closed_wounds().count_ones()), (0, 1));
    let bled = FULL - BLEED_HURTS - sim.beast.health;
    assert!((10_000..25_000).contains(&bled), "{bled}");
    assert!(sim.red.trail > 0, "hounds still smell it");
    // No more than there is room for, and nothing for nothing.
    sim.stores.amounts = [0, 0, sim.town.capacity() - 5, 0];
    sim.apply(&Command::Bleed).unwrap();
    assert_eq!(sim.stores.used(), sim.town.capacity());
    sim.red.bleed_wait = 0;
    assert_eq!(sim.apply(&Command::Bleed), Err(Reject::NoEffect));
}

#[test]
fn blood_from_a_beast_that_still_bleeds_is_less_and_costs_more() {
    let mut sim = red_game();
    sim.stores.amounts = [0; 4];
    let mut terms = Vec::new();
    for _ in 0..3 {
        let deeds = sim.hud().deeds;
        let (food, health) = (sim.stores.amounts[2], sim.beast.health);
        sim.apply(&Command::Bleed).unwrap();
        assert_eq!(sim.stores.amounts[2] - food, deeds.bleed_food, "what the button says");
        assert_eq!((health - sim.beast.health) / 1_000, deeds.bleed_health);
        terms.push((deeds.bleed_food, deeds.bleed_health));
        sim.red.bleed_wait = 0;
    }
    assert!(terms.is_sorted_by(|a, b| a.0 > b.0 && a.1 < b.1), "{terms:?}");
}

#[test]
fn no_scratch_makes_up_for_an_open_wound() {
    let mut sim = red_game();
    sim.apply(&Command::Bleed).unwrap();
    for _ in 0..WOUND_TICKS - 10 {
        (sim.beast.satiety, sim.beast.stamina, sim.beast.soothed) = (FULL, FULL, SOOTHED_MAX * 1_000);
        (sim.red.cruelty, sim.beast.wish_pause) = (0, 99);
        sim.step();
        assert!(sim.red.open_wounds() > 0);
    }
    assert!((500..MOOD_WOUNDED + 3).contains(&sim.hud().beast.mood), "{}", sim.hud().beast.mood);
}

/// Somebody who lets blood whenever it is possible, in a journey of usual length.
#[test]
fn the_red_way_takes_the_journey() {
    let mut sim = red_game();
    let mut reached = Vec::new();
    // The altar stands after a minute and a half; a leg takes about three and a half.
    for tick in 900..16_000_u32 {
        sim.route.index = tick / 2_050;
        if sim.red.bleed_wait == 0 {
            sim.red.bleed_wait = BLEED_WAIT;
            sim.deed(BLEED_RED, 0);
        }
        sim.phase_red();
        for event in sim.take_events() {
            if let Event::RedRises { stage } = event {
                reached.push((stage, sim.route.index + 1));
            }
        }
    }
    assert_eq!(reached, [(1, 2), (2, 4), (3, 6)], "stage and stretch");
}

#[test]
fn a_stage_of_red_lasts_and_the_next_one_waits_for_the_next_leg() {
    let mut sim = red_game();
    sim.redden(FULL);
    assert_eq!(sim.stage(), 1, "one at a time");
    sim.redden(FULL);
    sim.redden(-FULL);
    assert_eq!(sim.stage(), 1, "neither higher nor lower on the same leg");
    sim.route.index += 1;
    sim.redden(FULL);
    assert_eq!(sim.stage(), 2);
    sim.route.index += 1;
    let mut cooled = sim.clone();
    cooled.redden(-FULL);
    assert_eq!(cooled.stage(), 0);
    // The last one is not reached before a whole leg in crimson lies behind it.
    sim.redden(FULL);
    assert_eq!(sim.stage(), 2);
    sim.route.index += 1;
    sim.redden(1);
    assert_eq!(sim.stage(), 3);
}

#[test]
fn a_goaded_beast_gets_up_and_runs() {
    let mut sim = red_game();
    sim.beast.stamina = 0;
    run(&mut sim, 60);
    assert_eq!((sim.beast.motion, sim.beast.speed), (BeastMotion::Exhausted, 0));
    sim.apply(&Command::Goad).unwrap();
    run(&mut sim, 100);
    assert_eq!((sim.beast.motion, sim.beast.speed), (BeastMotion::Walking, 3_000));
    sim.beast.stamina = 0;
    run(&mut sim, GOAD_TICKS);
    assert_eq!(sim.beast.motion, BeastMotion::Exhausted, "afterwards it is as tired as before");
    assert!(sim.beast.health <= 960_000 && sim.beast.mood < 620_000);
}

#[test]
fn deeds_can_kill_the_beast() {
    let mut sim = red_game();
    sim.beast.health = BLEED_HURTS;
    sim.apply(&Command::Bleed).unwrap();
    assert_eq!(sim.outcome().unwrap().kind, OutcomeKind::BeastDied);
    assert_eq!(sim.apply(&Command::Goad), Err(Reject::GameOver));
}

#[test]
fn a_deed_that_would_kill_the_beast_says_so_before() {
    let state = |health: i32, stamina: i32| {
        let mut sim = red_game();
        (sim.beast.health, sim.beast.stamina) = (health * 1_000, stamina * 1_000);
        // It feels its load, and worn out it lies down first.
        run(&mut sim, 1);
        sim
    };
    let kills = |sim: &Sim| [sim.hud().deeds.goad_kills, sim.hud().deeds.bleed_kills];
    for stamina in [0, 40, 90, 600] {
        for health in (30..=400).step_by(10) {
            // Nobody can tell the very last drop.
            let told = [health - 15, health, health + 15].map(|health| kills(&state(health, stamina)));
            for (index, deed) in [Command::Goad, Command::Bleed].into_iter().enumerate() {
                let mut sim = state(health, stamina);
                sim.apply(&deed).unwrap();
                // As soon as it can it rests.
                run(&mut sim, if deed == Command::Goad { GOAD_TICKS } else { 0 });
                let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
                run(&mut sim, LAST_BREATHS.cast_unsigned());
                let dead = sim.beast.motion == BeastMotion::Dead;
                let [less, now, more] = told.map(|told| told[index]);
                assert!(dead == now || less != more, "{deed:?} {health} {stamina}: {now}");
            }
        }
    }
    // With some strength left it costs what the goad costs. Without, the beast runs on its life.
    assert_eq!(state(900, 600).hud().deeds.goad_health, GOAD_HURTS / 1_000);
    assert!(state(900, 0).hud().deeds.goad_health > 4 * GOAD_HURTS / 1_000);
    assert_eq!((kills(&state(200, 0)), kills(&state(200, 600))), ([true, false], [false, false]));
}

#[test]
fn an_offered_life_helps_in_three_ways() {
    for boon in Boon::ALL {
        let mut sim = red_game();
        (sim.beast.health, sim.beast.satiety, sim.beast.anger) = (400_000, 400_000, 900_000);
        sim.people[3].spirit = 100_000;
        let chosen = sim.people[3].id;
        let frost = sim.route.frost_x;
        assert_eq!(sim.hud().deeds.weakest.unwrap().id, chosen);
        sim.apply(&Command::Offer { resident: None, boon: *boon }).unwrap();
        let mut events = sim.take_events();
        assert!(events.iter().any(|e| matches!(e, Event::OfferingBegins { resident, .. } if *resident == chosen)));
        let mut knelt = false;
        while sim.red.offering.is_some() {
            events.extend(run(&mut sim, 1));
            knelt |= sim.people.iter().any(|person| person.id == chosen && person.doing == Doing::Kneel);
            assert!(sim.tick < 600);
        }
        assert!(knelt && events.iter().any(|e| matches!(e, Event::OfferingMade { boon: b, .. } if b == boon)));
        assert!(events.iter().any(|e| matches!(e, Event::PersonLost { loss: Loss::Offered, .. })));
        assert_eq!((sim.people.len(), sim.record.offered, sim.hud().beast.red), (5, 1, OFFER_RED / 1_000));
        let walked = sim.tick.cast_signed();
        match boon {
            Boon::Calm => assert!(sim.beast.anger == 0 && sim.red.calm > 0),
            Boon::Warmth => assert!(sim.route.frost_x < frost + walked * (FROST_SPEED + 100) - WARMTH_REACH),
            Boon::Flesh => assert!(sim.beast.health > 640_000 && sim.beast.satiety > 600_000),
        }
    }
}

#[test]
fn whoever_is_offered_does_not_starve_on_the_way_there() {
    let mut sim = red_game();
    sim.apply(&Command::Offer { resident: Some(2), boon: Boon::Flesh }).unwrap();
    let person = sim.people.iter_mut().find(|person| person.id == 2).unwrap();
    (person.fed, person.starving) = (0, STARVE_TICKS - 5);
    let mut events = Vec::new();
    while sim.red.offering.is_some() && sim.tick < 600 {
        events.extend(run(&mut sim, 1));
    }
    let lost = |event: &&Event| matches!(event, Event::PersonLost { .. });
    let lost: Vec<&Event> = events.iter().filter(lost).collect();
    assert!(matches!(lost[..], [Event::PersonLost { loss: Loss::Offered, .. }]), "{lost:?}");
}

#[test]
fn an_offering_can_be_broken_off_and_nobody_gives_the_last_one() {
    let mut sim = red_game();
    let altar = sim.town.buildings.last().unwrap().id;
    sim.apply(&Command::Offer { resident: Some(2), boon: Boon::Flesh }).unwrap();
    sim.apply(&Command::Demolish { building: altar }).unwrap();
    let events = run(&mut sim, 3);
    assert!(events.iter().any(|e| matches!(e, Event::OfferingBroken { .. })), "{events:?}");
    assert_eq!((sim.people.len(), sim.red.offer_wait, sim.red.level), (6, 0, 0));

    let mut sim = red_game();
    assert_eq!(sim.apply(&Command::Offer { resident: Some(99), boon: Boon::Calm }), Err(Reject::UnknownId));
    sim.people.truncate(1);
    assert_eq!(sim.apply(&Command::Offer { resident: None, boon: Boon::Calm }), Err(Reject::NobodyToOffer));
}

#[test]
fn red_stages_begin_and_end_a_little_apart() {
    let mut sim = red_game();
    let below = STAGES[0] * 1_000 - 30_000;
    sim.red.level = below;
    sim.apply(&Command::Bleed).unwrap();
    assert_eq!(sim.stage(), 1);
    assert!(sim.take_events().contains(&Event::RedRises { stage: 1 }));
    sim.red.raised_on = None;
    // It fades only with care, and not right after a deed.
    let care = |sim: &mut Sim, ticks: u32| {
        for _ in 0..ticks {
            (sim.beast.satiety, sim.beast.stamina, sim.beast.soothed) = (FULL, FULL, 100_000);
            // On dry land: salt water would wash it off much faster.
            sim.route.leg.biome = Biome::Meadow;
            sim.step();
        }
    };
    care(&mut sim, RED_FADES_AFTER);
    assert_eq!(sim.red.level, below + BLEED_RED);
    care(&mut sim, 900);
    let first = STAGES[0] * 1_000;
    assert!((first - 1_000..first + 1_000).contains(&sim.red.level), "{}", sim.red.level);
    care(&mut sim, 1_000);
    assert_eq!(sim.stage(), 1, "still stained a little below the threshold");
    care(&mut sim, 700);
    assert_eq!(sim.stage(), 0);
    assert!(sim.take_events().contains(&Event::RedFalls { stage: 0 }));
    let level = sim.red.level;
    sim.beast.satiety = RED_FED / 2;
    run(&mut sim, 100);
    assert_eq!(sim.red.level, level, "a hungry beast stays red");
}

#[test]
fn a_red_beast_is_faster_and_wants_meat() {
    let mut sim = red_game();
    assert_eq!((sim.food_value(), sim.beast.cruise), (FOOD_VALUE, 2_000));
    redden(&mut sim, 600);
    run(&mut sim, 40);
    assert_eq!((sim.stage(), sim.food_value(), sim.beast.speed), (2, FOOD_VALUE / 2, 2 * RED_SPEED[2]));
    redden(&mut sim, 900);
    run(&mut sim, 40);
    assert_eq!((sim.stage(), sim.beast.speed), (3, 2 * RED_SPEED[3]));
    sim.beast.stamina = 1_000;
    run(&mut sim, 1);
    assert!(sim.beast.cruise > RED_SPEED[3] * 18 / 10, "weariness hardly slows it");
}

#[test]
fn the_red_colossus_takes_a_life_if_nobody_gives_one() {
    for give in [false, true] {
        let mut sim = red_game();
        newcomers(&mut sim, 4);
        redden(&mut sim, 950);
        let mut events = Vec::new();
        while sim.hud().beast.demand.is_none() {
            assert!(sim.tick < CRAVING_TICKS + 10);
            events.extend(run(&mut sim, 1));
        }
        assert!(events.contains(&Event::DemandsLife { ticks: DEMAND_TICKS }), "{events:?}");
        assert!(sim.hud().alerts.iter().any(|alert| alert.code == AlertCode::Demand));
        if give {
            sim.apply(&Command::Offer { resident: None, boon: Boon::Calm }).unwrap();
        }
        run(&mut sim, DEMAND_TICKS + 5);
        assert_eq!((sim.record.offered, sim.record.devoured), if give { (1, 0) } else { (0, 1) });
        assert_eq!((sim.people.len(), sim.hud().beast.demand), (9, None));
    }
}

#[test]
fn it_never_begins_to_ask_for_a_life_while_foes_are_among_the_houses() {
    let mut sim = red_game();
    redden(&mut sim, 950);
    sim.red.craving = 5;
    let foe = Foe::new(sim.war.next_id(), FoeKind::Reaver, 0, 0, 0);
    let foe = Foe { place: Place::Back, x: 40_000, ..foe };
    for _ in 0..60 {
        sim.war.foes = vec![Foe { hp: 5, ..foe }];
        run(&mut sim, 1);
        assert_eq!(sim.red.demand, None);
    }
    sim.war.foes.clear();
    run(&mut sim, CRAVING_WAITS - 2);
    assert_eq!(sim.red.demand, None);
    run(&mut sim, 5);
    assert!(sim.red.demand.is_some());
}

#[test]
fn the_demand_waits_while_the_beast_is_beside_itself() {
    let mut sim = red_game();
    redden(&mut sim, 950);
    sim.red.demand = Some(40);
    (sim.beast.mood, sim.beast.anger) = (0, FULL);
    run(&mut sim, 1);
    let left = sim.red.demand;
    run(&mut sim, BRISTLE_TICKS + SHAKE_TICKS - 2);
    assert_eq!((sim.red.demand, sim.record.devoured), (left, 0));
}

#[test]
fn the_blood_of_enemies_buys_time_but_takes_no_demand_back() {
    let mut sim = red_game();
    redden(&mut sim, 950);
    pack(&mut sim, 5, 100);
    let before = sim.red.craving;
    sim.apply(&Command::Stomp).unwrap();
    run(&mut sim, STOMP_RISE.cast_unsigned());
    assert!(before + QUENCH_TICKS < QUENCH_MOST && (QUENCH_MOST - 10..=QUENCH_MOST).contains(&sim.red.craving));
    sim.red.demand = Some(20);
    sim.quench(1);
    assert_eq!(sim.red.demand, Some(20 + QUENCH_TICKS));
    sim.quench(9);
    assert_eq!(sim.red.demand, Some(DEMAND_TICKS));
}

#[test]
fn whoever_arrives_red_reaches_another_end() {
    let mut sim = red_game();
    redden(&mut sim, 900);
    sim.route.legs = 1;
    sim.route.options.clear();
    sim.beast.x = sim.route.leg.end() - GOAL_STOP - 1_000;
    run(&mut sim, 3);
    let end = sim.outcome().unwrap().clone();
    assert_eq!((end.kind, end.stage, end.record.reddest), (OutcomeKind::ArrivedRed, 3, 900));
    sim.apply(&Command::TravelOn).unwrap();
}

// ------------------------------------------------------------------ hounds

#[test]
fn hounds_come_with_frost_or_blood_and_howl_before() {
    let mut sim = rich_game();
    sim.hounds.pause = 5;
    sim.war.quiet = PEACE;
    assert!(!run(&mut sim, 100).iter().any(|e| matches!(e, Event::HoundsComing { .. })), "too far from the frost");
    sim.route.frost_x = sim.beast.x + TAIL - 1_000_000;
    let events = run(&mut sim, 6);
    let howl = events.iter().find_map(|e| if let Event::HoundsComing { count, .. } = e { Some(*count) } else { None });
    let count = howl.expect("a howl");
    let told = sim.hud().hounds;
    assert!(told.count == count && told.coming.is_some_and(|ticks| ticks > HOWL_TICKS), "{told:?}");
    assert!((3..=6).contains(&count));
    assert!(sim.hounds.pack.is_empty() && sim.hud().hounds.count == count);
    run(&mut sim, HOWL_TICKS);
    assert_eq!(sim.hounds.pack.len() as u32, count);
    let nearest = sim.hud().hounds.distance.unwrap();
    assert!(nearest > 600, "{nearest} is too close to be fair");
    // They reach the beast, snap at its legs and leave.
    let (mut events, mut lowest) = (Vec::new(), FULL);
    for _ in 0..1_000 {
        events.extend(run(&mut sim, 1));
        lowest = lowest.min(sim.beast.health);
    }
    assert!(events.iter().any(|e| matches!(e, Event::HoundsGone { .. })), "{events:?}");
    assert!((850_000..990_000).contains(&lowest), "{lowest}");
    assert_eq!(sim.hud().hounds.count, 0);
}

#[test]
fn hounds_bite_people_on_the_ground_and_the_second_bite_kills() {
    let mut sim = rich_game();
    pack(&mut sim, 4, -330);
    let world = sim.beast.x;
    let victim = &mut sim.people[0];
    (victim.place, victim.x, victim.act, victim.breath) = (Place::Ground, world - 300_000, Act::Home, 0);
    victim.carry = Some((Good::Wood, 3));
    let id = victim.id;
    let bitten = |e: &Event| matches!(e, Event::Bitten { resident, health: 450..500, .. } if *resident == id);
    while !run(&mut sim, 1).iter().any(bitten) {
        assert!(sim.tick < 60, "nobody bites");
    }
    assert!(sim.people.iter().any(|p| p.id == id && p.carry.is_none()), "drops the load");
    let events = run(&mut sim, 200);
    let torn = events.iter().any(|e| matches!(e, Event::PersonLost { loss: Loss::Torn, .. }));
    assert!(torn, "nobody outruns them without breath: {events:?}");
    assert_eq!(sim.record.torn, 1);
}

#[test]
fn a_stomp_at_the_right_moment_crushes_the_pack() {
    let mut sim = rich_game();
    pack(&mut sim, 5, 100);
    let world = sim.beast.x;
    let person = &mut sim.people[1];
    (person.place, person.x, person.act) = (Place::Ground, world + 150_000, Act::Home);
    person.carry = Some((Good::Wood, 3));
    let stamina = sim.beast.stamina;
    sim.apply(&Command::Stomp).unwrap();
    assert_eq!(sim.apply(&Command::Stomp), Err(Reject::NotYet { ticks: STOMP_WAIT }));
    let events = run(&mut sim, STOMP_RISE.cast_unsigned());
    assert!(events.contains(&Event::Stomped { x: FORE_FEET, crushed: 5 }), "{events:?}");
    assert_eq!(events.iter().filter(|e| matches!(e, Event::HoundCrushed { shot: false, .. })).count(), 5);
    assert!(events.contains(&Event::HoundsGone { crushed: 5, barred: false }));
    assert!(sim.beast.stamina < stamina - STOMP_STRAIN);
    // Our own are thrown down, keep the load and get up again.
    let person = &sim.people[1];
    assert!(matches!(person.act, Act::Dazed { .. }) && person.carry.is_some() && person.life == FULL);
    run(&mut sim, 150);
    assert!(sim.people[1].on_back());

    // Too early, and nothing is hit.
    let mut sim = rich_game();
    pack(&mut sim, 5, -300);
    sim.apply(&Command::Stomp).unwrap();
    let events = run(&mut sim, STOMP_RISE.cast_unsigned());
    assert!(events.contains(&Event::Stomped { x: FORE_FEET, crushed: 0 }));
}

#[test]
fn hounds_do_not_die_by_themselves() {
    for seed in 0..5 {
        let mut sim =
            Sim::new(&NewGame { seed: format!("hounds {seed}"), beast_name: String::new(), known: Vec::new() });
        sim.guests.clear();
        pack(&mut sim, 6, -300);
        let health = sim.beast.health;
        let events = run(&mut sim, HUNT_TICKS + 200);
        assert!(!events.iter().any(|event| matches!(event, Event::HoundCrushed { .. })));
        assert!(events.contains(&Event::HoundsGone { crushed: 0, barred: false }));
        let lost = health - sim.beast.health;
        assert!(lost > 5 * LEG_BITE, "they bite until somebody does something: {lost}");
    }
}

#[test]
fn hounds_tear_travellers_unless_somebody_helps() {
    let meet = |help: bool| {
        let mut sim = rich_game();
        sim.town.buildings.retain(|building| building.kind != BuildingKind::Tent);
        only_site(&mut sim, SiteKind::Travellers, 250);
        let camp = sim.guests.len();
        pack(&mut sim, 5, 60);
        let mut events = Vec::new();
        for _ in 0..400 {
            if help && sim.hud().war.blows.under_hooves > 2 {
                let _ = sim.apply(&Command::Stomp);
            }
            events.extend(run(&mut sim, 1));
        }
        (camp, sim.guests.len(), sim.war.bodies.len(), events)
    };
    let (camp, left, bodies, events) = meet(false);
    let torn =
        events.iter().find_map(|e| if let Event::TravellersTorn { names } = e { Some(names.len()) } else { None });
    assert_eq!((left, bodies, torn), (0, camp, Some(camp)), "told once, and they stay where they fell");
    let (_, left, _, events) = meet(true);
    assert_eq!(left, camp, "{events:?}");
}

#[test]
fn a_crimson_beast_eats_what_it_crushes() {
    let mut sim = red_game();
    redden(&mut sim, 600);
    sim.beast.satiety = 500_000;
    pack(&mut sim, 3, 100);
    let before = sim.beast.satiety;
    sim.apply(&Command::Stomp).unwrap();
    run(&mut sim, STOMP_RISE.cast_unsigned());
    assert!(sim.beast.satiety > before + 2 * HOUND_MEAL);
}

/// A pack meets a walking beast. `stomps` decides from the number of hounds
/// in reach. Returns the health lost, permille, and the ticks they stayed.
fn face_pack(seed: u32, stomps: fn(u32) -> bool) -> (i32, u32) {
    let mut sim = Sim::new(&NewGame { seed: format!("pack {seed}"), beast_name: String::new(), known: vec![] });
    pack(&mut sim, 5, -400);
    let mut lost = 0;
    for tick in 0..CHASE_TICKS {
        (sim.beast.stamina, sim.beast.satiety) = (FULL, FULL);
        if stomps(sim.hud().hounds.in_reach) {
            let _ = sim.apply(&Command::Stomp);
        }
        let before = sim.beast.health;
        sim.step();
        lost += (before - sim.beast.health).max(0) / 1_000;
        if sim.take_events().iter().any(|event| matches!(event, Event::HoundsGone { .. })) {
            return (lost, tick);
        }
    }
    (lost, CHASE_TICKS)
}

#[test]
fn stomping_at_the_right_moment_matters() {
    let mean = |stomps| {
        let fights: Vec<_> = (0..40).map(|seed| face_pack(seed, stomps)).collect();
        (fights.iter().map(|f| f.0).sum::<i32>() / 40, fights.iter().map(|f| f.1).sum::<u32>() / 40)
    };
    let (never, always, timed) = (mean(|_| false), mean(|_| true), mean(|near| near >= 2));
    println!("health lost and ticks: never {never:?}, always {always:?}, timed {timed:?}");
    assert!(timed.0 * 2 < never.0 && timed.1 * 3 < never.1 * 2, "{timed:?} {never:?}");
    assert!(timed.0 < always.0, "{timed:?} {always:?}");
}

#[test]
fn the_pack_attacks_in_waves() {
    let mut sim = rich_game();
    pack(&mut sim, 4, -200);
    let (mut waves, mut calm) = (0, true);
    for _ in 0..HUNT_TICKS {
        // Nobody gets under the hooves here.
        sim.beast.speed = 0;
        sim.step();
        let near = sim.hud().hounds.in_reach;
        waves += u32::from(calm && near >= 2);
        calm = if calm { near < 2 } else { near == 0 };
    }
    assert!((2..=5).contains(&waves), "{waves} waves");
}

#[test]
fn travellers_do_not_join_the_red_colossus() {
    let mut sim = red_game();
    put(&mut sim, BuildingKind::House, 0, 0);
    let site = only_site(&mut sim, SiteKind::Travellers, 250);
    redden(&mut sim, 900);
    assert_eq!(sim.apply(&Command::MarkSite { site, on: true }), Err(Reject::Feared));
    run(&mut sim, 10);
    assert!(sim.guests.iter().all(|guest| guest.doing == Doing::Kneel));
}

// ------------------------------------------------------------------- saves

#[test]
fn the_saves_for_pictures_and_measurements_show_what_they_promise() {
    type Shows = fn(&Hud) -> bool;
    let scenes: [(&str, Shows); 5] = [
        (include_str!("../../../tests/fixtures/full-town.colossus.json"), |hud| hud.people.count >= 12),
        (include_str!("../../../tests/fixtures/shaking.colossus.json"), |hud| {
            hud.beast.motion == BeastMotion::Bristling && hud.beast.motion_left <= 15
        }),
        (include_str!("../../../tests/fixtures/battle.colossus.json"), |hud| {
            hud.war.aboard + hud.war.climbing > 1 && hud.war.fires > 0
        }),
        (include_str!("../../../tests/fixtures/wyrm.colossus.json"), |hud| hud.war.wyrm.is_some()),
        (include_str!("../../../tests/fixtures/red.colossus.json"), |hud| hud.beast.stage == 3),
    ];
    for (index, (text, shows)) in scenes.into_iter().enumerate() {
        let mut sim = Sim::load(text).expect("write the saves anew: colossus fixture <name>");
        assert!(shows(&sim.hud()), "scene {index}");
        run(&mut sim, 600);
        assert!(sim.outcome.is_none(), "scene {index} is over too soon");
    }
}

/// Version 5 grew while people were already playing it, and the last thing it
/// lacks is the fire on the road.
#[test]
fn every_save_of_version_5_can_still_be_read() {
    let text = include_str!("../../../tests/fixtures/old/version-5.colossus.json");
    let mut sim = Sim::load(text).expect("a save from before the fire on the road");
    assert_eq!(sim.hud().deeds.burn.burns, 0);
    sim.stores.amounts[0] = BURN_WOOD;
    assert_eq!(sim.apply(&Command::BurnRoad { building: None }), Ok(()));
    let mut early: serde_json::Value = serde_json::from_str(text).unwrap();
    for (part, field) in [("beast", "since_fed"), ("beast", "harms"), ("", "crowd"), ("", "start"), ("route", "gain")] {
        let part = early.pointer_mut(format!("/state/{part}").trim_end_matches('/')).unwrap();
        assert!(part.as_object_mut().unwrap().remove(field).is_some(), "{field}");
    }
    let mut sim = Sim::load(&early.to_string()).expect("a save from the first hour of version 5");
    run(&mut sim, 600);
    assert!(Sim::load(&sim.save()).is_ok());
}

#[test]
fn saves_of_the_first_version_can_still_be_read() {
    let text = include_str!("../../../tests/fixtures/old/version-1.colossus.json");
    let mut sim = Sim::load(text).expect("an old save");
    assert_eq!((sim.stage(), sim.record.bled), (0, 0));
    run(&mut sim, 600);
    assert!(Sim::load(&sim.save()).is_ok());
    for damaged in ["null", "[]", "7", "\"x\"", "{}"] {
        let text = format!(r#"{{"format":"colossus-save","version":1,"state":{damaged}}}"#);
        assert!(Sim::load(&text).is_err());
    }
}
