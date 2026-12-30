//! Better grades of buildings, and whose names they bear.

use super::*;
use crate::names;

const KINDS: [BuildingKind; IMPROVED.len()] = [
    BuildingKind::Tent,
    BuildingKind::House,
    BuildingKind::Lift,
    BuildingKind::Garden,
    BuildingKind::Deck,
    BuildingKind::Lodge,
    BuildingKind::Store,
];

/// Goods for anything, and a beast that minds nothing.
fn wealthy() -> Sim {
    let mut sim = rich_game();
    sim.stores.amounts = [50, 20, 40, 10];
    run(&mut sim, 11);
    sim
}

/// Puts up a building in its better grade for free, without a name.
fn put_improved(sim: &mut Sim, kind: BuildingKind, col: u8, level: u8) -> u32 {
    let id = put(sim, kind, col, level);
    let building = sim.town.get_mut(id).unwrap();
    building.begin_improving();
    (building.work_left, building.improving, building.moved) = (0, false, false);
    building.wanted = building.spec().slots;
    id
}

fn improve(sim: &mut Sim, building: u32) -> Result<(), Reject> {
    sim.apply(&Command::Improve { building })
}

/// Improves a building with goods from nowhere, from the first day to the last.
fn finish(sim: &mut Sim, building: u32) -> Vec<Event> {
    sim.stores.amounts = [50, 20, 40, 10];
    improve(sim, building).unwrap();
    wait_for(sim, building)
}

/// Until the scaffold is gone.
fn wait_for(sim: &mut Sim, building: u32) -> Vec<Event> {
    let mut events = Vec::new();
    while sim.town.get(building).is_some_and(|building| building.improving) {
        events.extend(run(sim, 1));
        assert!(sim.tick < 3_000, "nobody builds");
    }
    events
}

fn name_of(sim: &Sim, building: u32) -> String {
    sim.building(building).unwrap().name.expect("it bears a name")
}

/// Somebody of ours dies, wherever they are.
fn dies(sim: &mut Sim, index: usize, loss: Loss) -> String {
    let name = sim.people[index].name();
    sim.people[index].gone = Some(loss);
    run(sim, 1);
    name
}

#[test]
fn an_improved_building_costs_what_was_said_and_does_more() {
    for kind in KINDS {
        let mut sim = wealthy();
        let id = put(&mut sim, kind, 14, 0);
        let (before, told) = (sim.building(id).unwrap(), sim.improvement(id).unwrap());
        assert_eq!((before.grade, before.improvable, before.improving, before.name), (0, true, false, None));
        assert_eq!((told.missing, told.blocked), ([0; 4], None), "{kind:?}");
        let wood = sim.stores.amounts[0] - told.spec.cost[0];
        assert_eq!(told.spare_wood, wood - sim.hud().deeds.burn.wood);

        improve(&mut sim, id).unwrap();
        let load = sim.hud().load;
        assert_eq!((load.lean, load.weight * 1_000 / load.comfort, load.tires), (told.lean, told.load, told.tires));
        assert_eq!(sim.stores.amounts[0], wood);
        let info = sim.building(id).unwrap();
        assert_eq!((info.grade, info.improvable, info.improving), (0, false, true));
        assert_eq!((info.trouble, sim.improvement(id)), (Some(Trouble::Unfinished), None));
        assert_eq!(improve(&mut sim, id), Err(Reject::NoEffect), "once is enough");

        let events = wait_for(&mut sim, id);
        let improved = |event: &Event| matches!(event, Event::BuildingImproved { id: done, .. } if *done == id);
        assert_eq!(events.iter().filter(|event| improved(event)).count(), 1, "{events:?}");
        assert!(!events.iter().any(|event| matches!(event, Event::BuildingDone { .. })), "{events:?}");
        // What stands in a store has a weight of its own.
        sim.stores.amounts = [0; 4];
        let info = sim.building(id).unwrap();
        assert_eq!((info.grade, info.improvable, info.improving, info.progress), (1, false, false, 1_000));
        assert!(info.weight == told.spec.weight && info.slots == told.spec.slots && info.name.is_some(), "{info:?}");
    }
}

#[test]
fn it_takes_as_long_as_was_said() {
    for (kind, more, level) in KINDS.into_iter().flat_map(|kind| [(kind, 0, 0), (kind, 2, 0), (kind, 5, 1)]) {
        let mut sim = wealthy();
        newcomers(&mut sim, more);
        if level > 0 {
            put(&mut sim, BuildingKind::Deck, 13, 0);
        }
        let level = level * u8::from(!spec_of(kind).ground_only);
        let id = put(&mut sim, kind, if level > 0 { 13 } else { 0 }, level);
        run(&mut sim, 60);
        // Something else is being built as well, and those hands are missing.
        if more == 2 {
            sim.apply(&Command::Build { kind: BuildingKind::Tent, col: 15, level: 0 }).unwrap();
            run(&mut sim, 20);
        }
        sim.stores.amounts = [50, 20, 40, 10];
        let told = sim.improvement(id).unwrap().ticks.expect("somebody has time");
        let start = sim.tick;
        improve(&mut sim, id).unwrap();
        assert!(run(&mut sim, 6).is_empty() || sim.ready_in(sim.town.get(id).unwrap()).is_some());
        wait_for(&mut sim, id);
        let took = sim.tick - start;
        assert!(took <= told + told / 10 + 5 && took * 2 >= told, "{kind:?}, {more} more: {told} said, {took} taken");
    }
    // Nobody has time: they all sleep.
    let mut sim = wealthy();
    let tent = put(&mut sim, BuildingKind::Tent, 14, 0);
    for person in &mut sim.people {
        (person.rest, person.act) = (0, Act::Sleep { at: None, x: person.x });
    }
    assert_eq!(sim.improvement(tent).unwrap().ticks, None);
}

#[test]
fn every_better_grade_is_better_and_takes_the_same_place() {
    assert_eq!(IMPROVED.each_ref().map(|spec| spec.kind).len(), KINDS.len());
    for kind in KINDS {
        let (old, new) = (spec_of(kind), improved_spec(kind).unwrap());
        assert_eq!((new.width, new.job, new.ground_only), (old.width, old.job, old.ground_only), "{kind:?}");
        assert!(new.beds >= old.beds && new.slots >= old.slots && new.weight > old.weight, "{kind:?}");
        // Wood that lies about becomes a house: right away the beast has less to carry.
        let goods: i32 = new.cost.iter().zip(GOODS_WEIGHT).map(|(amount, weight)| amount * weight).sum();
        assert!(new.weight - old.weight <= goods / 2, "{kind:?}");
    }
}

#[test]
fn only_a_whole_building_in_a_quiet_moment_can_be_improved() {
    let mut sim = wealthy();
    let tent = put(&mut sim, BuildingKind::Tent, 14, 0);
    type Spoil = fn(&mut Sim, u32);
    let spoil: [(&str, Spoil); 5] = [
        ("damaged", |sim, id| sim.town.get_mut(id).unwrap().hp = REPAIR_BELOW * 1_000 - 1),
        ("on fire", |sim, id| sim.town.get_mut(id).unwrap().fire = 1),
        ("not finished", |sim, id| sim.town.get_mut(id).unwrap().work_left = 1),
        ("in a fight", |sim, _| sim.war.raid = Some(Default::default())),
        ("in a shake", |sim, _| sim.beast.motion = BeastMotion::Shaking),
    ];
    for (why, spoil) in spoil {
        let mut sim = sim.clone();
        spoil(&mut sim, tent);
        assert_eq!(sim.improvement(tent).unwrap().blocked, Some(Reject::NotReady), "{why}");
        let before = sim.hash();
        assert_eq!((improve(&mut sim, tent), sim.hash()), (Err(Reject::NotReady), before), "{why}");
    }
    sim.stores.amounts = [9, 0, 50, 0];
    assert_eq!(sim.improvement(tent).unwrap().missing, [5, 0, 0, 0]);
    assert_eq!(improve(&mut sim, tent), Err(Reject::NotEnough { missing: [5, 0, 0, 0] }));
    assert_eq!((improve(&mut sim, 1), sim.improvement(1)), (Err(Reject::NoEffect), None), "nothing beats the hearth");
    assert_eq!((improve(&mut sim, 999), sim.improvement(999)), (Err(Reject::UnknownId), None));
}

#[test]
fn everybody_gets_out_and_sleeps_better_afterwards() {
    let mut sim = wealthy();
    newcomers(&mut sim, 2);
    let house = put(&mut sim, BuildingKind::House, 14, 0);
    let beds = sim.town.beds();
    for person in &mut sim.people[..2] {
        (person.home, person.place, person.x) = (Some(house), Place::Inside, 0);
        person.act = Act::Sleep { at: Some(house), x: 0 };
    }
    improve(&mut sim, house).unwrap();
    assert!(sim.people.iter().all(|person| person.place != Place::Inside));
    assert_eq!(sim.town.beds(), beds - 5, "meanwhile nobody sleeps there");
    let soon = |bed: BedToCome| (bed.kind, bed.grade) == (BuildingKind::House, 1);
    assert!(sim.bed_to_come().is_some_and(soon), "{:?}", sim.bed_to_come());
    assert!(sim.hud().people.bed.is_some_and(soon), "and the interface knows it as well");
    wait_for(&mut sim, house);
    assert_eq!(sim.town.beds(), beds + 3);
    assert_eq!(sim.building(house).unwrap().sleepers.len(), 2, "they still live there");
}

// ------------------------------------------------------------------ goods

#[test]
fn a_store_keeps_its_goods_while_it_is_improved() {
    let mut sim = wealthy();
    let store = put(&mut sim, BuildingKind::Store, 14, 0);
    let capacity = sim.town.capacity();
    sim.stores.amounts = [100, 50, 80, 20];
    // There is no better one yet, but the rule is the same for all of them.
    sim.town.get_mut(store).unwrap().begin_improving();
    assert_eq!(sim.town.capacity(), capacity);
    for _ in 0..200 {
        run(&mut sim, 1);
        assert!(sim.stores.used() <= sim.town.capacity(), "{:?}", sim.stores);
    }
    assert_eq!((sim.building(store).unwrap().progress, sim.town.capacity()), (1_000, capacity));
}

#[test]
fn taking_it_down_gives_half_of_both_grades_never_all() {
    for finished in [false, true] {
        let mut sim = wealthy();
        let house = put(&mut sim, BuildingKind::House, 14, 0);
        assert_eq!(sim.building(house).unwrap().refund, [9, 7, 0, 0]);
        improve(&mut sim, house).unwrap();
        if finished {
            wait_for(&mut sim, house);
        }
        let before = sim.stores.amounts;
        assert_eq!(sim.building(house).unwrap().refund, [17, 11, 0, 0]);
        sim.apply(&Command::Demolish { building: house }).unwrap();
        assert_eq!((sim.stores.amounts[0], sim.stores.amounts[1]), (before[0] + 17, before[1] + 11));
    }
}

// ------------------------------------------------------------------ decks

#[test]
fn a_deck_goes_on_carrying_while_it_is_improved() {
    let mut sim = wealthy();
    let deck = put(&mut sim, BuildingKind::Deck, 13, 0);
    let house = put(&mut sim, BuildingKind::House, 13, 1);
    let x = sim.town.get(house).unwrap().center();
    for (index, x, place) in [(0, x, Place::Inside), (1, x + 20_000, Place::Deck)] {
        let person = &mut sim.people[index];
        (person.x, person.level, person.place, person.home, person.rest) = (x, 1, place, Some(house), 0);
        person.act = Act::Sleep { at: Some(house), x };
    }
    improve(&mut sim, deck).unwrap();
    assert_eq!(sim.people[1].place, Place::Deck, "nobody slides down");
    assert_eq!(sim.town.fits(BuildingKind::Tent, 14, 1, Some(house)), Ok(()), "others can be put there as well");
    assert_eq!(sim.building(house).unwrap().trouble, None);
    while sim.town.get(deck).unwrap().improving {
        run(&mut sim, 1);
        assert!(sim.people[..2].iter().all(|person| person.level == 1 && person.doing != Doing::Climb));
    }
    assert!(sim.building(house).is_some() && sim.building(deck).unwrap().grade == 1);
}

#[test]
fn whatever_stands_on_braced_decks_only_shakes_and_sways_less() {
    let shaken = |braced: [bool; 2], col: u8| {
        let (mut harm, mut sway) = (0, 0);
        for seed in 0..40 {
            let mut sim = wealthy();
            sim.rng = crate::rng::Rng::new([seed, 0], 0);
            for (braced, col) in braced.into_iter().zip([12, 16]) {
                let put = if braced { put_improved } else { put };
                put(&mut sim, BuildingKind::Deck, col, 0);
            }
            let house = put(&mut sim, BuildingKind::House, col, 1);
            (sim.beast.motion, sim.beast.motion_len) = (BeastMotion::Shaking, SHAKE_TICKS);
            sway = sim.hud().load.sway;
            run(&mut sim, SHAKE_TICKS + 1);
            harm += 1_000 - sim.building(house).map_or(0, |house| house.hp);
        }
        (harm / 40, sway)
    };
    let (loose, braced) = (shaken([false; 2], 12), shaken([true, false], 12));
    assert!(braced.0 * 10 < loose.0 * 8, "{braced:?} instead of {loose:?}");
    assert!((braced.1 * 2).abs_diff(loose.1) <= 1, "{braced:?} instead of {loose:?}");
    // One foot on planks that give way is one too many.
    assert_eq!(shaken([true, false], 15), shaken([false; 2], 15));
}

#[test]
fn braces_take_part_of_every_other_blow_as_well() {
    let left = |braced: bool| {
        let mut sim = wealthy();
        let put = if braced { put_improved } else { put };
        put(&mut sim, BuildingKind::Deck, 12, 0);
        let [above, beside] =
            [(12, 1), (17, 0)].map(|(col, level)| self::put(&mut sim, BuildingKind::House, col, level));
        for house in [above, beside] {
            sim.batter(house, 500);
        }
        [above, beside].map(|house| sim.building(house).unwrap().hp)
    };
    assert_eq!((left(false), left(true)), ([500, 500], [700, 500]));
}

#[test]
fn a_braced_deck_has_rails() {
    let thrown = |braced: bool| {
        let mut thrown = 0;
        for seed in 0..60 {
            let mut sim = wealthy();
            sim.rng = crate::rng::Rng::new([seed, 0], 0);
            let put = if braced { put_improved } else { put };
            let deck = put(&mut sim, BuildingKind::Deck, 12, 0);
            let x = sim.town.get(deck).unwrap().center();
            for person in &mut sim.people {
                (person.x, person.level, person.place, person.act) = (x, 1, Place::Deck, Act::Stand { left: 999 });
            }
            (sim.beast.motion, sim.beast.motion_len) = (BeastMotion::Shaking, SHAKE_TICKS);
            run(&mut sim, SHAKE_TICKS + 1);
            thrown += sim.shaken_off.people;
        }
        thrown
    };
    let (loose, braced) = (thrown(false), thrown(true));
    assert!(braced > 0 && braced * 10 < loose * 6, "{braced} instead of {loose}");
}

// --------------------------------------------------------------- the rope

#[test]
fn the_only_rope_stays_while_somebody_is_down_there_or_hangs_on_it() {
    let mut sim = wealthy();
    let lift = sim.town.ropes().next().unwrap().0;
    (sim.people[0].place, sim.people[0].act) = (Place::Ground, Act::Home);
    assert_eq!(sim.improvement(lift).unwrap().blocked, Some(Reject::RopeInUse));
    assert_eq!(improve(&mut sim, lift), Err(Reject::RopeInUse));
    let second = put(&mut sim, BuildingKind::Lift, 14, 0);
    assert_eq!(sim.improvement(lift).unwrap().blocked, None, "now there is another way up");
    (sim.people[0].place, sim.people[0].h, sim.people[0].act) = (Place::Rope, 100, Act::Ascend { lift });
    run(&mut sim, 1);
    assert_eq!((improve(&mut sim, lift), improve(&mut sim, second)), (Err(Reject::RopeInUse), Ok(())));
    while sim.people[0].place == Place::Rope {
        run(&mut sim, 1);
    }
    wait_for(&mut sim, second);
    // Without a rope nobody can climb down, and the game says so.
    sim.town.buildings.retain(|building| building.id != second);
    sim.stores.amounts = [50, 20, 40, 10];
    improve(&mut sim, lift).unwrap();
    assert!(sim.hud().alerts.iter().any(|alert| alert.code == AlertCode::NoLift));
    wait_for(&mut sim, lift);
    assert!(sim.town.ropes().next().is_some());
}

/// Leaves one lift and says what it is.
fn on_a_rope(windlass: bool) -> Sim {
    let mut sim = wealthy();
    let old = sim.town.ropes().next().unwrap().0;
    let col = sim.town.get(old).unwrap().col;
    sim.town.buildings.retain(|building| building.id != old);
    sim.dismiss(old);
    let put = if windlass { put_improved } else { put };
    put(&mut sim, BuildingKind::Lift, col, 0);
    run(&mut sim, 20);
    sim
}

#[test]
fn a_windlass_takes_four_and_is_a_third_faster() {
    let trip = |windlass: bool| {
        let mut sim = on_a_rope(windlass);
        let site = only_site(&mut sim, SiteKind::Grove, 330);
        sim.route.sites[0].amount = 40;
        sim.apply(&Command::MarkSite { site, on: true }).unwrap();
        // Ticks on the rope of the first one, down and up, and all who went at once.
        let (mut down, mut up, mut most) = (0, 0, 0);
        let first = sim.people.iter().find(|person| person.job.is_some()).unwrap().id;
        for _ in 0..500 {
            run(&mut sim, 1);
            let person = sim.person(first).unwrap();
            down += u32::from(matches!(person.act, Act::Descend { .. }));
            up += u32::from(matches!(person.act, Act::Ascend { .. }));
            most = most.max(sim.crew(site).count());
            if up > 0 && person.place == Place::Back {
                break;
            }
        }
        (down, up, most)
    };
    let (rope, windlass) = (trip(false), trip(true));
    assert_eq!((rope.2, windlass.2), (3, 4), "a crew");
    for (old, new) in [(rope.0, windlass.0), (rope.1, windlass.1)] {
        assert!(new > 0 && new * 10 <= old * 7, "{windlass:?} instead of {rope:?}");
    }
}

#[test]
fn the_fourth_place_at_a_windlass_never_takes_the_last_builders() {
    let crew = |more: u32, before: u8, meanwhile: Option<u8>| {
        let mut sim = wealthy();
        newcomers(&mut sim, more);
        let lift = sim.town.ropes().next().unwrap().0;
        sim.apply(&Command::SetWorkers { building: lift, count: before }).ok();
        improve(&mut sim, lift).unwrap();
        if let Some(count) = meanwhile {
            sim.apply(&Command::SetWorkers { building: lift, count }).unwrap();
        }
        wait_for(&mut sim, lift);
        run(&mut sim, 20);
        let info = sim.building(lift).unwrap();
        assert_eq!((info.slots, sim.town.get(lift).unwrap().wanted as usize), (4, info.workers.len()));
        info.workers.len()
    };
    // Six of them: three at the rope, three who build.
    assert_eq!(crew(0, 3, None), 3);
    assert_eq!(crew(1, 3, None), 4, "somebody is left over");
    assert_eq!(crew(4, 2, None), 3, "one place was meant to stay empty");
    assert_eq!(crew(4, 3, Some(4)), 4);
}

#[test]
fn a_crew_climbs_down_as_long_as_the_place_says_it_can() {
    // How far behind the rope a place may lie at the latest.
    let latest = |windlass: bool| {
        let sim = on_a_rope(windlass);
        let (lift, rope) = sim.town.ropes().next().unwrap();
        let goes = |ahead: i32| {
            let mut sim = sim.clone();
            let site = only_site(&mut sim, SiteKind::Berries, rope / 1_000 + ahead);
            (sim.route.sites[0].amount, sim.route.sites[0].marked) = (40, true);
            let person = &mut sim.people[0];
            (person.x, person.level, person.place, person.act) = (rope, 0, Place::Back, Act::ToLift { lift, site });
            run(&mut sim, 1);
            let went = matches!(sim.people[0].act, Act::Descend { .. });
            assert_eq!(went, sim.site(site).unwrap().chance == Chance::Now, "{ahead} units ahead, windlass {windlass}");
            went
        };
        (-200..300).find(|ahead| goes(*ahead)).unwrap()
    };
    // Ten ticks less on the rope at two units a tick.
    assert_eq!(latest(false) - latest(true), 20);
}

// ----------------------------------------------------------------- garden

#[test]
fn a_covered_garden_grows_faster_and_in_the_cold_as_well() {
    let mut sim = wealthy();
    newcomers(&mut sim, 6);
    let open = put(&mut sim, BuildingKind::Garden, 0, 0);
    let covered = put_improved(&mut sim, BuildingKind::Garden, 13, 0);
    let grown = |sim: &Sim| [open, covered].map(|id| sim.town.get(id).unwrap().growth);
    let trouble = |sim: &Sim| [open, covered].map(|id| sim.building(id).unwrap().trouble);
    // They walk from bed to bed, so what counts is a moment with all hands in the earth.
    let [slow, fast] = [open, covered].map(|id| fastest_growth(&mut sim.clone(), id, |sim| drop(run(sim, 1))));
    assert_eq!(fast * 2, slow * 3, "{fast} instead of {slow}");
    run(&mut sim, 200);
    assert_eq!(trouble(&sim), [None; 2]);
    sim.route.frost_x = sim.beast.x + TAIL;
    let before = grown(&sim);
    run(&mut sim, 50);
    assert_eq!(trouble(&sim), [Some(Trouble::TooCold), None]);
    assert!(grown(&sim)[0] == before[0] && grown(&sim)[1] > before[1], "{before:?}, then {:?}", grown(&sim));
}

// --------------------------------------------------------------- mishaps

#[test]
fn the_scaffold_burns_and_shakes_like_any_other() {
    let mut sim = wealthy();
    let house = put(&mut sim, BuildingKind::House, 14, 0);
    improve(&mut sim, house).unwrap();
    run(&mut sim, 60);
    let left = sim.town.get(house).unwrap().work_left;
    assert!(left > 0 && left < 300_000, "{left}");

    let mut burns = sim.clone();
    burns.kindle(house, TORCH_FIRE);
    let events = wait_for(&mut burns, house);
    let place = |wanted: fn(&Event) -> bool| events.iter().position(wanted);
    let out = place(|event| matches!(event, Event::FireOut { name: None, .. }));
    let done = place(|event| matches!(event, Event::BuildingImproved { .. }));
    assert!(out.is_some() && out < done, "first the fire, then the work: {events:?}");
    assert!(burns.town.get(house).unwrap().hp < FULL);

    // Whatever is not finished suffers most.
    let harm = |improving: bool| {
        let mut all = 0;
        for seed in 0..40 {
            let mut sim = sim.clone();
            sim.rng = crate::rng::Rng::new([seed, 0], 0);
            if !improving {
                sim.town.get_mut(house).unwrap().work_left = 0;
            }
            for person in &mut sim.people {
                person.act = Act::Sleep { at: None, x: 0 };
            }
            (sim.beast.motion, sim.beast.motion_len) = (BeastMotion::Shaking, SHAKE_TICKS);
            run(&mut sim, SHAKE_TICKS + 1);
            all += 1_000 - sim.building(house).map_or(0, |house| house.hp);
        }
        all
    };
    assert!(harm(true) * 10 > harm(false) * 13);

    let mut falls = sim.clone();
    falls.town.get_mut(house).unwrap().hp = 1_000;
    let goods = falls.stores.amounts;
    falls.throw_building(house);
    let events = run(&mut falls, 1);
    let lost =
        |event: &Event| matches!(event, Event::BuildingLost { name: None, thrown: true, back: [0, 0, 0, 0], .. });
    assert!(events.iter().any(lost), "{events:?}");
    assert_eq!(falls.stores.amounts, goods, "nothing comes back");
}

#[test]
fn it_cannot_be_moved_meanwhile_and_keeps_its_name_when_it_is_moved_later() {
    let mut sim = wealthy();
    let tent = put(&mut sim, BuildingKind::Tent, 14, 0);
    improve(&mut sim, tent).unwrap();
    let away = Command::Move { building: tent, col: 17, level: 0 };
    assert_eq!(sim.apply(&away), Err(Reject::NotReady));
    assert!(sim.placement(BuildingKind::Tent, Some(tent)).spots.iter().all(|spot| spot.blocked.is_some()));
    wait_for(&mut sim, tent);
    let name = name_of(&sim, tent);
    sim.apply(&away).unwrap();
    assert_eq!((sim.building(tent).unwrap().grade, name_of(&sim, tent)), (1, name.clone()));
    let events = run(&mut sim, 200);
    let done = |event: &&Event| matches!(event, Event::BuildingDone { .. } | Event::BuildingImproved { .. });
    let done: Vec<&Event> = events.iter().filter(done).collect();
    assert_eq!(done, [&Event::BuildingDone { id: tent, kind: BuildingKind::Tent, name: Some(name) }]);
}

#[test]
fn what_bears_a_name_goes_into_the_fire_last() {
    let mut sim = wealthy();
    sim.town.buildings.retain(|building| matches!(building.kind, BuildingKind::Hearth | BuildingKind::Lift));
    let named = put_improved(&mut sim, BuildingKind::Tent, 0, 0);
    let plain = put(&mut sim, BuildingKind::Tent, 16, 0);
    let scaffold = put(&mut sim, BuildingKind::Tent, 3, 0);
    sim.town.get_mut(scaffold).unwrap().begin_improving();
    sim.town.get_mut(named).unwrap().name = Some(7);
    sim.stores.amounts = [0, 0, 50, 0];
    sim.route.frost_x = sim.beast.x + TAIL - 200_000;
    let fuel = |sim: &Sim| sim.hud().deeds.burn.fuel.expect("something burns");
    assert_eq!((fuel(&sim).id, fuel(&sim).name), (plain, None), "although it stands far from the tail");
    sim.apply(&Command::BurnRoad { building: Some(plain) }).unwrap();
    sim.road_fire.wait = 0;
    assert_eq!((fuel(&sim).id, fuel(&sim).name), (named, Some(names::person(7))));
    sim.apply(&Command::BurnRoad { building: Some(named) }).unwrap();
    let events = run(&mut sim, 1);
    let told =
        |event: &Event| matches!(event, Event::BurntForRoad { name: Some(name), .. } if *name == names::person(7));
    assert!(events.iter().any(told), "{events:?}");
}

// ----------------------------------------------------------------- names

#[test]
fn houses_bear_the_names_of_the_dead_and_none_comes_twice() {
    let mut sim = wealthy();
    newcomers(&mut sim, 6);
    let tents: Vec<u32> = [0, 2, 14, 16, 18].map(|col| put(&mut sim, BuildingKind::Tent, col, 0)).to_vec();
    let first = dies(&mut sim, 5, Loss::Frozen);
    let last = dies(&mut sim, 5, Loss::Slain);
    let gone = dies(&mut sim, 5, Loss::GaveUp);
    let events = finish(&mut sim, tents[0]);
    assert!(events.contains(&Event::BuildingImproved { id: tents[0], kind: BuildingKind::Tent, name: last.clone() }));
    // It is lost, and with it the name.
    sim.throw_building(tents[0]);
    let events = run(&mut sim, 1);
    let told = |event: &Event| matches!(event, Event::BuildingLost { name: Some(name), .. } if *name == last);
    assert!(events.iter().any(told), "{events:?}");
    finish(&mut sim, tents[1]);
    assert_eq!(name_of(&sim, tents[1]), first);

    // Nobody is left among the dead, so it is one of those who built it.
    finish(&mut sim, tents[2]);
    let builder = name_of(&sim, tents[2]);
    assert!(![&first, &last, &gone].contains(&&builder), "{builder}");
    let at = sim.people.iter().position(|person| person.name() == builder).expect("one of the living");
    // Whoever has a house already gets no second one by dying.
    dies(&mut sim, at, Loss::Fell);
    finish(&mut sim, tents[3]);
    finish(&mut sim, tents[4]);
    let mut names: Vec<String> = tents[1..].iter().map(|tent| name_of(&sim, *tent)).collect();
    names.sort();
    names.dedup();
    assert_eq!(names.len(), 4, "{names:?}");
    assert!(!names.contains(&last) && !names.contains(&gone), "{names:?}");
}

#[test]
fn the_name_is_that_of_the_best_builder_or_of_the_oldest() {
    let mut sim = wealthy();
    let [one, other] = [14, 16].map(|col| put(&mut sim, BuildingKind::Tent, col, 0));
    let numbers: Vec<u32> = sim.people.iter().map(|person| person.name).collect();
    let work = |sim: &mut Sim, id: u32, hands: &[(usize, i32)]| {
        sim.town.get_mut(id).unwrap().begin_improving();
        for (index, effort) in hands {
            sim.improve_on(id, numbers[*index], *effort);
        }
        name_of(sim, id)
    };
    let name = |index: usize| names::person(numbers[index]);
    assert_eq!(work(&mut sim, one, &[(1, 40_000), (3, 150_000), (4, 110_000)]), name(3));
    assert_eq!(work(&mut sim, other, &[(3, 300_000)]), name(0), "she has one already");
}

#[test]
fn an_old_save_remembers_its_dead() {
    let mut sim = wealthy();
    let first = dies(&mut sim, 5, Loss::Torn);
    let gone = dies(&mut sim, 4, Loss::Given);
    sim.route.index = 3;
    let last = dies(&mut sim, 2, Loss::Starved);
    let mut save: serde_json::Value = serde_json::from_str(&sim.save()).unwrap();
    save["version"] = 11.into();
    let town = save["state"]["town"].as_object_mut().unwrap();
    town.remove("owed");
    for building in town["buildings"].as_array_mut().unwrap() {
        for field in ["grade", "improving", "name", "hands"] {
            building.as_object_mut().unwrap().remove(field);
        }
    }
    let old = Sim::load(&save.to_string()).unwrap();
    let owed: Vec<String> = old.town.owed.iter().map(|name| names::person(*name)).collect();
    assert_eq!(owed, [first, last]);
    assert!(!owed.contains(&gone) && old.town.buildings.iter().all(|building| building.grade == 0));
}

#[test]
fn a_better_grade_counts_as_much_as_another_building() {
    let points = |improve: fn(&mut Building)| {
        let mut sim = wealthy();
        let tent = put(&mut sim, BuildingKind::Tent, 14, 0);
        improve(sim.town.get_mut(tent).unwrap());
        let town = sim.tally(OutcomeKind::Arrived).into_iter().find(|entry| entry.merit == Merit::Town).unwrap();
        (town.count, town.points)
    };
    let (count, usual) = points(|_| {});
    assert_eq!(points(Building::begin_improving), (count, usual), "it still stands there");
    let improved = points(|tent| {
        tent.begin_improving();
        (tent.work_left, tent.improving) = (0, false);
    });
    assert_eq!(improved, (count, usual + SCORE_BUILDING));
}
