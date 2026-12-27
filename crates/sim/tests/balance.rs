//! Whole journeys with simple players. Prints a table with `--nocapture`.

mod pilot;

use colossus_sim::api::*;
use colossus_sim::frame::Head;
use pilot::{Pilot, new_game};

struct Report {
    kind: OutcomeKind,
    minutes: f32,
    hud: Hud,
    /// Packs that came, and how often they bit somebody.
    packs: u32,
    bites: u32,
    /// Seconds the wyrm needed to be beaten, `None` if it was not.
    wyrm: Option<u32>,
    /// People alive when the fifth leg began.
    halfway: u32,
}

fn journey(seed: u32, mut pilot: Option<Pilot>) -> Report {
    let mut sim = new_game(seed);
    let (mut packs, mut bites) = (0, 0);
    let (mut risen, mut wyrm, mut halfway) = (0, None, 0);
    // Minute the altar was finished, and those the beast could not walk.
    let (mut altar, mut stood) = (0.0, 0);
    while sim.outcome().is_none() && sim.tick() < 60 * 600 {
        if let Some(pilot) = &mut pilot {
            pilot.play(&mut sim);
        }
        sim.step();
        if altar == 0.0 && sim.hud().deeds.altar {
            altar = sim.tick() as f32 / 600.0;
        }
        stood += u32::from(sim.frame()[Head::Speed as usize] == 0);
        for event in sim.take_events() {
            packs += u32::from(matches!(event, Event::HoundsComing { .. }));
            bites += u32::from(matches!(event, Event::Bitten { .. }));
            match event {
                Event::RaidBegins { foes, .. } if foes[0].kind == FoeKind::Wyrm => risen = sim.tick(),
                Event::FoesSlain { kind: FoeKind::Wyrm, .. } => wyrm = Some((sim.tick() - risen) / 10),
                Event::LegBegins { leg: 4, .. } => halfway = sim.hud().people.count,
                _ => {}
            }
        }
    }
    let hud = sim.hud();
    let end = hud.outcome.clone().expect("a journey ends within an hour");
    let minutes = end.ticks as f32 / 600.0;
    let record = &end.record;
    let lost: Vec<String> = record.book.iter().filter_map(|n| Some(format!("{:?}/{}", n.fate?, n.leg + 1))).collect();
    println!(
        "{seed:3} {:?} {minutes:5.1} min  people {:2} of {:2}  health {:4}  mood {:4}  frost {:5}  load {:4}  score {:4}  leaves {}  raids {}  slain {:2}  buried {:2}  buildings lost {}  shakes {}  packs {packs}  bites {bites}  altar {altar:4.1}  stood {:4.1}  deeds {}/{}/{}/{}  red {}  lost: {}",
        end.kind,
        end.people,
        record.book.len(),
        hud.beast.health,
        hud.beast.mood,
        hud.frost.distance,
        hud.load.weight * 1_000 / hud.load.comfort,
        end.score,
        end.leaves,
        record.raids,
        record.foes_slain,
        record.buried,
        record.buildings_lost,
        record.shakes,
        stood as f32 / 600.0,
        record.bled,
        record.goaded,
        record.offered,
        record.devoured,
        record.reddest,
        lost.join(" "),
    );
    Report { kind: end.kind, minutes, hud, packs, bites, wyrm, halfway }
}

/// Many journeys side by side, in the order of their worlds.
fn journeys(worlds: u32, pilot: fn() -> Pilot) -> Vec<Report> {
    let hands = std::thread::available_parallelism().map_or(1, |hands| hands.get()) as u32;
    let some =
        move |hand: u32| (hand..worlds).step_by(hands as usize).map(move |seed| (seed, journey(seed, Some(pilot()))));
    let mut reports: Vec<(u32, Report)> = std::thread::scope(|scope| {
        let hands: Vec<_> = (0..hands).map(|hand| scope.spawn(move || Vec::from_iter(some(hand)))).collect();
        hands.into_iter().flat_map(|hand| hand.join().expect("a journey that ends well")).collect()
    });
    reports.sort_by_key(|(seed, _)| *seed);
    reports.into_iter().map(|(_, report)| report).collect()
}

#[test]
fn sensible_play_reaches_the_valley() {
    // Sixty would be too few: every change of a rule deals the cards anew.
    let reports = journeys(180, Pilot::sensible);
    let arrived: Vec<&Report> = reports.iter().filter(|report| report.kind == OutcomeKind::Arrived).collect();
    // This pilot arrives in about 74 of 100 worlds.
    assert!((110..=155).contains(&arrived.len()), "{} of 180 arrived", arrived.len());
    let good = arrived.iter().filter(|r| (20.0..=35.0).contains(&r.minutes) && r.hud.beast.health >= 600).count();
    assert!(good * 10 >= arrived.len() * 8, "only {good} good arrivals");
    let towns = arrived.iter().filter(|r| (9..=25).contains(&r.hud.people.count)).count();
    assert!(towns * 10 >= arrived.len() * 8, "only {towns} towns of the right size");
    // Hounds are an event, not a plague, and who minds them loses hardly anybody to them.
    let packs: u32 = reports.iter().map(|report| report.packs).sum();
    assert!((36..=540).contains(&packs), "{packs} packs in 180 journeys");
    let bites: u32 = reports.iter().map(|report| report.bites).sum();
    assert!(bites <= 180, "{bites} bites in 180 journeys");
    // Four to nine fights each, the wyrm among them, and about two to eight people
    // die, which hurts. Who is quiet in the Fallen City has neither there.
    let record = |report: &&Report| report.hud.outcome.clone().unwrap().record;
    let raids: u32 = arrived.iter().map(|report| record(report).raids).sum();
    let per_journey = raids as f32 / arrived.len() as f32;
    assert!((4.0..=9.0).contains(&per_journey), "{per_journey} attacks per journey");
    let lost: u32 = arrived.iter().map(|report| record(report).people_lost).sum();
    let per_journey = lost as f32 / arrived.len() as f32;
    assert!((1.25..=8.0).contains(&per_journey), "{per_journey} dead per journey");
    let wyrms: Vec<u32> = reports.iter().filter_map(|report| report.wyrm).collect();
    let average = wyrms.iter().sum::<u32>() / wyrms.len().max(1) as u32;
    assert!(wyrms.len() >= 108 && (35..=75).contains(&average), "{wyrms:?}");
}

#[test]
fn a_town_without_guards_is_battered_but_survives_the_early_attacks() {
    // Twenty would be too few: every change of a rule deals the cards anew.
    let halfway: Vec<u32> = journeys(100, Pilot::unguarded).iter().map(|report| report.halfway).collect();
    let lives = halfway.iter().filter(|people| **people >= 5).count();
    // About 87 of 100 still have five people by then.
    assert!(lives >= 78, "{lives} of 100: {halfway:?}");
}

#[test]
fn who_never_lets_the_beast_strike_pays_for_it() {
    let reports = (0..20).map(|seed| journey(seed, Some(Pilot::meek())));
    let arrived = reports.filter(|report| report.kind == OutcomeKind::Arrived).count();
    assert!(arrived <= 8, "{arrived} of 20 arrived without guards and blows");
}

/// The Red Way is a real alternative: faster, with fewer people and a battered
/// beast. Whoever stops at nothing ruins everything.
#[test]
fn the_red_way_is_faster_and_costs_lives() {
    let kind = |report: &&Report| report.kind.arrived();
    let mean = |reports: &[Report], value: fn(&Report) -> f32| {
        let arrived: Vec<f32> = reports.iter().filter(kind).map(value).collect();
        arrived.iter().sum::<f32>() / arrived.len() as f32
    };
    let warm: Vec<Report> = (0..20).map(|seed| journey(seed, Some(Pilot::sensible()))).collect();
    let red: Vec<Report> = (0..20).map(|seed| journey(seed, Some(Pilot::red()))).collect();
    let greedy: Vec<Report> = (0..20).map(|seed| journey(seed, Some(Pilot::greedy()))).collect();
    let summary = |name: &str, reports: &[Report]| {
        println!(
            "{name}: {} of 20 arrived, {:.1} min, {:.1} people, health {:.0}",
            reports.iter().filter(kind).count(),
            mean(reports, |r| r.minutes),
            mean(reports, |r| r.hud.people.count as f32),
            mean(reports, |r| r.hud.beast.health as f32),
        );
    };
    summary("warm", &warm);
    summary("red", &red);
    summary("greedy", &greedy);
    let arrived = |reports: &[Report]| reports.iter().filter(kind).count();
    // Neither a trap nor a safe bet. The goal is 50 to 80 of 100, which the bots
    // measure; one in five times 20 journeys show more than 17 at 80 of 100.
    assert!((8..=18).contains(&arrived(&red)), "{} of 20 arrived on the Red Way", arrived(&red));
    let quicker = mean(&red, |r| r.minutes) / mean(&warm, |r| r.minutes);
    // Red legs are faster, but it takes half the journey to get them.
    assert!((0.75..0.98).contains(&quicker), "takes {quicker} of the time");
    let lonelier = mean(&red, |r| r.hud.people.count as f32) / mean(&warm, |r| r.hud.people.count as f32);
    assert!((0.30..0.80).contains(&lonelier), "arrives with {lonelier} of the people");
    assert!(mean(&red, |r| r.hud.beast.health as f32) < 850.0);
    let colossus = red.iter().filter(|r| r.kind == OutcomeKind::ArrivedRed).count();
    // This pilot often has no altar before the middle of the journey.
    assert!(colossus >= 5, "only {colossus} of them as the Red Colossus");
    assert!(arrived(&greedy) <= 6, "greed has its price");
}

#[test]
fn careless_play_loses_or_arrives_battered() {
    for seed in 0..20 {
        let report = journey(seed, Some(Pilot::careless()));
        let battered = report.hud.beast.health < 500 || report.hud.people.count < 8;
        assert!(report.kind != OutcomeKind::Arrived || battered, "seed {seed} got away with it");
    }
}

#[test]
fn doing_nothing_loses() {
    for seed in 0..20 {
        let report = journey(seed, None);
        assert!(report.kind != OutcomeKind::Arrived, "seed {seed}");
        assert!((4.0..=18.0).contains(&report.minutes), "seed {seed} ended after {} minutes", report.minutes);
    }
}
