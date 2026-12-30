//! The report in `docs/bot-bericht.md`. Written by the program alone, so that
//! anybody can repeat it.

use super::forks::Fork;
use super::journey::{Blow, MINUTE, Story};
use super::plans::{self, Lottery};
use super::seen::Seen;
use super::{Group, lands};
use crate::player::RED;
use colossus_sim::TICKS_PER_SECOND;
use colossus_sim::api::{Loss, OutcomeKind};
use std::fmt::Write;

/// Minutes per bar of the histogram, and bars. The last one takes all the rest.
const BAR: u32 = 3;
const BARS: usize = 15;
/// A defeat after this minute, seen from the last days of the journey.
const LATE: u32 = 12 * MINUTE;

pub fn percent(part: usize, whole: usize) -> usize {
    (part * 100 + whole / 2) / whole.max(1)
}

/// The value below which `share` percent of all lie.
fn quantile(mut values: Vec<f64>, share: usize) -> f64 {
    values.sort_by(f64::total_cmp);
    values.get((values.len().saturating_sub(1)) * share / 100).copied().unwrap_or(0.0)
}

pub fn mean(values: impl Iterator<Item = f64>) -> f64 {
    let (count, sum) = values.fold((0, 0.0), |(count, sum), value| (count + 1, sum + value));
    if count == 0 { 0.0 } else { sum / f64::from(count) }
}

/// Mean and its standard error.
pub fn average(values: &[f64]) -> (f64, f64) {
    let middle = mean(values.iter().copied());
    let spread = mean(values.iter().map(|value| (value - middle).powi(2)));
    (middle, (spread / values.len().max(1) as f64).sqrt())
}

/// With one decimal.
pub fn number(value: f64) -> String {
    format!("{value:.1}")
}

fn cause(loss: Loss) -> &'static str {
    match loss {
        Loss::Shaken => "shaken off",
        Loss::LeftBehind => "left behind",
        Loss::Starved => "starved",
        Loss::Frozen => "frozen",
        Loss::GaveUp => "walked away",
        Loss::Fell => "fell",
        Loss::Offered => "given to the altar",
        Loss::Devoured => "devoured",
        Loss::Torn => "hounds",
        Loss::Slain => "slain",
        Loss::Shot => "shot",
        Loss::Crushed => "boulders",
        Loss::Burnt => "burnt",
        Loss::Pecked => "crows",
        Loss::Swallowed => "the Wyrm",
        Loss::Given => "handed over",
        Loss::Turned => "betrayed",
        Loss::Fever => "fever",
        Loss::WentAlone => "went alone",
        Loss::Nursed => "stayed in the lazar house",
        Loss::CameInSpring => "came in spring",
        Loss::Stayed => "stayed behind",
        Loss::Drowned => "drowned",
        Loss::Taken => "herons",
    }
}

impl Group {
    fn size(&self) -> usize {
        self.stories.len()
    }

    fn ended(&self, kind: OutcomeKind) -> usize {
        self.stories.iter().filter(|story| story.end == Some(kind)).count()
    }

    fn arrived(&self) -> Vec<&Story> {
        self.stories.iter().filter(|story| story.arrived()).collect()
    }

    /// Of 100 games.
    pub fn arrivals(&self) -> usize {
        percent(self.arrived().len(), self.size())
    }

    fn middle(&self, value: impl Fn(&Story) -> f64) -> f64 {
        quantile(self.stories.iter().map(value).collect(), 50)
    }
}

/// All games of a report.
pub struct Played {
    /// The careful player and the newcomer first.
    pub styles: Vec<Group>,
    /// The careful player as usual, then with one habit changed.
    pub decisions: Vec<Group>,
    /// The careful player with one rule for all forks, in the worlds of the decisions.
    pub travellers: Vec<Group>,
    /// Quietly and loudly through the Fallen City.
    pub manners: Vec<Group>,
    /// In haste, from shade to shade and at night through the Dune Sea.
    pub crossings: Vec<Group>,
    pub forks: Vec<Fork>,
    /// Towns drawn by lot.
    pub lottery: Lottery,
}

pub fn write(games: usize, played: &Played) -> String {
    let mut text = String::new();
    // Writing to a string cannot fail.
    let _ = fill(&mut text, games, played);
    text
}

fn fill(text: &mut String, games: usize, played: &Played) -> std::fmt::Result {
    let Played { styles, decisions, travellers, manners, crossings, forks, lottery } = played;
    writeln!(text, "# Bot report\n")?;
    writeln!(
        text,
        "Written by `cargo run --profile bots -p colossus-cli -- bots --games {games} --out docs/bot-bericht.md`. Do not change it by hand. Every style of play gets the same worlds. The players see only what the interface shows, look at it every one to seven seconds, miss some of it, and need a moment for every click (`crates/cli/src/player`).\n"
    )?;
    says(text, styles, decisions)?;
    overview(text, styles)?;
    histogram(text, styles)?;
    losses(text, styles)?;
    single(text, decisions)?;
    writeln!(text, "## What is built\n")?;
    plans::census(text, styles)?;
    plans::write_worth(text, lottery)?;
    writeln!(text, "## Lands\n")?;
    lands::always(text, &decisions[0], travellers)?;
    lands::manners(text, manners)?;
    lands::crossings(text, crossings)?;
    lands::balance(text, &styles[..2])?;
    lands::fingerprints(text, &styles[..2])?;
    lands::duels(text, forks, false)?;
    tension(text, styles)?;
    second(text, styles)?;
    coverage(text, played)
}

/// What the numbers say, in a few sentences.
fn says(text: &mut String, styles: &[Group], decisions: &[Group]) -> std::fmt::Result {
    let mut ranks: Vec<&Group> = styles.iter().collect();
    ranks.sort_by_key(|group| std::cmp::Reverse(group.arrivals()));
    let list: Vec<String> = ranks.iter().map(|group| format!("{} {}", group.style.name(), group.arrivals())).collect();
    writeln!(text, "## What the numbers say\n")?;
    writeln!(text, "Of 100 games, so many arrive: {}.", list.join(", "))?;
    let dead = |group: &Group| mean(group.stories.iter().map(|story| story.deaths.len() as f64));
    let habits = decisions.iter().skip(1);
    let (mildest, worst) = (habits.clone().max_by_key(|g| g.arrivals()), habits.min_by_key(|g| g.arrivals()));
    if let (Some(careful), Some(mildest), Some(worst)) = (decisions.first(), mildest, worst) {
        writeln!(
            text,
            "A single bad habit takes the careful player from {} down to {} at worst (“{}”). The game forgives “{}” most easily: {} arrive, with {} dead instead of {}.",
            careful.arrivals(),
            worst.arrivals(),
            worst.style.name(),
            mildest.style.name(),
            mildest.arrivals(),
            number(dead(mildest)),
            number(dead(careful)),
        )?;
    }
    let lost: Vec<&Story> = styles.iter().take(2).flat_map(|group| &group.stories).filter(|s| !s.arrived()).collect();
    let late = lost.iter().filter(|story| story.ticks > LATE).count();
    let chain = quantile(lost.iter().map(|story| story.setbacks.len() as f64).collect(), 50);
    writeln!(
        text,
        "When the careful player or the newcomer loses, {}% of the time it is after minute 12, and after {} setbacks in the median, not because of a single blow.\n",
        percent(late, lost.len()),
        chain,
    )
}

fn overview(text: &mut String, styles: &[Group]) -> std::fmt::Result {
    writeln!(text, "## Styles of play\n")?;
    writeln!(
        text,
        "Shares in percent, everything else medians. “People”, “Dead” and “Health” (of the beast) are for the games that arrived, in brackets for all of them. “Near” counts how often its anger stood above 70% and passed again.\n"
    )?;
    writeln!(
        text,
        "| Style | Games | Arrived | red | Beast dead | abandoned | Minutes | People | Dead | Health | Buildings | Improved | Fights | Shakes + near |"
    )?;
    writeln!(text, "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |")?;
    for group in styles {
        let part = |kind| percent(group.ended(kind), group.size());
        let arrived = group.arrived();
        let middle = |value: fn(&Story) -> f64| quantile(arrived.iter().map(|story| value(story)).collect(), 50);
        let both = |value: fn(&Story) -> f64| match arrived.len() {
            0 => format!("– ({:.0})", group.middle(value)),
            _ => format!("{:.0} ({:.0})", middle(value), group.middle(value)),
        };
        writeln!(
            text,
            "| {} | {} | {} | {} | {} | {} | {} | {} | {} | {} | {} | {} | {} | {} + {} |",
            group.style.name(),
            group.size(),
            group.arrivals(),
            part(OutcomeKind::ArrivedRed),
            part(OutcomeKind::BeastDied),
            part(OutcomeKind::Abandoned),
            number(group.middle(Story::minutes)),
            both(|story| f64::from(story.people)),
            both(|story| story.deaths.len() as f64),
            match arrived.len() {
                0 => "–".into(),
                _ => format!("{:.0}%", middle(|story| f64::from(story.health) / 10.0)),
            },
            group.middle(|story| f64::from(story.buildings)),
            number(mean(group.stories.iter().map(|story| story.improved.len() as f64))),
            group.middle(|story| f64::from(story.fights())),
            number(mean(group.stories.iter().map(|story| f64::from(story.shakes)))),
            number(mean(group.stories.iter().map(|story| f64::from(story.near)))),
        )?;
    }
    writeln!(text)
}

/// Heights of the bars relative to the highest one.
fn bars(stories: &[&Story]) -> String {
    let mut counts = [0; BARS];
    for story in stories {
        counts[((story.ticks / (BAR * MINUTE)) as usize).min(BARS - 1)] += 1;
    }
    let highest = counts.iter().copied().max().unwrap_or(0).max(1);
    let bar = |count: usize| match count {
        0 => " · ".to_string(),
        _ => " ▁▂▃▄▅▆▇█".chars().nth((count * 8).div_ceil(highest)).map_or(String::new(), |bar| format!(" {bar} ")),
    };
    counts.into_iter().map(bar).collect::<String>().trim_end().to_string()
}

fn histogram(text: &mut String, styles: &[Group]) -> std::fmt::Result {
    writeln!(text, "## When games end\n")?;
    writeln!(text, "{BAR} minutes per bar, the upper line arrivals, the lower line defeats.\n\n```")?;
    let scale: String = (0..BARS as u32).map(|bar| format!("{:>2} ", bar * BAR)).collect();
    writeln!(text, "{:<15}{}", "Minute", scale.trim_end())?;
    for group in styles {
        let (won, lost): (Vec<&Story>, Vec<&Story>) = group.stories.iter().partition(|story| story.arrived());
        writeln!(text, "{:<15}{}", group.style.name(), bars(&won))?;
        writeln!(text, "{:<15}{}", "", bars(&lost))?;
    }
    writeln!(text, "```\n")
}

fn losses(text: &mut String, styles: &[Group]) -> std::fmt::Result {
    writeln!(text, "## What people die of\n")?;
    writeln!(text, "Losses per game and their most frequent causes.\n")?;
    writeln!(text, "| Style | per game | Causes |\n| --- | --- | --- |")?;
    for group in styles {
        let deaths: Vec<Loss> = group.stories.iter().flat_map(|story| story.deaths.clone()).collect();
        let mut causes: Vec<(usize, Loss)> =
            Loss::ALL.iter().map(|loss| (deaths.iter().filter(|death| *death == loss).count(), *loss)).collect();
        causes.sort_by_key(|(count, _)| std::cmp::Reverse(*count));
        let causes: Vec<String> = causes
            .iter()
            .take(5)
            .filter(|(count, _)| *count > 0)
            .map(|(count, loss)| format!("{} {}%", cause(*loss), percent(*count, deaths.len())))
            .collect();
        writeln!(
            text,
            "| {} | {} | {} |",
            group.style.name(),
            number(deaths.len() as f64 / group.size() as f64),
            causes.join(", ")
        )?;
    }
    writeln!(text)
}

fn single(text: &mut String, decisions: &[Group]) -> std::fmt::Result {
    writeln!(text, "## Single decisions\n")?;
    writeln!(text, "The careful player with exactly one habit changed, in the same {} worlds.\n", decisions[0].size())?;
    writeln!(text, "| This player … | Arrived | Minutes | People | Dead | Health | Shakes |")?;
    writeln!(text, "| --- | --- | --- | --- | --- | --- | --- |")?;
    for (index, group) in decisions.iter().enumerate() {
        writeln!(
            text,
            "| {} | {}% | {} | {} | {} | {:.0}% | {} |",
            if index == 0 { "changes nothing" } else { group.style.name() },
            group.arrivals(),
            number(group.middle(Story::minutes)),
            number(mean(group.stories.iter().map(|story| f64::from(story.people)))),
            number(mean(group.stories.iter().map(|story| story.deaths.len() as f64))),
            mean(group.stories.iter().map(|story| f64::from(story.health) / 10.0)),
            number(mean(group.stories.iter().map(|story| f64::from(story.shakes)))),
        )?;
    }
    writeln!(text)
}

fn tension(text: &mut String, styles: &[Group]) -> std::fmt::Result {
    let all: Vec<&Story> = styles.iter().flat_map(|group| &group.stories).collect();
    let planned: Vec<&Story> = styles.iter().take(2).flat_map(|group| &group.stories).collect();
    let minutes: f64 = planned.iter().map(|story| story.minutes()).sum();
    let dull: u32 = planned.iter().map(|story| story.dull).sum();
    let longest: Vec<f64> =
        planned.iter().map(|story| f64::from(story.longest_dull) / f64::from(TICKS_PER_SECOND)).collect();
    let early = all.iter().filter(|story| story.early > 0).count();
    writeln!(text, "## Tension\n")?;
    writeln!(
        text,
        "- **Idle time** of the careful player and the newcomer: {} times in ten minutes nothing happens for longer than 40 seconds that one would have to decide or look at. The longest gap of a game lasts {:.0} seconds in the median. Sites, which come every 15 seconds, are not counted.",
        number(f64::from(dull) * 10.0 / minutes.max(1.0)),
        quantile(longest, 50),
    )?;
    writeln!(
        text,
        "- **The first three minutes:** In {} of {} games somebody is lost there, not counting lives given at the Blood Altar.",
        early,
        all.len()
    )?;
    let blows = |index: usize| {
        all.iter().fold(Blow::default(), |sum, story| Blow {
            struck: sum.struck + story.blows[index].struck,
            hit: sum.hit + story.blows[index].hit,
        })
    };
    let names = ["Stomp", "Horn Toss", "Roar", "Shake them off"];
    let told: Vec<String> = (0..4)
        .map(|index| {
            let blow = blows(index);
            let per_game = f64::from(blow.struck) / all.len().max(1) as f64;
            format!(
                "{} {} per game ({}% hit)",
                names[index],
                number(per_game),
                percent(blow.hit as usize, blow.struck as usize)
            )
        })
        .collect();
    writeln!(text, "- **Blows of the beast:** {}.", told.join(", "))?;
    let pitch = |value: fn(&Story) -> u32| all.iter().map(|story| value(story)).sum::<u32>();
    let (needed, poured) = (pitch(|story| story.pitch.needed), pitch(|story| story.pitch.poured));
    writeln!(
        text,
        "- **The pitch kettle:** In {} attacks somebody climbs up while a manned kettle stands there. In {}% of them it is poured, and it hits {} climbers on average.",
        needed,
        percent(poured as usize, needed as usize),
        number(f64::from(pitch(|story| story.pitch.burnt)) / f64::from(poured.max(1))),
    )?;
    let fires = styles.iter().filter(|group| group.stories.iter().any(|story| story.fires > 0)).map(|group| {
        let mean = mean(group.stories.iter().map(|story| f64::from(story.fires)));
        format!("{} {}", group.style.name(), number(mean))
    });
    writeln!(text, "- **The burning road**, fires per game: {}.", Vec::from_iter(fires).join(", "))?;
    if let Some(red) = styles.iter().find(|group| group.style.name() == RED.name) {
        let stage = |index: usize| {
            let legs: Vec<f64> =
                red.stories.iter().filter_map(|story| story.stages[index]).map(|leg| f64::from(leg + 1)).collect();
            let reached = legs.len();
            format!("{} ({reached} of {})", quantile(legs, 50), red.size())
        };
        writeln!(
            text,
            "- **The Red Way:** In the median the beast is Stained on stretch {}, Crimson on stretch {}, and the Red Colossus on stretch {}.",
            stage(0),
            stage(1),
            stage(2),
        )?;
    }
    let met = all.iter().filter(|story| story.wyrm).count();
    let arrived: Vec<_> = all.iter().filter(|story| story.arrived()).collect();
    let seen = arrived.iter().filter(|story| story.wyrm).count();
    writeln!(
        text,
        "- **The Wyrm** comes in {met} of {} games, and on {} of 100 journeys that reach the valley.\n",
        all.len(),
        100 * seen / arrived.len().max(1),
    )
}

fn second(text: &mut String, styles: &[Group]) -> std::fmt::Result {
    writeln!(text, "## The second journey\n")?;
    let told: Vec<String> = styles
        .iter()
        .filter_map(|group| {
            let tries: Vec<&Story> = group.stories.iter().filter_map(|story| story.second.as_deref()).collect();
            let won = tries.iter().filter(|story| story.arrived()).count();
            (tries.len() >= 5).then(|| format!("{} {} of {}", group.style.name(), won, tries.len()))
        })
        .collect();
    writeln!(text, "Whoever has arrived travels on with the same town. So many make it again: {}.\n", told.join(", "))
}

fn coverage(text: &mut String, played: &Played) -> std::fmt::Result {
    let mut seen = Seen::default();
    let groups = played.styles.iter().chain(&played.decisions).chain(&played.travellers);
    for story in groups.flat_map(|group| &group.stories) {
        seen.add(&story.seen);
        if let Some(second) = &story.second {
            seen.add(&second.seen);
        }
    }
    writeln!(text, "## What came up\n")?;
    let parts: Vec<String> = seen
        .missing()
        .into_iter()
        .map(|(name, all, missing)| match missing.len() {
            0 => format!("all {all} {name}"),
            count => format!("{} of {all} {name} (never: {})", all - count, missing.join(", ")),
        })
        .collect();
    writeln!(text, "{}.", parts.join(", "))
}
