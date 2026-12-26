//! What it is worth to improve one building at one moment. The game parts there:
//! in one half it is done, in the other nothing is, and the same player plays both
//! to the end. By chance alone they go far apart, so only the average counts.

use super::forks::State;
use super::{Group, Story, Style, journey, play, report, share_out};
use crate::player::{CAREFUL, Habits, Player, STYLES, Town, WARLIKE, carried};
use colossus_sim::Sim;
use colossus_sim::api::{BuildingInfo, BuildingKind, Command, NextBed};
use std::cmp::Reverse;
use std::error::Error;

/// Ticks of the first moment, and between two of them.
const FIRST: u32 = 4_000;
const EVERY: u32 = 2_500;
/// How often each half is played, with different luck.
const TRIES: u64 = 2;

/// In what state the town is.
const PLIGHTS: [State; 11] = [
    ("no room", "room for tents", |hud| hud.people.next_bed != NextBed::Tent),
    ("no free bed", "free beds", |hud| hud.people.beds <= hud.people.count),
    ("heavy", "light", |hud| hud.load.weight * 100 > hud.load.comfort * 88),
    ("frost near", "frost far", |hud| hud.frost.lead < 900),
    ("late", "early", |hud| hud.route.leg >= 4),
    ("little wood", "much wood", |hud| hud.stores.amounts[0] < 40),
    ("little food", "enough food", |hud| hud.stores.amounts[2] < 5 * hud.people.count.cast_signed()),
    ("angry", "calm", |hud| hud.beast.mood < 500),
    ("high town", "low town", |hud| hud.load.sway > 250),
    ("few people", "many people", |hud| hud.people.count < 12),
    ("idle hands", "all busy", |hud| hud.people.idle >= 2),
];

/// How a game ended.
#[derive(Clone, Copy)]
struct End {
    score: f64,
    people: f64,
    arrived: f64,
}

/// What one improvement has changed.
struct Parting {
    kind: BuildingKind,
    plight: [bool; PLIGHTS.len()],
    gain: End,
}

impl End {
    /// Plays on from here with the same luck as the other half.
    fn of(sim: &Sim, player: &Player, luck: u64) -> Self {
        let sim = journey::play_on(sim, player, luck);
        let end = sim.outcome();
        End {
            score: end.map_or(0.0, |end| f64::from(end.score)),
            people: f64::from(sim.hud().people.count),
            arrived: f64::from(u8::from(end.is_some_and(|end| end.kind.arrived()))),
        }
    }
}

/// Improves nothing.
fn plain(habits: Habits) -> Habits {
    Habits { town: Town { improves: &[], ..habits.town }, ..habits }
}

/// All the partings of one world.
fn part(habits: Habits, world: u32) -> Vec<Parting> {
    let mut sim = journey::begin(world);
    let mut player = Player::new(plain(habits), journey::seed(world));
    let mut partings = Vec::new();
    while sim.outcome().is_none() && sim.tick() < journey::GIVE_UP {
        if sim.tick() >= FIRST && (sim.tick() - FIRST).is_multiple_of(EVERY) {
            partings.extend(part_here(&sim, &player));
        }
        for command in player.commands(&sim) {
            let _ = sim.apply(&command);
        }
        sim.step();
        sim.take_events();
    }
    partings
}

fn part_here(sim: &Sim, player: &Player) -> Vec<Parting> {
    let better = |id: &u32| {
        let mut sim = sim.clone();
        let kind = sim.building(*id)?.kind;
        sim.apply(&Command::Improve { building: *id }).ok().map(|()| (kind, sim))
    };
    // One of each kind is enough: of the decks the one that carries most.
    let town: Vec<BuildingInfo> = sim.building_ids().filter_map(|id| sim.building(id)).collect();
    let loads: Vec<usize> = town.iter().map(|building| carried(&town, building)).collect();
    let mut order: Vec<usize> = (0..town.len()).collect();
    order.sort_by_key(|index| (town[*index].kind, Reverse(loads[*index])));
    order.dedup_by_key(|index| town[*index].kind);
    let halves: Vec<(BuildingKind, Sim)> = order.iter().filter_map(|index| better(&town[*index].id)).collect();
    let hud = sim.hud();
    let plight = PLIGHTS.map(|(_, _, is)| is(&hud));
    let mut partings = Vec::new();
    for luck in (1..=TRIES).filter(|_| !halves.is_empty()) {
        let usual = End::of(sim, player, luck);
        for (kind, better) in &halves {
            let end = End::of(better, player, luck);
            let gain = End {
                score: end.score - usual.score,
                people: end.people - usual.people,
                arrived: end.arrived - usual.arrived,
            };
            partings.push(Parting { kind: *kind, plight, gain });
        }
    }
    partings
}

/// Mean and its standard error.
fn average(values: &[f64]) -> (f64, f64) {
    let mean = report::mean(values.iter().copied());
    let spread = report::mean(values.iter().map(|value| (value - mean).powi(2)));
    (mean, (spread / values.len().max(1) as f64).sqrt())
}

/// What one improvement brings on average, to players of several kinds and in
/// towns of every kind.
pub fn partings(games: usize) -> Result<(), Box<dyn Error>> {
    for habits in [CAREFUL, STYLES[1], STYLES[2], WARLIKE] {
        println!("{}", habits.name);
        let partings: Vec<Parting> =
            share_out(games, |world| part(habits, world as u32))?.into_iter().flatten().collect();
        for spec in Sim::catalog().improved {
            told(spec.kind, &partings.iter().filter(|parting| parting.kind == spec.kind).collect::<Vec<_>>());
        }
    }
    Ok(())
}

/// How often who improves what, and how the same players fare without.
pub fn improvements(games: usize) -> Result<(), Box<dyn Error>> {
    let players: Vec<Style> = STYLES.iter().flat_map(|habits| [*habits, plain(*habits)]).map(Style::Planned).collect();
    let groups = play(&players, games, false)?;
    for pair in groups.chunks(2) {
        let mean = |group: &Group, value: fn(&Story) -> f64| report::mean(group.stories.iter().map(value));
        let versus = |value: fn(&Story) -> f64| format!("{:6.1} {:6.1}", mean(&pair[0], value), mean(&pair[1], value));
        let often = |kind: BuildingKind| {
            let all: usize =
                pair[0].stories.iter().map(|story| story.improved.iter().filter(|one| **one == kind).count()).sum();
            format!("{kind:?} {:4.2}", all as f64 / pair[0].stories.len() as f64)
        };
        let kinds: Vec<String> = Sim::catalog().improved.iter().map(|spec| often(spec.kind)).collect();
        println!(
            "{:<14} {}  arrive {:3} {:3} %  score {}  people {}  dead {}  load {}",
            pair[0].style.name(),
            kinds.join("  "),
            pair[0].arrivals(),
            pair[1].arrivals(),
            versus(|story| f64::from(story.score)),
            versus(|story| f64::from(story.people)),
            versus(|story| story.deaths.len() as f64),
            versus(|story| f64::from(story.load)),
        );
    }
    Ok(())
}

fn told(kind: BuildingKind, partings: &[&Parting]) {
    let of = |some: &[&Parting], value: fn(&End) -> f64| {
        let (mean, error) = average(&some.iter().map(|one| value(&one.gain)).collect::<Vec<f64>>());
        format!("{mean:+6.1} ± {error:4.1}")
    };
    println!(
        "  {:<8} {:5}  score {}  people {}  arrive {} %",
        format!("{kind:?}"),
        partings.len(),
        of(partings, |end| end.score),
        of(partings, |end| end.people),
        of(partings, |end| end.arrived * 100.0),
    );
    for (index, (name, other, _)) in PLIGHTS.iter().enumerate() {
        let (some, rest): (Vec<&Parting>, Vec<&Parting>) = partings.iter().partition(|parting| parting.plight[index]);
        let score = |some: &[&Parting]| format!("{} {:5}", of(some, |end| end.score), some.len());
        println!("    {name:<12} {}    {other:<12} {}", score(&some), score(&rest));
    }
}
