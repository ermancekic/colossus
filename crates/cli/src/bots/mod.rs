//! Plays many games at once and writes down how they went.

mod crossings;
mod forks;
mod journey;
mod lands;
pub mod parting;
pub mod plans;
mod report;
pub mod seen;
mod sound;
mod stretch;
mod watch;
pub mod worth;

use crate::fickle::Fickle;
use crate::player::{CAREFUL, DECISIONS, Habits, Player, STYLES, crossings, manners, travellers};
use colossus_sim::Sim;
use colossus_sim::api::Command;
use journey::Story;
pub use journey::{begin, seed};
use std::error::Error;
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::{fs, thread};

/// Leaves room for everything else on a laptop.
const THREADS: usize = 5;

/// Who plays. There are a few dozen of them, so it does not matter how large they are.
#[derive(Clone, Copy)]
#[allow(clippy::large_enum_variant)]
pub enum Style {
    Planned(Habits),
    /// Clicks anything.
    Random,
    Idle,
}

impl Style {
    pub fn name(&self) -> &'static str {
        match self {
            Style::Planned(habits) => habits.name,
            Style::Random => "aimless",
            Style::Idle => "does nothing",
        }
    }
}

pub enum Hands {
    Player(Box<Player>),
    Fickle(Fickle),
    None,
}

impl Hands {
    fn new(style: &Style, seed: u64) -> Self {
        match style {
            Style::Planned(habits) => Hands::Player(Box::new(Player::new(*habits, seed))),
            Style::Random => Hands::Fickle(Fickle::new(seed)),
            Style::Idle => Hands::None,
        }
    }

    pub fn commands(&mut self, sim: &Sim) -> Vec<Command> {
        match self {
            Hands::Player(player) => player.commands(sim),
            Hands::Fickle(player) => Vec::from_iter(player.command(sim)),
            Hands::None => Vec::new(),
        }
    }
}

/// All games of one style.
pub struct Group {
    pub style: Style,
    pub stories: Vec<Story>,
}

/// Does so many jobs on several threads. The results come in the order of the jobs.
fn share_out<T: Send>(jobs: usize, job: impl Fn(usize) -> T + Sync) -> Result<Vec<T>, String> {
    let next = AtomicUsize::new(0);
    let done = Mutex::new(Vec::new());
    let work = || {
        loop {
            let number = next.fetch_add(1, Ordering::Relaxed);
            if number >= jobs {
                return;
            }
            let result = job(number);
            if let Ok(mut done) = done.lock() {
                done.push((number, result));
            }
        }
    };
    let threads = thread::available_parallelism().map_or(1, usize::from).min(THREADS);
    let whole = thread::scope(|scope| {
        let threads: Vec<_> = (0..threads).map(|_| scope.spawn(work)).collect();
        threads.into_iter().all(|thread| thread.join().is_ok())
    });
    let mut done = done.into_inner().map_err(|_| "a game has crashed")?;
    if !whole {
        return Err("a game has crashed, see above".into());
    }
    done.sort_by_key(|(number, _)| *number);
    Ok(done.into_iter().map(|(_, result)| result).collect())
}

/// Plays the same worlds with every style.
fn play(styles: &[Style], games: usize, second: bool) -> Result<Vec<Group>, String> {
    let story = |job: usize| journey::play(&styles[job % styles.len()], (job / styles.len()) as u32, second);
    let mut groups: Vec<Group> = styles.iter().map(|style| Group { style: *style, stories: Vec::new() }).collect();
    for (job, story) in share_out(styles.len() * games, story)?.into_iter().enumerate() {
        groups[job % styles.len()].stories.push(story);
    }
    Ok(groups)
}

/// `games` games shared among all styles, a tenth of that for each of the single
/// decisions and the ways to travel, all ways at the forks of some more, and towns drawn by lot.
/// Writes the report to a file or prints it.
pub fn report(games: usize, file: Option<&str>) -> Result<(), Box<dyn Error>> {
    let mut styles: Vec<Style> = STYLES.map(Style::Planned).to_vec();
    styles.extend([Style::Random, Style::Idle]);
    let groups = play(&styles, games.div_ceil(styles.len()), true)?;
    let mut decisions = vec![Style::Planned(CAREFUL)];
    decisions.extend(DECISIONS.map(Style::Planned));
    let single = decisions.len();
    decisions.extend(travellers().into_iter().map(Style::Planned));
    let mut decisions = play(&decisions, games.div_ceil(10), false)?;
    let travellers = decisions.split_off(single);
    let manners = play(&manners().map(Style::Planned), games.div_ceil(10), false)?;
    let forks = forks::play(CAREFUL, games.div_ceil(20))?;
    let crossings = play(&crossings().map(Style::Planned), games.div_ceil(10), false)?;
    let lottery = plans::by_lot(games.div_ceil(5) * 2)?;
    let played = report::Played { styles: groups, decisions, travellers, manners, crossings, forks, lottery };
    let text = report::write(games, &played);
    match file {
        Some(file) => fs::write(file, text)?,
        None => print!("{text}"),
    }
    Ok(())
}

fn style(name: &str) -> Result<Style, String> {
    let manners = manners().into_iter().chain(crossings());
    let all = STYLES.into_iter().chain(DECISIONS).chain(travellers()).chain(manners).map(Style::Planned);
    let found = all.chain([Style::Random, Style::Idle]).find(|style| style.name() == name);
    found.ok_or_else(|| format!("nobody plays “{name}”"))
}

/// One line per game of one style, for looking closer.
pub fn list(name: &str, games: usize) -> Result<(), Box<dyn Error>> {
    for group in play(&[style(name)?], games, true)? {
        for (world, story) in group.stories.iter().enumerate() {
            println!("{world:4}  {}", story.line());
        }
    }
    Ok(())
}

/// The diary of one game.
pub fn watch(name: &str, world: u32) -> Result<(), Box<dyn Error>> {
    watch::game(&style(name)?, world);
    Ok(())
}

/// One of these games as it stands after so many ticks.
pub fn stop(name: &str, world: u32, tick: u32) -> Result<Sim, String> {
    let mut sim = journey::begin(world);
    let mut hands = Hands::new(&style(name)?, journey::seed(world));
    while sim.tick() < tick && sim.outcome().is_none() {
        for command in hands.commands(&sim) {
            // What is refused changes nothing.
            let _ = sim.apply(&command);
        }
        sim.step();
    }
    Ok(sim)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::player::{NEGLECTFUL, RED, WARLIKE};

    /// A small copy of the report: nobody crashes, nothing breaks, and playing
    /// well pays. The exact shares are in `docs/bot-bericht.md`.
    #[test]
    fn good_play_pays_and_bad_play_does_not() -> Result<(), String> {
        let players = [CAREFUL, WARLIKE, NEGLECTFUL].map(Style::Planned);
        let styles = [players[0], players[1], players[2], Style::Random, Style::Idle];
        let groups = play(&styles, 30, false)?;
        let [careful, warlike, neglectful, random, idle] = [0, 1, 2, 3, 4].map(|style| groups[style].arrivals());
        assert!(careful >= 70 && warlike >= 50, "{careful} and {warlike} of 100 arrive");
        assert!(neglectful + 25 <= careful, "{neglectful} of 100 arrive without care for the beast");
        assert!(random <= 10 && idle == 0, "{random} and {idle} of 100 arrive by luck");
        // The Red Way takes the journey: stained early, crimson in the middle, the
        // Red Colossus near the end.
        // About 88 of 100 get through. In only thirty worlds luck alone makes 97 of that.
        let red = play(&[Style::Planned(RED)], 100, false)?;
        assert!((40..=95).contains(&red[0].arrivals()), "{} of 100 arrive on the Red Way", red[0].arrivals());
        for (stage, legs) in [(0, 1..=2), (1, 2..=4), (2, 4..=6)] {
            let mut reached: Vec<u32> = red[0].stories.iter().filter_map(|story| story.stages[stage]).collect();
            reached.sort_unstable();
            // About one in four is at the gate before the last one.
            assert!(reached.len() >= 57, "only {} of 100 get to stage {}", reached.len(), stage + 1);
            assert!(legs.contains(&reached[reached.len() / 2]), "stage {} on legs {reached:?}", stage + 1);
        }
        let first = |story: &Story| story.early == 0;
        assert!(groups.iter().flat_map(|group| &group.stories).all(first), "somebody dies in the first minutes");
        Ok(())
    }
}
