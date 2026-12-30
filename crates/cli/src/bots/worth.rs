//! What single parts of the game are worth to somebody who plays well. For
//! tuning: a building nobody would miss, or an answer everybody gives, is wrong.

use super::seen::Seen;
use super::{Group, Style, crossings, forks, lands, play, report};
use crate::player::{self, CAREFUL, Habits, RED, STYLES, Town, WARLIKE, travellers};
use colossus_sim::api::{BuildingKind, Encounter, Loss};
use std::error::Error;

fn told(name: &str, group: &Group) {
    let mean = |value: fn(&super::Story) -> f64| report::mean(group.stories.iter().map(value));
    println!(
        "{name:<24} {:3} %  score {:5.0}  people {:4.1}  dead {:4.1}  health {:4.0}  shakes {:3.1} + {:3.1}  temper {:3.0} > {:3.0}  town {:4.1} - {:3.1} + {:3.1}  load {:4.0}  fights {:4.1}  min {:4.1}  dull {:3.1} {:3.1}  again {:2.0} %",
        group.arrivals(),
        mean(|story| f64::from(story.score)),
        mean(|story| f64::from(story.people)),
        mean(|story| story.deaths.len() as f64),
        mean(|story| f64::from(story.health)),
        mean(|story| f64::from(story.shakes)),
        mean(|story| f64::from(story.near)),
        mean(|story| f64::from(story.temper)),
        mean(|story| f64::from(story.lowest)),
        mean(|story| f64::from(story.buildings)),
        mean(|story| f64::from(story.buildings_lost)),
        mean(|story| story.improved.len() as f64),
        mean(|story| f64::from(story.load)),
        mean(|story| f64::from(story.fights())),
        mean(super::Story::minutes),
        mean(|story| f64::from(story.dull)),
        mean(|story| f64::from(story.idle)),
        100.0 * mean(|story| f64::from(u8::from(story.second.as_ref().is_some_and(|second| second.arrived())))),
    );
}

/// How everybody fares, for a quick look after a number has changed.
pub fn styles(games: usize) -> Result<(), Box<dyn Error>> {
    for group in play(&STYLES.map(Style::Planned), games, false)? {
        told(group.style.name(), &group);
    }
    Ok(())
}

/// The careful player without one kind of building, and with one more of it
/// right from the start. Then the same who improves nothing, one kind of it only,
/// or everything else.
/// `only`: a single kind, and whether it is the early start or the greater number that counts.
pub fn buildings(games: usize, only: Option<&str>) -> Result<(), Box<dyn Error>> {
    let mut styles = vec![("as usual".to_string(), CAREFUL)];
    for kind in &BuildingKind::ALL[1..] {
        if matches!(kind, BuildingKind::Deck | BuildingKind::Altar | BuildingKind::Tent) {
            continue;
        }
        let plan =
            |plan: Vec<(BuildingKind, usize)>| Habits { town: Town { plan: plan.leak(), ..CAREFUL.town }, ..CAREFUL };
        let usual = CAREFUL.town.plan;
        styles.push((format!("no {kind:?}"), plan(usual.iter().copied().filter(|(k, _)| k != kind).collect())));
        let first = usual.iter().filter(|(k, _)| k == kind).map(|(_, count)| *count).min().unwrap_or(1);
        let more = || usual.iter().map(|(k, count)| (*k, count + usize::from(k == kind)));
        styles.push((format!("{kind:?} first, one more"), plan([(*kind, first)].into_iter().chain(more()).collect())));
        if only.is_some() {
            let begins = [(*kind, first)].into_iter().chain(usual.iter().copied());
            styles.push((format!("{kind:?} first"), plan(begins.collect())));
            styles.push((format!("one more {kind:?}"), plan(more().collect())));
        }
    }
    let better =
        |improves: Vec<BuildingKind>| Habits { town: Town { improves: improves.leak(), ..CAREFUL.town }, ..CAREFUL };
    let usual = CAREFUL.town.improves;
    styles.push(("nothing better".to_string(), better(Vec::new())));
    for kind in usual {
        styles.push((format!("only {kind:?} better"), better(vec![*kind])));
        styles.push((format!("no {kind:?} better"), better(usual.iter().copied().filter(|k| k != kind).collect())));
    }
    if let Some(only) = only {
        styles.retain(|(name, _)| name == "as usual" || name.contains(only));
    }
    let players: Vec<Style> = styles.iter().map(|(_, habits)| Style::Planned(*habits)).collect();
    for ((name, _), group) in styles.iter().zip(play(&players, games, false)?) {
        told(name, &group);
    }
    Ok(())
}

/// Whether a land is always the best one or a trap, and whether it is played
/// differently. Forks are dear, so there are fewer worlds for them.
pub fn lands(games: usize) -> Result<(), Box<dyn Error>> {
    // The newcomer rolls a die, so strong and weak towns get into every land.
    let mut players = vec![Style::Planned(CAREFUL), Style::Planned(STYLES[1])];
    players.extend(travellers().into_iter().map(Style::Planned));
    let groups = play(&players, games, false)?;
    let (compared, travellers) = groups.split_at(2);
    let mut text = String::new();
    lands::always(&mut text, &compared[0], travellers)?;
    text += &in_every_manner(games / 2)?;
    lands::balance(&mut text, compared)?;
    lands::fingerprints(&mut text, compared)?;
    lands::duels(&mut text, &forks::play(CAREFUL, games / 3)?, true)?;
    print!("{text}");
    Ok(())
}

/// Whether every way to meet the fever has its place, and whether it is worse to do
/// nothing. Only journeys on which it came aboard count.
pub fn nursing(games: usize) -> Result<(), Box<dyn Error>> {
    let to_it = |loss: Loss| matches!(loss, Loss::Fever | Loss::WentAlone | Loss::Nursed | Loss::CameInSpring);
    let players = player::nurses();
    let groups = play(&players.map(Style::Planned), games, false)?;
    println!("{:<28} ill  arrived  people  lost to it  dead  score", "");
    for (habits, group) in players.iter().zip(&groups) {
        let ill: Vec<&super::Story> = group.stories.iter().filter(|story| story.ill > 0).collect();
        let mean = |value: &dyn Fn(&super::Story) -> f64| {
            ill.iter().map(|story| value(story)).sum::<f64>() / ill.len().max(1) as f64
        };
        println!(
            "{:<28} {:>3}  {:>6.1}  {:>6.1}  {:>10.2}  {:>4.1}  {:>5.0}",
            habits.name,
            ill.len(),
            100.0 * mean(&|story| f64::from(u8::from(story.arrived()))),
            mean(&|story| f64::from(story.people)),
            mean(&|story| story.deaths.iter().filter(|loss| to_it(**loss)).count() as f64),
            mean(&|story| story.deaths.len() as f64),
            mean(&|story| f64::from(story.score)),
        );
    }
    Ok(())
}

/// Whether the Fallen City and the Dune Sea can be crossed in more than one way.
pub fn manners(games: usize) -> Result<(), Box<dyn Error>> {
    print!("{}", in_every_manner(games)?);
    Ok(())
}

/// The same towns at the same border, in haste, from shade to shade and at night.
pub fn dunes(games: usize) -> Result<(), Box<dyn Error>> {
    trial(&crossings::DUNES, games)
}

/// The same towns at the same border, with clean roofs, as happy as they can hold, and
/// without a thought.
pub fn woods(games: usize) -> Result<(), Box<dyn Error>> {
    trial(&crossings::WOODS, games)
}

/// The same towns at the same border, light enough for every deep, waiting for the ebb,
/// without a thought, and whatever seems best.
pub fn tides(games: usize) -> Result<(), Box<dyn Error>> {
    trial(&crossings::TIDES, games)
}

fn trial(trial: &crossings::Trial, games: usize) -> Result<(), Box<dyn Error>> {
    let towns = [CAREFUL, WARLIKE, player::UNARMED];
    let mut text = String::new();
    crossings::write(&mut text, trial, &towns, &crossings::play(trial, &towns, games)?)?;
    print!("{text}");
    Ok(())
}

fn in_every_manner(games: usize) -> Result<String, Box<dyn Error>> {
    let mut text = String::new();
    lands::manners(&mut text, &play(&player::manners().map(Style::Planned), games, false)?)?;
    lands::crossings(&mut text, &play(&player::crossings().map(Style::Planned), games, false)?)?;
    Ok(text)
}

/// How often each answer is given by those who read the card.
pub fn answers(games: usize) -> Result<(), Box<dyn Error>> {
    let players = [CAREFUL, WARLIKE, RED, STYLES[1], STYLES[2]].map(Style::Planned);
    let groups = play(&players, games, false)?;
    let sums: Vec<Seen> = groups
        .iter()
        .map(|group| {
            let mut sum = Seen::default();
            group.stories.iter().for_each(|story| sum.add(&story.seen));
            sum
        })
        .collect();
    println!("{:<16} {}", "", groups.iter().map(|group| format!("{:<18}", group.style.name())).collect::<String>());
    for kind in Encounter::ALL {
        let of = |sum: &Seen| {
            let number = |choice: u8| sum.answers.get(&(*kind, choice)).copied().unwrap_or(0);
            let all: u32 = (0..4).map(number).sum();
            let answers = sum.offered.iter().filter(|(k, _)| k == kind).count() as u8;
            (0..answers).map(|choice| format!("{} ", number(choice) * 100 / all.max(1))).collect::<String>()
        };
        println!(
            "{:<16} {}",
            format!("{kind:?}"),
            sums.iter().map(|sum| format!("{:<18}", of(sum))).collect::<String>()
        );
    }
    Ok(())
}
