//! Rules of the Shallow Sea: what a deep lets pass, what its waves take, who swims, and
//! who reaches for our decks.

use super::{newcomers, put, rich_game, run};
use crate::Sim;
use crate::api::*;
use crate::beast::OpenWish;
use crate::foes::{Aim, Foe};
use crate::frame::{Head, MarkSlot, ResidentSlot};
use crate::raids::Plan;
use crate::route::{Landmark, Leg};
use crate::tales::Tales;
use crate::tuning::*;

/// A town of twelve in the middle of the Shallow Sea, with a single deep so many units
/// ahead that lets us pass with `holds` right now.
fn sea(ahead: i32, holds: i32) -> Sim {
    let mut sim = rich_game();
    newcomers(&mut sim, 6);
    sim.beast.x = 6_000_000;
    sim.route.frost_x = sim.beast.x - 9_000_000;
    sim.route.sites.clear();
    sim.guests.clear();
    sim.route.options.clear();
    (sim.route.before, sim.route.index) = (Some(Biome::Meadow), 3);
    (sim.route.leg.biome, sim.route.leg.start, sim.route.leg.length) = (Biome::Sea, 5_000_000, 9_000_000);
    (sim.beast.wish_pause, sim.war.wyrm_leg, sim.war.planned_for) = (u32::MAX, u32::MAX, 3);
    sim.war.plans.clear();
    sim.tales = Tales::new(i32::MAX, &[]);
    carefree(&mut sim);
    let mut deep = Landmark::new(MarkKind::Deep, sim.beast.x + ahead * 1_000 + DEEP_HALF);
    deep.holds = holds;
    sim.route.marks = vec![deep];
    run(&mut sim, 1);
    sim
}

/// Nobody wants for anything, and the beast walks on.
fn carefree(sim: &mut Sim) {
    (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
    for person in &mut sim.people {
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

/// Until something has happened, and all that has happened by then.
fn until(sim: &mut Sim, happens: impl Fn(&Event) -> bool) -> Vec<Event> {
    let mut events = Vec::new();
    while !events.iter().any(&happens) {
        events.extend(pass(sim, 1));
        assert!(events.len() < 9_000 && sim.tick < 9_000, "it never happens");
    }
    events
}

fn deep(sim: &Sim) -> DeepHud {
    sim.hud().land.and_then(|land| land.deep).expect("a deep ahead")
}

fn frame(sim: &mut Sim) -> Vec<i32> {
    sim.write_frame();
    sim.frame().to_vec()
}

fn load(sim: &Sim) -> i32 {
    sim.load_with(sim.stores.amounts)
}

/// Nobody stands where a wave could get at them, and the crowd weighs always the same.
fn hold_on(sim: &mut Sim) {
    sim.apply(&Command::Brace { on: true }).unwrap();
}

fn waves(events: &[Event]) -> Vec<(u32, Goods, u32, usize)> {
    let wave = |event: &Event| match event {
        Event::Wave { number, goods, hurt, names, .. } => Some((*number, *goods, *hurt, names.len())),
        _ => None,
    };
    events.iter().filter_map(wave).collect()
}

// ------------------------------------------------------------------ the marks

#[test]
fn a_mark_tells_what_passes_when_we_get_there_and_the_ebb_raises_it() {
    let mut sim = sea(600, 250);
    let told = deep(&sim);
    assert!(told.ticks.abs_diff(600_000 / sim.beast.speed.cast_unsigned()) <= 1);
    assert_eq!(told.holds, 250 + ((told.ticks + 1) / EBB_TICKS).cast_signed());
    assert_eq!(told.over, load(&sim) - told.holds);
    // It is kept to the tick.
    let events = until(&mut sim, |event| matches!(event, Event::DeepBegins { .. }));
    assert!(sim.in_deep() && !events.is_empty());
    assert!((deep(&sim).holds - told.holds).abs() <= 1, "{} instead of {}", deep(&sim).holds, told.holds);

    // Whoever stands before it sees the mark rise by one permille every EBB_TICKS.
    let mut sim = sea(600, 700);
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    pass(&mut sim, 60);
    let before = deep(&sim).holds;
    pass(&mut sim, 100);
    assert_eq!(deep(&sim).holds - before, 100 / EBB_TICKS.cast_signed());
}

#[test]
fn whoever_is_still_down_there_is_weighed_as_well() {
    let mut sim = sea(1_500, 200);
    let (before, all) = (deep(&sim).over, sim.balance().weight);
    assert!(before > 0);
    for person in &mut sim.people[..3] {
        person.place = Place::Ground;
    }
    sim.feel_crowd();
    assert_eq!(sim.balance().weight, all - 3 * PERSON_WEIGHT);
    assert!((deep(&sim).over - before).abs() <= 1, "{} and {before}", deep(&sim).over);
}

#[test]
fn whoever_waits_as_long_as_we_are_told_gets_across_dry() {
    let mut sim = sea(200, 0);
    let light = load(&sim) - 60;
    sim.route.marks[0].holds = light;
    let told = deep(&sim);
    assert!(told.over > 0 && told.waits == told.over.cast_unsigned() * EBB_TICKS, "{told:?}");
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    pass(&mut sim, told.waits + 20);
    sim.apply(&Command::SetPace { pace: Pace::Steady }).unwrap();
    assert_eq!(deep(&sim).over, 0);
    let events = until(&mut sim, |event| matches!(event, Event::DeepEnds { .. }));
    assert!(events.contains(&Event::DeepEnds { dry: true, goods: [0; 4] }), "{events:?}");
    assert!(sim.is_clean());
}

#[test]
fn with_too_much_on_its_back_the_beast_swallows_water() {
    let mut sim = sea(200, 0);
    hold_on(&mut sim);
    let before = sim.beast.health;
    let told = deep(&sim);
    assert!(told.over > 200 && told.chokes > 0);
    let events = until(&mut sim, |event| matches!(event, Event::DeepEnds { .. }));
    let chokes = events.iter().map(|event| if let Event::Wave { chokes, .. } = event { *chokes } else { 0 });
    let chokes: i32 = chokes.sum();
    // Lighter with every wave, and the ebb helps a little.
    assert!((told.chokes - 12..=told.chokes + 6).contains(&chokes), "{chokes} instead of {}", told.chokes);
    assert!((before - sim.beast.health - chokes * 1_000).abs() < 20_000, "{}", before - sim.beast.health);
    assert!(sim.beast.harms[Downfall::Burden.index()] > 0);
}

#[test]
fn what_goes_overboard_gets_us_across() {
    let mut sim = sea(200, 0);
    sim.stores.amounts = [20, 30, 30, 5];
    sim.route.marks[0].holds = load(&sim) - 100;
    let before = deep(&sim).over;
    assert!(before > 50);
    sim.apply(&Command::Discard { good: Good::Stone, amount: 20 }).unwrap();
    let lighter = 20 * GOODS_WEIGHT[1] * 1_000 / sim.comfort();
    // Both are rounded.
    assert!((deep(&sim).over - (before - lighter).max(0)).abs() <= 1, "{} after {before} - {lighter}", deep(&sim).over);
}

// ------------------------------------------------------------------ the waves

#[test]
fn the_waves_take_what_they_were_said_to_take() {
    for over in [30, 90, 420] {
        let mut sim = sea(60, 0);
        sim.stores.amounts = [40, 12, 50, 9];
        put(&mut sim, BuildingKind::Store, 17, 0);
        put(&mut sim, BuildingKind::Tent, 0, 0);
        sim.route.marks[0].holds = load(&sim) - over;
        until(&mut sim, |event| matches!(event, Event::DeepBegins { .. }));
        hold_on(&mut sim);
        let (told, before) = (deep(&sim), sim.stores.amounts);
        assert_eq!((told.waves, told.ticks), (3, 0));
        let events = until(&mut sim, |event| matches!(event, Event::DeepEnds { .. }));
        // Nobody eats or fetches anything while all hold on.
        let taken: Goods = std::array::from_fn(|good| before[good] - sim.stores.amounts[good]);
        assert_eq!(taken, told.takes, "{over}");
        let waves = waves(&events);
        assert_eq!(waves.iter().map(|wave| wave.0).collect::<Vec<_>>(), [1, 2, 3]);
        assert_eq!(waves.iter().map(|wave| wave.2).max(), Some(told.hurt), "{over}");
        let torn = |event: &Event| match event {
            Event::BuildingLost { id, thrown: true, .. } => Some(*id),
            _ => None,
        };
        assert_eq!(events.iter().find_map(torn), told.tears, "{over}");
        assert_eq!(told.tears.is_some(), over == 420, "{over}");
        assert!(waves.iter().all(|wave| wave.3 == 0), "all have held on");
        assert!(!sim.is_clean());
    }
}

#[test]
fn high_decks_and_tar_stay_dry() {
    let mut sim = sea(40, 0);
    // All our storage but that of the hearth stands high.
    put(&mut sim, BuildingKind::Deck, 14, 0);
    put(&mut sim, BuildingKind::Store, 14, 1);
    let wet = deep(&sim);
    let lower = {
        let mut sim = sea(40, 0);
        put(&mut sim, BuildingKind::Store, 14, 0);
        deep(&sim)
    };
    assert!(wet.takes[0] < lower.takes[0], "{:?} {:?}", wet.takes, lower.takes);
    let mut sim = sea(40, 0);
    let id = put(&mut sim, BuildingKind::Store, 14, 0);
    let store = sim.town.get_mut(id).unwrap();
    store.begin_improving();
    (store.work_left, store.improving, store.moved) = (0, false, false);
    assert!(deep(&sim).takes[0] < lower.takes[0]);
}

#[test]
fn a_wave_washes_those_overboard_who_do_not_hold_on() {
    let washed = |braces: bool| {
        let mut count = 0;
        for start in 0..12 {
            let mut sim = sea(20 + start, 0);
            sim.route.marks[0].holds = load(&sim) - 200;
            if braces {
                hold_on(&mut sim);
            }
            let events = until(&mut sim, |event| matches!(event, Event::DeepEnds { .. }));
            count += waves(&events).iter().map(|wave| wave.3).sum::<usize>();
        }
        count
    };
    assert_eq!(washed(true), 0);
    assert!(washed(false) > 12, "{}", washed(false));
}

#[test]
fn one_rope_always_holds_for_those_who_swim() {
    let mut sim = sea(20, 0);
    sim.route.marks[0].holds = load(&sim) - 400;
    for building in &mut sim.town.buildings {
        building.hp = FULL / 3;
    }
    until(&mut sim, |event| matches!(event, Event::DeepEnds { .. }));
    assert!(sim.town.ropes().next().is_some());
}

#[test]
fn whoever_stands_in_a_deep_gets_one_wave_after_the_other() {
    let mut sim = sea(20, 0);
    until(&mut sim, |event| matches!(event, Event::DeepBegins { .. }));
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    let events = pass(&mut sim, 60 + 5 * WAVE_AGAIN);
    assert!(waves(&events).len() >= 5, "{:?}", waves(&events));
    let hud = deep(&sim);
    assert_eq!(hud.out, None);
    assert!(hud.next.is_some_and(|next| next <= WAVE_AGAIN));
}

#[test]
fn whoever_dawdles_is_told_of_every_wave() {
    for pace in [Pace::Slow, Pace::Steady] {
        let mut sim = sea(20, 0);
        sim.beast.pace = pace;
        until(&mut sim, |event| matches!(event, Event::DeepBegins { .. }));
        let mut count = 0;
        while sim.in_deep() {
            let (told, more) = (deep(&sim).next, deep(&sim).waves);
            if !waves(&pass(&mut sim, 1)).is_empty() {
                count += 1;
                assert!(told.is_some_and(|ticks| ticks <= 2) && more > 0, "{pace:?}: wave {count}, told {told:?}");
            }
        }
        assert!(if pace == Pace::Slow { count > 3 } else { count == 3 }, "{pace:?}: {count}");
    }
}

#[test]
fn the_sea_ends_at_the_last_gate_also_when_we_travel_on() {
    let mut sim = sea(5_000, 0);
    sim.route.marks.clear();
    (sim.route.index, sim.war.planned_for) = (LEGS - 1, LEGS - 1);
    sim.route.leg.length = sim.beast.x - sim.route.leg.start + GATE_BEFORE_END + 60_000;
    let gate = sim.route.land_ends();
    while sim.outcome().is_none() {
        assert_eq!((sim.at_sea(), sim.hud().land.is_some()), (sim.beast.x < gate, sim.beast.x < gate));
        pass(&mut sim, 1);
    }
    sim.apply(&Command::TravelOn).unwrap();
    pass(&mut sim, 20);
    assert!(!sim.at_sea() && !sim.wet_at(sim.beast.x) && sim.hud().land.is_none());
}

#[test]
fn whoever_swims_to_the_shore_has_ground_below_the_feet() {
    let mut sim = sea(5_000, 0);
    sim.route.marks.clear();
    let id = overboard(&mut sim, 0);
    // The border lies behind us, and between them and us.
    let border = sim.beast.x - 100_000;
    sim.route.leg.start = border;
    (sim.route.leg.biome, sim.route.before) = (Biome::Meadow, Some(Biome::Sea));
    let events = pass(&mut sim, SWIM_TICKS + 60);
    assert!(!events.iter().any(|event| matches!(event, Event::PersonLost { .. })), "{events:?}");
    assert_eq!(sim.person(id).unwrap().swims, 0);
}

#[test]
fn the_next_wave_comes_when_it_was_said_to_come() {
    let mut sim = sea(20, 0);
    until(&mut sim, |event| matches!(event, Event::DeepBegins { .. }));
    hold_on(&mut sim);
    for number in 1..=3 {
        let told = deep(&sim).next.expect("one more");
        assert_eq!(frame(&mut sim)[Head::Wave as usize], told.cast_signed());
        let start = sim.tick;
        until(&mut sim, |event| matches!(event, Event::Wave { number: n, .. } if *n == number));
        assert!((sim.tick - start).abs_diff(told) <= 2, "wave {number}: {told} said, {} taken", sim.tick - start);
    }
    assert_eq!((deep(&sim).next, deep(&sim).waves), (None, 0));
}

// ---------------------------------------------------------------- in the water

/// Puts somebody into the water beside the beast.
fn overboard(sim: &mut Sim, index: usize) -> u32 {
    let mut person = sim.people[index];
    (person.x, person.place) = (sim.beast.x - 150_000, Place::Ground);
    sim.begins_to_swim(&mut person);
    sim.people[index] = person;
    person.id
}

#[test]
fn whoever_swims_comes_home_if_we_wait_and_not_otherwise() {
    for (pace, saved) in [(Pace::Rest, true), (Pace::Slow, true), (Pace::Steady, false), (Pace::Fast, false)] {
        let mut sim = sea(5_000, 0);
        sim.beast.pace = pace;
        pass(&mut sim, 40);
        let id = overboard(&mut sim, 0);
        let worry = |sim: &Sim| sim.hud().alerts.into_iter().find(|alert| alert.code == AlertCode::Swims);
        assert_eq!(worry(&sim).and_then(|alert| alert.subject), Some(id));
        let events = pass(&mut sim, SWIM_TICKS + 60);
        let home = events.iter().any(|event| matches!(event, Event::CaughtUp { .. }));
        let drowned = events.iter().any(|event| matches!(event, Event::PersonLost { loss: Loss::Drowned, .. }));
        assert_eq!((home, drowned), (saved, !saved), "{pace:?}");
        assert_eq!(sim.person(id).is_some(), saved);
        assert_eq!(worry(&sim).map(|alert| alert.code), None);
    }
}

#[test]
fn a_broken_rope_is_tied_together_for_whoever_swims_whatever_else_goes_on() {
    let mut sim = sea(5_000, 0);
    sim.beast.pace = Pace::Rest;
    pass(&mut sim, 40);
    let lift = sim.town.ropes().next().unwrap().0;
    let id = overboard(&mut sim, 0);
    sim.town.get_mut(lift).unwrap().hp = 290_000;
    // Nobody has a free hand, somebody is announced, and there is no wood.
    let post = sim.town.buildings.iter().find(|house| house.kind == BuildingKind::Hearth).unwrap().id;
    for person in sim.people.iter_mut().filter(|person| person.id != id) {
        person.job = Some(post);
    }
    sim.stores.amounts = [0, 0, 60, 0];
    sim.announce(vec![FoeCount { kind: FoeKind::OldHeron, count: 1 }], true);
    let events = until(&mut sim, |event| matches!(event, Event::CaughtUp { .. } | Event::PersonLost { .. }));
    assert!(events.iter().any(|event| matches!(event, Event::CaughtUp { .. })), "{events:?}");
}

#[test]
fn no_wave_takes_the_last_rope_that_holds() {
    let mut tried = 0;
    for col in 0..20 {
        let mut sim = sea(5_000, 0);
        if sim.town.fits(BuildingKind::Lift, col, 0, None).is_err() {
            continue;
        }
        tried += 1;
        let second = super::put(&mut sim, BuildingKind::Lift, col, 0);
        assert_eq!(sim.town.ropes().count(), 2);
        for number in 0..3 {
            sim.roll_over(number, 900);
        }
        assert!(sim.town.ropes().next().is_some() && sim.town.get(second).is_some(), "in column {col}");
    }
    assert!(tried > 3);
}

#[test]
fn water_breaks_no_bones() {
    let mut sim = sea(5_000, 0);
    let life = sim.people[0].life;
    sim.throw_off(0, Loss::Shaken);
    let id = sim.people[0].id;
    let events = until(&mut sim, |event| matches!(event, Event::Swims { .. }));
    assert!(events.iter().any(|event| matches!(event, Event::Swims { ticks: SWIM_TICKS, .. })));
    assert!(sim.person(id).unwrap().life >= life);
    let frame = frame(&mut sim);
    let row = frame[Head::ResidentsAt as usize] as usize;
    assert!(frame[row + ResidentSlot::Swims as usize] > 900);
}

/// Fish, so many units ahead.
fn shoal(sim: &mut Sim, ahead: i32) -> u32 {
    sim.route.add_find(sim.beast.x + ahead * 1_000, SiteKind::Berries, 30);
    sim.route.sites[0].id
}

#[test]
fn boats_keep_their_promise_and_nobody_pushes_off_before_a_deep() {
    let mut sim = sea(2_000, 0);
    let id = shoal(&mut sim, 400);
    put(&mut sim, BuildingKind::Store, 17, 0);
    sim.apply(&Command::MarkSite { site: id, on: true }).unwrap();
    let events = pass(&mut sim, 700);
    assert!(events.iter().any(|event| matches!(event, Event::Delivered { good: Good::Food, .. })), "{events:?}");
    assert!(!events.iter().any(|event| matches!(event, Event::PersonLost { .. })));

    let mut sim = sea(90, 0);
    pass(&mut sim, 20);
    let id = shoal(&mut sim, 200);
    sim.apply(&Command::MarkSite { site: id, on: true }).unwrap();
    assert_eq!(sim.site(id).and_then(|site| site.hindrance), Some(Hindrance::Deep));
}

// ----------------------------------------------------------------- the Herons

fn heron(sim: &mut Sim, kind: FoeKind, x: i32) -> u32 {
    let id = sim.war.next_id();
    let post = sim.heron_post(0);
    sim.war.foes.push(Foe::new(id, kind, 0, sim.beast.x + x * 1_000, post));
    id
}

/// A deck with a store on it, and nobody up there.
fn high_store(sim: &mut Sim) {
    put(sim, BuildingKind::Deck, 14, 0);
    put(sim, BuildingKind::Store, 14, 1);
}

#[test]
fn a_heron_fishes_in_what_stands_high() {
    let mut sim = sea(5_000, 0);
    high_store(&mut sim);
    let id = heron(&mut sim, FoeKind::Heron, 420);
    let before = sim.stores.used();
    let mut reached = false;
    for _ in 0..260 {
        pass(&mut sim, 1);
        reached |= sim.war.foe(id).is_some_and(|foe| foe.act == FoeAct::Reach);
    }
    let carried = sim.war.foe(id).and_then(|foe| foe.carry).map_or(0, |(_, amount)| amount);
    assert!(reached && carried >= HERON_LOOT, "{carried}");
    assert!(sim.stores.used() <= before - carried + 4);
    // It falls, and we have it all again.
    sim.strike(id, 99, None);
    let events = pass(&mut sim, 1);
    assert!(events.iter().any(|event| matches!(event, Event::LootWon { .. })), "{events:?}");
}

#[test]
fn whoever_is_hooked_comes_back_when_the_heron_falls_and_is_gone_when_it_gets_away() {
    for falls in [true, false] {
        let mut sim = sea(5_000, 0);
        let id = heron(&mut sim, FoeKind::Heron, 60);
        let person = sim.people.remove(0);
        let count = sim.people.len();
        sim.lands.sea.baskets.push((id, person));
        if falls {
            sim.strike(id, 99, None);
            let events = pass(&mut sim, 1);
            let spills = |event: &Event| matches!(event, Event::BasketSpills { names, .. } if names.len() == 1);
            assert!(events.iter().any(spills), "{events:?}");
            assert_eq!(sim.people.len(), count + 1);
            pass(&mut sim, 20);
            assert!(sim.person(person.id).unwrap().swims > 0);
        } else {
            sim.war.foe_mut(id).unwrap().aim = Aim::Flee;
            let events = until(&mut sim, |event| matches!(event, Event::PersonLost { loss: Loss::Taken, .. }));
            assert!(!events.is_empty());
            assert_eq!(sim.people.len(), count);
        }
    }
}

#[test]
fn it_is_not_over_while_the_last_of_us_sits_in_a_basket() {
    for falls in [true, false] {
        let mut sim = sea(5_000, 0);
        let id = heron(&mut sim, FoeKind::Heron, 60);
        let last = sim.people.remove(0);
        sim.people.clear();
        sim.lands.sea.baskets.push((id, last));
        pass(&mut sim, 40);
        assert!(sim.outcome.is_none() && sim.war.foe(id).is_some());
        if falls {
            sim.strike(id, 99, None);
            pass(&mut sim, 1);
            assert!(sim.outcome.is_none() && sim.people.len() == 1);
        } else {
            sim.war.foe_mut(id).unwrap().aim = Aim::Flee;
            until(&mut sim, |event| matches!(event, Event::PersonLost { loss: Loss::Taken, .. }));
            pass(&mut sim, 1);
            assert_eq!(sim.outcome.as_ref().map(|outcome| outcome.kind), Some(OutcomeKind::Abandoned));
        }
    }
}

#[test]
fn a_stomp_makes_a_wave_that_topples_whoever_stands_on_stilts() {
    let mut sim = sea(5_000, 0);
    let (near, far) = (heron(&mut sim, FoeKind::Heron, 200), heron(&mut sim, FoeKind::Heron, -90));
    let old = heron(&mut sim, FoeKind::OldHeron, 0);
    assert!(sim.under_hooves().contains(&near) && !sim.under_hooves().contains(&far));
    sim.apply(&Command::Stomp).unwrap();
    pass(&mut sim, 10);
    assert!(sim.war.foe(near).is_none() && sim.war.foe(far).is_some());
    let old = sim.war.foe(old).expect("she stands for one more");
    assert_eq!(old.hp, FoeKind::OldHeron.spec().hp - STOMP_HARM);
    // On dry land hooves only hit what is below them.
    sim.route.leg.biome = Biome::Meadow;
    let near = heron(&mut sim, FoeKind::Heron, 200);
    assert!(!sim.under_hooves().contains(&near));
}

#[test]
fn herons_do_not_follow_us_into_a_deep() {
    let mut sim = sea(60, 2_000);
    let id = heron(&mut sim, FoeKind::Heron, 120);
    let events = until(&mut sim, |event| matches!(event, Event::HeronsStay { .. }));
    assert!(sim.in_deep() && events.contains(&Event::HeronsStay { count: 1, ashore: false }));
    assert!(sim.war.foe(id).is_none_or(|foe| foe.aim == Aim::Flee));
}

#[test]
fn nobody_is_forgotten_in_a_basket_at_the_last_gate() {
    let mut sim = sea(5_000, 0);
    sim.route.marks.clear();
    (sim.route.index, sim.route.next, sim.war.planned_for) = (LEGS - 1, None, LEGS - 1);
    sim.route.leg.length = sim.beast.x - sim.route.leg.start + GATE_BEFORE_END + 60_000;
    let id = heron(&mut sim, FoeKind::Heron, 60);
    let person = sim.people.remove(0);
    let count = sim.people.len();
    sim.lands.sea.baskets.push((id, person));
    let mut events = until(&mut sim, |event| matches!(event, Event::Ended { .. }));
    assert!(events.iter().any(|event| matches!(event, Event::BasketSpills { .. })), "{events:?}");
    let outcome = sim.outcome.clone().unwrap();
    assert_eq!((outcome.kind, outcome.people as usize), (OutcomeKind::Arrived, count + 1));
    events.extend(pass(&mut sim, 300));
    assert!(!events.iter().any(|event| matches!(event, Event::PersonLost { .. })), "{events:?}");
}

#[test]
fn herons_let_go_of_a_basket_at_the_edge_of_a_deep() {
    let mut sim = sea(60, 2_000);
    let id = heron(&mut sim, FoeKind::Heron, 60);
    let person = sim.people.remove(0);
    let count = sim.people.len();
    sim.lands.sea.baskets.push((id, person));
    // It is on its way home already.
    sim.war.foe_mut(id).unwrap().aim = Aim::Flee;
    let events = until(&mut sim, |event| matches!(event, Event::HeronsStay { .. }));
    let spills = |event: &Event| matches!(event, Event::BasketSpills { names, found: None, .. } if names.len() == 1);
    assert!(events.iter().any(spills), "{events:?}");
    pass(&mut sim, 20);
    assert!(sim.people.len() == count + 1 && sim.person(person.id).unwrap().swims > 0);
}

#[test]
fn the_countdown_to_a_deep_does_not_jump_while_the_beast_changes_its_pace() {
    let mut sim = sea(1_500, 700);
    let told = |sim: &Sim| sim.hud().land.unwrap().deep.unwrap().ticks;
    let mut last = told(&sim);
    for pace in [Pace::Rest, Pace::Steady] {
        sim.apply(&Command::SetPace { pace }).unwrap();
        for _ in 0..60 {
            pass(&mut sim, 1);
            let now = told(&sim);
            assert!(now.abs_diff(last) < 40, "{last} and then {now}");
            last = now;
        }
    }
}

#[test]
fn their_lamps_give_them_away_at_night() {
    let known = |kind: FoeKind| {
        let mut sim = sea(5_000, 0);
        // The middle of the night.
        sim.sky.time = DAY_TICKS - DAY[3] / 2;
        sim.announce(vec![FoeCount { kind, count: 3 }], false);
        sim.take_events().iter().any(|event| matches!(event, Event::RaidComing { known: true, .. }))
    };
    assert!(known(FoeKind::Heron) && known(FoeKind::Host) && !known(FoeKind::Reaver));
}

#[test]
fn the_beast_wants_no_slow_walk_where_dawdling_costs_a_wave() {
    let wants = |ahead: i32| {
        let mut sim = sea(ahead, 2_000);
        sim.beast.stamina = FULL / 2;
        let mut slows = 0;
        for _ in 0..200 {
            slows += u32::from(matches!(sim.think_of_wish(), Some(Wish::Rest | Wish::Stroll)));
        }
        slows
    };
    assert!(wants(2_000) > 50 && wants(200) == 0);
    // One it has made before that ends there, and nobody bears a grudge.
    let mut sim = sea(310, 2_000);
    sim.beast.wish = Some(OpenWish::new(Wish::Stroll));
    pass(&mut sim, 10);
    assert!(sim.beast.wish.is_none() && sim.beast.memory == 0);
}

#[test]
fn herons_never_leave_the_water() {
    let mut sim = sea(5_000, 0);
    let ends = |sim: &mut Sim, ahead: i32| sim.route.leg.length = sim.beast.x - sim.route.leg.start + ahead;
    // Whoever waited for us beyond the shore would stand there on dry land.
    ends(&mut sim, HERONS_STAND / 2);
    assert!(!sim.wet_side(true, 0) && !sim.wet_side(false, 0));
    // Nobody comes at all if the shore or a deep is near.
    assert!(!sim.room_to_wade());
    ends(&mut sim, HERONS_NEED);
    assert!(sim.room_to_wade() && sim.wet_side(true, 0));
    assert!(sim.wet_at(sim.in_the_water(sim.beast.x + 2 * HERONS_NEED)));
    sim.route.marks[0].x = sim.beast.x + HERONS_NEED;
    assert!(!sim.room_to_wade());
    // And where the sea has only just begun nobody wades after us through a meadow.
    let start = sim.beast.x - FOE_BEHIND / 2;
    (sim.route.leg.start, sim.route.leg.length) = (start, 9_000_000);
    assert!(sim.wet_side(true, 0) && sim.wet_side(false, 0));
    let id = heron(&mut sim, FoeKind::Heron, 120);
    ends(&mut sim, 2_000);
    sim.route.next = Some(Leg { biome: Biome::Meadow, start: sim.route.leg.end(), ..sim.route.leg });
    let events = until(&mut sim, |event| matches!(event, Event::HeronsStay { .. }));
    assert!(!sim.at_sea() && events.contains(&Event::HeronsStay { count: 1, ashore: true }));
    assert!(sim.war.foe(id).is_none_or(|foe| foe.aim == Aim::Flee));
}

#[test]
fn no_attack_is_announced_in_a_deep() {
    let mut sim = sea(30, 2_000);
    until(&mut sim, |event| matches!(event, Event::DeepBegins { .. }));
    (sim.war.plans, sim.war.quiet) = (vec![Plan { x: sim.beast.x, danger: 20, wyrm: false, scout: false }], 9_999);
    let mut events = Vec::new();
    while sim.in_deep() {
        assert!(!events.iter().any(|event| matches!(event, Event::RaidComing { .. })));
        events = pass(&mut sim, 1);
    }
    events.extend(pass(&mut sim, 30));
    let herons = |event: &Event| matches!(event, Event::RaidComing { foes, .. } if foes.iter().all(|party| party.kind.spec().stilts));
    assert!(events.iter().any(herons), "{events:?}");
}

#[test]
fn somebody_we_believed_lost_may_sit_in_the_basket_of_the_old_one() {
    let mut found = 0;
    for seed in 0..24 {
        let mut sim = sea(5_000, 0);
        sim.people[2].gone = Some(Loss::LeftBehind);
        let name = sim.people[2].name();
        // Every time with other luck.
        pass(&mut sim, 1 + 3 * seed);
        let (count, lost) = (sim.people.len(), sim.record.people_lost);
        let id = heron(&mut sim, FoeKind::OldHeron, 80);
        sim.strike(id, 99, None);
        let events = pass(&mut sim, 1);
        let back = |event: &Event| matches!(event, Event::BasketSpills { found: Some(who), .. } if *who == name);
        if events.iter().any(back) {
            found += 1;
            assert_eq!((sim.people.len(), sim.record.people_lost), (count + 1, lost - 1));
            assert!(sim.record.book.iter().all(|entry| entry.name != name || entry.fate.is_none()));
        }
    }
    assert!((4..=20).contains(&found), "{found}");
}

#[test]
fn whoever_still_walks_away_down_there_does_not_sit_in_a_basket() {
    for turn in 0..12 {
        let mut sim = sea(5_000, 0);
        let id = sim.people[2].id;
        let road = sim.beast.x - 100_000;
        (sim.people[2].place, sim.people[2].x, sim.people[2].gone) = (Place::Ground, road, Some(Loss::GaveUp));
        pass(&mut sim, 1 + 3 * turn);
        assert!(sim.guests.iter().any(|guest| guest.id == id));
        let old = heron(&mut sim, FoeKind::OldHeron, 80);
        sim.strike(old, 99, None);
        pass(&mut sim, 1);
        assert!(sim.person(id).is_none(), "twice in the picture");
    }
}

// ------------------------------------------------------------- the land itself

#[test]
fn the_sea_carries_half_of_us_and_washes_the_red_off() {
    let mut sim = sea(5_000, 0);
    sim.stores.amounts = [60, 220, 40, 5];
    run(&mut sim, 1);
    let there = (sim.hud().load.tires, sim.strain(Pace::Steady));
    sim.route.leg.biome = Biome::Meadow;
    run(&mut sim, 1);
    let ashore = (sim.hud().load.tires, sim.strain(Pace::Steady));
    assert!(there.0 < ashore.0 && there.1 < ashore.1, "{there:?} {ashore:?}");
}

#[test]
fn every_sea_has_two_deeps_with_room_for_the_herons_and_things_that_drift_by() {
    let mut seen = 0;
    for seed in 0..120 {
        let mut sim =
            Sim::new(&NewGame { seed: format!("sea {seed}"), beast_name: "Shaggs".into(), known: Vec::new() });
        for _ in 0..5 {
            let Some(option) = sim.route.options.iter().position(|leg: &Leg| leg.biome == Biome::Sea) else {
                sim.beast.x = sim.route.leg.end() - 1_000;
                sim.route.frost_x = sim.beast.x - 5_000_000;
                run(&mut sim, 60);
                continue;
            };
            sim.apply(&Command::ChooseRoute { option: option as u8 }).unwrap();
            sim.beast.x = sim.route.leg.end() - 1_000;
            sim.route.frost_x = sim.beast.x - 5_000_000;
            run(&mut sim, 60);
            assert_eq!(sim.route.leg.biome, Biome::Sea);
            let deeps: Vec<&Landmark> = sim.route.marks.iter().filter(|mark| mark.kind == MarkKind::Deep).collect();
            assert_eq!(deeps.len(), 2);
            let shallow = [deeps[1].x - deeps[0].x - 2 * DEEP_HALF, sim.route.leg.end() - deeps[1].x - DEEP_HALF];
            assert!(shallow.iter().all(|way| *way >= HERONS_NEED), "{shallow:?}");
            let steady = sim.route.leg.climbs(PACE_SPEED[Pace::Steady.index()]);
            for (turn, deep) in deeps.into_iter().enumerate() {
                let (least, most) = DEEP_HOLDS[turn];
                let ticks = (deep.x - deep.half() - sim.route.leg.start) / steady;
                let holds = deep.holds + ticks / EBB_TICKS.cast_signed();
                assert!((least - 1..=most + 1).contains(&holds), "{holds}");
            }
            let drifts = sim.route.sites.iter().filter(|site| site.find && site.biome == Biome::Sea).count();
            assert!((3..=9).contains(&drifts), "{drifts}");
            seen += 1;
            break;
        }
    }
    assert!(seen > 20, "{seen}");
}

#[test]
fn a_mark_in_the_picture_shows_what_the_line_says() {
    let mut sim = sea(300, 0);
    let told = deep(&sim);
    let frame = frame(&mut sim);
    let row = frame[Head::MarksAt as usize] as usize;
    assert_eq!(frame[row + MarkSlot::Holds as usize], told.holds);
    assert_eq!(frame[row + MarkSlot::Over as usize], told.over);
    let hud = sim.hud();
    assert_eq!((hud.route.marks[0].holds, hud.route.marks[0].over), (Some(told.holds), Some(told.over)));
    assert_eq!(hud.route.marks[0].width, 2 * DEEP_HALF / 1_000);
}

#[test]
fn saving_in_the_middle_of_a_deep_changes_nothing() {
    let mut sim = sea(20, 0);
    until(&mut sim, |event| matches!(event, Event::Wave { .. }));
    overboard(&mut sim, 1);
    let id = heron(&mut sim, FoeKind::OldHeron, 80);
    let person = sim.people.remove(3);
    sim.lands.sea.baskets.push((id, person));
    let mut again = Sim::load(&sim.save()).unwrap();
    assert_eq!(again.hash(), sim.hash());
    run(&mut sim, 200);
    run(&mut again, 200);
    assert_eq!(again.hash(), sim.hash());
}

// -------------------------------------------------------------------- the places

#[test]
fn what_we_give_to_the_sea_it_gives_back_at_every_mark() {
    let mut sim = sea(300, 500);
    let before = deep(&sim).holds;
    sim.lands.sea.gift += TIDE_GIFT;
    assert_eq!(deep(&sim).holds, before + TIDE_GIFT);
}

#[test]
fn the_chair_weighs_on_us_until_the_road_has_to_burn() {
    let mut sim = sea(5_000, 0);
    let before = sim.balance().weight;
    let id = sim.people[0].id;
    sim.tales.legacy.chair = Some(id);
    assert_eq!(sim.balance().weight, before + CHAIR_WEIGHT);
    // With wood it stays where it is.
    sim.stores.amounts = [60, 0, 30, 0];
    assert!(!sim.hud().deeds.burn.chair);
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    assert!(sim.tales.legacy.chair.is_some());
    sim.road_fire.wait = 0;
    sim.stores.amounts = [0, 0, 30, 0];
    // Without, the button says what will burn.
    assert!(sim.hud().deeds.burn.chair);
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    let events = sim.take_events();
    assert!(events.iter().any(|event| matches!(event, Event::Aftermath { what: Aftermath::ChairBurnt, .. })));
    assert!(sim.tales.legacy.chair.is_none() && sim.road_fire.left > 0);
    assert_eq!(sim.stores.amounts[0], 0);
}

#[test]
fn somebody_has_seen_the_light() {
    let mut sim = sea(5_000, 0);
    sim.tales.legacy.light = true;
    sim.route.leg.biome = Biome::Meadow;
    sim.route.index += 1;
    let events = pass(&mut sim, 1);
    assert!(events.iter().any(|event| matches!(event, Event::Aftermath { what: Aftermath::LightSeen, .. })));
    assert_eq!(sim.route.sites.iter().filter(|site| site.kind == SiteKind::Travellers).count(), 1);
    assert!(!sim.tales.legacy.light);
}
