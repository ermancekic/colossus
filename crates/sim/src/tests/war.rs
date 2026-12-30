//! Rules of attack, defense, wounds, death and fire.

use super::{game, newcomers, put, rich_game, run};
use crate::Sim;
use crate::api::*;
use crate::beast::share;
use crate::foes::{Aim, Foe};
use crate::frame::{FoeSlot, Head};
use crate::graves::Rest;
use crate::hounds::HoundState;
use crate::people::{Act, Resident};
use crate::raids::{Coming, Plan, Raid};
use crate::route::Leg;
use crate::tuning::*;
use crate::war::Chain;

/// A town of twelve with nothing to do but stay alive.
fn town() -> Sim {
    let mut sim = rich_game();
    newcomers(&mut sim, 6);
    for (index, person) in sim.people.iter_mut().enumerate() {
        (person.fed, person.rest) = (FULL, FULL);
        person.x = index as i32 * 20_000 - 120_000;
    }
    sim
}

/// Somebody hostile on the ground, `x` units from the beast's centre.
fn foe(sim: &mut Sim, kind: FoeKind, x: i32) -> u32 {
    let id = sim.war.next_id();
    sim.war.foes.push(Foe::new(id, kind, 0, sim.beast.x + x * 1_000, x * 1_000));
    sim.war.raid.get_or_insert_with(Raid::default).size += 1;
    id
}

/// A reaver among the houses who wants this.
fn boarder(sim: &mut Sim, x: i32, aim: Aim) -> u32 {
    let id = foe(sim, FoeKind::Reaver, x);
    let foe = sim.war.foe_mut(id).unwrap();
    (foe.place, foe.x, foe.aim) = (Place::Back, x * 1_000, aim);
    id
}

fn staff(sim: &mut Sim, kind: BuildingKind, col: u8, level: u8) -> u32 {
    let building = put(sim, kind, col, level);
    sim.apply(&Command::SetWorkers { building, count: spec_of(kind).slots }).unwrap();
    building
}

fn slain(events: &[Event], wanted: FoeKind) -> u32 {
    let count = |event: &Event| match event {
        Event::FoesSlain { kind, count, .. } if *kind == wanted => *count,
        _ => 0,
    };
    events.iter().map(count).sum()
}

fn lost(events: &[Event]) -> usize {
    events.iter().filter(|event| matches!(event, Event::PersonLost { .. })).count()
}

// ---------------------------------------------------------------- raids

#[test]
fn the_first_leg_is_peaceful_and_danger_grows() {
    let mut sim = town();
    newcomers(&mut sim, 10);
    let mut before = 0;
    for leg in 0..LEGS {
        sim.route.index = leg;
        let mut plans = [(); 40].map(|()| {
            (sim.war.wyrm_leg, sim.war.planned_for) = (99, 99);
            run(&mut sim, 1);
            sim.war.plans.iter().map(|plan| plan.danger).max().unwrap_or(0)
        });
        plans.sort_unstable();
        let (quiet, danger) = (plans.iter().filter(|danger| **danger == 0).count(), plans[39]);
        if leg == 0 {
            assert_eq!(danger, 0);
            continue;
        }
        assert!(quiet < 16, "{quiet} of 40 are quiet on leg {leg}");
        assert!(danger > before, "leg {leg}");
        before = danger;
    }
}

#[test]
fn a_wyrm_that_was_missed_waits_on_the_next_leg() {
    let mut sim = town();
    let waits = |sim: &mut Sim, leg: u32| {
        sim.route.index = leg;
        run(sim, 1);
        sim.war.plans.iter().filter(|plan| plan.wyrm).count()
    };
    sim.war.wyrm_leg = 4;
    assert_eq!([3, 4, 5].map(|leg| waits(&mut sim, leg)), [0, 1, 1]);
    sim.war.plans.clear();
    assert_eq!(waits(&mut sim, 6), 0, "once is enough");
}

/// Whatever land lies before the gate, however short it is, and if nobody ever catches their breath.
#[test]
fn the_last_fight_begins_before_the_gate_or_is_never_announced() {
    let lands = Biome::ALL.iter().filter(|land| !land.spec().water);
    for (land, wyrm) in lands.flat_map(|land| [(land, true), (land, false)]) {
        if !wyrm && !land.spec().raiders.roam() {
            continue;
        }
        for restless in [false, true] {
            let mut sim = town();
            sim.stores.amounts = [0, 0, 90, 0];
            (sim.route.index, sim.war.planned_for) = (LEGS - 1, 0);
            sim.war.wyrm_leg = if wyrm { LEGS - 1 } else { 99 };
            sim.route.leg =
                Leg { biome: *land, start: sim.beast.x, length: land.spec().length.0 * 1_000, ..sim.route.leg };
            sim.route.frost_x = sim.beast.x - 3_000_000;
            let (gate, case) = (sim.route.land_ends(), format!("{land:?}, wyrm: {wyrm}, restless: {restless}"));
            let mut told = false;
            while !told {
                sim.war.quiet = if restless { 0 } else { sim.war.quiet };
                told = run(&mut sim, 1).iter().any(|event| matches!(event, Event::RaidComing { .. }));
                assert!(sim.beast.x < gate, "{case}: nobody came");
            }
            while sim.war.coming.is_some() {
                run(&mut sim, 1);
            }
            let room = if wyrm { WYRM_POST } else { 300_000 };
            assert!(sim.beast.x + room <= gate, "{case}: {} too late", sim.beast.x + room - gate);
        }
    }
    // Whoever has fought until here meets nobody any more, and is not promised anybody. In the
    // wood that begins sooner, because it calls some of us at the end.
    let wood = (Biome::Fungal, false, HOSTS_NEED);
    for (land, wyrm, room) in [(Biome::Meadow, true, GATE_LAST_CALL), (Biome::Meadow, false, GATE_LAST_CALL), wood] {
        let mut sim = town();
        (sim.route.index, sim.war.planned_for, sim.war.quiet) = (LEGS - 1, LEGS - 1, 9_999);
        sim.route.leg.biome = land;
        sim.route.leg.length = sim.beast.x + room + GATE_BEFORE_END - 1_000 - sim.route.leg.start;
        sim.war.plans = vec![Plan { x: 0, danger: 60, wyrm, scout: false }];
        let events = run(&mut sim, 60);
        assert!(!events.iter().any(|event| matches!(event, Event::RaidComing { .. })), "{events:?}");
        assert!(sim.war.plans.is_empty());
    }
}

#[test]
fn no_pack_howls_any_more_where_the_gate_is_nearer_than_its_legs() {
    let howls = |left: i32, leg: u32| {
        let mut sim = town();
        (sim.route.index, sim.war.planned_for, sim.war.quiet) = (leg, leg, 9_999);
        sim.route.leg.length = sim.beast.x + left + GATE_BEFORE_END - sim.route.leg.start;
        (sim.hounds.pause, sim.red.trail) = (1, 9);
        run(&mut sim, 5).iter().any(|event| matches!(event, Event::HoundsComing { .. }))
    };
    assert!(howls(GATE_LAST_HOWL + 50_000, LEGS - 1) && howls(GATE_LAST_HOWL / 2, 3));
    assert!(!howls(GATE_LAST_HOWL - 1_000, LEGS - 1));
    // The last one that howls is at our legs before the journey ends.
    let mut sim = town();
    sim.call_pack(4);
    let way = sim.hounds_arrive().unwrap().cast_signed() * PACE_SPEED[Pace::Steady.index()];
    assert!((GATE_LAST_HOWL..GATE_LAST_HOWL + GATE_BEFORE_END).contains(&way), "{way}");
}

#[test]
fn the_signpost_says_where_no_pack_follows() {
    let mut sim = town();
    for land in Biome::ALL {
        let leg = Leg { biome: *land, ..sim.route.leg };
        assert_eq!(leg.signs().contains(&RoadSign::NoHounds), !land.spec().hounds, "{land:?}");
    }
    let to = |biome| Leg { biome, start: sim.route.leg.end(), ..sim.route.leg };
    sim.route.options = [to(Biome::Meadow), to(Biome::Sea)].to_vec();
    let fork = sim.fork_hud(1_000_000);
    let told: Vec<bool> = fork.options.iter().map(|way| way.signs.contains(&RoadSign::NoHounds)).collect();
    assert_eq!(told, [false, true]);
}

#[test]
fn an_arrow_that_meets_a_hound_is_no_hoof() {
    let mut sim = town();
    sim.call_pack(2);
    while sim.hounds.pack.is_empty() {
        run(&mut sim, 1);
    }
    let hound = HOUND_IDS + sim.hounds.pack[0].id;
    sim.strike(hound, 1, None);
    assert!(sim.take_events().iter().any(|event| matches!(event, Event::HoundCrushed { shot: true, .. })));
}

#[test]
fn after_two_packs_in_a_row_somebody_else_comes() {
    let mut sim = town();
    let packs = |sim: &mut Sim| {
        for _ in 0..3 {
            sim.hounds.pause = 1;
            (sim.war.quiet, sim.red.trail, sim.war.plans) = (PEACE, 9, Vec::new());
            run(sim, 3);
            (sim.hounds.howl, sim.beast.anger) = (None, 0);
        }
        sim.war.packs
    };
    assert_eq!(packs(&mut sim), PACKS_IN_A_ROW);
    sim.announce(vec![party(FoeKind::Reaver, 3)], false);
    (sim.war.coming, sim.hounds.pause) = (None, 1);
    assert_eq!(packs(&mut sim), PACKS_IN_A_ROW, "and then they may come again");
}

#[test]
fn a_band_comes_in_the_first_half_of_a_journey() {
    let mut sim = town();
    sim.route.index = BAND_BY as u32;
    for _ in 0..60 {
        (sim.war.wyrm_leg, sim.war.planned_for) = (99, 99);
        run(&mut sim, 1);
        assert!(!sim.war.plans.is_empty(), "no quiet leg before they have been here");
    }
    assert!(!sim.war.reavers);
    sim.call_foes(&[party(FoeKind::Reaver, 1)], false);
    assert!(!sim.war.reavers, "a scout is not a band");
    sim.call_foes(&[party(FoeKind::Reaver, 3)], false);
    assert!(sim.war.reavers);
}

#[test]
fn an_attack_is_announced_and_there_is_time_to_breathe_after_it() {
    let mut sim = town();
    sim.route.index = 2;
    run(&mut sim, 1);
    let next = |sim: &mut Sim, wanted: fn(&Event) -> bool| {
        for _ in 0..3_000 {
            if let Some(event) = run(sim, 1).into_iter().find(wanted) {
                return (sim.tick, event);
            }
        }
        panic!("nothing happens");
    };
    for plan in &mut sim.war.plans {
        plan.x = 0;
    }
    let copy = sim.war.plans[0];
    sim.war.plans = vec![copy; 2];
    let (told, coming) = next(&mut sim, |event| matches!(event, Event::RaidComing { .. }));
    let Event::RaidComing { foes, ticks, .. } = coming else { unreachable!() };
    assert_eq!(sim.hud().war.coming.unwrap().foes, foes);
    let (begun, _) = next(&mut sim, |event| matches!(event, Event::RaidBegins { .. }));
    assert!((begun - told).abs_diff(ticks) < 20, "{} instead of {ticks}", begun - told);
    assert!((200..=250).contains(&ticks), "{ticks}");
    let here = sim.hud().war.here;
    assert_eq!(here, foes, "those who come are those who were announced");
    sim.war.late.clear();
    for foe in &mut sim.war.foes {
        foe.hp = 0;
    }
    let (over, _) = next(&mut sim, |event| matches!(event, Event::RaidEnds { .. }));
    let (told, _) = next(&mut sim, |event| matches!(event, Event::RaidComing { .. }));
    assert!(told - over >= PEACE);
}

#[test]
fn foes_are_counted_where_they_are() {
    let mut sim = town();
    boarder(&mut sim, 0, Aim::Kill);
    for x in [-60, 60] {
        let id = boarder(&mut sim, x, Aim::Climb);
        sim.war.foe_mut(id).unwrap().place = Place::Rope;
    }
    foe(&mut sim, FoeKind::Archer, -300);
    for turn in 0..3 {
        foe(&mut sim, FoeKind::Reaver, 600 + turn);
    }
    let gone = foe(&mut sim, FoeKind::Reaver, 90);
    sim.war.foe_mut(gone).unwrap().aim = Aim::Flee;
    let war = sim.hud().war;
    assert_eq!((war.aboard, war.climbing, war.on_ground, war.far), (1, 2, 1, 3));
    assert_eq!(war.here.iter().map(|party| party.count).sum::<u32>(), 7);
    assert_eq!(war.blows.in_earshot, 7);
}

/// Everybody in the picture: who they are, and whether they mean harm.
fn seen(sim: &Sim) -> Vec<(FoeKind, bool)> {
    let frame = sim.frame();
    let table = &frame[frame[Head::FoesAt as usize] as usize..];
    let kind = |row: &[i32]| FoeKind::ALL[row[FoeSlot::Kind as usize] as usize];
    let (rows, _) = table.as_chunks::<{ FoeSlot::STRIDE }>();
    let rows = rows.iter().take(frame[Head::FoesLen as usize] as usize);
    rows.map(|row| (kind(row), row[FoeSlot::Hostile as usize] == 1)).collect()
}

#[test]
fn nobody_in_the_picture_means_harm_once_they_are_gone() {
    for (kind, x) in [
        (FoeKind::Reaver, 300),
        (FoeKind::Archer, 300),
        (FoeKind::Crow, 200),
        (FoeKind::Butcher, 300),
        (FoeKind::Cart, 400),
        (FoeKind::Troll, -200),
        (FoeKind::Wyrm, 395),
    ] {
        let mut sim = town();
        foe(&mut sim, kind, x);
        run(&mut sim, 1);
        assert_eq!(seen(&sim), [(kind, true)]);
        // A troll has to be passed, everybody else runs.
        sim.rout(false);
        let over = |sim: &mut Sim| run(sim, 1).iter().any(|event| matches!(event, Event::RaidEnds { .. }));
        assert!((0..400).any(|_| over(&mut sim)), "{kind:?}");
        assert_eq!(seen(&sim), [(kind, false)], "it can still be seen, but it is no danger");
    }
}

#[test]
fn posts_that_fight_tell_how_far_they_reach() {
    let mut sim = town();
    let kettle = put(&mut sim, BuildingKind::Kettle, 14, 0);
    let reach = KETTLE_REACH / 1_000;
    assert_eq!(sim.building(kettle).unwrap().reach, Some((80 - reach, 80 + reach)));
    let ends =
        |level: usize| sim.placement(BuildingKind::Nest, None).spots[level * usize::from(COLUMNS)].reach.unwrap();
    assert!(ends(1).1 > ends(0).1, "arrows fly further from a deck");
    assert!(sim.placement(BuildingKind::Tent, None).spots.iter().all(|spot| spot.reach.is_none()));
}

#[test]
fn few_who_are_left_lose_heart() {
    let mut sim = town();
    staff(&mut sim, BuildingKind::Guardhouse, 14, 0);
    let ids: Vec<u32> = (0..5).map(|turn| foe(&mut sim, FoeKind::Archer, -300 - turn * 10)).collect();
    run(&mut sim, 1);
    for id in &ids[..3] {
        sim.war.foe_mut(*id).unwrap().hp = 0;
    }
    let events = run(&mut sim, 5);
    assert_eq!(
        (slain(&events, FoeKind::Archer), events.contains(&Event::FoesFlee { count: 2, dread: false })),
        (3, true)
    );
    assert!(events.iter().any(|event| matches!(event, Event::RaidEnds { slain: 3, killed: 0, .. })), "{events:?}");
}

#[test]
fn where_nobody_is_armed_they_have_no_reason_to_run() {
    let flee = |armed: bool, leg: u32| {
        let mut sim = town();
        (sim.route.index, sim.war.planned_for) = (leg, leg);
        if armed {
            staff(&mut sim, BuildingKind::Guardhouse, 14, 0);
        }
        let ids: Vec<u32> = (0..5).map(|turn| foe(&mut sim, FoeKind::Archer, -300 - turn * 10)).collect();
        run(&mut sim, 1);
        for id in &ids[..3] {
            sim.war.foe_mut(*id).unwrap().hp = 0;
        }
        run(&mut sim, 5).iter().any(|event| matches!(event, Event::FoesFlee { .. }))
    };
    assert_eq!((flee(true, UNDEFIED_FROM), flee(false, UNDEFIED_FROM)), (true, false));
    assert!(flee(false, UNDEFIED_FROM - 1), "the first attacks are only a warning");
}

#[test]
fn they_run_sooner_from_what_has_become_of_the_beast() {
    let flee = |stage: u8, of: u32, left: usize| {
        let mut sim = town();
        staff(&mut sim, BuildingKind::Guardhouse, 14, 0);
        sim.red.stage = stage;
        let ids: Vec<u32> = (0..of as i32).map(|turn| foe(&mut sim, FoeKind::Archer, -300 - turn * 10)).collect();
        run(&mut sim, 1);
        for id in &ids[left..] {
            sim.war.foe_mut(*id).unwrap().hp = 0;
        }
        run(&mut sim, 5).into_iter().find_map(|event| match event {
            Event::FoesFlee { count, dread } => Some((count, dread)),
            _ => None,
        })
    };
    assert_eq!((flee(0, 4, 2), flee(3, 4, 2)), (None, Some((2, true))), "half of them would still fight");
    assert_eq!(flee(3, 5, 2), Some((2, false)), "so few run from any beast");
}

#[test]
fn from_the_first_word_of_an_attack_nobody_is_down_there() {
    for kind in [FoeKind::Reaver, FoeKind::Archer, FoeKind::Crow, FoeKind::Hound] {
        let mut sim = town();
        let site = super::only_site(&mut sim, SiteKind::Grove, 250);
        sim.route.sites[0].amount = 60;
        sim.apply(&Command::MarkSite { site, on: true }).unwrap();
        while sim.crew(site).filter(|person| person.place == Place::Ground).count() < 3 {
            assert!(sim.tick < 200);
            run(&mut sim, 1);
        }
        match kind {
            FoeKind::Hound => sim.call_pack(4),
            _ => sim.announce(vec![party(kind, 3)], false),
        }
        assert_eq!(sim.site(site).unwrap().hindrance, Some(Hindrance::Danger), "{kind:?}");
        run(&mut sim, 1);
        assert_eq!(sim.crew(site).count(), 0, "they turn round, {kind:?}");
        run(&mut sim, 150);
        assert!(sim.people.iter().all(Resident::on_back), "{kind:?}");
    }
}

#[test]
fn the_life_we_give_is_not_among_the_dead_of_a_raid() {
    let mut sim = town();
    foe(&mut sim, FoeKind::Archer, -300);
    for (index, loss) in [(0, Loss::Offered), (1, Loss::Devoured), (2, Loss::Slain)] {
        sim.people[index].gone = Some(loss);
    }
    run(&mut sim, 1);
    assert_eq!(sim.war.raid.unwrap().killed, 1);
}

fn party(kind: FoeKind, count: u32) -> FoeCount {
    FoeCount { kind, count }
}

#[test]
fn a_band_comes_in_groups_so_that_one_toss_does_not_meet_them_all() {
    for ahead in [true, false] {
        let mut sim = town();
        sim.beast.stamina = FULL;
        sim.call_foes(&[party(FoeKind::Reaver, 5), party(FoeKind::Archer, 2), party(FoeKind::Crow, 3)], ahead);
        let war = sim.hud().war;
        assert_eq!(
            (war.far, war.here.iter().map(|party| party.count).sum::<u32>()),
            (10, 10),
            "late ones count as well"
        );
        assert_eq!(sim.war.late.len(), 4, "the first of three groups and the crows");
        let mut together = 0;
        for _ in 0..450 {
            sim.step();
            let foes = sim.war.foes.iter().filter(|foe| foe.kind == FoeKind::Reaver);
            let horns = sim.beast.x + TOSS_REACH.0..sim.beast.x + TOSS_REACH.1;
            together = together.max(foes.filter(|foe| horns.contains(&foe.x)).count());
        }
        assert!(sim.war.late.is_empty() && together <= 2, "{together} reavers before the horns at once");
    }
}

#[test]
fn nobody_loses_heart_before_the_leader_has_fought() {
    let attack = || {
        let mut sim = town();
        sim.people.truncate(1);
        staff(&mut sim, BuildingKind::Kettle, 14, 0);
        sim.call_foes(&[party(FoeKind::Butcher, 1), party(FoeKind::Reaver, 4)], false);
        sim
    };
    // All the others fall, and still he comes, hacks and has to be stopped.
    let mut sim = attack();
    run(&mut sim, 130);
    for foe in sim.war.foes.iter_mut().filter(|foe| foe.kind == FoeKind::Reaver) {
        foe.hp = 0;
    }
    let mut events = Vec::new();
    while !events.iter().any(|event| matches!(event, Event::FoesFlee { .. })) {
        assert!(sim.tick < 1_200, "{:?}", sim.war.foes);
        events.extend(run(&mut sim, 1));
    }
    let struck = events.iter().filter(|e| matches!(e, Event::BeastStruck { foe: FoeKind::Butcher, .. })).count();
    assert_eq!(struck, usize::from(LEADER_BLOWS));

    // Without him the others do not hold out for long.
    let mut sim = attack();
    run(&mut sim, 130);
    let mut alive = 5;
    for foe in sim.war.foes.iter_mut().filter(|foe| foe.kind == FoeKind::Butcher || foe.id % 4 == 0) {
        (foe.hp, alive) = (0, alive - 1);
    }
    assert_eq!(alive, 3);
    assert!(run(&mut sim, 3).contains(&Event::FoesFlee { count: 3, dread: false }));
}

#[test]
fn the_butcher_gets_up_after_a_toss_and_comes_back() {
    let mut sim = town();
    let id = foe(&mut sim, FoeKind::Butcher, 330);
    sim.war.foe_mut(id).unwrap().post = FORE_FEET;
    sim.apply(&Command::Toss).unwrap();
    let mut flown = false;
    while sim.record.foes_slain == 0 && !sim.take_events().iter().any(|e| matches!(e, Event::BeastStruck { .. })) {
        assert!(sim.tick < 400, "{:?}", sim.war.foe(id));
        sim.step();
        flown |= sim.war.foe(id).is_some_and(|foe| foe.act == FoeAct::Fall);
    }
    let left = sim.war.foe(id).expect("he has come back").hp;
    assert!(flown && left < FoeKind::Butcher.spec().hp * 2 / 3, "that has hurt him badly");
    assert!((STOMP_HARM + 1..=STOMP_HARM * 2).contains(&left), "and two stomps are still needed: {left}");
}

#[test]
fn dangers_leave_time_to_breathe() {
    let mut sim = town();
    sim.route.index = 2;
    run(&mut sim, 1);
    sim.war.plans.clear();
    sim.war.raid = Some(Raid { size: 1, ..Raid::default() });
    sim.hounds.pause = 1;
    sim.red.trail = 10_000;
    let howls = |sim: &mut Sim| run(sim, 1).iter().any(|event| matches!(event, Event::HoundsComing { .. }));
    let mut over = 0;
    while !howls(&mut sim) {
        if !sim.in_danger() && over == 0 {
            over = sim.tick;
        }
        assert!(sim.tick < 2_000);
    }
    assert!(sim.tick - over >= PEACE - 2, "{} ticks", sim.tick - over);
    sim.war.plans = vec![Plan { x: 0, danger: 20, wyrm: false, scout: false }];
    run(&mut sim, 3);
    assert!(sim.war.coming.is_none(), "one after the other");
}

#[test]
fn the_countdown_ends_when_the_first_of_them_are_at_the_beast() {
    for (ahead, pace) in [(false, Pace::Steady), (true, Pace::Steady), (false, Pace::Slow), (true, Pace::Rest)] {
        let mut sim = town();
        sim.apply(&Command::SetPace { pace }).ok();
        run(&mut sim, 60);
        sim.people.truncate(2);
        sim.announce(vec![party(FoeKind::Reaver, 4)], ahead);
        let (mut last, mut seen) = (u32::MAX, 0);
        while let Some(coming) = sim.hud().war.coming {
            assert!(coming.ticks <= last.saturating_add(4), "it does not go up at an even pace");
            last = coming.ticks;
            seen += u32::from(sim.hud().war.on_ground > 0);
            sim.step();
        }
        let near = sim.war.foes.iter().map(|foe| (foe.x - sim.beast.x).abs()).min().unwrap() / 1_000;
        assert!((180..290).contains(&near), "{near} units away, ahead {ahead}, {pace:?}");
        assert!(last < 15 && seen > 5, "they could be seen coming: {seen}");
    }
}

#[test]
fn a_scout_steals_and_runs_and_tells_the_others() {
    let visit = |guarded: bool| {
        let mut sim = town();
        if guarded {
            staff(&mut sim, BuildingKind::Guardhouse, 14, 0);
            staff(&mut sim, BuildingKind::Nest, 17, 0);
        }
        sim.war.plans = vec![Plan { x: 0, danger: 0, wyrm: false, scout: true }];
        (sim.war.planned_for, sim.war.quiet) = (0, PEACE);
        let mut events = Vec::new();
        while !events.iter().any(|event| matches!(event, Event::ScoutGone { .. })) {
            assert!(sim.tick < 1_500, "{:?}", sim.war.foes);
            events.extend(run(&mut sim, 1));
        }
        let lost = events.iter().filter(|event| matches!(event, Event::PersonLost { .. })).count();
        assert_eq!((lost, sim.war.scout), (0, None), "he is not here to fight");
        (events.contains(&Event::ScoutGone { told: true }), sim.war.mercy)
    };
    assert_eq!(visit(false), (true, -SCOUT_TELLS));
    assert_eq!(visit(true), (false, 0));
}

#[test]
fn a_guard_without_a_post_does_not_go_back_to_bed_in_a_fight() {
    let mut sim = town();
    put(&mut sim, BuildingKind::Deck, 14, 0);
    let home = put(&mut sim, BuildingKind::House, 14, 1);
    let post = staff(&mut sim, BuildingKind::Guardhouse, 1, 0);
    // The house has been wrecked.
    sim.town.get_mut(post).unwrap().hp = 50_000;
    sim.stores.amounts[0] = 0;
    let guard = sim.people.iter().position(|person| person.job == Some(post)).unwrap();
    (sim.people[guard].home, sim.people[guard].rest) = (Some(home), 250_000);
    (sim.people[guard].x, sim.people[guard].act) = (75_000, Act::Stand { left: 0 });
    sim.announce(vec![FoeCount { kind: FoeKind::Reaver, count: 3 }], false);
    let climbed = (0..60).filter(|_| {
        run(&mut sim, 1);
        sim.people[guard].place == Place::Ladder
    });
    assert_eq!(climbed.count(), 0);
}

#[test]
fn whoever_bears_arms_wakes_up_when_an_attack_is_announced() {
    let mut sim = town();
    let nest = staff(&mut sim, BuildingKind::Nest, 14, 0);
    for person in &mut sim.people {
        person.rest = 0;
        person.act = Act::Sleep { at: None, x: person.x };
    }
    sim.announce(vec![party(FoeKind::Reaver, 3)], false);
    run(&mut sim, 120);
    let asleep = |bows: bool| {
        let row = sim.people.iter().filter(|person| (person.job == Some(nest)) == bows);
        row.filter(|person| matches!(person.act, Act::Sleep { .. })).count()
    };
    assert_eq!(asleep(true), 0, "archers");
    assert!(asleep(false) > 3, "everybody else");
    assert!(sim.people.iter().any(|person| person.job == Some(nest) && person.doing == Doing::Idle), "at the bow");
}

// --------------------------------------------------------------- reavers

#[test]
fn a_reaver_runs_up_throws_a_hook_and_climbs() {
    let mut sim = town();
    let id = foe(&mut sim, FoeKind::Reaver, -300);
    sim.war.foe_mut(id).unwrap().post = -60_000;
    let mut seen = Vec::new();
    while sim.war.foe(id).is_some_and(|foe| !foe.aboard()) {
        assert!(sim.tick < 1_000, "{:?}", sim.war.foe(id));
        sim.step();
        let act = sim.war.foe(id).map_or(FoeAct::Idle, |foe| foe.act);
        if seen.last() != Some(&act) {
            seen.push(act);
        }
    }
    assert!(seen.starts_with(&[FoeAct::Run, FoeAct::Throw, FoeAct::Climb]), "{seen:?}");
}

#[test]
fn reavers_kill_burn_and_rob() {
    let mut sim = town();
    boarder(&mut sim, 0, Aim::Kill);
    let events = run(&mut sim, 400);
    assert!(events.iter().any(|event| matches!(event, Event::PersonLost { loss: Loss::Slain, .. })), "{events:?}");

    let mut sim = town();
    boarder(&mut sim, -100, Aim::Burn);
    let events = run(&mut sim, 60);
    assert!(events.iter().any(|event| matches!(event, Event::FireBreaksOut { .. })), "{events:?}");

    let mut sim = town();
    let id = boarder(&mut sim, 40, Aim::Rob);
    sim.stores.amounts = [90, 0, 0, 0];
    run(&mut sim, 60);
    assert_eq!(sim.stores.amounts[0], 90 - ROB_LOAD);
    // Whoever slays the robber gets everything back.
    sim.strike(id, 9, None);
    let events = run(&mut sim, 1);
    let back = |event: &Event| matches!(event, Event::LootWon { goods, .. } if goods[0] >= ROB_LOAD);
    assert!(events.iter().any(back), "{events:?}");
}

#[test]
fn the_first_raiders_have_soon_had_enough() {
    let killed = |leg: u32| {
        let mut dead = 0;
        for from in [-110, -60, -20, 30, 70] {
            let mut sim = town();
            (sim.route.index, sim.war.planned_for) = (leg, leg);
            for x in [from, from + 50] {
                boarder(&mut sim, x, Aim::Kill);
            }
            dead += lost(&run(&mut sim, 500));
        }
        dead
    };
    let (early, late) = (killed(1), killed(UNDEFIED_FROM));
    assert!(early <= 14 && early < late, "{early} dead in five early raids, {late} later on");
}

#[test]
fn guards_meet_climbers_and_their_shields_hold() {
    let fight = |guarded: bool| {
        let (mut won, mut dead) = (0, 0);
        for from in [-110, -60, -20, 30, 70] {
            let mut sim = town();
            (sim.route.index, sim.war.planned_for) = (UNDEFIED_FROM, UNDEFIED_FROM);
            if guarded {
                staff(&mut sim, BuildingKind::Guardhouse, 14, 0);
                run(&mut sim, 60);
            }
            for x in [from, from + 50] {
                boarder(&mut sim, x, Aim::Kill);
            }
            let events = run(&mut sim, 500);
            won += slain(&events, FoeKind::Reaver);
            dead += lost(&events);
        }
        (won, dead)
    };
    let ((slain, lost), (_, undefended)) = (fight(true), fight(false));
    assert!(slain >= 7, "{slain} of 10 reavers slain");
    assert!(lost <= 5 && undefended >= lost * 2, "{lost} lost with guards, {undefended} without");
}

#[test]
fn free_hands_fight_when_called_and_hide_otherwise() {
    let mut sim = town();
    boarder(&mut sim, 0, Aim::Kill);
    run(&mut sim, 12);
    let count = |sim: &Sim, test: fn(&Act) -> bool| sim.people.iter().filter(|person| test(&person.act)).count();
    let fighting = count(&sim, |act| matches!(act, Act::Fight { .. }));
    assert!(count(&sim, |act| matches!(act, Act::Hide { .. })) > 2 && fighting <= 1, "{fighting} fight");
    sim.apply(&Command::Arms { on: true }).unwrap();
    assert_eq!(sim.apply(&Command::Arms { on: true }), Err(Reject::NoEffect));
    let most = (0..60).map(|_| {
        sim.step();
        count(&sim, |act| matches!(act, Act::Fight { .. }))
    });
    assert!(most.max().unwrap() > 2);
    while sim.war.raid.is_some() {
        assert!(sim.tick < 2_000);
        sim.step();
    }
    assert!(!sim.war.arms, "they lay down their arms when it is over");
}

#[test]
fn whoever_fights_on_the_road_runs_home_afterwards() {
    let mut sim = town();
    let world = sim.beast.x;
    let person = &mut sim.people[0];
    (person.place, person.x, person.act) = (Place::Ground, world - 20_000, Act::Home);
    person.breath = 0;
    let id = person.id;
    let reaver = foe(&mut sim, FoeKind::Reaver, -30);
    while sim.person(id).unwrap().life == FULL {
        assert!(sim.tick < 60, "nobody strikes");
        sim.step();
    }
    sim.strike(reaver, 9, None);
    // It may take a while to get up again.
    run(&mut sim, 400);
    assert!(sim.person(id).unwrap().on_back());
}

// ---------------------------------------------------- archers and engines

#[test]
fn archers_hit_the_town_but_cannot_keep_up_with_haste() {
    let shoot = |pace| {
        let mut sim = town();
        sim.apply(&Command::SetPace { pace }).ok();
        sim.beast.speed = PACE_SPEED[pace.index()];
        for turn in 0..4 {
            foe(&mut sim, FoeKind::Archer, -270 - turn * 15);
        }
        let mut arrows = std::collections::BTreeSet::new();
        for _ in 0..300 {
            sim.beast.stamina = FULL;
            sim.step();
            arrows.extend(sim.war.shots.iter().map(|shot| shot.id));
        }
        let hurt = sim.people.iter().filter(|person| person.life < 900_000).count() + 12 - sim.people.len();
        (arrows.len(), hurt)
    };
    let (steady, fast) = (shoot(Pace::Steady), shoot(Pace::Fast));
    assert!(steady.0 >= 12 && steady.1 > 0, "{steady:?}");
    assert!(fast.0 * 3 <= steady.0 * 2 && fast.1 < steady.1, "{fast:?} {steady:?}");
}

#[test]
fn bowmen_shoot_further_from_a_deck() {
    let reaches = |level: u8| {
        let mut sim = town();
        put(&mut sim, BuildingKind::Deck, 14, 0);
        staff(&mut sim, BuildingKind::Nest, 15, level);
        run(&mut sim, 200);
        let archer = foe(&mut sim, FoeKind::Archer, -300);
        run(&mut sim, 60);
        sim.war.foe(archer).is_none() || sim.war.shots.iter().any(|shot| matches!(shot.mark, crate::war::Mark::Foe(_)))
    };
    assert_eq!((reaches(0), reaches(1)), (false, true));
}

#[test]
fn the_first_bolt_is_ready_when_a_ballista_is_finished() {
    let mut sim = town();
    sim.stores.amounts = [40, 30, 50, 0];
    sim.apply(&Command::Build { kind: BuildingKind::Ballista, col: 14, level: 0 }).unwrap();
    while !run(&mut sim, 1).iter().any(|event| matches!(event, Event::BuildingDone { .. })) {
        assert!(sim.tick < 1_000);
    }
    assert_eq!(sim.town.buildings.last().unwrap().growth, FULL);
}

#[test]
fn climbers_like_stores_and_shun_guards() {
    let mut sim = town();
    let spots = |sim: &Sim| sim.placement(BuildingKind::Kettle, None).weak_spots;
    let hearth = sim.hearth_x() / 1_000;
    assert!(spots(&sim).iter().any(|(left, right)| (*left..*right).contains(&hearth)));
    put(&mut sim, BuildingKind::Guardhouse, 14, 0);
    put(&mut sim, BuildingKind::Store, 0, 0);
    let told = spots(&sim);
    let inside = |x: i32| told.iter().any(|(left, right)| (*left..*right).contains(&(x / 1_000)));
    let ropes = (0..200).filter(|_| {
        let x = sim.weak_spot();
        inside(x)
    });
    assert!(ropes.count() > 130, "{told:?}");
    assert!(!inside(120_000), "nobody climbs up to the guards on purpose");
}

#[test]
fn something_big_waits_before_the_gate() {
    for land in Biome::ALL.iter().filter(|land| land.spec().raiders.roam()) {
        let mut sim = town();
        sim.route.leg.biome = *land;
        for _ in 0..20 {
            sim.war.wyrm_leg = 5;
            (sim.route.index, sim.war.planned_for) = (LEGS - 1, 0);
            sim.war.plans.clear();
            run(&mut sim, 1);
            let plan = *sim.war.plans.first().expect("an attack");
            let (foes, _) = sim.muster(plan.danger);
            // In the Sporewood the whole town comes out to say goodbye.
            let big = |party: &FoeCount| party.kind.spec().role == Role::Leader || party.count > 9;
            assert!(foes.iter().any(big), "{land:?}: {foes:?}");
        }
    }
}

#[test]
fn a_land_is_attacked_by_those_who_belong_there() {
    for land in Biome::ALL {
        let mut sim = town();
        sim.route.leg.biome = *land;
        let raiders = &land.spec().raiders;
        let mut kinds: Vec<FoeKind> = raiders.leaders.iter().map(|(kind, ..)| *kind).collect();
        kinds.extend([raiders.band.0, raiders.band.1]);
        kinds.extend(raiders.reserve);
        assert!(kinds[raiders.leaders.len()..].iter().all(|kind| !kind.spec().dwells), "{land:?}");
        // Room for those who live by the road.
        sim.route.leg.length = sim.beast.x - sim.route.leg.start + 2 * DWELLS_AHEAD;
        let mut seen = std::collections::BTreeSet::new();
        for turn in 0..400 {
            sim.route.index = 1 + turn % (LEGS - 1);
            let (foes, ahead) = sim.muster(DANGER[sim.route.index as usize]);
            assert!(ahead || foes.iter().all(|party| party.kind.catches_up()), "{foes:?} from behind");
            seen.extend(foes.iter().map(|party| party.kind));
        }
        kinds.sort_unstable();
        kinds.dedup();
        assert_eq!(seen.into_iter().collect::<Vec<FoeKind>>(), kinds, "{land:?}");
    }
}

/// Somebody who lives there leads the attack that is announced now, if anybody does.
fn dweller_ahead(sim: &mut Sim) -> bool {
    (0..40).any(|_| {
        sim.war.last_lead = None;
        let (foes, ahead) = sim.muster(DANGER[4]);
        let there = foes.iter().any(|party| party.kind.spec().dwells);
        if there {
            sim.announce(foes, ahead);
        }
        there
    })
}

#[test]
fn a_troll_only_stands_where_it_lives() {
    let trolls = |land: Biome| land.spec().raiders.leaders.iter().any(|(kind, ..)| *kind == FoeKind::Troll);
    let home = *Biome::ALL.iter().find(|land| trolls(**land)).unwrap();
    let away = *Biome::ALL.iter().find(|land| !trolls(**land)).unwrap();
    let paces = [Pace::Rest, Pace::Steady, Pace::Fast];
    for (pace, left) in paces.iter().flat_map(|pace| (400..2_000).step_by(80).map(|left| (*pace, left))) {
        let mut sim = town();
        sim.apply(&Command::SetPace { pace }).ok();
        run(&mut sim, 60);
        (sim.route.index, sim.war.planned_for, sim.route.leg.biome) = (4, 4, home);
        sim.route.leg.length = sim.beast.x + left * 1_000 - sim.route.leg.start;
        let met = dweller_ahead(&mut sim);
        assert_eq!(met, left * 1_000 > DWELLS_AHEAD, "{left} units before the border");
        if !met {
            continue;
        }
        let mut last = sim.hud().war.coming.unwrap().ticks;
        while sim.war.foes.is_empty() {
            (sim.beast.stamina, sim.beast.anger) = (FULL, 0);
            run(&mut sim, 1);
            let now = sim.war.coming.as_ref().map_or(0, |coming| coming.left);
            assert!(now <= last && last - now <= 2, "from {last} to {now} at {pace:?}");
            last = now;
        }
        let troll = sim.war.foes.iter().find(|foe| foe.kind == FoeKind::Troll).unwrap();
        assert!(sim.route.leg_at(troll.x).is_some_and(|(leg, _)| leg.biome == home), "{left} at {pace:?}");
        let ahead = troll.x - sim.beast.x;
        assert!((FOE_FROM - 45_000..FOE_GONE).contains(&ahead), "{ahead} at {pace:?}: out of nowhere, or out of sight");
    }

    // And already from the land before, if that is where the road leads.
    let mut sim = town();
    (sim.route.index, sim.war.planned_for, sim.route.leg.biome) = (4, 4, away);
    sim.route.leg.length = sim.beast.x + 300_000 - sim.route.leg.start;
    assert!(!dweller_ahead(&mut sim));
    sim.route.next = Some(Leg { biome: home, start: sim.route.leg.end(), ..sim.route.leg });
    sim.route.next.as_mut().unwrap().length = 2_000_000;
    assert!(dweller_ahead(&mut sim));

    // It does not wait for a second wave.
    let mut sim = town();
    sim.route.index = WAVES_FROM;
    sim.announce(vec![party(FoeKind::Reaver, 8), party(FoeKind::Butcher, 2), party(FoeKind::Troll, 1)], true);
    while sim.war.foes.is_empty() {
        run(&mut sim, 1);
    }
    assert!(sim.war.foes.iter().any(|foe| foe.kind == FoeKind::Troll));
    assert_eq!(sim.war.wave.unwrap().foes, [party(FoeKind::Reaver, 4), party(FoeKind::Butcher, 2)]);
}

#[test]
fn a_ballista_waits_for_the_big_ones() {
    let mut sim = town();
    let engine = staff(&mut sim, BuildingKind::Ballista, 14, 0);
    run(&mut sim, BALLISTA_LOADS as u32 * 2);
    let wound_up = |sim: &Sim| sim.town.get(engine).unwrap().growth == FULL;
    foe(&mut sim, FoeKind::Reaver, 350);
    run(&mut sim, 5);
    assert!(wound_up(&sim), "no bolt for a single reaver");
    let butcher = foe(&mut sim, FoeKind::Butcher, 400);
    run(&mut sim, 40);
    assert!(!wound_up(&sim));
    run(&mut sim, 200);
    assert!(sim.war.foe(butcher).is_none_or(|foe| foe.hp < FoeKind::Butcher.spec().hp));
}

#[test]
fn pitch_burns_everybody_who_climbs_below_the_kettle() {
    let mut sim = town();
    let kettle = staff(&mut sim, BuildingKind::Kettle, 14, 0);
    run(&mut sim, 200);
    for x in [0, 85, -100] {
        let id = foe(&mut sim, FoeKind::Reaver, x);
        let foe = sim.war.foe_mut(id).unwrap();
        (foe.place, foe.x, foe.h, foe.aim) = (Place::Rope, x * 1_000, 500, Aim::Climb);
    }
    let events = run(&mut sim, 8);
    assert!(events.contains(&Event::PitchPoured { building: kettle, x: 80_000, at: vec![0, 85_000] }), "{events:?}");
    assert_eq!(slain(&events, FoeKind::Reaver), 2);
}

// -------------------------------------------------------------- big ones

#[test]
fn a_butcher_hacks_at_the_legs_until_two_stomps_end_it() {
    let mut sim = town();
    foe(&mut sim, FoeKind::Butcher, 118);
    let events = run(&mut sim, 60);
    assert!(events.iter().any(|event| matches!(event, Event::BeastStruck { foe: FoeKind::Butcher, .. })));
    assert!(sim.beast.health < FULL - HEW_HURTS / 2);
    let mut stomps = 0;
    while !sim.war.foes.is_empty() {
        stomps += u32::from(sim.hud().war.blows.under_hooves > 0 && sim.apply(&Command::Stomp).is_ok());
        assert!(sim.tick < 1_000);
        sim.step();
    }
    assert_eq!(stomps, 2);
}

#[test]
fn a_butcher_keeps_up_with_the_leg_he_hacks_into() {
    for pace in [Pace::Rest, Pace::Slow, Pace::Steady] {
        let mut sim = town();
        sim.apply(&Command::SetPace { pace }).ok();
        foe(&mut sim, FoeKind::Butcher, 40);
        sim.war.foes[0].post = FORE_FEET;
        let events = run(&mut sim, 200);
        let struck = events.iter().filter(|event| matches!(event, Event::BeastStruck { .. })).count();
        assert!(struck >= 4, "{struck} blows at a beast that goes {pace:?}");
    }
}

#[test]
fn chains_slow_the_beast_until_somebody_cuts_them() {
    let mut sim = town();
    let free = sim.beast.cruise;
    let cart = foe(&mut sim, FoeKind::Cart, -370);
    sim.war.foe_mut(cart).unwrap().wait = i32::MAX;
    for id in [901, 902] {
        sim.war.chains.push(Chain { id, cart, x: -140_000, h: 130_000, holds: CHAIN_HOLDS });
    }
    run(&mut sim, 2);
    assert_eq!(sim.hud().war.chains, 2);
    assert!(sim.beast.cruise * 1_000 / free < 1_000 - SLOW_CHAIN, "{} of {free}", sim.beast.cruise);
    let events = run(&mut sim, 400);
    let cut = events.iter().filter(|event| matches!(event, Event::ChainCut { .. })).count();
    assert_eq!((cut, sim.war.chains.len()), (2, 0), "{events:?}");
}

#[test]
fn haste_tears_a_chain_and_guards_help_to_cut() {
    let chained = || {
        let mut sim = town();
        let cart = foe(&mut sim, FoeKind::Cart, -370);
        sim.war.foe_mut(cart).unwrap().wait = i32::MAX;
        sim.war.chains.push(Chain { id: 901, cart, x: -140_000, h: 130_000, holds: CHAIN_HOLDS });
        sim
    };
    // Nobody but the beast can do anything about it.
    let mut sim = chained();
    sim.people.truncate(1);
    sim.people[0].act = Act::Recover { at: None, x: 0 };
    sim.people[0].life = 1_000;
    let mut waits = sim.clone();
    sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
    run(&mut sim, 5);
    let cart = sim.hud().war.cart.unwrap();
    assert!(!cart.ahead && cart.tears && cart.holds < 1_000, "{cart:?}");
    // Rested it lasts until then, worn out it would lie there with the chain still on.
    assert_eq!(cart.tears_in, 145);
    assert!(sim.hud().beast.haste > cart.tears_in);
    let mut tired = sim.clone();
    tired.beast.stamina = 200_000;
    assert!(tired.hud().beast.haste < cart.tears_in);
    run(&mut sim, 170);
    run(&mut waits, 175);
    assert_eq!((sim.war.chains.len(), waits.war.chains.len()), (0, 1));

    // Everybody has a post, so the guards leave theirs.
    let mut sim = chained();
    sim.people.truncate(3);
    staff(&mut sim, BuildingKind::Guardhouse, 14, 0);
    run(&mut sim, 20);
    assert_eq!(sim.hud().war.cart.unwrap().cutters, CUTTERS as u32);
}

#[test]
fn a_cart_shoots_harpoons_and_its_chains_die_with_it() {
    let mut sim = town();
    // Nobody is free to cut anything.
    for person in &mut sim.people {
        person.act = Act::Sleep { at: None, x: person.x };
        person.rest = 0;
    }
    let cart = foe(&mut sim, FoeKind::Cart, 385);
    let events = run(&mut sim, 60);
    assert!(events.iter().any(|event| matches!(event, Event::Harpooned { chains: 1, .. })), "{events:?}");
    sim.strike(cart, 99, None);
    let events = run(&mut sim, 2);
    assert_eq!((slain(&events, FoeKind::Cart), sim.war.chains.len()), (1, 0));
}

#[test]
fn a_troll_throws_boulders_until_it_is_fed() {
    let mut sim = town();
    let troll = foe(&mut sim, FoeKind::Troll, 300);
    sim.war.foe_mut(troll).unwrap().set(FoeAct::Idle);
    let events = run(&mut sim, 100);
    assert!(events.iter().any(|event| matches!(event, Event::BoulderHits { .. })), "{events:?}");
    sim.stores.amounts[2] = 50;
    let few = Command::Discard { good: Good::Food, amount: TROLL_MEAL as u16 - 1 };
    sim.apply(&few).unwrap();
    assert!(!sim.take_events().iter().any(|event| matches!(event, Event::TrollFed { .. })), "it wants more than that");
    sim.apply(&Command::Discard { good: Good::Food, amount: TROLL_MEAL as u16 }).unwrap();
    let events = run(&mut sim, 120);
    assert!(events.iter().any(|event| matches!(event, Event::TrollFed { .. })), "{events:?}");
    assert!(sim.war.foe(troll).is_none_or(|troll| troll.act == FoeAct::Eat));
}

// ---------------------------------------------------------------- blows

#[test]
fn a_toss_flings_away_what_stands_before_the_head() {
    let mut sim = town();
    let (near, behind) = (foe(&mut sim, FoeKind::Archer, 330), foe(&mut sim, FoeKind::Archer, -270));
    for id in [near, behind] {
        sim.war.foe_mut(id).unwrap().wait = i32::MAX;
    }
    assert_eq!(sim.hud().war.blows.before_horns, 1);
    let strength = sim.beast.stamina;
    sim.apply(&Command::Toss).unwrap();
    assert!(sim.beast.stamina < strength);
    assert_eq!(sim.apply(&Command::Toss), Err(Reject::NotYet { ticks: TOSS_WAIT }));
    let events = run(&mut sim, TOSS_RISE.cast_unsigned());
    assert!(events.contains(&Event::Tossed { x: MUZZLE, hits: 1 }), "{events:?}");
    assert_eq!(slain(&events, FoeKind::Archer), 1);
    assert!(sim.war.foe(behind).is_some());
    let body = sim.war.bodies[0];
    run(&mut sim, 8);
    assert!(sim.war.bodies[0].x - body.x > 40_000, "the dead fly too");
}

#[test]
fn whoever_counts_when_a_blow_is_ordered_is_hit() {
    // One runs through under the horns, one leaves the hooves behind, one gets out of earshot.
    let last = |reach: i32| reach / 1_000 + 1;
    let blows: [(Command, i32, i32); 3] = [
        (Command::Toss, last(TOSS_REACH.0), TOSS_RISE),
        (Command::Stomp, last(STOMP_REACH.0), STOMP_RISE),
        (Command::Roar, last(-ROAR_REACH), ROAR_SOUNDS),
    ];
    for (blow, x, rises) in blows {
        let mut sim = town();
        let id = foe(&mut sim, FoeKind::Reaver, x);
        let runner = sim.war.foe_mut(id).unwrap();
        (runner.post, runner.dir) = (-900_000, -1);
        let BlowsHud { under_hooves, before_horns, in_earshot, .. } = sim.hud().war.blows;
        let promised = match blow {
            Command::Toss => before_horns,
            Command::Stomp => under_hooves,
            _ => in_earshot,
        };
        assert_eq!(promised, 1, "{blow:?}");
        sim.apply(&blow).unwrap();
        let hit = run(&mut sim, rises.cast_unsigned()).into_iter().find_map(|event| match event {
            Event::Tossed { hits, .. } => Some(hits),
            Event::Stomped { crushed, .. } => Some(crushed),
            Event::Roared { scared } => Some(scared),
            _ => None,
        });
        assert_eq!(hit, Some(1), "{blow:?}");
    }
}

#[test]
fn a_roar_scatters_crows_and_freezes_the_rest() {
    let mut sim = town();
    let crow = foe(&mut sim, FoeKind::Crow, 0);
    sim.war.foe_mut(crow).unwrap().place = Place::Air;
    let reaver = boarder(&mut sim, 0, Aim::Kill);
    run(&mut sim, 1);
    sim.apply(&Command::Roar).unwrap();
    let events = run(&mut sim, ROAR_SOUNDS.cast_unsigned());
    assert!(events.contains(&Event::Roared { scared: 2 }), "{events:?}");
    assert_eq!(sim.war.foe(crow).unwrap().aim, Aim::Flee);
    let x = sim.war.foe(reaver).unwrap().x;
    for _ in 0..ROAR_FREEZES - 3 {
        run(&mut sim, 1);
        if let Some(foe) = sim.war.foe(reaver) {
            assert_eq!((foe.x, foe.act), (x, FoeAct::Frozen));
        }
    }
}

#[test]
fn shaking_on_command_clears_the_flank_and_is_cheaper_when_everybody_holds_on() {
    let shake = |brace: bool| {
        let (mut thrown, mut harm) = (0, 0);
        for seed in 0..12 {
            let options = NewGame { seed: format!("shake {seed}"), beast_name: String::new(), known: vec![] };
            let mut sim = Sim::new(&options);
            sim.beast.anger = 100_000;
            for x in [-100, -50, 0, 50, 100] {
                let id = foe(&mut sim, FoeKind::Reaver, x);
                let foe = sim.war.foe_mut(id).unwrap();
                (foe.place, foe.x, foe.aim) = (Place::Rope, x * 1_000, Aim::Climb);
            }
            if brace {
                sim.apply(&Command::Brace { on: true }).unwrap();
            }
            sim.apply(&Command::ShakeOff).unwrap();
            assert!(matches!(sim.apply(&Command::ShakeOff), Err(Reject::NotYet { .. })));
            let events = run(&mut sim, SHAKE_OFF_TICKS + 1);
            assert!(events.iter().any(|event| matches!(event, Event::ShakeEnds { .. })), "{events:?}");
            assert_eq!((sim.record.shakes, sim.beast.motion), (0, BeastMotion::Walking));
            assert!(sim.beast.anger > 0, "its own anger is still there");
            thrown += 5 - sim.war.foes.iter().filter(|foe| !matches!(foe.place, Place::Ground | Place::Air)).count();
            harm += sim.town.buildings.iter().map(|building| (FULL - building.hp) / 1_000).sum::<i32>();
        }
        (thrown, harm)
    };
    let (loose, braced) = (shake(false), shake(true));
    // Some fly off, but it does not win a battle alone.
    assert!((15..=36).contains(&loose.0) && (15..=36).contains(&braced.0), "{loose:?} {braced:?} of 60");
    assert!(braced.1 * 3 < loose.1, "{loose:?} {braced:?}");
}

#[test]
fn a_tired_beast_neither_tosses_nor_shakes() {
    let mut sim = town();
    sim.beast.stamina = TOSS_STRAIN - 1;
    let blows = [Command::Toss, Command::ShakeOff];
    for blow in &blows {
        assert_eq!(sim.apply(blow), Err(Reject::BeastUnwilling));
    }
    assert_eq!(sim.apply(&Command::Roar), Ok(()), "it can always roar");
}

/// Lies worn out, and does not get up for a while.
fn worn_out() -> Sim {
    let mut sim = town();
    sim.beast.stamina = 0;
    run(&mut sim, 100);
    assert_eq!((sim.beast.motion, sim.beast.speed), (BeastMotion::Exhausted, 0));
    sim
}

#[test]
fn a_beast_that_lies_there_kicks_whoever_is_at_its_forelegs() {
    let mut sim = worn_out();
    let butcher = foe(&mut sim, FoeKind::Butcher, 118);
    let (near, far) = (foe(&mut sim, FoeKind::Reaver, 80), foe(&mut sim, FoeKind::Reaver, 175));
    for id in [butcher, near, far] {
        sim.war.foe_mut(id).unwrap().frozen = 60;
    }
    let BlowsHud { under_hooves, refused, .. } = sim.hud().war.blows;
    assert_eq!((under_hooves, refused), (2, [false, true, false, true]), "neither horns nor shaking");
    let (health, strength) = (sim.beast.health, sim.beast.stamina);
    sim.apply(&Command::Stomp).unwrap();
    assert_eq!((sim.beast.health, sim.beast.stamina), (health - KICK_HURTS, strength), "it has only health to give");
    assert_eq!(sim.apply(&Command::Stomp), Err(Reject::NotYet { ticks: KICK_WAIT }));
    let events = run(&mut sim, STOMP_RISE.cast_unsigned());
    assert!(events.contains(&Event::Stomped { x: FORE_FEET, crushed: 2 }), "{events:?}");
    assert_eq!(slain(&events, FoeKind::Reaver), 1);
    assert_eq!(sim.war.foe(butcher).unwrap().hp, FoeKind::Butcher.spec().hp - KICK_HARM);
    assert_eq!(sim.war.foe(far).unwrap().hp, FoeKind::Reaver.spec().hp);
    assert_eq!(sim.beast.motion, BeastMotion::Exhausted, "and it still lies there");
}

#[test]
fn a_kick_keeps_its_promise_when_the_beast_gets_up_meanwhile() {
    let mut sim = worn_out();
    let id = foe(&mut sim, FoeKind::Butcher, 100);
    sim.war.foe_mut(id).unwrap().frozen = 60;
    sim.beast.stamina = EXHAUSTED_UNTIL - RECOVERY;
    sim.apply(&Command::Stomp).unwrap();
    run(&mut sim, STOMP_RISE.cast_unsigned());
    assert_eq!(sim.beast.motion, BeastMotion::Walking);
    assert_eq!(sim.war.foe(id).unwrap().hp, FoeKind::Butcher.spec().hp - KICK_HARM);
}

#[test]
fn a_beast_that_lies_there_roars_hoarsely() {
    let mut sim = worn_out();
    let [near, far] = [100, HOARSE_REACH / 1_000 + 40].map(|x| foe(&mut sim, FoeKind::Archer, x));
    assert_eq!(sim.hud().war.blows.in_earshot, 1);
    let (health, memory) = (sim.beast.health, sim.beast.memory);
    sim.apply(&Command::Roar).unwrap();
    assert_eq!((sim.beast.health, sim.beast.memory), (health - HOARSE_HURTS, memory));
    assert_eq!(sim.apply(&Command::Roar), Err(Reject::NotYet { ticks: HOARSE_WAIT }));
    let events = run(&mut sim, ROAR_SOUNDS.cast_unsigned());
    assert!(events.contains(&Event::Roared { scared: 1 }), "{events:?}");
    assert_eq!([near, far].map(|id| sim.war.foe(id).unwrap().frozen > 0), [true, false]);
}

#[test]
fn no_blow_from_the_ground_is_its_last() {
    let mut sim = worn_out();
    sim.beast.health = KICK_HURTS.max(HOARSE_HURTS);
    assert_eq!(sim.hud().war.blows.refused, [true; 4]);
    for blow in [Command::Stomp, Command::Roar] {
        assert_eq!(sim.apply(&blow), Err(Reject::BeastUnwilling));
    }
}

#[test]
fn the_summary_knows_which_blows_would_be_refused() {
    let blows = [Command::Stomp, Command::Toss, Command::Roar, Command::ShakeOff];
    let mut sim = town();
    let told = |sim: &Sim| sim.hud().war.blows.refused;
    assert_eq!(told(&sim), [false; 4]);
    for motion in [BeastMotion::Bristling, BeastMotion::Shaking, BeastMotion::Exhausted] {
        sim.beast.motion = motion;
        for (blow, refused) in blows.iter().zip(told(&sim)) {
            assert_eq!(sim.clone().apply(blow) == Err(Reject::BeastUnwilling), refused, "{blow:?} while {motion:?}");
        }
    }
}

// ------------------------------------------------------------- the wyrm

/// The wyrm has just come up before the beast.
fn wyrm() -> Sim {
    let mut sim = town();
    sim.war.coming = Some(Coming { foes: vec![party(FoeKind::Wyrm, 1)], ahead: true, left: 1, ..Coming::default() });
    while sim.war.foes.first().is_none_or(|wyrm| wyrm.act != FoeAct::Sway) {
        assert!(sim.tick < 200);
        sim.step();
    }
    sim
}

/// Waits until the hud says that the moment has come.
fn wait_for(sim: &mut Sim, moment: fn(&WyrmHud) -> Option<u32>) -> bool {
    for _ in 0..600 {
        if sim.hud().war.wyrm.as_ref().and_then(moment).is_some() {
            return true;
        }
        sim.step();
    }
    false
}

#[test]
fn the_wyrm_blocks_the_way_and_strikes_in_a_rhythm() {
    let mut sim = wyrm();
    run(&mut sim, 40);
    let x = sim.beast.x;
    let mut acts = Vec::new();
    for _ in 0..500 {
        sim.step();
        let Some(wyrm) = sim.war.foes.first() else { break };
        if acts.last() != Some(&wyrm.act) {
            acts.push(wyrm.act);
        }
    }
    use FoeAct::*;
    let round = [Rear, Strike, Sway, Rear, Strike, Dive, Below, Burst, Sway];
    assert!(acts.windows(round.len()).any(|window| window == round), "{acts:?}");
    assert_eq!(sim.beast.x, x, "nobody walks past the wyrm");
    assert!(sim.take_events().iter().any(|e| matches!(e, Event::BeastStruck { foe: FoeKind::Wyrm, .. })));
}

#[test]
fn the_wyrm_has_had_enough_after_a_while_and_says_so() {
    let mut sim = wyrm();
    let mut events = Vec::new();
    while !sim.war.foes.is_empty() {
        (sim.beast.health, sim.beast.stamina) = (FULL, FULL);
        for person in &mut sim.people {
            person.life = FULL;
        }
        events.extend(run(&mut sim, 1));
        // From then on nothing asks anybody to fight it.
        let left = events.iter().any(|event| matches!(event, Event::WyrmLeaves));
        assert_eq!(sim.hud().war.wyrm.is_none(), left);
    }
    assert_eq!(events.iter().filter(|event| matches!(event, Event::WyrmLeaves)).count(), 1);
    assert_eq!(slain(&events, FoeKind::Wyrm), 0);
}

#[test]
fn a_toss_at_the_right_moment_counters_the_wyrm() {
    let harm = |right: bool| {
        let mut sim = wyrm();
        if right {
            assert!(wait_for(&mut sim, |wyrm| wyrm.toss_now));
        }
        let before = sim.war.foes[0].hp;
        sim.apply(&Command::Toss).unwrap();
        run(&mut sim, TOSS_RISE.cast_unsigned());
        (before - sim.war.foes[0].hp, sim.war.foes[0].act)
    };
    assert_eq!(harm(true), (WYRM_COUNTERED, FoeAct::Hurt));
    assert_eq!(harm(false).0, WYRM_BUTTED);
}

#[test]
fn a_stomp_hits_the_wyrm_beneath_the_feet() {
    let mut sim = wyrm();
    assert!(wait_for(&mut sim, |wyrm| wyrm.stomp_now));
    let before = sim.war.foes[0].hp;
    sim.apply(&Command::Stomp).unwrap();
    run(&mut sim, STOMP_RISE.cast_unsigned());
    assert_eq!(before - sim.war.foes[0].hp, WYRM_CRUSHED);

    // From the ground it is called just the same, and does half as much.
    let mut sim = wyrm();
    assert!(wait_for(&mut sim, |wyrm| wyrm.stomp_now));
    (sim.beast.motion, sim.beast.stamina) = (BeastMotion::Exhausted, 0);
    assert!(sim.hud().war.wyrm.unwrap().stomp_now.is_some());
    let before = sim.war.foes[0].hp;
    sim.apply(&Command::Stomp).unwrap();
    run(&mut sim, STOMP_RISE.cast_unsigned());
    assert_eq!(before - sim.war.foes[0].hp, WYRM_CRUSHED / 2);
}

#[test]
fn an_angry_beast_stomps_and_works_off_some_of_it() {
    let mut sim = town();
    (sim.beast.mood, sim.beast.anger) = (0, FULL);
    run(&mut sim, 1);
    assert_eq!(sim.beast.motion, BeastMotion::Bristling);
    sim.apply(&Command::Stomp).unwrap();
    assert_eq!(sim.beast.anger, FULL - STOMP_CALMS);
    sim.apply(&Command::Pet).unwrap();
    assert!(run(&mut sim, 1).contains(&Event::ShakeAverted));
}

#[test]
fn the_wyrm_is_hit_exactly_as_long_as_the_call_lasts() {
    let mut sim = wyrm();
    let (mut soon, mut last) = (0, None);
    let (mut tossed, mut stomped) = (0, 0);
    for _ in 0..420 {
        let calls = sim.hud().war.wyrm.unwrap();
        // First it is on its way, and at the end of that it is there.
        soon += u32::from(calls.stomp_soon.is_some());
        assert!(calls.stomp_soon.is_none() || calls.stomp_now.is_none());
        assert!(last != Some(1) || calls.stomp_now.is_some());
        last = calls.stomp_soon;
        for (blow, now, harm, rises) in [
            (Command::Toss, calls.toss_now, WYRM_COUNTERED, TOSS_RISE),
            (Command::Stomp, calls.stomp_now, WYRM_CRUSHED, STOMP_RISE),
        ] {
            let mut tried = sim.clone();
            let before = tried.war.foes[0].hp;
            tried.apply(&blow).unwrap();
            run(&mut tried, rises.cast_unsigned());
            let lost = before - tried.war.foes[0].hp;
            assert_eq!(lost == harm, now.is_some(), "{blow:?} at {:?} {}", sim.war.foes[0].act, sim.war.foes[0].age);
            if blow == Command::Toss { tossed += u32::from(lost == harm) } else { stomped += u32::from(lost == harm) }
        }
        sim.step();
    }
    assert!(tossed > 40 && stomped > 20 && soon > 10, "time to see it and to press: {tossed}, {stomped}, {soon}");
    // Whoever has just struck is not called again.
    assert!(wait_for(&mut sim, |wyrm| wyrm.toss_now));
    sim.apply(&Command::Toss).unwrap();
    assert_eq!(sim.hud().war.wyrm.unwrap().toss_now, None);
}

#[test]
fn the_frost_creeps_while_the_wyrm_is_in_the_way_and_shies_from_its_blood() {
    let mut sim = wyrm();
    let speed = sim.route.frost_speed();
    sim.route.frost_x = sim.beast.x + TAIL - 400 * speed;
    let before = sim.route.frost_x;
    run(&mut sim, 90);
    let crept = (sim.route.frost_x - before) / speed;
    assert!((29..=31).contains(&crept), "{crept} ticks of its way in 90");

    let lead = sim.hud().frost.lead.cast_signed();
    let id = sim.war.foes[0].id;
    sim.strike(id, 99, None);
    let events = run(&mut sim, 1);
    assert!(events.contains(&Event::FrostShies { ticks: WYRM_BLOOD, blood: true }), "{events:?}");
    sim.beast.speed = 0;
    let shies = WYRM_BLOOD.cast_signed() * FROST_SHIES / BURN_GAIN.cast_signed();
    let x = sim.beast.x;
    run(&mut sim, shies.cast_unsigned());
    let walked = (sim.beast.x - x) / speed;
    let gained = sim.hud().frost.lead.cast_signed() - lead - walked;
    assert!((gained - WYRM_BLOOD.cast_signed()).abs() <= 3, "{gained} ticks instead of {WYRM_BLOOD}");
}

#[test]
fn a_slain_wyrm_feeds_the_beast_and_frees_the_way() {
    let mut sim = wyrm();
    (sim.beast.satiety, sim.beast.stamina) = (300_000, 300_000);
    let id = sim.war.foes[0].id;
    sim.strike(id, 99, None);
    let events = run(&mut sim, 1);
    assert_eq!(slain(&events, FoeKind::Wyrm), 1);
    assert!(sim.beast.satiety > 300_000 + WYRM_MEAL - 5_000 && sim.beast.stamina > 300_000 + WYRM_MEAL - 5_000);
    let x = sim.beast.x;
    run(&mut sim, 100);
    assert!(sim.beast.x > x + 100_000);
}

#[test]
fn for_every_foe_that_comes_in_numbers_one_of_our_weapons_is_made() {
    let counters = Sim::catalog().counters;
    let by = |foe: FoeKind| counters.iter().find(|counter| counter.foe == foe).unwrap().by.clone();
    assert_eq!(counters.iter().map(|counter| counter.foe).collect::<Vec<_>>(), FoeKind::ALL);
    assert_eq!(by(FoeKind::Reaver), [BuildingKind::Guardhouse, BuildingKind::Kettle, BuildingKind::Nest]);
    assert_eq!((by(FoeKind::Archer), by(FoeKind::Crow)), (vec![BuildingKind::Nest], vec![BuildingKind::Nest]));
    for big in [FoeKind::Butcher, FoeKind::Cart, FoeKind::Troll, FoeKind::Wyrm, FoeKind::OldHeron] {
        assert_eq!(by(big), [BuildingKind::Ballista], "{big:?}");
    }
    // Hounds are under the hooves before anybody has drawn a bow, and nobody should fight a sleeper.
    assert!(by(FoeKind::Hound).is_empty() && by(FoeKind::Hushed).is_empty());
    for weapon in [BuildingKind::Guardhouse, BuildingKind::Kettle, BuildingKind::Nest, BuildingKind::Ballista] {
        assert!(counters.iter().any(|counter| counter.by.contains(&weapon)), "{weapon:?} is made for nobody");
    }
}

// ------------------------------------------------------ wounds and death

#[test]
fn the_wounded_limp_lie_down_and_heal_in_bed() {
    let mut sim = town();
    put(&mut sim, BuildingKind::House, 14, 0);
    run(&mut sim, 11);
    let id = sim.people.iter().find(|person| person.home.is_some()).unwrap().id;
    sim.hurt(id, 500_000, Loss::Slain, None);
    let events = sim.take_events();
    assert!(events.iter().any(|e| matches!(e, Event::Wounded { resident, .. } if *resident == id)), "{events:?}");
    let person = *sim.person(id).unwrap();
    assert!(person.effort() < 900 && person.gait() == Doing::Limp);
    sim.hurt(id, 300_000, Loss::Slain, None);
    assert!(matches!(sim.person(id).unwrap().act, Act::Down { .. }));
    let ticks = |sim: &mut Sim| {
        let start = sim.tick;
        while sim.person(id).unwrap().life < RECOVERED {
            assert!(sim.tick - start < 3_000);
            sim.step();
        }
        sim.tick - start
    };
    let mut with_keeper = sim.clone();
    let alone = ticks(&mut sim);
    assert_eq!(sim.person(id).unwrap().place, Place::Inside);
    staff(&mut with_keeper, BuildingKind::Lodge, 0, 0);
    let tended = ticks(&mut with_keeper);
    assert!(tended * 3 < alone * 2, "{tended} with herbs, {alone} without");
    assert!(with_keeper.stores.amounts[3] < 10);
}

#[test]
fn a_fall_from_the_back_hurts() {
    let mut sim = town();
    sim.throw_off(0, Loss::Fell);
    let id = sim.people[0].id;
    run(&mut sim, 40);
    let life = sim.person(id).unwrap().life;
    assert!((FULL - FALL_HURTS.1..=FULL - FALL_HURTS.0).contains(&life), "{life}");
}

#[test]
fn the_dead_are_shrouded_lowered_and_mourned() {
    let mut sim = town();
    let (dead, friend) = (sim.people[2].id, sim.people[5].id);
    let name = sim.people[2].name();
    sim.people[5].friend = Some(dead);
    assert!(sim.hurt(dead, FULL, Loss::Slain, None));
    let events = run(&mut sim, 1);
    assert_eq!(lost(&events), 1);
    assert_eq!(sim.hud().war.unburied, 1);
    assert_eq!(sim.thought(sim.person(friend).unwrap()), Thought::Grieving);

    let (mut borne, mut wept, mut lowered) = (false, false, false);
    let mut events = Vec::new();
    while sim.record.buried == 0 {
        assert!(sim.tick < 1_500, "{:?}", sim.war.bodies);
        events.extend(run(&mut sim, 1));
        borne |= sim.people.iter().any(|person| person.doing == Doing::Bear);
        wept |= sim.person(friend).unwrap().doing == Doing::Mourn;
        lowered |= sim.war.bodies.iter().any(|body| body.shrouded && body.place == Place::Rope);
    }
    assert!(borne && wept && lowered, "borne {borne}, wept {wept}, lowered {lowered}");
    assert!(events.iter().any(|event| matches!(event, Event::Buried { resident, .. } if *resident == dead)));
    assert_eq!((sim.war.bodies.len(), sim.war.cairns.len()), (0, 1));
    let entry = sim.record.book.iter().find(|entry| entry.id == dead).unwrap();
    assert_eq!((&entry.name, &entry.fate, entry.leg), (&name, &Some(Loss::Slain), 0));
}

#[test]
fn whoever_bears_the_dead_lays_them_down_when_the_rope_is_gone() {
    let mut sim = town();
    let id = sim.people[1].id;
    sim.hurt(id, FULL, Loss::Slain, None);
    while !sim.war.bodies.iter().any(|body| matches!(body.rest, Rest::Borne(_))) {
        run(&mut sim, 1);
    }
    let lifts: Vec<u32> = sim.town.ropes().map(|(lift, _)| lift).collect();
    for lift in lifts {
        sim.throw_building(lift);
    }
    run(&mut sim, 3);
    assert_eq!(sim.war.bodies[0].rest, Rest::Lies);
    assert!(!sim.people.iter().any(|person| matches!(person.act, Act::Bury { .. })));
}

#[test]
fn the_unburied_draw_crows_and_take_the_heart_away() {
    let mut sim = town();
    let dead = sim.people[0].id;
    let mut buried = sim.clone();
    sim.hurt(dead, FULL, Loss::Slain, None);
    sim.town.buildings.retain(|building| building.kind != BuildingKind::Lift);
    let events = run(&mut sim, UNBURIED_TICKS + 300);
    assert!(events.iter().any(|event| matches!(event, Event::Unburied { .. })));
    assert!(sim.war.foes.iter().any(|crow| crow.act == FoeAct::Peck));
    buried.hurt(dead, FULL, Loss::Slain, None);
    run(&mut buried, UNBURIED_TICKS + 300);
    let spirit = |sim: &Sim| sim.hud().people.spirit;
    assert!(spirit(&sim) + 30 < spirit(&buried), "{} {}", spirit(&sim), spirit(&buried));
}

#[test]
fn the_slain_on_the_back_go_overboard() {
    let mut sim = town();
    let id = boarder(&mut sim, 60, Aim::Kill);
    sim.strike(id, 9, None);
    run(&mut sim, 250);
    assert!(sim.war.bodies.iter().all(|body| body.place == Place::Ground), "{:?}", sim.war.bodies);
}

#[test]
fn the_book_of_names_knows_everybody() {
    let mut sim = game();
    let names: Vec<String> = sim.record.book.iter().map(|entry| entry.name.clone()).collect();
    assert_eq!(names, sim.people.iter().map(Resident::name).collect::<Vec<_>>());
    run(&mut sim, 20);
    let trades = sim.record.book.iter().filter(|entry| entry.trade == Some(Job::Gatherer)).count();
    assert_eq!(trades, 3);
}

// ----------------------------------------------------------------- fire

#[test]
fn hands_put_a_fire_out_and_without_them_it_spreads() {
    let mut sim = town();
    let house = put(&mut sim, BuildingKind::House, 14, 0);
    let tent = put(&mut sim, BuildingKind::Tent, 17, 0);
    let mut alone = sim.clone();
    sim.kindle(house, TORCH_FIRE);
    let events = run(&mut sim, 200);
    assert!(events.contains(&Event::FireOut { id: house, kind: BuildingKind::House, name: None }), "{events:?}");
    assert!(sim.town.get(house).unwrap().hp > 500_000);

    alone.people.truncate(1);
    alone.people[0].job = alone.town.ropes().next().map(|(lift, _)| lift);
    alone.people[0].act = Act::Recover { at: None, x: 0 };
    alone.people[0].life = 1_000;
    alone.kindle(house, TORCH_FIRE);
    let events = run(&mut alone, 1_200);
    assert!(events.iter().any(|event| matches!(event, Event::FireBreaksOut { id, .. } if *id == tent)), "{events:?}");
    assert!(events.iter().any(|event| matches!(event, Event::BurntDown { .. })), "{events:?}");
}

#[test]
fn wood_in_the_stores_feeds_the_fire() {
    let burn = |wood: i32| {
        let mut sim = town();
        let store = put(&mut sim, BuildingKind::Store, 14, 0);
        sim.people.clear();
        sim.people.push(Resident::new(999, 0, 0, 0));
        sim.people[0].act = Act::Recover { at: None, x: 0 };
        sim.people[0].life = 1_000;
        sim.stores.amounts = [wood, 0, 0, 0];
        sim.kindle(store, TORCH_FIRE);
        run(&mut sim, 100);
        sim.town.get(store).unwrap().fire
    };
    assert!(burn(200) > burn(0) * 5 / 4, "{} {}", burn(200), burn(0));
}

#[test]
fn a_burning_house_drives_everybody_out() {
    let mut sim = town();
    let house = put(&mut sim, BuildingKind::House, 14, 0);
    run(&mut sim, 11);
    let person = sim.people.iter_mut().find(|person| person.home == Some(house)).unwrap();
    (person.place, person.x) = (Place::Inside, 88_000);
    person.act = Act::Sleep { at: Some(house), x: 88_000 };
    person.rest = 0;
    let id = person.id;
    sim.kindle(house, FIRE_ROARS - 5_000);
    run(&mut sim, 5);
    let person = sim.person(id).unwrap();
    assert!(person.place != Place::Inside && person.life < FULL, "{person:?}");
}

// ---------------------------------------------------------------- saves

#[test]
fn a_journey_from_before_the_war_can_go_on() {
    let mut sim = town();
    run(&mut sim, 50);
    let mut save: serde_json::Value = serde_json::from_str(&sim.save()).unwrap();
    save["version"] = 2.into();
    let state = save["state"].as_object_mut().unwrap();
    state.remove("war");
    for person in state["people"].as_array_mut().unwrap() {
        for field in ["life", "friend", "mourns"] {
            person.as_object_mut().unwrap().remove(field);
        }
    }
    for building in state["town"]["buildings"].as_array_mut().unwrap() {
        building.as_object_mut().unwrap().remove("fire");
    }
    for field in ["raids", "foes_slain", "buried", "book"] {
        state["record"].as_object_mut().unwrap().remove(field);
    }
    let mut old = Sim::load(&save.to_string()).expect("version 2 is still readable");
    assert_eq!(old.record.book.len(), old.people.len());
    assert!(old.people.iter().all(|person| person.life == FULL));
    run(&mut old, 100);
}

// -------------------------------------------------------- joy and grief

fn thoughts(sim: &Sim) -> Vec<Thought> {
    sim.people.iter().map(|person| sim.thought(person)).collect()
}

#[test]
fn joy_waits_until_the_fire_is_out() {
    let mut sim = town();
    let tent = put(&mut sim, BuildingKind::Tent, 0, 0);
    sim.town.get_mut(tent).unwrap().fire = FULL / 2;
    sim.celebrate(PRIDE, 40);
    assert!(sim.people.iter().all(|person| !matches!(person.act, Act::Cheer { .. })), "nobody cheers beside a fire");
    assert!(!thoughts(&sim).contains(&Thought::Happy));

    sim.town.get_mut(tent).unwrap().fire = 0;
    assert!(thoughts(&sim).contains(&Thought::Happy), "then one may be glad");
}

#[test]
fn nobody_smiles_beside_the_dead() {
    let mut sim = town();
    let victim = sim.people[0].id;
    sim.people[0].place = Place::Back;
    sim.hurt(victim, FULL, Loss::Slain, None);
    run(&mut sim, 2);
    sim.celebrate(PRIDE, 40);
    assert!(sim.grim());
    assert!(!thoughts(&sim).contains(&Thought::Happy));
}

#[test]
fn the_town_comes_to_see_the_dead_wyrm_and_then_it_cheers() {
    let mut sim = wyrm();
    // Somebody lies there who may get up again. That is no reason not to cheer.
    sim.people[0].act = Act::Down { left: 10_000 };
    sim.war.foes[0].hp = 0;
    run(&mut sim, 2);
    let running = sim.people.iter().filter(|person| matches!(person.act, Act::Gape { .. })).count();
    assert!(running > sim.people.len() / 2, "{running} came");
    let mut cheered = 0;
    for _ in 0..200 {
        run(&mut sim, 1);
        cheered = cheered.max(sim.people.iter().filter(|person| person.doing == Doing::Cheer && person.x > 0).count());
    }
    assert!(cheered > running * 3 / 4, "{cheered} of {running} cheered at the neck at the same time");
}

#[test]
fn a_further_journey_is_dangerous_from_its_first_leg_on() {
    let mut sim = town();
    (sim.route.index, sim.route.legs) = (LEGS, 2 * LEGS);
    let plans = [(); 40].map(|()| {
        (sim.war.wyrm_leg, sim.war.planned_for) = (99, 99);
        run(&mut sim, 1);
        sim.war.plans.first().map_or(0, |plan| plan.danger)
    });
    assert!(plans.iter().filter(|danger| **danger > 0).count() >= 28, "{plans:?}");
    assert!(plans.iter().all(|danger| *danger == 0 || *danger >= share(DANGER[2], CALM_ROAD.1)), "{plans:?}");
}

#[test]
fn who_beats_out_fires_does_not_starve_over_it() {
    let mut sim = town();
    let burning = put(&mut sim, BuildingKind::Store, 0, 0);
    for person in &mut sim.people {
        person.fed = TOO_HUNGRY + 20_000;
    }
    let mut fed = Vec::new();
    for _ in 0..600 {
        // A fire that does not go out, and food for everybody.
        sim.town.get_mut(burning).unwrap().fire = 200_000;
        sim.stores.amounts[Good::Food.index()] = 40;
        run(&mut sim, 1);
        fed = sim.people.iter().map(|person| person.fed).collect();
    }
    assert!(fed.iter().all(|fed| *fed > TOO_HUNGRY / 2), "{fed:?}");
}

// ------------------------------------------------------- fire on the road

fn burnt(events: &[Event]) -> u32 {
    events.iter().map(|event| if let Event::FoesBurnt { count, .. } = event { *count } else { 0 }).sum()
}

#[test]
fn burning_the_road_buys_time_for_wood_while_the_beast_lies_there() {
    let mut sim = town();
    sim.stores.amounts[Good::Wood.index()] = 60;
    sim.beast.stamina = 0;
    run(&mut sim, 100);
    assert_eq!((sim.beast.motion, sim.beast.speed), (BeastMotion::Exhausted, 0));
    let before = sim.hud();
    let burn = &before.deeds.burn;
    assert_eq!((burn.wood, burn.wait, burn.gain, burn.burns), (BURN_WOOD, 0, BURN_GAIN, 0));
    assert_eq!(burn.blocked, None);

    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    let wood = sim.stores.get(Good::Wood);
    assert_eq!(wood, before.stores.amounts[Good::Wood.index()] - BURN_WOOD);
    let events = run(&mut sim, FROST_SHIES as u32);
    assert!(matches!(events[0], Event::RoadLit { ticks: ROAD_FIRE_TICKS, .. }), "{events:?}");
    assert!(events.contains(&Event::FrostShies { ticks: BURN_GAIN, blood: false }), "{events:?}");
    let after = sim.hud();
    let gained = after.frost.lead.cast_signed() - before.frost.lead.cast_signed();
    assert!((gained - BURN_GAIN.cast_signed()).abs() <= 2, "{gained} ticks instead of {BURN_GAIN}");
    assert_eq!(after.frost.trend, -1);

    // Again only after a while, and for more.
    let again = sim.apply(&Command::BurnRoad { building: None });
    assert!(matches!(again, Err(Reject::NotYet { ticks }) if ticks == after.deeds.burn.wait), "{again:?}");
    assert_eq!(after.deeds.burn.wood, BURN_WOOD + BURN_WOOD_MORE);
    sim.road_fire.wait = 0;
    sim.stores.amounts[Good::Wood.index()] = BURN_WOOD;
    let missing = [BURN_WOOD_MORE, 0, 0, 0];
    assert_eq!(sim.apply(&Command::BurnRoad { building: None }), Err(Reject::NotEnough { missing }));
    sim.route.index += 1;
    assert_eq!(sim.hud().deeds.burn.wood, BURN_WOOD + BURN_WOOD_MORE, "the frost does not forget at a border");
    (sim.route.index, sim.route.legs) = (sim.route.index + LEGS, sim.route.legs + LEGS);
    assert_eq!(sim.hud().deeds.burn.wood, BURN_WOOD, "a new winter, a new price");
}

#[test]
fn a_fire_on_the_road_drives_the_frost_off_the_back() {
    let mut sim = town();
    sim.stores.amounts[Good::Wood.index()] = 60;
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    run(&mut sim, 60);
    sim.route.frost_x = sim.beast.x + TAIL + FROST_OVERLAP;
    run(&mut sim, 2);
    assert_eq!(sim.hud().frost.lead, 0);
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    run(&mut sim, FROST_SHIES as u32);
    let lead = sim.hud().frost.lead;
    assert!(lead > 100, "{lead} ticks");
    assert!(sim.route.frost_x < sim.road_fire.x, "the frost is behind the fire");
}

#[test]
fn hounds_turn_away_from_a_fire_on_the_road() {
    let mut sim = town();
    sim.stores.amounts[Good::Wood.index()] = 60;
    // Two are at the legs already, the others still far behind.
    super::pack(&mut sim, 5, -700);
    for hound in &mut sim.hounds.pack[..2] {
        hound.x = sim.beast.x;
    }
    assert_eq!(sim.hud().deeds.burn.holds, 3);
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    let mut turned = 0;
    for _ in 0..ROAD_FIRE_TICKS {
        run(&mut sim, 1);
        let edge = sim.road_fire.edge();
        turned = turned.max(sim.hounds.pack.iter().filter(|hound| hound.dir < 0 && hound.x < edge).count());
    }
    assert_eq!(turned, 3);
    assert_eq!(sim.hounds.hunting().count(), 2, "fire does not help against those at the legs");
}

#[test]
fn a_pack_that_finds_the_road_burning_gives_up() {
    let mut sim = town();
    sim.stores.amounts[Good::Wood.index()] = 60;
    super::pack(&mut sim, 4, -700);
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    let events = run(&mut sim, ROAD_FIRE_TICKS);
    assert!(events.contains(&Event::HoundsGone { crushed: 0, barred: false }), "{events:?}");
    assert_eq!(sim.hud().hounds.count, 0);
}

#[test]
fn raiders_wait_before_a_fire_on_the_road_and_those_in_it_burn() {
    let mut sim = town();
    sim.stores.amounts[Good::Wood.index()] = 60;
    let behind = [foe(&mut sim, FoeKind::Reaver, -500), foe(&mut sim, FoeKind::Butcher, -480)];
    for (id, post) in behind.into_iter().zip([0, FORE_FEET]) {
        sim.war.foe_mut(id).unwrap().post = post;
    }
    // The Butcher leads them, and he has not fought yet.
    sim.war.raid.as_mut().unwrap().leader = Some(behind[1]);
    let ahead = foe(&mut sim, FoeKind::Reaver, 700);
    sim.war.foe_mut(ahead).unwrap().post = 100_000;
    let archers = [foe(&mut sim, FoeKind::Archer, -270), foe(&mut sim, FoeKind::Archer, -300)];
    let aboard = boarder(&mut sim, 60, Aim::Kill);
    assert_eq!(sim.hud().deeds.burn.holds, 4, "neither who is ahead nor who is aboard");
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    let events = run(&mut sim, 2);
    assert_eq!(burnt(&events), 2, "{events:?}");
    assert_eq!(slain(&events, FoeKind::Archer), 2);
    assert!(archers.iter().all(|id| sim.war.foe(*id).is_none()));
    assert_eq!(sim.war.foe(aboard).unwrap().hp, FoeKind::Reaver.spec().hp, "nothing to those aboard");

    let edge = sim.road_fire.edge();
    for _ in 2..ROAD_FIRE_TICKS {
        run(&mut sim, 1);
        for id in behind {
            let foe = sim.war.foe(id).unwrap();
            assert!(foe.x <= edge, "{:?} has come through", foe.kind);
        }
    }
    assert!(behind.iter().all(|id| sim.war.foe(*id).unwrap().act == FoeAct::Idle));
    assert!(sim.war.foe(ahead).is_none_or(|foe| foe.place != Place::Ground || foe.done()), "not from ahead");
    run(&mut sim, 30);
    assert!(behind.iter().all(|id| sim.war.foe(*id).is_none_or(|foe| foe.x > edge)), "then they come after us");
}

#[test]
fn whoever_is_cut_off_by_the_fire_gives_up_after_ten_seconds() {
    let mut sim = town();
    sim.stores.amounts[Good::Wood.index()] = 60;
    let cut_off = [foe(&mut sim, FoeKind::Reaver, -400), foe(&mut sim, FoeKind::Reaver, -430)];
    let aboard = boarder(&mut sim, 60, Aim::Kill);
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    run(&mut sim, ASTRAY_TICKS - 1);
    assert!(cut_off.iter().all(|id| sim.war.foe(*id).unwrap().hostile()));
    let mut events = run(&mut sim, 30);
    events.retain(|event| matches!(event, Event::FoesFlee { .. }));
    let fled: u32 = events.iter().map(|e| if let Event::FoesFlee { count, .. } = e { *count } else { 0 }).sum();
    assert_eq!(fled, 2);
    assert!(sim.war.foe(aboard).is_none_or(|foe| foe.astray == 0));
}

#[test]
fn whoever_falls_behind_gives_up_unless_a_leader_drives_them_on() {
    let chase = |led: bool| {
        let mut sim = town();
        let archer = foe(&mut sim, FoeKind::Archer, -420);
        sim.war.foe_mut(archer).unwrap().post = -ARCHER_BEHIND;
        let butcher = foe(&mut sim, FoeKind::Butcher, -420);
        sim.war.foe_mut(butcher).unwrap().post = FORE_FEET;
        sim.war.raid.as_mut().unwrap().leader = led.then_some(butcher);
        sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
        (sim.beast.speed, sim.red.goaded) = (4_800, GOAD_TICKS);
        let events = run(&mut sim, ASTRAY_TICKS + 20);
        (events.contains(&Event::FoesFlee { count: 2, dread: false }), sim.war.raid.is_some())
    };
    assert_eq!((chase(false), chase(true)), ((true, false), (false, true)));
}

#[test]
fn a_scout_who_never_came_close_has_nothing_to_tell() {
    let mut sim = town();
    sim.stores.amounts[Good::Wood.index()] = 60;
    let id = foe(&mut sim, FoeKind::Reaver, -400);
    sim.war.scout = Some(id);
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    let events = run(&mut sim, ASTRAY_TICKS + 30);
    assert!(events.contains(&Event::ScoutGone { told: false }), "{events:?}");
    run(&mut sim, 300);
    assert_eq!((sim.war.mercy, sim.war.foes.len()), (0, 0));
}

#[test]
fn the_countdown_of_a_raid_knows_the_fire_on_the_road() {
    let mut sim = town();
    sim.stores.amounts[Good::Wood.index()] = 60;
    sim.announce(vec![party(FoeKind::Reaver, 2), party(FoeKind::Butcher, 1)], false);
    while sim.war.foes.is_empty() {
        run(&mut sim, 1);
    }
    run(&mut sim, 5);
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    run(&mut sim, 1);
    let told = sim.hud().war.coming.unwrap().ticks;
    assert!(told > ROAD_FIRE_TICKS, "{told}");
    let mut last = told;
    for waited in 1.. {
        if run(&mut sim, 1).iter().any(|event| matches!(event, Event::RaidBegins { .. })) {
            assert!(waited + 25 > told && waited < told + 25, "{waited} instead of {told} ticks");
            break;
        }
        let now = sim.hud().war.coming.unwrap().ticks;
        assert!(now <= last + 2, "{now} after {last}");
        last = now;
    }
}

#[test]
fn whoever_cannot_catch_up_does_not_upset_the_countdown() {
    let mut sim = town();
    sim.stores.amounts[Good::Wood.index()] = 60;
    sim.announce(vec![party(FoeKind::Reaver, 2)], false);
    while sim.war.foes.is_empty() {
        run(&mut sim, 1);
    }
    sim.apply(&Command::BurnRoad { building: None }).unwrap();
    foe(&mut sim, FoeKind::Troll, -420);
    run(&mut sim, 1);
    let told = sim.hud().war.coming.unwrap().ticks;
    assert!((ROAD_FIRE_TICKS..600).contains(&told), "{told}");
}

#[test]
fn in_real_need_a_building_can_go_into_the_fire() {
    let mut sim = town();
    sim.town.buildings.retain(|building| building.kind == BuildingKind::Hearth);
    let free = |sim: &Sim, kind, last: bool| {
        let mut cols = (0..20).filter(|col| sim.town.fits(kind, *col, 0, None).is_ok());
        if last { cols.next_back() } else { cols.next() }.expect("room")
    };
    let col = free(&sim, BuildingKind::Lift, false);
    put(&mut sim, BuildingKind::Lift, col, 0);
    let col = free(&sim, BuildingKind::House, false);
    let house = put(&mut sim, BuildingKind::House, col, 0);
    let col = free(&sim, BuildingKind::Tent, true);
    let tent = put(&mut sim, BuildingKind::Tent, col, 0);
    let resident = sim.people[0].id;
    (sim.people[0].home, sim.people[0].place) = (Some(house), Place::Inside);
    (sim.people[0].act, sim.people[0].x) = (Act::Sleep { at: Some(house), x: 0 }, 0);
    sim.stores.amounts = [BURN_WOOD - 1, 0, 60, 0];
    let burn = sim.hud().deeds.burn;
    assert_eq!((burn.fuel, burn.blocked.is_some()), (None, true), "no need");

    sim.route.frost_x = sim.beast.x + TAIL - 200_000;
    let fuel = sim.hud().deeds.burn.fuel.expect("what stands closest to the tail, but never a lift");
    // Any house is worth its wood and no more.
    let worth = |kind: BuildingKind, price: i32| {
        BURN_GAIN * spec_of(kind).cost[Good::Wood.index()].cast_unsigned() / price.cast_unsigned()
    };
    assert_eq!((fuel.id, fuel.kind, fuel.gain), (house, BuildingKind::House, worth(BuildingKind::House, BURN_WOOD)));
    let missing = [1, 0, 0, 0];
    assert_eq!(sim.apply(&Command::BurnRoad { building: None }), Err(Reject::NotEnough { missing }), "never unasked");
    assert_eq!(sim.apply(&Command::BurnRoad { building: Some(tent) }), Err(Reject::CannotRemove));
    let lead = sim.hud().frost.lead;
    sim.apply(&Command::BurnRoad { building: Some(house) }).unwrap();
    let events = run(&mut sim, FROST_SHIES as u32);
    assert!(events.iter().any(|event| matches!(event, Event::BurntForRoad { id, .. } if *id == house)), "{events:?}");
    assert!(!events.iter().any(|event| matches!(event, Event::BuildingLost { .. } | Event::PersonLost { .. })));
    assert!(sim.building(house).is_none() && sim.person(resident).is_some_and(|person| person.home != Some(house)));
    assert_eq!((sim.stores.get(Good::Wood), sim.record.buildings_lost), (BURN_WOOD - 1, 0));
    assert!(sim.hud().frost.lead > lead + BURN_GAIN / 2 && sim.grief > 0);

    // It is less every time, until the journey is over.
    sim.road_fire.wait = 0;
    sim.route.frost_x = sim.beast.x + TAIL - 200_000;
    let again = sim.hud().deeds.burn.fuel.expect("the Tent");
    let dear = worth(BuildingKind::Tent, BURN_WOOD + BURN_WOOD_MORE);
    assert!(again.gain.abs_diff(dear) <= 1, "{again:?}");
    (sim.route.index, sim.route.legs) = (sim.route.index + LEGS, sim.route.legs + LEGS);
    let fuel = sim.hud().deeds.burn.fuel.expect("the Tent");
    let first = fuel.gain;
    assert_eq!(first, worth(BuildingKind::Tent, BURN_WOOD));
    assert!(ROAD_FIRE_LEAST <= again.ticks && again.ticks < fuel.ticks && fuel.ticks < ASTRAY_TICKS, "{fuel:?}");
    // The frost falls back as far as was said, and not as far as from wood.
    let lead_after = |burns: Option<u32>| {
        let mut other = Sim::load(&sim.save()).unwrap();
        if burns.is_some() {
            other.apply(&Command::BurnRoad { building: burns }).unwrap();
            assert!(other.building(tent).is_none());
        }
        let events = run(&mut other, FROST_SHIES as u32);
        assert_eq!(events.iter().any(|event| matches!(event, Event::FrostShies { .. })), burns.is_some());
        let lead = other.hud().frost.lead;
        run(&mut other, fuel.ticks - FROST_SHIES as u32);
        assert!(burns.is_none() || other.road_fire.left == 0, "it is down");
        lead
    };
    // The picture counts from the moment it was lit, however small it is.
    let mut seen = Sim::load(&sim.save()).unwrap();
    seen.road_fire.left = 0;
    seen.apply(&Command::BurnRoad { building: Some(tent) }).unwrap();
    for age in 1..20 {
        run(&mut seen, 1);
        let told = [Head::RoadFire, Head::RoadFireAge].map(|slot| seen.frame()[slot as usize]);
        assert_eq!(told, [fuel.ticks.cast_signed() - age, age]);
    }
    let gained = lead_after(Some(tent)) - lead_after(None);
    assert!(gained.abs_diff(first) < BURN_GAIN / 5, "{gained} instead of {first}");

    // With enough wood the building is spared.
    sim.stores.amounts[0] = BURN_WOOD;
    sim.apply(&Command::BurnRoad { building: Some(tent) }).unwrap();
    assert!(sim.building(tent).is_some() && sim.stores.get(Good::Wood) == 0);
}

#[test]
fn repairs_leave_the_wood_for_the_next_fire() {
    let mut sim = town();
    put(&mut sim, BuildingKind::Lift, 0, 0);
    let tent = put(&mut sim, BuildingKind::Tent, 15, 0);
    sim.town.get_mut(tent).unwrap().hp = 400_000;
    sim.stores.amounts = [BURN_WOOD + 1, 0, 60, 0];
    let lead = (KEEPS_FIRE_WOOD - 200).cast_signed();
    for _ in 0..300 {
        sim.route.frost_x = sim.beast.x + TAIL - lead * sim.route.frost_speed();
        run(&mut sim, 1);
    }
    assert_eq!(sim.stores.get(Good::Wood), BURN_WOOD, "one log is spare, the others are for the fire");
    assert_eq!(sim.building(tent).unwrap().trouble, Some(Trouble::Worn), "and the Tent says so");
    sim.route.frost_x = sim.beast.x - 5_000_000;
    run(&mut sim, 300);
    assert!(sim.stores.get(Good::Wood) < BURN_WOOD);
}

#[test]
fn nothing_attacks_a_beast_that_lies_there_or_stands_in_the_frost() {
    let quiet = |sim: &mut Sim| {
        sim.route.index = 4;
        (sim.war.planned_for, sim.war.quiet) = (4, PEACE_LATE + PEACE);
        sim.war.plans = vec![Plan { x: 0, danger: 60, wyrm: false, scout: false }];
        (sim.hounds.pause, sim.red.trail) = (1, u32::MAX);
        let events = run(sim, 60);
        !events.iter().any(|event| matches!(event, Event::RaidComing { .. } | Event::HoundsComing { .. }))
    };
    assert!(!quiet(&mut town()), "otherwise one of them comes at once");
    let mut sim = town();
    sim.beast.stamina = 0;
    run(&mut sim, 60);
    assert_eq!(sim.beast.motion, BeastMotion::Exhausted);
    assert!(quiet(&mut sim));
    let mut sim = town();
    sim.route.frost_x = sim.beast.x + TAIL + FROST_OVERLAP;
    run(&mut sim, 2);
    assert!(quiet(&mut sim));
}

#[test]
fn arms_go_down_when_the_last_hound_is_gone() {
    let mut sim = town();
    super::pack(&mut sim, 4, -300);
    sim.apply(&Command::Arms { on: true }).unwrap();
    sim.hounds.pack.clear();
    let events = run(&mut sim, 2);
    assert!(events.iter().any(|event| matches!(event, Event::HoundsGone { .. })));
    assert!(!sim.war.arms);
    // But not while others are still on their way.
    super::pack(&mut sim, 4, -300);
    foe(&mut sim, FoeKind::Reaver, -480);
    sim.apply(&Command::Arms { on: true }).unwrap();
    sim.hounds.pack.clear();
    run(&mut sim, 2);
    assert!(sim.war.arms);
}

#[test]
fn a_big_attack_near_the_end_comes_in_two_waves() {
    let foes = [party(FoeKind::Reaver, 7), party(FoeKind::Archer, 5), party(FoeKind::Butcher, 1)];
    let foes = [&foes[..], &[party(FoeKind::Cart, 1), party(FoeKind::Crow, 3)]].concat();
    let attack = |leg: u32| {
        let mut sim = town();
        staff(&mut sim, BuildingKind::Kettle, 14, 0);
        (sim.route.index, sim.war.planned_for) = (leg, leg);
        sim.announce(foes.clone(), false);
        while sim.war.raid.is_none() {
            run(&mut sim, 1);
        }
        sim
    };
    assert!(attack(WAVES_FROM - 1).war.wave.is_none());
    let mut sim = attack(WAVES_FROM);
    let wave = sim.war.wave.clone().expect("a second wave");
    assert_eq!(wave.foes, [party(FoeKind::Reaver, 3), party(FoeKind::Archer, 2), party(FoeKind::Cart, 1)]);
    let told: u32 = sim.hud().war.here.iter().map(|party| party.count).sum();
    assert_eq!(told, 17, "the others are not here yet, but nobody hides them");

    // The first wave is cut down in no time: the others come all the sooner, and
    // nobody runs before that.
    sim.war.late.clear();
    for foe in &mut sim.war.foes {
        foe.hp = 0;
    }
    let events = run(&mut sim, WAVE_HURRIES + 1);
    let more =
        events.iter().any(|event| matches!(event, Event::MoreComing { foes, ahead: false } if *foes == wave.foes));
    assert!(more && !events.iter().any(|event| matches!(event, Event::FoesFlee { .. } | Event::RaidEnds { .. })));
    assert_eq!(sim.war.raid.unwrap().size, 6);
    assert!(sim.war.foes.iter().any(|foe| foe.kind == FoeKind::Cart && Some(foe.id) == sim.war.raid.unwrap().leader));
}

#[test]
fn a_roar_ends_only_what_is_already_shaken() {
    let roar = |alive: usize| {
        let mut sim = town();
        staff(&mut sim, BuildingKind::Kettle, 14, 0);
        let ids: Vec<u32> = (0..6).map(|turn| foe(&mut sim, FoeKind::Archer, -300 - turn * 10)).collect();
        for _ in 0..5 {
            let id = sim.war.next_id();
            sim.war.foes.push(Foe::new(id, FoeKind::Crow, 0, sim.beast.x, 0));
        }
        run(&mut sim, 1);
        for id in &ids[alive..] {
            sim.war.foe_mut(*id).unwrap().hp = 0;
        }
        run(&mut sim, 1);
        assert!(!sim.war.raid.unwrap().broken, "{alive} of 6 hold out by themselves");
        sim.apply(&Command::Roar).unwrap();
        run(&mut sim, ROAR_LASTS as u32);
        assert!(!sim.war.foes.iter().any(|foe| foe.kind == FoeKind::Crow && !foe.done()), "crows are gone at once");
        sim.war.raid.is_none_or(|raid| raid.broken)
    };
    assert!(!roar(6), "fled crows take nobody else's courage");
    assert!(!roar(4));
    assert!(roar(3), "half of them wavered already");
}

#[test]
fn hurrying_does_not_throw_the_countdown_back() {
    let mut sim = town();
    sim.announce(vec![party(FoeKind::Reaver, 3)], false);
    while sim.war.foes.is_empty() {
        run(&mut sim, 1);
    }
    let ticks = |sim: &Sim| sim.hud().war.coming.map(|raid| raid.ticks.cast_signed());
    run(&mut sim, 40);
    sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
    let mut last = ticks(&sim).unwrap();
    let start = last;
    for _ in 0..60 {
        run(&mut sim, 1);
        let now = ticks(&sim).unwrap();
        assert!((now - last).abs() <= 1, "{now} after {last}");
        last = now;
    }
    assert!(start - last < 40, "but it slows down: {start} to {last} in 60 ticks");
}

#[test]
fn hounds_are_counted_down_to_the_first_bite() {
    let mut sim = town();
    sim.call_pack(5);
    let told = sim.hud().hounds.coming.expect("a countdown");
    let mut last = told;
    for waited in 1_u32.. {
        run(&mut sim, 1);
        let Some(now) = sim.hud().hounds.coming else {
            assert!(waited.abs_diff(told) <= 25 && last <= 5, "{waited} ticks instead of {told}, the last was {last}");
            break;
        };
        assert!(now <= last + 1, "{now} after {last}");
        last = now;
    }
    let bites =
        |sim: &Sim| sim.hounds.pack.iter().any(|hound| matches!(hound.state, HoundState::Leap | HoundState::Bite));
    assert!((0..12).any(|_| {
        run(&mut sim, 1);
        bites(&sim)
    }));
}
