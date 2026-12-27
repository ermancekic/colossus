//! The Gray Fever: how it goes from one to the next, and what helps against it.

use super::sky::{carefree, journey};
use super::*;
use crate::guests::Errand;

/// Twelve of us with a bed for everybody. The beast rests, so nothing comes our way.
fn town(seed: u32, also: BuildingKind) -> Sim {
    let mut sim = journey(seed);
    for (kind, col) in [(BuildingKind::House, 0), (BuildingKind::House, 14), (also, 17)] {
        put(&mut sim, kind, col, 0);
    }
    let missing = 12 - sim.people.len() as u32;
    newcomers(&mut sim, missing);
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    sim.beast.wish_pause = u32::MAX;
    pass(&mut sim, 600);
    sim
}

/// So many ticks in which nothing else is the matter. Herbs are left as they are.
fn pass(sim: &mut Sim, ticks: u32) -> Vec<Event> {
    let mut events = Vec::new();
    for _ in 0..ticks {
        let herbs = sim.stores.amounts[3];
        carefree(sim);
        sim.stores.amounts[3] = herbs;
        events.extend(run(sim, 1));
    }
    events
}

/// The same until something like that happens. Returns the ticks it took.
fn until(sim: &mut Sim, happens: impl Fn(&Sim) -> bool) -> u32 {
    for ticks in 0..9_000 {
        if happens(sim) {
            return ticks;
        }
        pass(sim, 1);
    }
    panic!("it never happens");
}

/// A town in which only one can fall ill, and does. Nobody is close to them.
fn one_ill(seed: u32, severity: i32, also: BuildingKind) -> (Sim, u32) {
    let mut sim = town(seed, also);
    sim.stores.amounts[3] = 0;
    for person in &mut sim.people {
        (person.friend, person.immune) = (None, u32::MAX);
    }
    let first = sim.people[0].id;
    sim.people[0].immune = 0;
    sim.fall_ill(first, severity, None, FeverSource::Camp);
    (sim, first)
}

fn info(sim: &Sim, id: u32) -> IllInfo {
    sim.resident(id).unwrap().ill.expect("is ill")
}

fn lives(sim: &Sim, id: u32) -> bool {
    sim.person(id).is_some()
}

fn hang(sim: &mut Sim, building: u32, on: bool) -> Result<(), Reject> {
    sim.apply(&Command::Isolate { building, on })
}

// ---------------------------------------------------------------- its course

#[test]
fn nobody_gets_well_alone_and_every_step_is_foretold() {
    let (mut sim, id) = one_ill(1, COUGHS_FROM, BuildingKind::Kitchen);
    let told = info(&sim, id);
    assert_eq!((told.care, told.lies, told.well_in, told.dies_in), (Care::Nobody, false, None, None));
    let down = until(&mut sim, |sim| sim.person(id).unwrap().lies_ill());
    let lies_in = told.lies_in.unwrap();
    // First a meal or a nap, and then the way to bed.
    assert!((lies_in..lies_in + 250).contains(&down), "{down} instead of {lies_in}");
    let told = info(&sim, id).height_in.unwrap();
    let height = until(&mut sim, |sim| info(sim, id).dies_in.is_some());
    // Up for a meal in between it rises faster.
    assert!(height <= told + 5 && height + 150 > told, "{height} instead of {told}");
    // It is no wound: nobody bleeds, and nobody calls them wounded.
    assert_eq!(sim.hud().war.wounded, 0);
    assert_eq!(sim.hud().fever.unwrap().dies_in, info(&sim, id).dies_in);
    let told = info(&sim, id).dies_in.unwrap();
    let mut events = Vec::new();
    let dead = until(&mut sim, |sim| !lives(sim, id));
    events.extend(sim.take_events());
    assert!(dead.abs_diff(told) <= 20, "{dead} instead of {told}");
    assert_eq!(sim.record.book.iter().find(|entry| entry.id == id).unwrap().fate, Some(Loss::Fever));
    assert_eq!(sim.hud().fever, None, "it has died with them");
}

#[test]
fn whoever_is_ill_eats_first_and_does_not_stand_around_hungry() {
    let (mut sim, id) = one_ill(1, LIES_FROM, BuildingKind::Kitchen);
    for person in &mut sim.people {
        (person.fed, person.act) = (EAT_BELOW - 10_000, Act::Stand { left: 0 });
    }
    // The last meal: the healthy leave it to them.
    sim.stores.amounts = [30, 10, MEAL, 0];
    run(&mut sim, 300);
    let sick = sim.person(id).unwrap();
    assert!(sick.fed > EAT_BELOW && sick.lies_ill(), "{} {:?}", sick.fed, sick.act);
}

#[test]
fn whoever_has_caught_it_does_not_know_it_for_a_while() {
    let mut sim = town(2, BuildingKind::Kitchen);
    let (first, second) = (sim.people[0].id, sim.people[1].id);
    let name = sim.people[0].name();
    sim.fall_ill(first, COUGHS_FROM, None, FeverSource::Camp);
    sim.take_events();
    let from = sim.people[0].name;
    sim.fall_ill(second, FEVER_BEGINS, Some(from), FeverSource::Person);
    assert!(sim.take_events().is_empty());
    assert_eq!((sim.resident(second).unwrap().ill, sim.hud().fever.unwrap().ill), (None, 1));
    // Up to the moment when they begin to cough.
    let wait = until(&mut sim, |sim| sim.person(second).unwrap().coughs());
    assert!((780..900).contains(&wait), "{wait}");
    assert_eq!(info(&sim, second).from, Some(name));
}

#[test]
fn how_many_more_will_cough_is_no_guess() {
    let (mut right, mut told) = (0, 0);
    for seed in 0..12 {
        let mut sim = town(seed, BuildingKind::Kitchen);
        sim.fall_ill(sim.people[0].id, FEVER_ABOARD, None, FeverSource::Camp);
        for _ in 0..8 {
            let more = sim.hud().fever.map_or(0, |fever| fever.more);
            let begins = |event: &Event| matches!(event, Event::FellIll { .. });
            let events = pass(&mut sim, 600);
            let new = events.iter().filter(|event| begins(event)).count() as u32;
            told += more;
            right += more.min(new);
            assert!(new >= more, "world {seed}: {new} instead of {more}");
        }
    }
    assert!(told > 20 && right == told, "{right} of {told}");
}

#[test]
fn it_goes_from_one_to_the_next_and_kills_if_nobody_does_anything() {
    let (mut ill, mut lost) = (0, 0);
    for seed in 0..12 {
        let mut sim = town(seed, BuildingKind::Kitchen);
        sim.stores.amounts[3] = 0;
        sim.fall_ill(sim.people[0].id, FEVER_ABOARD, None, FeverSource::Camp);
        let events = pass(&mut sim, 3_000);
        let count = |test: fn(&Event) -> bool| events.iter().filter(|event| test(event)).count();
        assert!(events.iter().all(|event| !matches!(event, Event::Wounded { .. })));
        ill += count(|event| matches!(event, Event::FellIll { source: FeverSource::Person, .. }));
        lost += count(|event| matches!(event, Event::PersonLost { .. }));
        let events = pass(&mut sim, 3_000);
        lost += events.iter().filter(|event| matches!(event, Event::PersonLost { .. })).count();
    }
    // Half of the town within five minutes, and some graves within ten.
    assert!((60..=108).contains(&ill), "{ill} in twelve towns");
    assert!((24..=72).contains(&lost), "{lost} in twelve towns");
}

#[test]
fn whoever_has_had_it_does_not_catch_it_again_so_soon() {
    let (mut sim, id) = one_ill(3, COUGHS_FROM, BuildingKind::Kitchen);
    let house = sim.hud().fever.unwrap().house.unwrap();
    hang(&mut sim, house, true).unwrap();
    until(&mut sim, |sim| sim.hud().fever.is_none());
    assert!(sim.resident(id).unwrap().immune);
    assert!(sim.fall_ill_at_random(12, FEVER_BEGINS, FeverSource::Cart).is_empty());
    sim.route.index += IMMUNE_LEGS;
    assert!(!sim.resident(id).unwrap().immune);
}

// ------------------------------------------------------------- what helps

#[test]
fn under_the_rag_they_get_well_and_nobody_catches_it_from_them() {
    let (mut sim, id) = one_ill(4, FEVER_ABOARD, BuildingKind::Kitchen);
    for person in &mut sim.people {
        person.immune = 0;
    }
    let fever = sim.hud().fever.unwrap();
    let house = fever.house.expect("there is a house for it");
    let card = sim.building(house).unwrap().rag.unwrap();
    let sleepers = sim.building(house).unwrap().sleepers;
    assert_eq!((card.on, card.come, card.blocked), (false, 1, None));
    assert_eq!(card.leave, sleepers.iter().filter(|person| person.id != id).count() as u32);
    let beds = sim.hud().people.beds;
    hang(&mut sim, house, true).unwrap();
    assert_eq!(hang(&mut sim, house, true), Err(Reject::NoEffect));
    let fever = sim.hud().fever.unwrap();
    assert_eq!((fever.room, fever.house), (true, None), "one is enough");
    assert_eq!(sim.hud().people.beds, beds - card.beds);
    let homeless = sim.people.iter().filter(|person| person.home.is_none()).count() as u32;
    assert_eq!(homeless, card.leave);
    until(&mut sim, |sim| sim.person(id).unwrap().lies_ill());
    // It takes one of us before the door, and without them it only gets worse.
    assert_eq!((info(&sim, id).care, info(&sim, id).well_in), (Care::Nobody, None));
    until(&mut sim, |sim| info(sim, id).care == Care::Rag);
    let card = sim.building(house).unwrap();
    assert_eq!((card.patients.len(), card.rag.unwrap().watcher.is_some()), (1, true));
    let told = info(&sim, id).well_in.unwrap();
    let mut events = Vec::new();
    // Somebody else takes over now and then.
    for _ in 0..told + 100 {
        events.extend(pass(&mut sim, 1));
    }
    let caught = |event: &&Event| matches!(event, Event::FellIll { .. });
    assert_eq!(events.iter().filter(caught).count(), 0, "from somebody under the rag");
    assert!(sim.people.iter().all(|person| person.doing != Doing::Watch), "nobody has to sit there any more");
    assert!(events.iter().any(|event| matches!(event, Event::Cured { resident, left: 0, .. } if *resident == id)));
    assert!(events.contains(&Event::FeverOver { rags: 1 }), "it comes down by itself");
    // And everybody has a bed again.
    pass(&mut sim, 20);
    assert_eq!(sim.hud().people.beds, beds);
    assert!(sim.people.iter().all(|person| person.home.is_some()));
}

#[test]
fn the_rag_comes_too_late_for_some_and_only_herbs_save_them() {
    let fate = |severity, herbs| {
        let (mut sim, id) = one_ill(4, severity, if herbs > 0 { BuildingKind::Lodge } else { BuildingKind::Kitchen });
        let house = sim.hud().fever.unwrap().house.unwrap();
        hang(&mut sim, house, true).unwrap();
        sim.stores.amounts[3] = herbs;
        pass(&mut sim, 2_500);
        lives(&sim, id)
    };
    assert!(fate(LIES_FROM, 0), "soon enough");
    assert!(!fate(950_000, 0), "too late");
    assert!(fate(950_000, 9), "with herbs");
}

#[test]
fn the_rag_is_only_for_houses_and_only_while_somebody_coughs() {
    let mut sim = town(5, BuildingKind::Kitchen);
    let of = |sim: &Sim, kind| sim.town.buildings.iter().find(|building| building.kind == kind).unwrap().id;
    let (tent, kitchen) = (of(&sim, BuildingKind::Tent), of(&sim, BuildingKind::Kitchen));
    assert_eq!(hang(&mut sim, tent, true), Err(Reject::NobodyIll));
    assert_eq!(sim.building(kitchen).unwrap().rag, None);
    sim.fall_ill(sim.people[0].id, FEVER_ABOARD, None, FeverSource::Camp);
    assert_eq!(hang(&mut sim, kitchen, true), Err(Reject::NoEffect));
    hang(&mut sim, tent, true).unwrap();
    hang(&mut sim, tent, false).unwrap();
    assert_eq!(sim.people.iter().filter(|person| person.lies_ill()).count(), 0);
}

#[test]
fn nobody_climbs_up_to_a_town_with_a_yellow_rag() {
    let mut sim = town(6, BuildingKind::House);
    let camp = only_site(&mut sim, SiteKind::Travellers, 300);
    sim.fall_ill(sim.people[0].id, FEVER_ABOARD, None, FeverSource::Camp);
    assert_eq!(sim.site(camp).unwrap().hindrance, None);
    let house = sim.hud().fever.unwrap().house.unwrap();
    hang(&mut sim, house, true).unwrap();
    assert_eq!(sim.site(camp).unwrap().hindrance, Some(Hindrance::Rag));
    sim.apply(&Command::MarkSite { site: camp, on: true }).unwrap();
    pass(&mut sim, 200);
    assert_eq!(sim.site(camp).unwrap().amount, 3);
    hang(&mut sim, house, false).unwrap();
    pass(&mut sim, 200);
    assert!(sim.site(camp).is_none_or(|site| site.amount < 3));
}

#[test]
fn the_sooner_the_fewer_herbs_and_the_beast_comes_first_when_it_is_angry() {
    let (mut sim, id) = one_ill(7, LIES_FROM, BuildingKind::Lodge);
    sim.stores.amounts[3] = 9;
    // Not while the beast is upset.
    let mut angry = sim.clone();
    for _ in 0..300 {
        angry.beast.anger = KEEPER_HERB_ANGER * 2;
        run(&mut angry, 1);
    }
    assert!(angry.person(id).unwrap().lies_ill() && info(&angry, id).care == Care::Nobody);
    until(&mut sim, |sim| sim.person(id).unwrap().lies_ill());
    let herbs = info(&sim, id).herbs;
    assert!((3..=4).contains(&herbs), "{herbs}");
    let before = sim.stores.amounts[3];
    until(&mut sim, |sim| sim.person(id).unwrap().ill.is_none());
    let taken = (before - sim.stores.amounts[3]) as u32;
    assert!((herbs..=herbs + 1).contains(&taken), "{taken} instead of {herbs}");
    // At the first cough one is enough.
    let (sooner, id) = one_ill(7, COUGHS_FROM, BuildingKind::Lodge);
    assert_eq!(info(&sooner, id).herbs, 1);
}

#[test]
fn a_friend_sits_down_beside_them_and_breathes_the_same_air() {
    let (mut caught, mut watched) = (0, 0);
    for seed in 0..10 {
        let (mut sim, id) = one_ill(seed, LIES_FROM, BuildingKind::Kitchen);
        let friend = sim.people[1].id;
        (sim.people[1].friend, sim.people[1].immune, sim.people[1].job) = (Some(id), 0, None);
        until(&mut sim, |sim| sim.person(id).is_none_or(|person| person.lies_ill()));
        let (mut sat, mut helped) = (0, 0);
        for _ in 0..600 {
            pass(&mut sim, 1);
            let Some(person) = sim.person(friend) else { break };
            sat += u32::from(person.doing == Doing::Watch);
            let told = sim.resident(id).and_then(|sick| sick.ill);
            helped += u32::from(told.is_some_and(|ill| ill.care == Care::Friend && ill.well_in.is_some()));
        }
        assert!(helped + 20 >= sat, "{helped} of {sat} ticks");
        watched += u32::from(sat > 200);
        caught += u32::from(sim.person(friend).is_none_or(|person| person.ill.is_some()));
    }
    assert!(watched >= 7, "in {watched} of 10 towns");
    assert!((3..=10).contains(&caught), "{caught} of 10 friends");
}

#[test]
fn an_infirmary_heals_without_herbs_as_long_as_a_keeper_is_there() {
    let (mut sim, id) = one_ill(8, LIES_FROM, BuildingKind::Lodge);
    let lodge = sim.town.buildings.iter().find(|building| building.kind == BuildingKind::Lodge).unwrap().id;
    let ward = sim.town.get_mut(lodge).unwrap();
    (ward.grade, ward.improving) = (1, false);
    until(&mut sim, |sim| sim.person(id).unwrap().lies_ill());
    pass(&mut sim, 5);
    assert_eq!(sim.building(lodge).unwrap().patients.len(), 1);
    assert_eq!(info(&sim, id).care, Care::Ward);
    until(&mut sim, |sim| sim.person(id).unwrap().ill.is_none());
    assert_eq!(sim.stores.amounts[3], 0);
}

// ------------------------------------------------------- those who go alone

/// Somebody who lies there without hope and without anybody.
fn hopeless(seed: u32) -> (Sim, u32) {
    let (mut sim, id) = one_ill(seed, 780_000, BuildingKind::Kitchen);
    until(&mut sim, |sim| sim.person(id).unwrap().lies_ill());
    for _ in 0..1_500 {
        let person = sim.people.iter_mut().find(|person| person.id == id).unwrap();
        (person.spirit, person.life) = (200_000, FULL);
        if pass(&mut sim, 1).iter().any(|event| matches!(event, Event::BlanketFolded { stays: false, .. })) {
            return (sim, id);
        }
    }
    panic!("nobody folds a blanket");
}

#[test]
fn whoever_is_left_alone_goes_down_the_rope_and_says_so_in_time() {
    let (mut sim, id) = hopeless(9);
    assert_eq!(sim.hud().fever.unwrap().leaves_in, Some(FOLDED_TICKS));
    let ticks = until(&mut sim, |sim| !lives(sim, id));
    assert!((FOLDED_TICKS..FOLDED_TICKS + 400).contains(&ticks), "{ticks}");
    let entry = sim.record.book.iter().find(|entry| entry.id == id).unwrap();
    assert_eq!(entry.fate, Some(Loss::WentAlone));
    assert!(sim.town.owed.is_empty(), "they are not dead");
}

#[test]
fn a_place_under_the_rag_keeps_them() {
    let (mut sim, id) = hopeless(10);
    let house = sim.hud().fever.unwrap().house.unwrap();
    hang(&mut sim, house, true).unwrap();
    let events = pass(&mut sim, 400);
    assert!(events.iter().any(|event| matches!(event, Event::BlanketFolded { stays: true, .. })));
    assert!(lives(&sim, id));
}

#[test]
fn a_leg_and_a_half_later_we_know_what_became_of_them() {
    let mut seen = [false; 2];
    for seed in 0..8 {
        let (mut sim, id) = hopeless(seed);
        until(&mut sim, |sim| !lives(sim, id));
        let (lost, count) = (sim.record.people_lost, sim.people.len());
        sim.apply(&Command::SetPace { pace: Pace::Steady }).unwrap();
        let mut met = None;
        for _ in 0..4_000 {
            for event in pass(&mut sim, 1) {
                if let Event::MetAgain { resident, lives, .. } = event {
                    assert_eq!(resident, id);
                    met = Some(lives);
                }
            }
            if met.is_some() {
                break;
            }
        }
        let alive = met.expect("we come by where they are");
        seen[usize::from(alive)] = true;
        if alive {
            assert!(
                sim.guests.iter().any(|guest| guest.id == id && matches!(guest.errand, Errand::Wait | Errand::Board))
            );
            until(&mut sim, |sim| lives(sim, id));
            assert!((sim.record.people_lost, sim.people.len()) == (lost - 1, count + 1));
            assert_eq!(sim.record.book.iter().filter(|entry| entry.id == id).count(), 1);
            assert!(sim.resident(id).unwrap().immune);
        } else {
            assert!(sim.war.cairns.iter().any(|cairn| cairn.look == CAIRN_WITH_BLANKET));
        }
    }
    assert_eq!(seen, [true; 2]);
}

// --------------------------------------------------------- where it comes from

/// The third leg, on which it can break out.
fn third_leg(seed: u32) -> Sim {
    let mut sim = town(seed, BuildingKind::Kitchen);
    sim.route.index = FEVER_LEG;
    sim.route.leg.length = 6_000_000;
    pass(&mut sim, 1);
    sim
}

#[test]
fn it_breaks_out_once_at_a_time_and_never_in_the_middle_of_something_else() {
    let mut sim = third_leg(11);
    let begins = |sim: &mut Sim| {
        sim.breathe_air_of_the_dead(sim.people[0].x, sim.people[0].level);
        let ill = sim.sick().count();
        for person in &mut sim.people {
            person.ill = None;
        }
        pass(sim, 1);
        ill == 1
    };
    sim.route.index = FEVER_LEG - 1;
    assert!(!begins(&mut sim.clone()), "not on the first two legs");
    sim.route.index = FEVER_LEG;
    let mut fight = sim.clone();
    fight.war.raid = Some(crate::raids::Raid::default());
    fight.breathe_air_of_the_dead(fight.people[0].x, 0);
    assert_eq!(fight.sick().count(), 0, "not in a fight");
    let mut border = sim.clone();
    border.route.leg.length = border.beast.x - border.route.leg.start + FEVER_BEFORE_BORDER - 1_000;
    assert!(!begins(&mut border), "not right before a border");
    assert!(begins(&mut sim));
    assert!(!begins(&mut sim), "not twice on one leg");
    sim.route.index += FEVER_PAUSE;
    assert!(begins(&mut sim));
}

#[test]
fn one_sees_and_reads_that_somebody_at_a_camp_coughs_before_calling_them() {
    let mut camps = 0;
    let mut coughs = 0;
    for seed in 0..300 {
        let mut sim = journey(seed);
        sim.route.index = FEVER_LEG;
        let camp = only_site(&mut sim, SiteKind::Travellers, 300);
        camps += 1;
        let ill = sim.site(camp).unwrap().ill;
        coughs += ill;
        let shown = sim.hud().route.sites.iter().find(|site| site.id == camp).unwrap().ill;
        assert!(ill <= 1 && shown == ill);
        if ill == 0 || coughs > 3 {
            continue;
        }
        let aside = *sim.guests.iter().find(|guest| guest.ill).unwrap();
        assert!(sim.guests.iter().all(|other| other.id == aside.id || (other.x - aside.x).abs() >= 24_000));
        // Whoever fetches them gets three hands and the fever.
        put(&mut sim, BuildingKind::House, 14, 0);
        sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
        sim.apply(&Command::MarkSite { site: camp, on: true }).unwrap();
        until(&mut sim, |sim| lives(sim, aside.id));
        assert!(sim.person(aside.id).unwrap().coughs());
        assert_eq!(sim.hud().fever.unwrap().ill, 1);
    }
    assert!((camps / 5..camps / 3).contains(&coughs), "{coughs} of {camps}");
}

#[test]
fn whoever_walks_past_leaves_the_cough_behind() {
    let mut sim = (0..99)
        .map(|seed| {
            let mut sim = journey(seed);
            sim.route.index = FEVER_LEG;
            only_site(&mut sim, SiteKind::Travellers, 300);
            sim
        })
        .find(|sim| sim.guests.iter().any(|guest| guest.ill))
        .unwrap();
    let events = pass(&mut sim, 500);
    assert!(events.contains(&Event::CoughLeft { count: 3 }));
}

#[test]
fn the_unburied_make_somebody_ill() {
    let mut sim = third_leg(12);
    let (x, level) = (sim.people[0].x, sim.people[0].level);
    sim.breathe_air_of_the_dead(x, level);
    let wait = until(&mut sim, |sim| sim.hud().fever.is_some());
    assert!(wait > 780);
    assert_eq!(sim.coughing().next().unwrap().ill.unwrap().source, FeverSource::Dead);
}

// ------------------------------------------------------------------- saved

#[test]
fn an_outbreak_goes_on_after_loading() {
    let mut sim = town(13, BuildingKind::Kitchen);
    sim.fall_ill(sim.people[0].id, FEVER_ABOARD, None, FeverSource::Camp);
    pass(&mut sim, 500);
    let house = sim.hud().fever.unwrap().house.unwrap();
    hang(&mut sim, house, true).unwrap();
    pass(&mut sim, 100);
    let mut copy = Sim::load(&sim.save()).unwrap();
    pass(&mut sim, 1_500);
    pass(&mut copy, 1_500);
    assert_eq!(sim.hash(), copy.hash());
}

#[test]
#[ignore = "prints how outbreaks go, for tuning"]
fn course() {
    for herbs in [0, 12] {
        for way in ["nothing", "rag"] {
            let mut rows = vec![[0; 5]; 11];
            let worlds = 30;
            for seed in 0..worlds {
                let mut sim = town(seed, if herbs > 0 { BuildingKind::Lodge } else { BuildingKind::Kitchen });
                sim.stores.amounts[3] = herbs;
                pass(&mut sim, 50);
                let first = sim.people[(seed % 12) as usize].id;
                sim.fall_ill(first, FEVER_ABOARD, None, FeverSource::Camp);
                let (mut ill, mut dead, mut left) = (0, 0, 0);
                for minute in 0..=10 {
                    let lie = sim.people.iter().filter(|p| p.lies_ill()).count() as i32;
                    let sick = sim.sick().count() as i32;
                    for (sum, value) in rows[minute].iter_mut().zip([sick, lie, ill, dead, left]) {
                        *sum += value;
                    }
                    for second in 0..60 {
                        if way == "rag"
                            && second % 10 == 9
                            && let Some(house) = sim.fever_hud().and_then(|fever| fever.house)
                        {
                            let _ = sim.apply(&Command::Isolate { building: house, on: true });
                        }
                        for event in pass(&mut sim, 10) {
                            match event {
                                Event::FellIll { .. } => ill += 1,
                                Event::PersonLost { loss: Loss::Fever, .. } => dead += 1,
                                Event::PersonLost { .. } => left += 1,
                                _ => {}
                            }
                        }
                    }
                }
            }
            println!("{way}, {herbs} herbs: minute, ill, lie, ever ill, dead, gone");
            for (minute, row) in rows.iter().enumerate() {
                println!(
                    "  {minute:>2} {}",
                    row.map(|sum| format!("{:>6.1}", f64::from(sum) / f64::from(worlds))).concat()
                );
            }
        }
    }
}
