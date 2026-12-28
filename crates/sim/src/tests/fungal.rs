//! Rules of the Sporewood: what grows on our roofs, who is happy, and what its edge
//! costs.

use super::{newcomers, put, rich_game, run};
use crate::Sim;
use crate::api::*;
use crate::foes::{Aim, Foe};
use crate::frame::Head;
use crate::people::Act;
use crate::raids::Plan;
use crate::route::Leg;
use crate::tales::Tales;
use crate::tuning::*;

/// A town of twelve in the middle of the Sporewood, so many units before its edge.
fn wood(ahead: i32) -> Sim {
    let mut sim = rich_game();
    newcomers(&mut sim, 6);
    sim.beast.x = 6_000_000;
    sim.route.frost_x = sim.beast.x - 9_000_000;
    sim.route.sites.clear();
    sim.guests.clear();
    sim.route.options.clear();
    (sim.route.before, sim.route.index) = (Some(Biome::Meadow), 3);
    let (start, length) = (5_000_000, 1_000_000 + ahead * 1_000);
    (sim.route.leg.biome, sim.route.leg.start, sim.route.leg.length) = (Biome::Fungal, start, length);
    (sim.beast.wish_pause, sim.war.wyrm_leg, sim.war.planned_for) = (u32::MAX, u32::MAX, 3);
    sim.war.plans.clear();
    sim.tales = Tales::new(i32::MAX, &[]);
    carefree(&mut sim);
    run(&mut sim, 1);
    sim
}

/// Nobody wants for anything, and the beast walks on.
fn carefree(sim: &mut Sim) {
    (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
    for person in sim.people.iter_mut().filter(|person| !person.blooms()) {
        (person.fed, person.rest) = (FULL, FULL);
    }
}

fn pass(sim: &mut Sim, ticks: u32) -> Vec<Event> {
    let mut events = Vec::new();
    for _ in 0..ticks {
        carefree(sim);
        events.extend(run(sim, 1));
    }
    events
}

fn tent(sim: &Sim) -> u32 {
    sim.town.buildings.iter().find(|house| house.kind == BuildingKind::Tent).unwrap().id
}

/// Something grows on this roof, and on no other one.
fn cap_on(sim: &mut Sim, id: u32, age: u32) {
    for house in &mut sim.town.buildings {
        house.cap = if house.id == id { age } else { 0 };
    }
}

/// The first so many of us are in bloom.
fn blooming(sim: &mut Sim, count: usize) -> Vec<u32> {
    let ids: Vec<u32> = sim.people.iter().take(count).map(|person| person.id).collect();
    for id in &ids {
        sim.make_bloom(*id, BloomSource::Cap).unwrap();
    }
    ids
}

fn land(sim: &Sim) -> LandHud {
    sim.hud().land.expect("a number of its own")
}

fn count(events: &[Event], test: impl Fn(&Event) -> bool) -> usize {
    events.iter().filter(|event| test(event)).count()
}

fn stayed(events: &[Event]) -> usize {
    count(events, |event| matches!(event, Event::PersonLost { loss: Loss::Stayed, .. }))
}

fn steady(sim: &mut Sim) {
    let _ = sim.apply(&Command::SetPace { pace: Pace::Steady });
}

// ----------------------------------------------------------------- caps

#[test]
fn our_roofs_sprout_and_twice_as_often_while_the_beast_stands() {
    let mut sim = wood(400_000);
    let roofs = land(&sim).caps.unwrap().roofs as usize;
    // Caps and roofs times ticks, while it walks and while it stands.
    let (mut seen, mut time) = ([0, 0], [0, 0]);
    for tick in 0..90_000 {
        if tick % 600 == 0 {
            let pace = if tick % 1_200 == 0 { Pace::Rest } else { Pace::Steady };
            let _ = sim.apply(&Command::SetPace { pace });
        }
        sim.route.frost_x = sim.beast.x - 9_000_000;
        let stands = usize::from(sim.beast.speed == 0);
        pass(&mut sim, 1);
        time[stands] += roofs;
        for house in &mut sim.town.buildings {
            seen[stands] += usize::from(std::mem::take(&mut house.cap) > 0);
        }
    }
    // Seconds between two on the same roof.
    let every = [0, 1].map(|turn| time[turn] / 10 / seen[turn].max(1));
    assert!((70..=100).contains(&every[0]) && (27..=42).contains(&every[1]), "{every:?} {seen:?}");
}

#[test]
fn free_hands_cut_what_is_ripe_the_reddest_first() {
    let mut sim = wood(90_000);
    let id = tent(&sim);
    cap_on(&mut sim, id, CAP_RIPE - 20);
    let food = sim.stores.amounts[2];
    pass(&mut sim, 15);
    assert!(sim.trimmer(id).is_none(), "not before it is ripe");
    let events = pass(&mut sim, 200);
    assert_eq!(sim.building(id).unwrap().cap.unwrap().stage, CapStage::None);
    assert_eq!(count(&events, |event| matches!(event, Event::CapBursts { .. })), 0);
    assert_eq!(sim.stores.amounts[2] - food, CAP_FOOD, "a meal, and not all of it is gone yet");
    // Two at once and only one pair of hands: the red one comes first.
    let mut sim = wood(90_000);
    let other = put(&mut sim, BuildingKind::Store, 14, 0);
    cap_on(&mut sim, id, CAP_RED);
    sim.town.get_mut(other).unwrap().cap = CAP_RIPE;
    let hands = sim.people.iter().find(|person| person.job.is_none()).unwrap().id;
    for person in sim.people.iter_mut().filter(|person| person.id != hands) {
        person.act = Act::Sleep { at: None, x: 0 };
        person.rest = 0;
    }
    run(&mut sim, 6);
    assert!(sim.trimmer(id).is_some() && sim.trimmer(other).is_none());
}

#[test]
fn a_click_sends_whoever_is_next_to_it_whatever_they_do() {
    let mut sim = wood(90_000);
    let id = tent(&sim);
    assert_eq!(sim.apply(&Command::Trim { building: id }), Err(Reject::NothingGrows));
    cap_on(&mut sim, id, 10);
    let x = sim.town.get(id).unwrap().center();
    // Everybody has work, and the one next to it is in the middle of something.
    for (turn, person) in sim.people.iter_mut().enumerate() {
        person.x = x + (turn as i32 + 1) * 9_000;
        person.act = Act::Work { at: 1, x: person.x, left: 1_000 };
    }
    let nearest = sim.people[0].id;
    sim.apply(&Command::Trim { building: id }).unwrap();
    assert_eq!(sim.building(id).unwrap().cap.unwrap().hand.unwrap().id, nearest);
    assert_eq!(sim.apply(&Command::Trim { building: id }), Err(Reject::NothingGrows), "once is enough");
}

#[test]
fn every_third_cap_has_herbs_below_it() {
    let mut sim = wood(90_000);
    let id = tent(&sim);
    let herbs = sim.stores.amounts[3];
    for _ in 0..3 {
        cap_on(&mut sim, id, CAP_RIPE);
        pass(&mut sim, 150);
    }
    assert!(sim.stores.amounts[3] >= herbs + CAP_HERBS - 1, "{herbs} {:?}", sim.stores.amounts);
}

#[test]
fn a_cap_that_bursts_makes_some_of_those_beside_it_happy() {
    let mut hit = 0;
    for turn in 0..40 {
        let mut sim = wood(90_000);
        sim.rng = crate::rng::Rng::new([turn, 7], 1);
        let id = tent(&sim);
        cap_on(&mut sim, id, CAP_BURSTS - 1);
        let (x, level) = sim.town.get(id).map(|house| (house.center(), house.level)).unwrap();
        for (turn, person) in sim.people.iter_mut().enumerate() {
            (person.x, person.level, person.place) = (if turn == 0 { x } else { x + 90_000 }, level, Place::Back);
            person.act = Act::Stand { left: 50 };
        }
        let events = run(&mut sim, 1);
        let names = events.iter().find_map(|event| match event {
            Event::CapBursts { names, .. } => Some(names.len()),
            _ => None,
        });
        assert!(names.unwrap() <= 1, "only who stands beside it");
        assert_eq!(sim.people[0].blooms(), names == Some(1));
        hit += names.unwrap();
    }
    assert!((12..=28).contains(&hit), "{hit} of 40");
}

#[test]
fn whoever_lets_it_grow_knows_who_will_be_in_bloom() {
    let mut sim = wood(90_000);
    // Until everybody has a bed.
    pass(&mut sim, 20);
    let id = tent(&sim);
    sim.apply(&Command::LetGrow { building: id, on: true }).unwrap();
    assert_eq!(sim.apply(&Command::LetGrow { building: id, on: true }), Err(Reject::NoEffect));
    cap_on(&mut sim, id, CAP_RIPE);
    let promised = sim.building(id).unwrap().cap.unwrap();
    assert!(!promised.blooms.is_empty() && promised.grows == Some(true));
    let events = pass(&mut sim, promised.bursts_in);
    assert_eq!(count(&events, |event| matches!(event, Event::CapBursts { .. })), 1, "nobody has cut it");
    for person in promised.blooms {
        assert!(sim.resident(person.id).unwrap().bloom.is_some(), "{}", person.name);
    }
    let hearth = sim.town.buildings.iter().find(|house| house.kind == BuildingKind::Hearth).unwrap().id;
    assert_eq!(sim.apply(&Command::LetGrow { building: hearth, on: true }), Err(Reject::NoEffect));
}

#[test]
fn smoke_and_frost_get_every_cap() {
    let grown = |sim: &mut Sim| {
        for house in sim.town.buildings.iter_mut().filter(|house| house.roofed()) {
            house.cap = 100;
        }
    };
    let mut sim = wood(90_000);
    grown(&mut sim);
    let there = land(&sim).caps.unwrap().growing;
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    assert!(sim.take_events().contains(&Event::CapsDie { count: there, frost: false }));
    let mut sim = wood(90_000);
    grown(&mut sim);
    sim.route.frost_x = sim.beast.x + TAIL - 20_000;
    let events = pass(&mut sim, 5);
    assert!(events.contains(&Event::CapsDie { count: there, frost: true }), "{:?}", sim.cold());
}

// ---------------------------------------------------------------- bloom

#[test]
fn whoever_is_in_bloom_wants_for_nothing_and_minds_nothing() {
    let mut sim = wood(90_000);
    let id = blooming(&mut sim, 1)[0];
    let index = sim.people.iter().position(|person| person.id == id).unwrap();
    (sim.people[index].fed, sim.people[index].rest) = (100_000, 60_000);
    sim.fall_ill(id, LIES_FROM + 10_000, None, FeverSource::Camp);
    let fever = sim.people[index].severity();
    pass(&mut sim, 900);
    let person = sim.person(id).unwrap();
    assert_eq!((person.fed, person.rest), (100_000, 60_000), "neither hungry nor tired");
    assert_eq!(person.severity(), fever, "a fever stands still");
    assert!(!person.lies() && person.spirit > 900_000);
    assert_eq!(person.effort(), 1_000 + BLOOM_WORKS);
    // It burns, and they are the only one with free hands.
    let house = tent(&sim);
    sim.town.get_mut(house).unwrap().fire = FULL / 4;
    for person in sim.people.iter_mut().filter(|person| person.id != id) {
        person.act = Act::Recover { at: None, x: person.x };
        person.life = DOWN_BELOW / 2;
    }
    run(&mut sim, 20);
    assert!(!matches!(sim.person(id).unwrap().act, Act::Douse { .. }), "it is a very pretty fire");
    // Nor do they lift a hand against anybody.
    sim.war.arms = true;
    assert!(!sim.armed(sim.person(id).unwrap()));
}

#[test]
fn beyond_the_border_it_falls_off_one_after_the_other_and_the_bill_comes() {
    let mut sim = wood(90_000);
    let ids = blooming(&mut sim, 4);
    sim.route.leg.length = sim.beast.x - sim.route.leg.start;
    (sim.route.leg, sim.route.before) = (Leg { biome: Biome::Meadow, ..sim.route.leg }, Some(Biome::Fungal));
    run(&mut sim, 1);
    let told: Vec<u32> = ids.iter().map(|id| sim.resident(*id).unwrap().bloom.unwrap().falls_in.unwrap()).collect();
    let mut fell = Vec::new();
    for tick in 1..=BLOOM_FALLS.1.cast_unsigned() + 2 {
        for event in run(&mut sim, 1) {
            if let Event::BloomFalls { resident, .. } = event {
                let person = sim.person(resident).unwrap();
                assert!(person.fed <= BLOOM_LEAVES_FED && person.rest <= BLOOM_LEAVES_REST, "{person:?}");
                fell.push((resident, tick));
            }
        }
    }
    assert_eq!(fell.len(), 4);
    for (id, tick) in fell {
        let promised = told[ids.iter().position(|other| *other == id).unwrap()];
        assert!(tick.abs_diff(promised) <= 2, "{tick} {promised}");
    }
}

#[test]
fn beyond_the_border_nobody_goes_away_any_more_who_was_called() {
    let mut sim = wood(395);
    let ids = blooming(&mut sim, 3);
    steady(&mut sim);
    while !ids.iter().any(|id| sim.person(*id).is_some_and(|person| person.place == Place::Rope)) {
        pass(&mut sim, 1);
    }
    let left = sim.people.len();
    sim.route.leg.length = sim.beast.x - sim.route.leg.start;
    (sim.route.leg, sim.route.before) = (Leg { biome: Biome::Meadow, ..sim.route.leg }, Some(Biome::Fungal));
    let events = pass(&mut sim, 200);
    assert_eq!((stayed(&events), sim.people.len()), (0, left));
    assert!(sim.people.iter().all(|person| person.on_back()));
}

#[test]
fn whoever_plans_to_visit_us_finds_the_time_for_it() {
    let (mut planned, mut came) = (0, 0);
    for luck in 0..40 {
        let mut sim = wood(2_600);
        sim.route.leg.start = sim.beast.x - 1_000;
        sim.route.leg.length = 2_600_000;
        for _ in 0..luck {
            sim.rng.below(7);
        }
        (sim.war.planned_for, sim.route.index) = (u32::MAX, 5);
        pass(&mut sim, 1);
        // For a second one there is no time.
        assert!(sim.war.plans.len() < 2);
        planned += sim.war.plans.len();
        while sim.beast.x < sim.route.leg.end() - 1_000_000 {
            pass(&mut sim, 1);
            // Whoever comes turns around at once, and nobody needs a breath after that.
            came += usize::from(sim.war.coming.take().is_some());
            sim.war.quiet = u32::MAX / 2;
        }
    }
    assert!(planned > 25 && came == planned, "{came} of {planned} came");
}

// ----------------------------------------------------------------- edge

/// Lets it come to the edge at the steady pace, holding on from the first call or not.
fn to_the_edge(sim: &mut Sim, holds: bool) -> Vec<Event> {
    steady(sim);
    let mut events = Vec::new();
    while sim.route.leg.biome == Biome::Fungal && sim.beast.x < sim.route.leg.end() - 4_000 {
        let now = pass(sim, 1);
        if holds && now.iter().any(|event| matches!(event, Event::WoodCalls { .. })) {
            sim.apply(&Command::Brace { on: true }).unwrap();
        }
        events.extend(now);
    }
    events
}

#[test]
fn whoever_holds_on_and_walks_loses_as_many_as_nobody_could_hold() {
    for blooms in [2, 5, 9] {
        let mut sim = wood(900);
        sim.stores.amounts[3] = 0;
        blooming(&mut sim, blooms);
        let hud = land(&sim);
        assert_eq!((hud.gauge, hud.value), (Gauge::Bloom, blooms as i32));
        let holds = hud.limit as usize;
        assert_eq!(holds, 12 - blooms);
        let events = to_the_edge(&mut sim, true);
        assert_eq!(stayed(&events), blooms.saturating_sub(holds), "{blooms} in bloom, {holds} can hold");
        assert_eq!(count(&events, |event| matches!(event, Event::TornAway { .. })), 0);
    }
}

#[test]
fn each_pair_stands_for_itself_and_a_hungry_beast_does_not_stop_for_grass() {
    let mut sim = wood(900);
    sim.stores.amounts[3] = 0;
    let ids = blooming(&mut sim, 5);
    steady(&mut sim);
    while !sim.wood_calls() {
        pass(&mut sim, 1);
    }
    for person in sim.people.iter_mut().filter(|person| ids.contains(&person.id)) {
        (person.x, person.level, person.place, person.act) = (0, 0, Place::Back, Act::Stand { left: 5 });
    }
    sim.apply(&Command::Brace { on: true }).unwrap();
    for _ in 0..120 {
        pass(&mut sim, 1);
        sim.beast.satiety = 1;
        assert!(sim.beast.motion == BeastMotion::Walking);
    }
    let mut spots: Vec<i32> = sim.blooming().map(|person| person.x).collect();
    spots.sort_unstable();
    assert_eq!(land(&sim).edge.unwrap().held, 5);
    assert!(spots.windows(2).all(|pair| pair[1] - pair[0] > PAIR_TAKES / 2), "{spots:?}");
}

#[test]
fn a_friend_at_the_end_of_a_deck_is_held_from_the_other_side() {
    for side in [-1, 1] {
        let mut sim = wood(900);
        sim.stores.amounts[3] = 0;
        sim.people.truncate(2);
        let deck = put(&mut sim, BuildingKind::Deck, 12, 0);
        let deck = sim.town.get(deck).unwrap().clone();
        let end = (0..).map(|step| deck.center() + side * step * 500).take_while(|x| deck.spans(*x)).last().unwrap();
        let blooms = blooming(&mut sim, 1)[0];
        steady(&mut sim);
        while !sim.wood_calls() {
            pass(&mut sim, 1);
        }
        for person in &mut sim.people {
            let (x, level, place) =
                if person.id == blooms { (end, 1, Place::Deck) } else { (side * BACK_END, 0, Place::Back) };
            (person.x, person.level, person.place, person.act) = (x, level, place, Act::Stand { left: 5 });
        }
        sim.apply(&Command::Brace { on: true }).unwrap();
        pass(&mut sim, 120);
        let holds = sim.people.iter().find(|person| person.id != blooms).unwrap();
        assert_eq!((holds.level, holds.doing), (1, Doing::Hold), "at the end {end} of the deck");
    }
}

#[test]
fn whoever_does_nothing_loses_all_of_them() {
    let mut sim = wood(900);
    blooming(&mut sim, 3);
    let events = to_the_edge(&mut sim, false);
    assert!(events.contains(&Event::WoodCalls { count: 3, hold: 9 }), "{events:?}");
    assert_eq!((stayed(&events), sim.people.len()), (3, 9));
    assert!(sim.lands.fungal.kept);
    // They wave after us from between the stems.
    assert_eq!(sim.guests.iter().filter(|guest| guest.blooms).count(), 3);
}

#[test]
fn on_the_last_leg_the_wood_ends_at_the_gate_and_calls_before_it() {
    let mut sim = wood(1_600);
    (sim.route.index, sim.route.next, sim.war.planned_for) = (LEGS - 1, None, LEGS - 1);
    assert!(sim.route.last_leg());
    blooming(&mut sim, 3);
    let gate = sim.route.leg.end() - GATE_BEFORE_END;
    let mut events = Vec::new();
    while sim.beast.x < gate {
        let calls = land(&sim).edge.filter(|edge| edge.calls_in == 0);
        assert!(calls.is_none_or(|_| gate - sim.beast.x <= EDGE_CALLS));
        events.extend(pass(&mut sim, 1));
    }
    assert_eq!((count(&events, |event| matches!(event, Event::WoodCalls { .. })), stayed(&events)), (1, 3));
    assert!(sim.hud().land.is_none_or(|land| land.over) && !sim.wood_calls());
}

#[test]
fn nobody_is_called_in_the_valley_and_the_winter_makes_everybody_well() {
    let mut sim = wood(1_300);
    (sim.route.index, sim.route.next, sim.war.planned_for) = (LEGS - 1, None, LEGS - 1);
    let ids = blooming(&mut sim, 3);
    steady(&mut sim);
    while sim.outcome().is_none() {
        if pass(&mut sim, 1).iter().any(|event| matches!(event, Event::WoodCalls { .. })) {
            sim.apply(&Command::Brace { on: true }).unwrap();
        }
    }
    // One at least is still in bloom when we get there, and something grows on a roof.
    let _ = sim.make_bloom(ids[0], BloomSource::Cap);
    let house = tent(&sim);
    cap_on(&mut sim, house, CAP_BURSTS - 5);
    sim.apply(&Command::TravelOn).unwrap();
    assert!(sim.blooming().next().is_none() && sim.town.buildings.iter().all(|house| house.cap == 0));
    steady(&mut sim);
    let mut events = Vec::new();
    while sim.route.leg.biome == Biome::Fungal {
        assert!(!sim.in_wood() && sim.hud().land.is_none());
        events.extend(run(&mut sim, 1));
    }
    let wood = |event: &Event| matches!(event, Event::WoodCalls { .. } | Event::BloomFalls { .. });
    assert_eq!(count(&events, wood), 0);
    assert!(sim.people.iter().all(|person| person.fed > FULL / 2 && person.rest > FULL / 2));
}

#[test]
fn what_may_grow_in_one_wood_is_asked_again_in_the_next() {
    let mut sim = wood(20);
    let house = tent(&sim);
    sim.apply(&Command::LetGrow { building: house, on: true }).unwrap();
    sim.route.next = Some(Leg { biome: Biome::Meadow, start: sim.route.leg.end(), ..sim.route.leg });
    while sim.route.leg.biome == Biome::Fungal {
        pass(&mut sim, 1);
    }
    pass(&mut sim, 1);
    assert!(sim.town.buildings.iter().all(|house| !house.grows));
}

#[test]
fn the_red_beast_asks_for_nobody_while_the_wood_does() {
    let mut sim = wood(EDGE_CALLS / 1_000 + 700);
    blooming(&mut sim, 3);
    (sim.red.stage, sim.red.craving) = (3, 200);
    let mut asked = 0;
    while sim.beast.x < sim.route.leg.end() - 4_000 {
        (sim.red.level, sim.red.since_deed) = (FULL, 0);
        let events = pass(&mut sim, 1);
        asked += count(&events, |event| matches!(event, Event::DemandsLife { .. }));
        if events.iter().any(|event| matches!(event, Event::WoodCalls { .. })) {
            sim.apply(&Command::Brace { on: true }).unwrap();
        }
    }
    assert_eq!(asked, 0);
    // In the next land it does so soon enough.
    (sim.route.leg.biome, sim.route.leg.length) = (Biome::Meadow, sim.route.leg.length + 5_000_000);
    let events = pass(&mut sim, CRAVING_WAITS + 5);
    assert_eq!(count(&events, |event| matches!(event, Event::DemandsLife { .. })), 1);
}

#[test]
fn whoever_is_called_listens_for_a_moment_even_beside_the_rope() {
    // So long there is time to hold on, and it costs no herbs.
    for late in [EDGE_LISTENS - 5, EDGE_LISTENS + 20] {
        let mut sim = wood(900);
        let ids = blooming(&mut sim, 3);
        steady(&mut sim);
        while !sim.wood_calls() {
            pass(&mut sim, 1);
        }
        let rope = sim.town.buildings.iter().find(|house| house.kind == BuildingKind::Lift).unwrap().center();
        for person in sim.people.iter_mut().filter(|person| ids.contains(&person.id)) {
            (person.x, person.level, person.place, person.act) = (rope, 0, Place::Back, Act::Stand { left: 5 });
        }
        let herbs = sim.stores.amounts[3];
        pass(&mut sim, late);
        let gone = sim.people.iter().filter(|person| person.blooms() && !person.on_back()).count();
        assert_eq!(gone > 0, late > EDGE_LISTENS, "{gone} on the rope after {late} ticks");
        sim.apply(&Command::Brace { on: true }).unwrap();
        pass(&mut sim, 40);
        assert_eq!(sim.stores.amounts[3] < herbs, late > EDGE_LISTENS);
    }
}

#[test]
fn whoever_stands_there_and_holds_on_loses_one_after_the_other() {
    let mut sim = wood(395);
    sim.stores.amounts[3] = 0;
    blooming(&mut sim, 4);
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    pass(&mut sim, 12);
    sim.apply(&Command::Brace { on: true }).unwrap();
    let edge = land(&sim).edge.unwrap();
    let tears = edge.tears_in.unwrap();
    let events = pass(&mut sim, tears - 5);
    assert_eq!((stayed(&events), land(&sim).edge.unwrap().held), (0, 4));
    let events = pass(&mut sim, 200);
    let torn = count(&events, |event| matches!(event, Event::TornAway { .. }));
    assert_eq!((torn, stayed(&events)), (4, 4), "{:?}", land(&sim).edge);
}

#[test]
fn two_herbs_call_somebody_back_from_the_rope() {
    let mut sim = wood(395);
    let id = blooming(&mut sim, 1)[0];
    sim.stores.amounts[3] = 5;
    let mut events = Vec::new();
    while sim.person(id).unwrap().place != Place::Rope {
        events.extend(pass(&mut sim, 1));
    }
    sim.apply(&Command::Brace { on: true }).unwrap();
    events.extend(pass(&mut sim, 60));
    assert!(events.iter().any(|event| matches!(event, Event::CalledBack { resident, .. } if *resident == id)));
    let person = sim.person(id).unwrap();
    assert!(!person.blooms() && person.on_back() && sim.stores.amounts[3] == 5 - BLOOM_HERBS, "{person:?}");
}

#[test]
fn each_one_who_is_fetched_back_costs_more_and_does_not_bloom_again_at_once() {
    let mut sim = wood(395);
    let ids = blooming(&mut sim, 4);
    for person in sim.people.iter_mut().filter(|person| ids.contains(&person.id)) {
        person.carry = Some((Good::Wood, 1));
    }
    sim.stores.amounts[3] = 40;
    while !sim.wood_calls() {
        pass(&mut sim, 1);
    }
    sim.apply(&Command::Brace { on: true }).unwrap();
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    let mut herbs = Vec::new();
    for event in pass(&mut sim, EDGE_HOLDS + 300) {
        match event {
            Event::CalledBack { herbs: cost, .. } => herbs.push(cost),
            Event::Blooms { .. } => panic!("again"),
            _ => {}
        }
    }
    assert_eq!(herbs, [BLOOM_HERBS, BLOOM_HERBS + 1, BLOOM_HERBS + 2, BLOOM_HERBS + 3]);
    assert_eq!(sim.stores.amounts[3], 40 - herbs.iter().sum::<i32>());
}

#[test]
fn keepers_bring_back_only_whom_nobody_could_hold() {
    let mut sim = wood(90_000);
    put(&mut sim, BuildingKind::Lodge, 14, 0);
    pass(&mut sim, 30);
    let lodge = sim.town.buildings.last().unwrap().id;
    let keeper = sim.people.iter().find(|person| person.job == Some(lodge)).unwrap().id;
    sim.stores.amounts[3] = 40;
    let ids: Vec<u32> = sim.people.iter().filter(|person| person.id != keeper).map(|person| person.id).collect();
    for id in &ids[..8] {
        sim.make_bloom(*id, BloomSource::Cap).unwrap();
    }
    pass(&mut sim, 1_500);
    let hud = land(&sim);
    assert_eq!((hud.value, hud.limit), (6, 6), "as many as we can hold are left to be happy");
}

#[test]
fn nobody_in_bloom_becomes_a_keeper_and_nobody_looks_for_one_forever() {
    let mut sim = wood(90_000);
    pass(&mut sim, 30);
    for id in sim.people.iter().map(|person| person.id).collect::<Vec<_>>() {
        sim.make_bloom(id, BloomSource::Cap).unwrap();
    }
    let lodge = put(&mut sim, BuildingKind::Lodge, 14, 0);
    pass(&mut sim, 60);
    let keepers = |sim: &Sim| sim.building(lodge).unwrap().workers.len();
    let more = Command::SetWorkers { building: lodge, count: 1 };
    assert_eq!((keepers(&sim), sim.apply(&more)), (0, Err(Reject::NoHands)));
    // Somebody with a clear head is sent there at once.
    sim.people.iter_mut().find(|person| person.job.is_none()).unwrap().bloom = None;
    pass(&mut sim, 11);
    assert_eq!(keepers(&sim), 1);
}

#[test]
fn somebody_with_a_clear_head_takes_over_from_a_keeper_in_bloom() {
    let mut sim = wood(90_000);
    let lodge = put(&mut sim, BuildingKind::Lodge, 14, 0);
    pass(&mut sim, 30);
    let keepers =
        |sim: &Sim| -> Vec<u32> { sim.building(lodge).unwrap().workers.iter().map(|person| person.id).collect() };
    let before = keepers(&sim);
    assert_eq!(before.len(), 2);
    // Also somebody who was still on the rope with a load when they were chosen.
    let mut keeper = *sim.people.iter().find(|person| person.id == before[0]).unwrap();
    while !keeper.blooms() {
        sim.breathes_spores(&mut keeper);
    }
    assert_eq!(keeper.job, None);
    for id in &before {
        sim.make_bloom(*id, BloomSource::Cap).unwrap();
    }
    pass(&mut sim, 30);
    let after = keepers(&sim);
    assert!(!after.is_empty() && after.iter().all(|id| !before.contains(id)), "{before:?}, then {after:?}");
    // Whoever was told to stay free is not sent there either, even if nobody else would do.
    let free: Vec<u32> = sim.people.iter().filter(|person| person.job.is_none()).map(|person| person.id).collect();
    for id in free {
        sim.make_bloom(id, BloomSource::Cap);
    }
    for person in sim.people.iter_mut().filter(|person| person.job == Some(lodge)) {
        (person.job, person.kept_free) = (None, 9_999);
    }
    pass(&mut sim, 30);
    assert!(keepers(&sim).is_empty());
}

#[test]
fn an_empty_lodge_is_a_worry_once_nobody_free_could_be_a_keeper() {
    let mut sim = wood(90_000);
    pass(&mut sim, 30);
    let lodge = put(&mut sim, BuildingKind::Lodge, 14, 0);
    let others: Vec<u32> = sim.people.iter().filter(|person| person.job.is_none()).map(|person| person.id).collect();
    assert!(others.len() > 1);
    for id in others {
        sim.make_bloom(id, BloomSource::Cap).unwrap();
    }
    pass(&mut sim, 1);
    let keepers = sim.hud().people.jobs.into_iter().find(|job| job.job == Job::Keeper).unwrap();
    assert_eq!((keepers.filled, keepers.free, sim.unmanned()), (0, 0, vec![lodge]));
    assert!(sim.hud().people.idle > 1);
}

#[test]
fn the_herbs_for_those_whom_nobody_could_hold_are_not_for_the_beast() {
    let left = |blooming: usize| {
        let mut sim = wood(90_000);
        put(&mut sim, BuildingKind::Lodge, 14, 0);
        pass(&mut sim, 30);
        let lodge = sim.town.buildings.last().unwrap().id;
        // They are down there, where no keeper reaches them.
        let others: Vec<u32> = sim.people.iter().filter(|p| p.job != Some(lodge)).map(|person| person.id).collect();
        for id in &others[..blooming] {
            sim.make_bloom(*id, BloomSource::Cap).unwrap();
            let person = sim.people.iter_mut().find(|person| person.id == *id).unwrap();
            (person.place, person.act) = (Place::Ground, Act::Down { left: 9_999 });
        }
        let many = sim.blooming().count().saturating_sub(sim.people.iter().filter(|p| p.can_hold()).count());
        sim.stores.amounts[3] = many as i32 * BLOOM_HERBS + 3;
        for _ in 0..1_200 {
            sim.beast.health = FULL / 2;
            pass(&mut sim, 1);
        }
        (sim.stores.amounts[3], many as i32 * BLOOM_HERBS)
    };
    assert_eq!(left(0), (0, 0));
    let (herbs, kept) = left(8);
    assert!(kept > 0 && herbs == kept, "{herbs} of {kept}");
}

#[test]
fn whoever_gathers_there_breathes_as_much_as_the_place_promises_up_to_the_last_step() {
    for ahead in [2_000, 500, 100] {
        let mut sim = wood(ahead);
        let person = sim.people[0];
        let mut happy = 0;
        for _ in 0..1_000 {
            let mut one = person;
            sim.breathes_spores(&mut one);
            happy += i32::from(one.blooms());
        }
        assert!((happy - SPORES).abs() < 60, "{happy} of 1000, {ahead} before the edge");
    }
}

#[test]
fn the_call_of_the_wood_is_foretold_at_every_pace() {
    for pace in [Pace::Slow, Pace::Steady, Pace::Fast] {
        let mut sim = wood(640);
        blooming(&mut sim, 3);
        sim.beast.pace = pace;
        // It needs a moment to fall into its step.
        pass(&mut sim, 25);
        let said = land(&sim).edge.unwrap().calls_in;
        let mut ticks = 0;
        while !sim.wood_calls() {
            pass(&mut sim, 1);
            ticks += 1;
        }
        assert!(said.abs_diff(ticks) < 12, "{pace:?}: said {said}, was {ticks}");
    }
}

#[test]
fn nothing_else_begins_close_to_the_edge() {
    let mut sim = wood(690);
    sim.war.quiet = 10_000;
    sim.war.plans = vec![Plan { x: sim.beast.x, danger: 20, wyrm: false, scout: false }];
    pass(&mut sim, 30);
    assert!(sim.war.coming.is_none());
    assert!(sim.is_by_the_edge(sim.beast.x + 100_000));
    let mut sim = wood(2_000);
    sim.war.plans = vec![Plan { x: sim.beast.x, danger: 20, wyrm: false, scout: false }];
    sim.war.quiet = 10_000;
    pass(&mut sim, 30);
    let coming = sim.war.coming.clone().unwrap();
    assert!(coming.ahead && coming.foes.iter().all(|party| party.kind == FoeKind::Host), "{coming:?}");
}

#[test]
fn a_save_from_the_edge_goes_on_just_like_that() {
    let mut sim = wood(500);
    blooming(&mut sim, 5);
    steady(&mut sim);
    pass(&mut sim, 130);
    sim.apply(&Command::Brace { on: true }).unwrap();
    pass(&mut sim, 20);
    assert!(land(&sim).edge.unwrap().held > 0 && sim.frame()[Head::EdgeCalls as usize] == 1);
    let mut again = Sim::load(&sim.save()).unwrap();
    assert_eq!(run(&mut sim, 400), run(&mut again, 400));
    assert_eq!(sim.hash(), again.hash());
}

// ---------------------------------------------------------------- hosts

/// One of them has just climbed up next to somebody.
fn host_aboard(sim: &mut Sim) -> u32 {
    let id = sim.war.next_id();
    let host = Foe::new(id, FoeKind::Host, 0, 0, 0);
    sim.war.foes.push(Foe { place: Place::Back, aim: Aim::Kill, close: true, ..host });
    id
}

#[test]
fn a_host_puts_an_arm_around_one_after_the_other() {
    let mut sim = wood(90_000);
    host_aboard(&mut sim);
    let events = pass(&mut sim, 400);
    let happy = count(&events, |event| matches!(event, Event::Blooms { source: BloomSource::Host, .. }));
    assert!((2..=5).contains(&happy), "{happy}");
    assert_eq!(sim.people.len(), 12, "nobody is hurt");
    assert!(sim.people.iter().all(|person| person.life == FULL));
}

#[test]
fn guards_hold_back_from_hosts_up_here_and_a_shake_gets_rid_of_them() {
    let mut sim = wood(9_000);
    put(&mut sim, BuildingKind::Guardhouse, 14, 0);
    newcomers(&mut sim, 4);
    pass(&mut sim, 60);
    let ids: Vec<u32> = (0..6).map(|_| host_aboard(&mut sim)).collect();
    pass(&mut sim, 80);
    let up = |sim: &Sim| sim.war.aboard().filter(|foe| ids.contains(&foe.id) && foe.hostile()).count();
    assert_eq!(up(&sim), 6, "nobody lays a hand on them");
    let houses: i32 = sim.town.buildings.iter().map(|house| house.hp).sum();
    sim.apply(&Command::Brace { on: true }).unwrap();
    pass(&mut sim, 5);
    sim.apply(&Command::ShakeOff).unwrap();
    pass(&mut sim, SHAKE_OFF_TICKS + 5);
    let after: i32 = sim.town.buildings.iter().map(|house| house.hp).sum();
    assert!(up(&sim) <= 2 && after * 5 >= houses * 4, "{} are left, {after} of {houses}", up(&sim));
}

#[test]
fn whoever_kills_one_among_the_houses_stands_in_a_cloud() {
    let kill = |aboard: bool| {
        let mut happy = 0;
        for seed in 0..12 {
            let mut sim = wood(90_000);
            sim.rng = crate::rng::Rng::new([seed, 3], 1);
            let id = host_aboard(&mut sim);
            for person in &mut sim.people {
                (person.x, person.level, person.place) = (5_000, 0, Place::Back);
                person.act = Act::Stand { left: 90 };
            }
            let foe = sim.war.foes.iter_mut().find(|foe| foe.id == id).unwrap();
            foe.hp = 0;
            if !aboard {
                (foe.place, foe.x) = (Place::Ground, sim.beast.x);
            }
            run(&mut sim, 1);
            happy += sim.blooming().count();
        }
        happy
    };
    assert_eq!(kill(false), 0, "on the road it hurts nobody");
    assert!((50..=95).contains(&kill(true)), "{} of 144", kill(true));
}

#[test]
fn whoever_of_ours_lies_there_for_too_long_gets_up_and_smiles() {
    let mut sim = wood(90_000);
    let dead = sim.people.pop().unwrap();
    let name = dead.name();
    sim.lay_to_rest(&dead, Loss::Starved);
    // Nobody has time for them.
    for person in &mut sim.people {
        person.act = Act::Recover { at: None, x: person.x };
        person.life = DOWN_BELOW / 2;
    }
    let mut events = Vec::new();
    for _ in 0..DEAD_RISE + 5 {
        for person in &mut sim.people {
            person.life = DOWN_BELOW / 2;
        }
        events.extend(run(&mut sim, 1));
    }
    assert!(events.iter().any(|event| matches!(event, Event::DeadGetsUp { name: up, .. } if *up == name)));
    assert!(sim.war.bodies.is_empty() && sim.war.foes.iter().any(|foe| foe.kind == FoeKind::Host));
}

#[test]
fn the_fork_counts_our_roofs_and_our_free_hands() {
    let sim = wood(90_000);
    let catch = sim.bloom_catch();
    let roofs = sim.town.buildings.iter().filter(|house| house.roofed()).count() as i32;
    let hands = sim.people.iter().filter(|person| person.job.is_none()).count() as u32;
    assert_eq!((catch.amount, catch.hands), (roofs, hands));
    assert!(catch.suits, "{catch:?}");
}
