//! Every encounter, every answer, every end, and what comes of it later.

use super::*;
use crate::api::*;
use crate::foes::Foe;
use crate::names;
use crate::people::{Act, Resident};
use crate::raids::Raid;
use crate::route::Landmark;

fn game(seed: u32) -> Sim {
    let mut sim = Sim::new(&NewGame { seed: format!("tale {seed}"), beast_name: "Shaggs".into(), known: vec![] });
    sim.stores.amounts = [30, 24, 60, 8];
    (sim.beast.satiety, sim.beast.stamina, sim.beast.health) = (800_000, 800_000, 600_000);
    // A good way down the road, where world positions and places on the beast differ.
    sim.beast.x = 1_200_000;
    // With room enough for the path of the stag.
    let longer = 3_400_000 - sim.route.leg.length;
    sim.route.leg.length += longer;
    for option in &mut sim.route.options {
        option.start += longer;
    }
    sim.route.frost_x = sim.beast.x - 3_000_000;
    // Nothing else happens but the encounter.
    sim.tales.legacy.truce = u32::MAX;
    sim.hounds.pause = u32::MAX;
    sim.beast.wish_pause = u32::MAX;
    sim.guests.clear();
    sim.route.sites.clear();
    for (kind, col) in [(BuildingKind::House, 14), (BuildingKind::House, 0), (BuildingKind::Store, 17)] {
        let id = sim.town.place(kind, col, 0);
        sim.town.get_mut(id).unwrap().work_left = 0;
    }
    sim
}

/// The Lazar House only stands there for somebody ill, and the sister with the lamp only
/// has something to do then.
fn with_sick(sim: &mut Sim, kind: Encounter) {
    if matches!(kind, Encounter::LazarHouse | Encounter::NobodyDiesHere) {
        sim.fall_ill_at_random(SICK, FEVER_ABOARD, FeverSource::Camp);
    }
}

const SICK: usize = 2;

/// One of ours who died before, and lies by the road under stones.
fn bury_one(sim: &mut Sim) -> u32 {
    let (id, name, look) = sim.new_person();
    sim.enroll(Resident::new(id, name, look, 0));
    let dead = sim.people.pop().unwrap();
    let friend = sim.people.first().map(|person| person.id);
    sim.lay_to_rest(&Resident { friend, ..dead }, Loss::Starved);
    sim.war.bodies.clear();
    sim.tales.legacy.graves[0].stones = true;
    id
}

/// The card of `kind` lies open before the beast.
fn meet(seed: u32, kind: Encounter) -> Sim {
    let mut sim = game(seed);
    with_sick(&mut sim, kind);
    if kind == Encounter::SomebodyWeKnow {
        bury_one(&mut sim);
    }
    sim.raise(kind, sim.beast.x + 300_000);
    // No other one after it.
    sim.tales.next = i32::MAX;
    sim.step();
    assert_eq!(sim.tales.wayside.unwrap().state, WaysideState::Open);
    sim.take_events();
    sim
}

fn run(sim: &mut Sim, ticks: u32) -> Vec<Event> {
    for _ in 0..ticks {
        sim.step();
    }
    sim.take_events()
}

struct End {
    ending: Ending,
    goods: Goods,
    joined: Vec<String>,
    lost: Vec<String>,
}

/// Gives an answer and waits for its end.
fn answer(sim: &mut Sim, choice: u8) -> End {
    sim.apply(&Command::Decide { choice }).unwrap();
    for _ in 0..1_200 {
        for event in sim.take_events() {
            if let Event::EncounterEnds { choice: given, ending, by_itself, goods, joined, lost, .. } = event {
                assert_eq!((given, by_itself), (choice, false));
                return End { ending, goods, joined, lost };
            }
        }
        sim.step();
    }
    panic!("no end after two minutes");
}

/// The first game in which this answer has this end.
fn game_with(kind: Encounter, choice: u8, ending: Ending, fits: impl Fn(&Sim) -> bool) -> Sim {
    (0..200)
        .find_map(|seed| {
            let mut sim = meet(seed, kind);
            (answer(&mut sim, choice).ending == ending && fits(&sim)).then_some(sim)
        })
        .expect("this end never comes")
}

fn told(events: &[Event], what: Aftermath) -> bool {
    events.iter().any(|event| matches!(event, Event::Aftermath { what: told, .. } if *told == what))
}

// ------------------------------------------------------------------ cards

#[test]
fn every_end_belongs_to_exactly_one_answer() {
    let mut all = Vec::new();
    for kind in Encounter::ALL {
        let answers = choices(*kind);
        assert!((2..=4).contains(&answers.len()), "{kind:?}");
        let last = answers.last().unwrap();
        let free =
            last.cost == [0; 4] && last.whom == Whom::Nobody && !last.bed && last.stand == 0 && last.bad.is_none();
        assert!(free, "{kind:?}: walking past must always be possible");
        for answer in answers {
            all.push(answer.good.0);
            all.extend(answer.bad.map(|bad| bad.0));
        }
    }
    all.sort_unstable();
    assert_eq!(all, Ending::ALL);
}

/// Everything a card tells about an answer, more is better.
fn sides(sim: &Sim, answer: &Choice) -> Vec<i32> {
    let deal = &answer.good.1;
    let danger: i32 =
        sim.attackers(answer.threat).iter().map(|foes| foes.count.cast_signed() * foes.kind.spec().price).sum();
    let mut sides: Vec<i32> = answer.cost.iter().map(|cost| -cost).chain(deal.goods).collect();
    sides.extend([
        deal.people.0,
        deal.spirit,
        deal.mood,
        deal.health,
        deal.stamina,
        deal.frost,
        -deal.red,
        -deal.noise,
        answer.odds,
    ]);
    sides.extend([
        -answer.stand.cast_signed(),
        -danger,
        -i32::from(answer.whom != Whom::Nobody),
        -i32::from(answer.bed),
    ]);
    sides
}

#[test]
fn no_answer_is_better_than_another_in_every_respect() {
    // What they bring later is not on the card.
    let hidden = [
        Ending::TollPaid,
        Ending::SpearsTaken,
        Ending::DesertersFed,
        Ending::CalfFed,
        Ending::SmithPaid,
        Ending::SmithJoined,
        Ending::HornBlown,
        Ending::LazarLeft,
        Ending::SledAsked,
        Ending::BedsTreated,
        Ending::CapsEaten,
    ];
    let sim = game(0);
    for kind in Encounter::ALL {
        for better in choices(*kind) {
            for worse in choices(*kind).iter().filter(|worse| worse.good.0 != better.good.0) {
                let (a, b) = (sides(&sim, better), sides(&sim, worse));
                let beaten = a.iter().zip(&b).all(|(a, b)| a >= b);
                assert!(!beaten || hidden.contains(&worse.good.0), "{:?} beats {:?}", better.good.0, worse.good.0);
            }
        }
    }
}

#[test]
fn every_answer_of_every_encounter_does_what_the_card_says() {
    let mut seen = Vec::new();
    for kind in Encounter::ALL {
        for (choice, offer) in choices(*kind).iter().enumerate() {
            for seed in 0..16 {
                let mut sim = meet(seed, *kind);
                let card = sim.hud().encounter.unwrap().choices[choice].clone();
                assert_eq!(card.blocked, None, "{kind:?} {choice}");
                let (goods, people) = (sim.stores.amounts, sim.people.len());
                let end = answer(&mut sim, choice as u8);
                seen.push(end.ending);
                let deal = if end.ending == offer.good.0 { offer.good.1 } else { offer.bad.unwrap().1 };
                if end.ending == offer.good.0 {
                    let people = match end.ending {
                        Ending::LazarLeft => (-(SICK as i32), -(SICK as i32)),
                        _ if offer.whom == Whom::Weakest => (-1, -1),
                        _ => deal.people,
                    };
                    assert_eq!((card.goods, card.people), (deal.goods, people));
                }
                // The people eat a little while the beast stands.
                for good in 0..4 {
                    assert_eq!(end.goods[good], deal.goods[good] - offer.cost[good], "{kind:?} {choice}");
                    let eaten = goods[good] + end.goods[good] - sim.stores.amounts[good];
                    // And a wave takes what it can get.
                    let washed = if end.ending == Ending::GreatRose { goods[good] / 2 } else { 0 };
                    let most = washed + if good == 2 { 24 } else { 0 };
                    assert!((0..=most).contains(&eaten), "{kind:?} {choice}: {eaten}");
                }
                let count = end.joined.len() as i32;
                let (fewest, most) = (deal.people.0.max(0), deal.people.1.max(0));
                assert!((fewest..=most).contains(&count), "{kind:?} {choice}: {count}");
                let goes = [Ending::WellRopeTorn, Ending::DuneStayed, Ending::RingClosed, Ending::SunkKept];
                let goes = goes.contains(&end.ending);
                let leaves = goes || offer.whom == Whom::Weakest || deal.people.0 < 0;
                let lost = if end.ending == Ending::LazarLeft { SICK } else { usize::from(leaves) };
                assert_eq!(end.lost.len(), lost, "{kind:?} {choice}");
                // Whoever joins runs to the rope and climbs aboard.
                if sim.war.raid.is_none() {
                    run(&mut sim, 400);
                    // Whoever comes on a sled climbs up at the border.
                    let now = sim.people.len() + usize::from(sim.tales.legacy.sled.is_some());
                    assert_eq!(now + end.lost.len(), people + end.joined.len(), "{kind:?} {choice} {seed}");
                }
            }
        }
    }
    seen.sort_unstable();
    seen.dedup();
    assert_eq!(seen, Ending::ALL, "some end never came");
}

#[test]
fn chances_are_as_the_card_tells() {
    const GAMES: u32 = 400;
    for kind in Encounter::ALL {
        for (choice, offer) in choices(*kind).iter().enumerate().filter(|(_, offer)| offer.odds < 1_000) {
            let mut good = 0;
            let mut odds = 0;
            for seed in 0..GAMES {
                let mut sim = meet(seed, *kind);
                odds = sim.odds(offer);
                // Only the luck of the end counts here, not the time until then.
                sim.settle(choice as u8, false);
                let legacy = &sim.tales.legacy;
                let trouble = legacy.spy.is_some() || legacy.fever.is_some() || legacy.traitors;
                let ending = sim.tales.wayside.unwrap().ending.unwrap();
                good += i32::from(ending == offer.good.0 && !trouble);
            }
            let share = good * 1_000 / GAMES.cast_signed();
            assert!((share - odds).abs() < 70, "{kind:?} {choice}: {share} instead of {odds}");
        }
    }
}

#[test]
fn a_refused_answer_says_why_and_changes_nothing() {
    let refuses = |sim: &mut Sim, choice: u8, why: Reject| {
        let before = sim.hash();
        assert_eq!(sim.hud().encounter.unwrap().choices[usize::from(choice)].blocked, Some(why.clone()));
        assert_eq!(sim.apply(&Command::Decide { choice }), Err(why));
        assert_eq!(sim.hash(), before);
    };
    let mut sim = meet(1, Encounter::Toll);
    sim.stores.amounts[2] = 16;
    refuses(&mut sim, 0, Reject::NotEnough { missing: [0, 0, 4, 0] });
    let town = sim.town.clone();
    sim.town.buildings.retain(|building| building.kind != BuildingKind::Lift);
    refuses(&mut sim, 1, Reject::NoLift);
    sim.town = town;
    sim.people.truncate(1);
    refuses(&mut sim, 1, Reject::NobodyToOffer);
    assert_eq!(sim.apply(&Command::Decide { choice: 3 }), Err(Reject::UnknownId));

    let mut sim = meet(1, Encounter::Surgeon);
    sim.beast.health = FULL;
    refuses(&mut sim, 0, Reject::NothingToHeal);
    sim.town.buildings.retain(|building| building.kind != BuildingKind::House);
    refuses(&mut sim, 1, Reject::NoBeds);

    let mut sim = meet(1, Encounter::Stag);
    sim.beast.x = sim.route.leg.end() - 1_300_000;
    sim.tales.wayside.as_mut().unwrap().x = sim.beast.x;
    refuses(&mut sim, 1, Reject::NoShortcut);
    sim.beast.stamina = STAG_ABOVE - 1;
    refuses(&mut sim, 1, Reject::TooTired);
    let mut sim = meet(1, Encounter::BoneShrine);
    sim.beast.health = SHRINE_ABOVE - 1;
    refuses(&mut sim, 0, Reject::TooWeak);

    assert_eq!(game(1).apply(&Command::Decide { choice: 0 }), Err(Reject::NothingAsked));
}

#[test]
fn an_answer_warns_a_beast_that_cannot_afford_it() {
    let mut sim = meet(1, Encounter::GreatHorn);
    let price = choices(Encounter::GreatHorn)[0].good.1.stamina * -1_000;
    assert!(price > 0);
    let mut peril_at = |stamina: i32| {
        sim.beast.stamina = stamina;
        sim.hud().encounter.unwrap().choices.iter().map(|choice| choice.peril).collect::<Vec<_>>()
    };
    assert!(peril_at(price + LAST_STEPS).iter().all(Option::is_none));
    let warned = peril_at(price + LAST_STEPS - 1);
    assert_eq!(warned[0], Some(Peril::Collapse));
    assert!(warned[1..].iter().all(Option::is_none), "only the price itself is dangerous: {warned:?}");

    // It keeps its word: a few steps further the beast lies there.
    sim.beast.stamina = price + LAST_STEPS / 2;
    sim.settle(0, false);
    let events = run(&mut sim, 200);
    assert!(events.contains(&Event::BeastDecides { motion: BeastMotion::Exhausted }), "{events:?}");
}

#[test]
fn an_end_tells_whether_we_were_lucky_and_what_came_of_it() {
    let luck_of = |kind: Encounter, choice: u8, seed: u32| {
        let mut sim = meet(seed, kind);
        sim.settle(choice, false);
        let end = sim.take_events().into_iter().find_map(|event| match event {
            Event::EncounterEnds { ending, luck, .. } => Some((ending, luck)),
            _ => None,
        });
        end.unwrap()
    };
    for seed in 0..30 {
        let (ending, luck) = luck_of(Encounter::Well, 0, seed);
        let expected = if ending == Ending::WellSaved { Luck::CameOff } else { Luck::Failed };
        assert_eq!(luck, Some(expected));
        // Whether he is a spy or not, nobody knows yet.
        assert_eq!(luck_of(Encounter::Gallows, 0, seed), (Ending::HangedFreed, Some(Luck::Open)));
        assert_eq!(luck_of(Encounter::Dream, 0, seed).1, None);
    }

    let mut sim = meet(3, Encounter::BoneShrine);
    let lead = sim.hud().frost.lead.cast_signed();
    let promised = sim.hud().encounter.unwrap().choices[0].frost;
    assert!((500..900).contains(&promised), "{promised} ticks");
    sim.settle(0, false);
    let events = sim.take_events();
    let frost =
        events.iter().find_map(|e| if let Event::EncounterEnds { frost, .. } = e { Some(*frost) } else { None });
    assert_eq!(frost, Some(sim.hud().frost.lead.cast_signed() - lead));
    assert!((frost.unwrap() - promised).abs() <= 1);
}

#[test]
fn a_card_tells_what_the_stores_cannot_hold_and_what_no_number_says() {
    let mut sim = meet(1, Encounter::Stag);
    assert_eq!(sim.hud().encounter.unwrap().choices[0].wasted, 0);
    let room = 3;
    sim.stores.amounts[0] += sim.town.capacity() - sim.stores.used() - room;
    assert_eq!(sim.hud().encounter.unwrap().choices[0].wasted, 40 - room);
    let gifts = |kind: Encounter, choice: usize| {
        let gifts = meet(1, kind).hud().encounter.unwrap().choices[choice].gifts.clone();
        gifts.into_iter().map(|gift| (gift.gift, gift.ticks)).collect::<Vec<_>>()
    };
    assert_eq!(gifts(Encounter::Toll, 0), [(Gift::Truce, TOLL_TRUCE)]);
    assert_eq!(gifts(Encounter::Spears, 0), [(Gift::Blades, 0)]);
    assert_eq!(gifts(Encounter::Stag, 1), [(Gift::ShorterWay, 350)]);
    assert_eq!(gifts(Encounter::Dream, 1), []);
    // What only the bad end brings is told apart, unless both bring it.
    let risks = |sim: Sim| sim.hud().encounter.unwrap().choices[0].risks.clone();
    assert_eq!(
        risks(meet_in_the_city(1, Encounter::IndoorVoices)),
        [GiftHud { gift: Gift::Noise, ticks: 0, count: 0 }]
    );
    for kind in [Encounter::Well, Encounter::GapInTheRing, Encounter::EverythingTheyHad] {
        assert_eq!(risks(meet(1, kind)), [GiftHud { gift: Gift::Lost, ticks: 0, count: 0 }], "{kind:?}");
    }
    assert_eq!(risks(meet(1, Encounter::IndoorVoices)), [], "nobody hears it where nobody sleeps");
    assert_eq!(risks(meet(1, Encounter::Spears)), []);
}

#[test]
fn the_record_keeps_every_end_until_the_last_page() {
    let mut sim = meet(1, Encounter::Deserters);
    answer(&mut sim, 1);
    sim.tales.wayside = None;
    sim.raise(Encounter::Well, sim.beast.x + 200_000);
    run(&mut sim, 400);
    sim.finish(OutcomeKind::BeastDied);
    let end = sim.outcome().unwrap();
    assert_eq!(end.record.tales, [Ending::DesertersFed, Ending::WellPassed]);
    assert_eq!(end.record.decided, 1, "walking past is not an answer");
    let points = end.tally.iter().find(|entry| entry.merit == Merit::Encounters).unwrap();
    assert_eq!((points.count, points.points), (1, SCORE_TALE));
}

#[test]
fn a_player_meets_what_they_do_not_know_yet() {
    let known: Vec<Encounter> = Encounter::ALL.iter().copied().filter(|kind| *kind != Encounter::Dream).collect();
    for seed in 0..20 {
        let mut sim = game(seed);
        sim.tales = Tales::new(0, &known);
        sim.route.index = 2;
        sim.place_wayside();
        assert_eq!(sim.tales.wayside.unwrap().kind, Encounter::Dream);
    }
    // When everything is known, everything may come again.
    let mut kinds: Vec<Encounter> = (0..40)
        .map(|seed| {
            let mut sim = game(seed);
            sim.tales = Tales::new(0, Encounter::ALL);
            sim.route.index = 2;
            sim.place_wayside();
            sim.tales.wayside.unwrap().kind
        })
        .collect();
    kinds.sort_unstable();
    kinds.dedup();
    assert!(kinds.len() > 4, "{kinds:?}");
}

#[test]
fn whoever_waits_by_the_road_says_when_we_are_there() {
    let mut sim = game(4);
    sim.raise(Encounter::Surgeon, sim.beast.x + 800_000);
    let told = |sim: &Sim| sim.hud().encounter.unwrap().arrives;
    run(&mut sim, 20);
    let (first, mut ticks) = (told(&sim), 0);
    while sim.tales.wayside.unwrap().state == WaysideState::Waiting {
        run(&mut sim, 1);
        ticks += 1;
    }
    assert!(first > 0 && first.abs_diff(ticks) <= ticks / 8 + 3, "{first} instead of {ticks}");
    // Close enough, but there is nothing we could do about it.
    let mut sim = game(4);
    sim.raise(Encounter::Surgeon, sim.beast.x + 400_000);
    sim.beast.health = FULL;
    sim.town.buildings.retain(|building| building.kind != BuildingKind::House);
    run(&mut sim, 1);
    let hud = sim.hud().encounter.unwrap();
    assert_eq!((hud.state, hud.arrives), (WaysideState::Waiting, 0));
}

#[test]
fn a_card_without_a_choice_is_never_shown() {
    let mut sim = game(4);
    sim.raise(Encounter::Surgeon, sim.beast.x + 480_000);
    // She has nothing to cut and nowhere to sleep.
    sim.beast.health = FULL;
    sim.town.buildings.retain(|building| building.kind != BuildingKind::House);
    let events = run(&mut sim, 400);
    assert!(!events.iter().any(|event| matches!(event, Event::EncounterOpens { .. })), "{events:?}");
    assert!(
        events.contains(&Event::EncounterMissed { kind: Encounter::Surgeon, fought: false }),
        "nobody wonders where it has gone"
    );
    assert!(sim.record.tales.is_empty() && sim.tales.met.is_empty());
    assert!(!sim.may_come(Encounter::Surgeon, &sim.route.leg.clone(), 3, sim.beast.x));
    sim.beast.health = 500_000;
    assert!(sim.may_come(Encounter::Surgeon, &sim.route.leg.clone(), 3, sim.beast.x));
}

#[test]
fn the_toll_grows_with_the_stores_and_peace_brings_people_to_the_road() {
    let price = |food: i32| {
        let mut sim = meet(5, Encounter::Toll);
        sim.stores.amounts = [10, 0, food, 0];
        sim.hud().encounter.unwrap().choices[0].cost[2]
    };
    assert_eq!([10, 60, 100, 200].map(price), [20, 20, 35, 70]);

    let mut sim = meet(5, Encounter::Toll);
    let food = sim.stores.amounts[2];
    let camps = |sim: &Sim| sim.route.sites.iter().filter(|site| site.kind == SiteKind::Travellers).count();
    assert_eq!(camps(&sim), 0);
    let end = answer(&mut sim, 0);
    assert_eq!(end.goods, [0, 0, -20, 0]);
    assert_eq!((sim.stores.amounts[2], camps(&sim)), (food - 20, 1));
    let camp = &sim.route.sites[0];
    assert!(camp.x > sim.beast.x + 600_000 && sim.guests.iter().filter(|guest| guest.site == camp.id).count() == 3);
}

// ------------------------------------------------------------------- time

#[test]
fn walking_past_is_an_answer() {
    for kind in Encounter::ALL {
        let mut sim = meet(2, *kind);
        let last = choices(*kind).last().unwrap().good.0;
        let left = sim.hud().encounter.unwrap().left.unwrap();
        assert!((150..400).contains(&left), "{left} ticks to decide");
        let events = run(&mut sim, left + 60);
        let ended =
            |event: &Event| matches!(event, Event::EncounterEnds { ending, by_itself: true, .. } if *ending == last);
        assert!(events.iter().any(ended), "{kind:?}: {events:?}");
    }
}

#[test]
fn the_beast_can_be_stopped_while_the_card_is_open() {
    let mut sim = meet(3, Encounter::Stag);
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    run(&mut sim, 1_500);
    let card = sim.hud().encounter.unwrap();
    assert_eq!((card.state, card.left), (WaysideState::Open, None));
}

#[test]
fn an_answer_that_takes_time_holds_the_beast_and_sends_hands() {
    let mut sim = meet(4, Encounter::DeadGiant);
    sim.apply(&Command::Decide { choice: 0 }).unwrap();
    let arrives = sim.hud().encounter.unwrap().arrives.cast_signed();
    let mut below = 0;
    let (mut walked, mut stood) = (0, 0);
    while sim.tales.wayside.unwrap().state == WaysideState::Busy {
        sim.step();
        stood += u32::from(sim.beast.speed == 0);
        walked += i32::from(sim.beast.speed > 0);
        let x = sim.tales.wayside.unwrap().x;
        let at_work = |p: &&Resident| p.place == Place::Ground && p.doing == Doing::Gather && (p.x - x).abs() < 40_000;
        below = below.max(sim.people.iter().filter(at_work).count());
    }
    assert!(stood >= choices(Encounter::DeadGiant)[0].stand);
    assert!((arrives - walked).abs() <= 10, "said {arrives} ticks, took {walked}");
    assert!(below >= 2, "only {below} hands at work");
    assert_eq!(sim.beast.pace, Pace::Steady, "the order of the player still stands");
    run(&mut sim, 300);
    assert_eq!(sim.beast.motion, BeastMotion::Walking);
    assert!(sim.people.iter().all(Resident::on_back), "everybody is back");

    // Whoever changes their mind walks on, without the spoils.
    let mut sim = meet(4, Encounter::DeadGiant);
    sim.apply(&Command::Decide { choice: 0 }).unwrap();
    run(&mut sim, 30);
    assert_eq!(sim.apply(&Command::Decide { choice: 1 }), Err(Reject::NothingAsked));
    sim.apply(&Command::Decide { choice: 3 }).unwrap();
    assert_eq!(sim.tales.wayside.unwrap().ending, Some(Ending::GiantPassed));
    run(&mut sim, 300);
    assert!(sim.people.iter().all(Resident::on_back));
}

#[test]
fn hands_are_fetched_from_table_and_bed() {
    let mut sim = meet(4, Encounter::DeadGiant);
    for person in &mut sim.people {
        person.act = Act::Sleep { at: None, x: person.x };
    }
    assert_eq!(sim.hud().encounter.unwrap().choices[0].blocked, None);
    sim.apply(&Command::Decide { choice: 0 }).unwrap();
    assert_eq!(sim.people.iter().filter(|person| matches!(person.act, Act::Errand { .. })).count(), 3);
    // The badly wounded stay where they are.
    let mut sim = meet(4, Encounter::DeadGiant);
    for person in &mut sim.people {
        person.life = DOWN_BELOW - 1;
    }
    assert_eq!(sim.hud().encounter.unwrap().choices[0].blocked, Some(Reject::NoHands));
}

#[test]
fn four_of_us_sit_down_at_the_laid_table_and_get_up_with_a_smile() {
    let mut sim = meet(4, Encounter::LaidTable);
    // Whoever is too hungry to work is not too hungry for this.
    for person in &mut sim.people {
        person.fed = 0;
    }
    assert_eq!(sim.hud().encounter.unwrap().choices[0].blocked, None);
    for person in &mut sim.people {
        person.fed = FULL / 2;
    }
    sim.apply(&Command::Decide { choice: 0 }).unwrap();
    let table = sim.tales.wayside.unwrap().x;
    let mut sat = Vec::new();
    for _ in 0..900 {
        let events = run(&mut sim, 1);
        let eats = |person: &&Resident| person.doing == Doing::Eat && person.place == Place::Ground;
        let now: Vec<(u32, i32)> = sim.people.iter().filter(eats).map(|person| (person.id, person.x)).collect();
        for (n, (_, x)) in now.iter().enumerate() {
            assert!(TABLE_SEATS.contains(&(x - table)) && now[..n].iter().all(|(_, other)| other != x), "{now:?}");
        }
        if now.len() > sat.len() {
            sat = now;
        }
        if events.iter().any(|event| matches!(event, Event::EncounterEnds { .. })) {
            break;
        }
    }
    assert_eq!(sat.len(), 4, "{sat:?}");
    assert!(sat.iter().all(|(id, _)| sim.person(*id).unwrap().blooms()));
    run(&mut sim, 400);
    assert!(sat.iter().all(|(id, _)| sim.person(*id).is_some_and(Resident::on_back)), "they come back up");
}

#[test]
fn from_a_rope_at_the_tail_they_get_there_as_well() {
    let mut tried = 0;
    for kind in Encounter::ALL {
        let Some(choice) = choices(*kind).iter().position(|answer| answer.hands > 0 && answer.stand > 0) else {
            continue;
        };
        let mut sim = meet(4, *kind);
        sim.town.buildings.iter_mut().find(|house| house.kind == BuildingKind::Lift).unwrap().col = 0;
        if sim.apply(&Command::Decide { choice: choice as u8 }).is_err() {
            continue;
        }
        tried += 1;
        let below = |sim: &Sim| {
            let there = |person: &Resident| matches!(person.act, Act::Errand { .. }) && person.place == Place::Ground;
            sim.people.iter().any(there)
        };
        while !below(&sim) {
            assert!(sim.tales.wayside.is_some_and(|wayside| wayside.ending.is_none()), "nobody gets to {kind:?}");
            run(&mut sim, 1);
        }
    }
    assert!(tried > 8, "only {tried}");
}

#[test]
fn whoever_dives_for_the_lions_leaves_the_boat() {
    let mut sim = meet(4, Encounter::EverythingTheyHad);
    // Behind a deep everybody still holds on. That would keep them all up here.
    sim.apply(&Command::Brace { on: true }).unwrap();
    run(&mut sim, 5);
    sim.apply(&Command::Decide { choice: 0 }).unwrap();
    let mut dives = 0;
    while sim.tales.wayside.is_some_and(|wayside| wayside.ending.is_none()) {
        run(&mut sim, 1);
        dives = dives.max(sim.people.iter().filter(|person| person.doing == Doing::Swim).count());
    }
    assert_eq!(dives, 1);
}

// --------------------------------------------------------- what comes later

fn attack(sim: &mut Sim) {
    sim.call_foes(&[FoeCount { kind: FoeKind::Reaver, count: 4 }], false);
}

#[test]
fn the_spy_lets_down_a_rope_in_the_next_attack() {
    let mut sim = game_with(Encounter::Gallows, 0, Ending::HangedFreed, |sim| sim.tales.legacy.spy.is_some());
    let spy = sim.tales.legacy.spy.unwrap();
    run(&mut sim, 500);
    assert!(sim.person(spy).is_some(), "until then nobody knows");
    attack(&mut sim);
    let mut events = Vec::new();
    let mut on_rope = false;
    for _ in 0..800 {
        events.extend(run(&mut sim, 1));
        let ropes: Vec<i32> = sim.town.ropes().map(|(_, rope)| rope).collect();
        on_rope |= sim.war.foes.iter().any(|foe| foe.place == Place::Rope && ropes.contains(&foe.x));
    }
    assert!(told(&events, Aftermath::SpyStrikes));
    assert!(events.iter().any(|event| matches!(event, Event::PersonLost { loss: Loss::Turned, .. })));
    assert!(sim.person(spy).is_none());
    assert!(on_rope, "an attacker comes up our own rope");
}

#[test]
fn deserters_turn_or_prove_true() {
    for traitors in [true, false] {
        let fits = |sim: &Sim| sim.tales.legacy.traitors == traitors;
        let mut sim = game_with(Encounter::Deserters, 0, Ending::DesertersJoined, fits);
        run(&mut sim, 400);
        let there = |sim: &Sim| sim.people.iter().filter(|p| sim.is_deserter(p.id)).count();
        assert_eq!(there(&sim), 4);
        assert!(sim.people.iter().filter(|p| sim.is_deserter(p.id)).all(|p| sim.armed(p)), "they fight unasked");
        attack(&mut sim);
        let events = run(&mut sim, 3_000);
        assert_eq!(told(&events, Aftermath::DesertersTurn), traitors);
        assert_eq!(told(&events, Aftermath::DesertersProve), !traitors && there(&sim) > 0);
        assert!(!traitors || there(&sim) == 0);
    }
}

#[test]
fn a_good_town_has_faithful_deserters() {
    let offer = &choices(Encounter::Deserters)[0];
    let odds = |spirit: i32| {
        let mut sim = meet(5, Encounter::Deserters);
        for person in &mut sim.people {
            person.spirit = spirit * 1_000;
        }
        sim.odds(offer)
    };
    assert!(odds(300) < odds(600) && odds(600) < odds(850), "{} {} {}", odds(300), odds(600), odds(850));
}

#[test]
fn the_life_given_to_the_clan_buys_peace_and_comes_back_armed() {
    let mut sim = meet(6, Encounter::Toll);
    let chosen = sim.hud().encounter.unwrap().choices[1].life.clone().unwrap();
    let end = answer(&mut sim, 1);
    assert_eq!(end.lost, std::slice::from_ref(&chosen.name));
    let given =
        |event: &Event| matches!(event, Event::PersonLost { loss: Loss::Given, name, .. } if *name == chosen.name);
    while !run(&mut sim, 1).iter().any(given) {
        assert!(sim.tick < 900, "they never leave");
    }
    assert!(sim.guests.iter().any(|guest| guest.id == chosen.id), "they can be seen walking away");
    assert!(sim.tales.legacy.truce > 0);
    attack(&mut sim);
    let events = run(&mut sim, 5);
    let back = |event: &Event| matches!(event, Event::Aftermath { what: Aftermath::CaptiveReturns, names, .. } if *names == end.lost);
    assert!(events.iter().any(back));
    assert_eq!(sim.war.foes.len() + sim.war.late.len(), 5);
}

#[test]
fn breaking_the_toll_bar_or_saving_the_village_means_a_fight() {
    for (kind, choice) in [(Encounter::Toll, 2), (Encounter::BurningVillage, 0)] {
        let mut sim = meet(7, kind);
        assert!(!sim.hud().encounter.unwrap().choices[choice].foes.is_empty());
        answer(&mut sim, choice as u8);
        assert!(sim.war.raid.is_some(), "{kind:?}");
    }
}

#[test]
fn an_answer_can_call_any_kind_for_its_share_of_the_danger() {
    let mut sim = game(7);
    let count = |sim: &Sim, kind, part| sim.attackers(Threat::Band(kind, part))[0].count.cast_signed();
    sim.route.index = 4;
    for (kind, most) in
        [(FoeKind::Crow, FLOCK_MOST), (FoeKind::Reaver, BAND_MOST), (FoeKind::Butcher, BAND_MOST), (FoeKind::Troll, 1)]
    {
        let bought = (sim.drawn(DANGER[4]) / kind.spec().price).clamp(1, most);
        assert_eq!((count(&sim, kind, 1_000), count(&sim, kind, 1)), (bought, 1), "{kind:?}");
    }
    sim.bring_on(Threat::Band(FoeKind::Butcher, 1_000));
    assert!(sim.war.raid.is_some() && sim.war.foes.iter().all(|foe| foe.kind == FoeKind::Butcher));
}

#[test]
fn distant_giants_turn_an_attack_away() {
    let mut sim = meet(8, Encounter::GreatHorn);
    answer(&mut sim, 0);
    assert!(sim.hud().legacy.echo);
    attack(&mut sim);
    let events = run(&mut sim, 600);
    assert!(told(&events, Aftermath::GiantsAnswer));
    assert!(events.iter().any(|event| matches!(event, Event::RaidEnds { killed: 0, .. })), "{events:?}");
    assert!(!sim.hud().legacy.echo, "only once");
}

#[test]
fn a_fed_deserter_makes_the_next_attack_weaker() {
    let mut sim = meet(8, Encounter::Deserters);
    answer(&mut sim, 1);
    assert_eq!(sim.war.mercy, DESERTERS_TIP);
}

#[test]
fn medicine_from_the_plague_cart_may_carry_the_fever() {
    let mut sim = game_with(Encounter::PlagueCart, 0, Ending::PlagueTaken, |sim| sim.tales.legacy.fever.is_some());
    sim.tales.legacy.fever = Some(1);
    // Not right before a border.
    let mut late = sim.clone();
    late.route.leg.length = late.beast.x - late.route.leg.start + FEVER_BEFORE_BORDER / 2;
    assert!(!told(&run(&mut late, 5), Aftermath::FeverBreaksOut));
    let events = run(&mut sim, 5);
    assert!(told(&events, Aftermath::FeverBreaksOut));
    assert_eq!(sim.hud().fever.unwrap().ill as usize, FEVER_PEOPLE);
    let clean = game_with(Encounter::PlagueCart, 0, Ending::PlagueTaken, |sim| sim.tales.legacy.fever.is_none());
    assert_eq!(clean.stores.amounts[3], 28);
}

#[test]
fn the_sick_stay_with_the_sister_and_every_second_comes_after_us_in_spring() {
    let mut sim = meet(3, Encounter::LazarHouse);
    let healthy = sim.people.len() - SICK;
    let left = answer(&mut sim, 0).lost;
    // They climb down and walk to her door.
    run(&mut sim, 700);
    assert_eq!((sim.people.len(), sim.hud().fever), (healthy, None));
    assert!(sim.guests.is_empty(), "they are inside");
    let fates = |sim: &Sim| -> Vec<Option<Loss>> {
        sim.record.book.iter().filter(|entry| left.contains(&entry.name)).map(|entry| entry.fate).collect()
    };
    assert_eq!(fates(&sim), [Some(Loss::Nursed); SICK]);
    sim.finish(OutcomeKind::Arrived);
    assert_eq!(fates(&sim), [Some(Loss::CameInSpring), Some(Loss::Nursed)]);
}

#[test]
fn nobody_is_left_there_if_that_would_be_almost_everybody() {
    let mut sim = meet(4, Encounter::LazarHouse);
    let blocked = |sim: &Sim| sim.hud().encounter.unwrap().choices[0].blocked.clone();
    assert_eq!(blocked(&sim), None);
    sim.fall_ill_at_random(99, FEVER_ABOARD, FeverSource::Camp);
    assert_eq!(blocked(&sim), Some(Reject::NobodyToOffer));
    for person in &mut sim.people {
        person.ill = None;
    }
    assert_eq!(blocked(&sim), Some(Reject::NobodyIll));
}

#[test]
fn with_the_sister_the_sick_get_well_twice_as_fast_and_she_never_falls_ill() {
    let mut sim = meet(5, Encounter::LazarHouse);
    let house = sim.hud().fever.unwrap().house.unwrap();
    sim.apply(&Command::Isolate { building: house, on: true }).unwrap();
    let well_in = |sim: &Sim| sim.coughing().find_map(|sick| sim.ill_info(sick)?.well_in);
    while well_in(&sim).is_none() {
        sim.step();
    }
    let alone = well_in(&sim).unwrap();
    // The card closes while they wait for her.
    let mut sim = meet(5, Encounter::LazarHouse);
    answer(&mut sim, 1);
    run(&mut sim, 300);
    let sister = sim.sister().expect("she is aboard").id;
    assert!(!sim.fall_ill_at_random(99, FEVER_BEGINS, FeverSource::Cart).is_empty());
    assert!(sim.person(sister).unwrap().ill.is_none());
    let house = sim.hud().fever.unwrap().house.unwrap();
    sim.apply(&Command::Isolate { building: house, on: true }).unwrap();
    while well_in(&sim).is_none() {
        sim.step();
    }
    let with_her = well_in(&sim).unwrap();
    assert!((2 * with_her).abs_diff(alone) <= 10, "{with_her} with her, {alone} without");
}

#[test]
fn blades_get_better_and_the_forge_weighs() {
    let mut sim = meet(9, Encounter::Smith);
    answer(&mut sim, 0);
    assert_eq!((sim.hud().legacy.blades, sim.war.blades), (1, BLADE_EDGE));

    let mut sim = meet(9, Encounter::Smith);
    let weight = sim.hud().load.weight;
    answer(&mut sim, 1);
    assert_eq!(sim.hud().legacy.blades, 0);
    let events = run(&mut sim, FORGE_TICKS + 5);
    assert!(told(&events, Aftermath::ForgeHot));
    assert_eq!(sim.hud().legacy.blades, 1);
    assert!(sim.hud().load.weight >= weight + FORGE_WEIGHT - 20);
}

#[test]
fn the_surgeon_heals_twice_as_well_while_she_lives() {
    let mut sim = meet(10, Encounter::Surgeon);
    assert_eq!(sim.healing(), 1_000);
    answer(&mut sim, 1);
    run(&mut sim, 400);
    assert_eq!(sim.healing(), SURGEON_HEALS);
    let id = sim.hud().legacy.surgeon.unwrap().id;
    sim.people.retain(|person| person.id != id);
    assert_eq!((sim.healing(), sim.hud().legacy.surgeon), (1_000, None));
}

#[test]
fn a_shared_dream_shows_the_next_fork() {
    let mut sim = meet(11, Encounter::Dream);
    assert!(sim.hud().route.fork.is_none());
    answer(&mut sim, 0);
    let fork = sim.hud().route.fork.expect("a fork");
    assert!(fork.options.iter().all(|option| option.yields.is_some()));
    sim.beast.x = sim.route.leg.end() - FORK_LOCK;
    run(&mut sim, 2);
    assert!(!sim.tales.legacy.foresight, "only this one");
}

#[test]
fn the_path_of_the_stag_is_shorter() {
    let mut sim = meet(12, Encounter::Stag);
    let (left, end) = (sim.hud().route.journey_left, sim.route.leg.end());
    answer(&mut sim, 1);
    assert_eq!(sim.route.leg.end(), end - STAG_SAVES);
    assert!(sim.route.options.iter().all(|leg| leg.start == end - STAG_SAVES));
    assert_eq!(sim.hud().route.journey_left, left - STAG_SAVES / 1_000);
    sim.beast.x = sim.route.leg.end() - 1_000;
    let events = run(&mut sim, 5);
    assert!(events.iter().any(|event| matches!(event, Event::LegBegins { leg: 1, .. })), "{events:?}");
}

// ------------------------------------------------------------------- calf

fn with_calf(seed: u32) -> Sim {
    let mut sim = meet(seed, Encounter::Calf);
    answer(&mut sim, 0);
    run(&mut sim, 200);
    sim
}

#[test]
fn the_calf_walks_along_and_finds_its_mother() {
    let mut sim = with_calf(13);
    let mut events = Vec::new();
    let mut before = sim.tales.legacy.calf.unwrap().x;
    for _ in 0..4_500 {
        (sim.beast.satiety, sim.beast.stamina) = (800_000, 800_000);
        events.extend(run(&mut sim, 1));
        let Some(calf) = sim.tales.legacy.calf else { break };
        assert!((calf.x - before).abs() <= CALF_RUNS.max(3_500), "it jumps");
        before = calf.x;
        assert!(sim.joy >= CALF_CHEERS * 900 || told(&events, Aftermath::CalfParts));
    }
    let thanks =
        |event: &Event| matches!(event, Event::Aftermath { what: Aftermath::CalfParts, frost, .. } if *frost > 0);
    assert!(events.iter().any(thanks), "and says how far its track brings us");
    assert!(sim.tales.legacy.calf.is_none(), "it is out of sight");
    assert_eq!(sim.record.calves, [Aftermath::CalfParts]);
}

#[test]
fn a_calf_that_has_said_goodbye_does_not_come_back_for_a_fight() {
    let mut sim = with_calf(13);
    while !told(&run(&mut sim, 1), Aftermath::CalfParts) {}
    let mut before = sim.tales.legacy.calf.unwrap().x;
    attack(&mut sim);
    let mut events = Vec::new();
    while let Some(calf) = sim.tales.legacy.calf {
        assert!(calf.x >= before && calf.hp == FULL, "{calf:?}");
        before = calf.x;
        events.extend(run(&mut sim, 1));
    }
    assert!(!told(&events, Aftermath::CalfParts) && !told(&events, Aftermath::CalfHurt), "{events:?}");
}

#[test]
fn haste_loses_the_calf_and_hounds_kill_it() {
    let mut sim = with_calf(14);
    sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
    let mut events = Vec::new();
    for _ in 0..1_500 {
        (sim.beast.satiety, sim.beast.stamina) = (800_000, 800_000);
        events.extend(run(&mut sim, 1));
    }
    assert!(told(&events, Aftermath::CalfFallsBehind) && told(&events, Aftermath::CalfLost));
    assert_eq!(sim.record.calves, [Aftermath::CalfLost]);

    let mut sim = with_calf(15);
    let mut events = Vec::new();
    for _ in 0..4 {
        sim.call_pack(6);
        events.extend(run(&mut sim, 600));
    }
    assert!(told(&events, Aftermath::CalfHurt), "{:?}", sim.tales.legacy.calf);
}

// ---------------------------------------------------------------- journey

#[test]
fn a_card_that_is_open_survives_saving() {
    for (kind, choice) in [(Encounter::Well, None), (Encounter::DeadGiant, Some(0)), (Encounter::Calf, Some(0))] {
        let mut sim = meet(16, kind);
        if let Some(choice) = choice {
            sim.apply(&Command::Decide { choice }).unwrap();
            run(&mut sim, 60);
        }
        let mut copy = Sim::load(&sim.save()).unwrap();
        assert_eq!((copy.hud(), copy.frame()), (sim.hud(), sim.frame()));
        for tick in 0..900 {
            for sim in [&mut sim, &mut copy] {
                if tick == 10 {
                    let _ = sim.apply(&Command::Decide { choice: 0 });
                }
                sim.step();
            }
            assert_eq!(copy.take_events(), sim.take_events());
        }
        assert_eq!(copy.hash(), sim.hash());
    }
}

#[test]
fn older_saves_still_know_what_has_been_met() {
    let mut sim = game(19);
    sim.tales.met = vec![Encounter::Toll, Encounter::GreatHorn];
    sim.tales.known = vec![Encounter::DeadGiant];
    let mut save: serde_json::Value = serde_json::from_str(&sim.save()).unwrap();
    for version in 6..10 {
        save["version"] = version.into();
        assert_eq!(Sim::load(&save.to_string()).unwrap().hash(), sim.hash(), "nothing to do for a list");
    }
    let tales = &mut save["state"]["tales"];
    // One bit for each of them.
    (tales["met"], tales["known"]) = ((1 << 2 | 1 << 15).into(), 1.into());
    assert_eq!(Sim::load(&save.to_string()).unwrap().hash(), sim.hash());
}

/// Walks a whole journey without any trouble and notes where each encounter stood.
fn journey(seed: u32) -> (Vec<(Encounter, i32, u32, Biome)>, i32) {
    let mut sim = game(seed);
    let mut met = Vec::new();
    while sim.outcome.is_none() {
        (sim.beast.satiety, sim.beast.stamina, sim.beast.health) = (800_000, 800_000, FULL);
        sim.beast.anger = 0;
        sim.route.frost_x = sim.beast.x - 3_000_000;
        sim.stores.amounts[2] = 60;
        for person in &mut sim.people {
            (person.fed, person.rest, person.spirit) = (800_000, 800_000, 700_000);
        }
        // Nobody is there to fight whoever guards the toll bar.
        (sim.war.raid, sim.war.quiet) = (None, 0);
        sim.war.foes.clear();
        // The ways come in any order, so this leads through every land.
        sim.route.choice = (!sim.route.options.is_empty()).then_some((seed % 2) as u8);
        let fresh = sim.tales.wayside.is_none();
        sim.step();
        if let Some(wayside) = sim.tales.wayside.filter(|_| fresh) {
            let (leg, number) = sim.route.leg_at(wayside.x).unwrap();
            assert!(wayside.x - sim.beast.x >= TALE_CLOSEST - 10_000, "it never appears out of nowhere");
            met.push((wayside.kind, wayside.x, number, leg.biome));
        }
        sim.events.clear();
    }
    (met, sim.route.leg.end())
}

#[test]
fn every_encounter_comes_up_in_each_of_its_lands() {
    for kind in Encounter::ALL {
        let others: Vec<Encounter> = Encounter::ALL.iter().copied().filter(|other| other != kind).collect();
        let omen = &OMENS[kind.index()];
        assert!(!omen.lands.is_empty());
        for land in omen.lands {
            let mut sim = game(3);
            sim.tales = Tales::new(0, &others);
            if *kind == Encounter::SomebodyWeKnow {
                bury_one(&mut sim);
            }
            (sim.route.leg.biome, sim.route.index, sim.red.stage) = (*land, omen.leg, omen.red.0);
            // With room for the stag, and a deep that is still ahead.
            sim.route.leg.length += STAG_ROOM;
            sim.route.marks = vec![Landmark::new(MarkKind::Deep, sim.route.leg.end() - 400_000)];
            with_sick(&mut sim, *kind);
            sim.place_wayside();
            assert_eq!(sim.tales.wayside.map(|wayside| wayside.kind), Some(*kind), "{kind:?} in {land:?}");
            if *kind == Encounter::EverythingTheyHad {
                // Behind the last deep nothing is left that the sea could give back.
                sim.route.marks.clear();
                sim.tales = Tales::new(0, &others);
                sim.place_wayside();
                assert_ne!(sim.tales.wayside.map(|wayside| wayside.kind), Some(*kind));
            }
        }
    }
}

#[test]
fn a_journey_has_four_to_six_encounters_that_fit() {
    let mut kinds = Vec::new();
    let mut total = 0;
    for seed in 0..60 {
        let (met, goal) = journey(seed);
        assert!((3..=6).contains(&met.len()), "{} in seed {seed}", met.len());
        total += met.len();
        for (index, (kind, x, leg, biome)) in met.iter().enumerate() {
            let omen = &OMENS[kind.index()];
            assert!(*leg >= omen.leg.max(1) && omen.lands.contains(biome), "{kind:?} on {leg}");
            assert!(met[..index].iter().all(|(before, ..)| before != kind), "{kind:?} twice");
            assert!(index == 0 || x - met[index - 1].1 >= TALE_GAP.0 - 2 * TALE_ROOM);
            assert!(
                goal - x >= TALE_GOAL,
                "{kind:?} on leg {leg} of seed {seed}: {x} is too close to the gate at {goal}"
            );
            kinds.push(*kind);
        }
    }
    println!("{} encounters per journey", total as f32 / 60.0);
    for kind in Encounter::ALL {
        println!("{:3} {kind:?}", kinds.iter().filter(|other| *other == kind).count());
    }
    kinds.sort_unstable();
    kinds.dedup();
    assert!(kinds.len() > Encounter::ALL.len() / 2, "{kinds:?}");
}

#[test]
fn no_attack_begins_while_a_decision_is_near() {
    let mut pauses: Vec<u32> = (0..6)
        .map(|place| {
            let mut sim = game(17);
            sim.raise(Encounter::Well, sim.beast.x + 900_000 + place * 53_000);
            sim.tales.legacy.truce = 0;
            sim.war.planned_for = 0;
            sim.war.quiet = u32::MAX;
            sim.war.plans = vec![crate::raids::Plan { x: 0, danger: 8, wyrm: false, scout: false }];
            while sim.tales.wayside.unwrap().state != WaysideState::Over {
                assert!(!sim.war.alarm());
                sim.step();
            }
            let answered = sim.tick;
            while !sim.war.alarm() {
                sim.step();
            }
            sim.tick - answered
        })
        .collect();
    assert!(pauses.iter().all(|pause| (TALE_ECHOES..=TALE_ECHOES + TALE_ECHOES_MORE).contains(pause)), "{pauses:?}");
    pauses.sort_unstable();
    pauses.dedup();
    assert_eq!(pauses.len(), 6, "nobody can count along: {pauses:?}");
}

#[test]
fn a_fight_keeps_the_card_closed() {
    let mut sim = game(18);
    sim.raise(Encounter::Well, sim.beast.x + 700_000);
    attack(&mut sim);
    for _ in 0..600 {
        sim.step();
        let state = sim.tales.wayside.unwrap().state;
        assert!(state != WaysideState::Open || !sim.war.alarm());
        if state == WaysideState::Open {
            return;
        }
    }
    assert!(sim.people.iter().any(|person| !matches!(person.act, Act::Errand { .. })));
}

// ---------------------------------------------------------------- the city

/// The card of `kind` lies open in the Fallen City, past its first units.
fn meet_in_the_city(seed: u32, kind: Encounter) -> Sim {
    let mut sim = meet(seed, kind);
    sim.route.leg.biome = Biome::Ruins;
    sim.route.index = 4;
    sim.step();
    sim.take_events();
    sim
}

fn wakes(events: &[Event]) -> bool {
    events.iter().any(|event| matches!(event, Event::HushedWake { .. }))
}

#[test]
fn nobody_gets_up_while_a_card_is_open_but_a_crying_child_wakes_them() {
    let mut sim = (0..200)
        .find_map(|seed| {
            let mut sim = meet_in_the_city(seed, Encounter::IndoorVoices);
            // Stands still already, so that the noise begins to die away at once.
            let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
            sim.noise(FULL);
            assert!(!wakes(&run(&mut sim, 40)), "somebody waits for an answer");
            (answer(&mut sim, 0).ending == Ending::VoicesCried).then_some(sim)
        })
        .expect("the child never cries");
    let up = |sim: &Sim| sim.war.foes.iter().filter(|foe| foe.kind == FoeKind::Hushed).count();
    assert!(up(&sim) >= HUSHED_LEAST as usize, "two houses at once, not {}", up(&sim));
    run(&mut sim, 1);
}

#[test]
fn whoever_fights_past_something_is_told_so() {
    let mut sim = game(4);
    sim.raise(Encounter::Dream, sim.beast.x + 480_000);
    attack(&mut sim);
    let mut events = Vec::new();
    for _ in 0..500 {
        // The fight never ends, and nobody is hurt in it.
        sim.war.raid.get_or_insert_with(Raid::default).age = 0;
        sim.war.foes.clear();
        events.extend(run(&mut sim, 1));
    }
    assert!(events.contains(&Event::EncounterMissed { kind: Encounter::Dream, fought: true }), "{events:?}");
}

#[test]
fn while_a_card_is_open_they_hold_still_and_the_land_says_so() {
    let mut sim = meet_in_the_city(1, Encounter::Stable);
    sim.lands.ruins.stir = FULL * 9 / 10;
    let before = sim.hud().land.unwrap();
    assert_eq!((before.lull, before.ticks, before.trend), (Some(Lull::Answer), None, 0), "no 0:00 that never comes");
    // The beast walks on past it, and is no louder than before.
    let _ = sim.apply(&Command::SetPace { pace: Pace::Fast });
    run(&mut sim, 60);
    assert_eq!(sim.hud().land.unwrap().value, before.value);
    // A loud deed counts, but nobody gets up, and it is not everything yet.
    sim.noise(FULL);
    assert!(!wakes(&run(&mut sim, 5)));
    assert_eq!(sim.hud().land.unwrap().value, 999);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    run(&mut sim, 100);
    assert!(sim.hud().land.unwrap().value < 900, "it may still get quieter");
}

#[test]
fn an_empty_city_has_no_use_for_a_bell() {
    // Nothing it does not do any more stands on the card.
    let mut sim = meet_in_the_city(1, Encounter::BellRope);
    let gifts = |sim: &Sim| sim.hud().encounter.unwrap().choices[0].gifts.len();
    assert_eq!(gifts(&sim), 1);
    sim.empty_city();
    assert_eq!((gifts(&sim), sim.tales.wayside.is_some()), (0, true), "it is seen already, so it stays");
    // What nobody has seen yet does not come.
    let mut sim = meet_in_the_city(1, Encounter::BellRope);
    sim.tales.wayside.as_mut().unwrap().seen = false;
    sim.empty_city();
    assert!(sim.tales.wayside.is_none() && !sim.tales.met.contains(&Encounter::BellRope));
    let leg = sim.route.leg;
    assert!(!sim.may_come(Encounter::BellRope, &leg, sim.route.index, leg.end() - 1));
}

#[test]
fn nothing_asks_for_an_answer_beside_the_last_watchman() {
    let mut near = 0;
    for seed in 0..80 {
        let mut sim = Sim::new(&NewGame { seed: format!("bells {seed}"), beast_name: String::new(), known: vec![] });
        while sim.route.index < LEGS - 1 && sim.outcome.is_none() {
            let city = sim.route.options.iter().position(|leg| leg.biome == Biome::Ruins);
            sim.route.choice = Some(city.unwrap_or_default() as u8);
            (sim.beast.health, sim.beast.stamina, sim.route.frost_x) = (FULL, FULL, sim.beast.x - 9_000_000);
            sim.beast.x += 20_000;
            sim.step();
            let Some(wayside) = sim.tales.wayside else { continue };
            for mark in sim.route.marks.iter().filter(|mark| mark.kind == MarkKind::Bell) {
                assert!((mark.x - wayside.x).abs() >= TALE_FROM_MARK, "seed {seed}: {wayside:?}, {mark:?}");
                near += 1;
            }
        }
    }
    assert!(near > 100, "they never share a leg");
}

#[test]
fn whoever_rings_the_bell_has_the_city_to_themselves() {
    let mut sim = meet_in_the_city(1, Encounter::BellRope);
    let lead = sim.route.lead(sim.beast.x);
    assert_eq!(answer(&mut sim, 0).ending, Ending::BellRung);
    assert!(sim.route.lead(sim.beast.x) > lead);
    sim.noise(FULL);
    assert!(!wakes(&run(&mut sim, 60)));
    let land = sim.hud().land.unwrap();
    assert!(land.over && land.value == 0, "{land:?}");
    // Whoever cuts it down instead is heard.
    let mut sim = meet_in_the_city(1, Encounter::BellRope);
    let before = sim.hud().land.unwrap().value;
    answer(&mut sim, 1);
    assert!(sim.hud().land.unwrap().value > before);
}

#[test]
fn the_names_from_the_other_book_are_carried_on_all_journeys() {
    let mut sim = meet_in_the_city(1, Encounter::BookLikeOurs);
    answer(&mut sim, 0);
    assert_eq!(sim.record.carried, NAMES_CARRIED);
    sim.finish(OutcomeKind::Arrived);
    assert_eq!(sim.outcome().unwrap().record.carried, NAMES_CARRIED);
}

#[test]
fn neither_clan_nor_hounds_are_called_into_a_land_they_do_not_enter() {
    for kind in Encounter::ALL {
        for land in OMENS[kind.index()].lands {
            let spec = land.spec();
            for answer in choices(*kind) {
                let fits = match answer.threat {
                    Threat::Clan(..) => spec.raiders.roam(),
                    Threat::Hounds(_) => spec.hounds,
                    Threat::Nobody | Threat::Band(..) => true,
                };
                assert!(fits, "{kind:?} in {land:?}");
            }
        }
    }
}

#[test]
fn whoever_goes_to_the_one_who_waves_comes_back_full_or_not_at_all() {
    let mut ends = [0; 2];
    for seed in 0..12 {
        let mut sim = meet(seed, Encounter::SomebodyWeKnow);
        let card = sim.hud().encounter.unwrap();
        let (dead, friend) = (card.dead.unwrap(), card.choices[0].life.clone().unwrap());
        assert_eq!(dead.fate, Some(Loss::Starved));
        assert_eq!(friend.id, sim.tales.legacy.graves[0].friend.unwrap());
        sim.apply(&Command::Decide { choice: 0 }).unwrap();
        let events = run(&mut sim, 500);
        let end = events.iter().find_map(|event| match event {
            Event::EncounterEnds { ending, whom, lost, .. } => Some((*ending, whom.clone(), lost.clone())),
            _ => None,
        });
        let (ending, whom, lost) = end.expect("it ends");
        assert_eq!(whom, [dead.name, friend.name.clone()]);
        let stayed = ending == Ending::DuneStayed;
        ends[usize::from(stayed)] += 1;
        assert_eq!(lost, if stayed { vec![friend.name] } else { vec![] });
        let entry = sim.record.book.iter().find(|named| named.id == friend.id).unwrap();
        assert_eq!((entry.fate, sim.person(friend.id).is_none()), (stayed.then_some(Loss::Stayed), stayed));
        // The book and whoever tells of it know to whom.
        assert_eq!(entry.to, stayed.then_some(dead.id));
        let told = events.iter().find_map(|event| match event {
            Event::PersonLost { loss: Loss::Stayed, to, .. } => to.clone(),
            _ => None,
        });
        assert_eq!(told, stayed.then_some(whom[0].clone()));
    }
    assert!(ends[0] > 1 && ends[1] > 1, "{ends:?}");
}

#[test]
fn a_sold_name_is_gone_from_everywhere() {
    // Of one of our dead, if there is one, whether there is a grave or not.
    for graves in [1, 0] {
        let mut sim = game(4);
        let dead = bury_one(&mut sim);
        sim.tales.legacy.graves.truncate(graves);
        sim.raise(Encounter::WaterSeller, sim.beast.x + 300_000);
        sim.step();
        let card = sim.hud().encounter.unwrap();
        assert_eq!(card.choices[0].life.as_ref().map(|person| person.id), Some(dead));
        assert!(card.dead.is_some_and(|named| named.id == dead));
    }
    // Otherwise of one of us.
    let mut sim = meet(4, Encounter::WaterSeller);
    let owner = sim.hud().encounter.unwrap().choices[0].life.clone().unwrap();
    assert!(sim.hud().encounter.unwrap().dead.is_none());
    let number = sim.names.nth(owner.id);
    (sim.town.buildings[1].name, sim.town.owed) = (Some(number), vec![number]);
    answer(&mut sim, 0);
    assert_eq!(sim.resident(owner.id).unwrap().name, "Somebody");
    assert_eq!((sim.town.buildings[1].name, sim.town.owed.len()), (None, 0), "nor does it stand on a house");
    let named = sim.record.book.iter().find(|named| named.id == owner.id).unwrap();
    assert!(named.sold && named.name == "Somebody" && named.fate.is_none());
    // Also when the clan brings them back.
    sim.tales.legacy.captive = Some(owner.id);
    sim.war.foes.push(Foe::new(1, FoeKind::Reaver, 0, sim.beast.x - 400_000, 0));
    sim.war.raid = Some(Raid::default());
    let back = run(&mut sim, 1).into_iter().find_map(|event| match event {
        Event::Aftermath { what: Aftermath::CaptiveReturns, names, .. } => Some(names),
        _ => None,
    });
    assert_eq!(back, Some(vec!["Somebody".to_string()]));
}

#[test]
fn nobody_says_a_sold_name_whatever_they_do_with_the_dead() {
    let mut sim = game(4);
    let (id, name, look) = sim.new_person();
    sim.enroll(Resident::new(id, name, look, 20_000));
    let dead = sim.people.pop().unwrap();
    // Wrapped in a shroud, while the seller opens his book.
    sim.lay_to_rest(&dead, Loss::Starved);
    sim.people[0].bore = Some(name);
    sim.sell_name(Some(id));
    let named = names::person(name);
    let state = serde_json::to_string(&sim).unwrap();
    assert!(!state.contains(&format!("\"{named}\"")), "{named} still stands somewhere");
    assert_eq!(sim.resident(sim.people[0].id).unwrap().bore.as_deref(), Some("Somebody"));
    let mut buried = Vec::new();
    for _ in 0..900 {
        for person in &mut sim.people {
            person.fed = FULL;
        }
        for event in run(&mut sim, 1) {
            if let Event::Buried { name, .. } = event {
                buried.push(name);
            }
        }
    }
    assert_eq!(buried, ["Somebody"]);
    // By the fire they tell of somebody else.
    sim.sky.time = DAY_TICKS - DAY[3] - DAY[2] + 5;
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    let tale = run(&mut sim, 260).into_iter().find_map(|event| match event {
        Event::EveningCircle { tale } => Some(tale),
        _ => None,
    });
    assert_eq!(tale, Some(FireTale::Road));
}

#[test]
fn whoever_stays_behind_has_gone_there_on_foot_and_is_mourned() {
    for seed in 0..40 {
        let mut sim = meet(seed, Encounter::SomebodyWeKnow);
        let friend = sim.hud().encounter.unwrap().choices[0].life.clone().unwrap().id;
        let left = sim.people.iter().find(|person| person.id != friend).unwrap().id;
        sim.people.iter_mut().find(|person| person.id == left).unwrap().friend = Some(friend);
        sim.apply(&Command::Decide { choice: 0 }).unwrap();
        let mut place = Place::Back;
        while sim.tales.wayside.unwrap().state == WaysideState::Busy {
            place = sim.person(friend).unwrap().place;
            sim.step();
        }
        let ended = sim.tales.wayside.unwrap().ending;
        assert_eq!(place, Place::Ground, "nobody vanishes from the back, seed {seed}");
        if ended == Some(Ending::DuneStayed) {
            assert!(sim.war.bodies.is_empty() && sim.guests.is_empty(), "there is nothing to bury");
            assert!(sim.person(left).unwrap().mourns > 0);
            assert_eq!(sim.record.people_lost, 1);
        } else {
            for _ in 0..300 {
                sim.step();
            }
            assert!(sim.person(friend).unwrap().on_back(), "seed {seed}");
        }
    }
}

#[test]
fn the_sled_comes_along_to_the_border_and_there_the_old_one_climbs_up() {
    for pace in [Pace::Steady, Pace::Fast] {
        let mut sim = meet(3, Encounter::WrongDirection);
        let beds = sim.free_beds();
        let end = answer(&mut sim, 1);
        assert_eq!((end.joined.len(), sim.free_beds()), (1, beds - 1), "the bed is taken");
        let (before, name) = (sim.people.len(), end.joined[0].clone());
        let _ = sim.apply(&Command::SetPace { pace });
        sim.route.choice = Some(0);
        let mut x = sim.tales.wayside.unwrap().x;
        while sim.tales.legacy.sled.is_some() {
            (sim.beast.stamina, sim.beast.satiety) = (FULL, FULL);
            sim.step();
            let sled = sim.tales.wayside.unwrap().x;
            assert!(sled >= x && sled - x <= SLED_RUNS && sim.people.len() == before);
            x = sled;
        }
        assert!((x - sim.beast.x - SLED_PLACE).abs() < 5_000, "it is beside us");
        assert!((sim.route.leg.end() - sim.beast.x - SLED_LEAVES).abs() < 5_000, "just before the border");
        // Nobody could keep up with a beast in haste.
        let _ = sim.apply(&Command::SetPace { pace: Pace::Steady });
        run(&mut sim, 400);
        assert!(sim.people.iter().any(|person| person.name() == name), "{name} is with us");
        assert_eq!(sim.tales.wayside.map_or(x, |wayside| wayside.x), x, "the sled stays where it is");
    }
}

#[test]
fn what_the_water_seller_gives_keeps_us_cool_until_the_border() {
    let mut sim = meet(5, Encounter::WaterSeller);
    sim.route.leg.biome = Biome::Desert;
    sim.lands.desert.heat = FULL / 2;
    answer(&mut sim, 0);
    run(&mut sim, 100);
    let land = sim.hud().land.unwrap();
    assert!(land.over && land.value == 0 && land.causes.is_empty(), "{land:?}");
}

#[test]
fn who_lay_under_the_keel_comes_for_us_even_by_day() {
    let mut sim = game_with(Encounter::TheShip, 0, Ending::ShipStirred, |_| true);
    let count = sim.war.foes.iter().filter(|foe| foe.kind == FoeKind::Dry).count();
    assert!(count > 0 && sim.war.raid.is_some());
    // They have drunk already, so they last for a while.
    run(&mut sim, 60);
    assert!(sim.war.foes.iter().any(|foe| foe.kind == FoeKind::Dry && foe.hostile()));
    run(&mut sim, 200);
    assert!(sim.war.foes.is_empty() && sim.war.raid.is_none());
}
