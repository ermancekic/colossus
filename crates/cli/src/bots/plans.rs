//! What a town should be made of. A player with a fixed list of buildings cannot tell whether
//! the list is any good, and whoever changes one entry only learns something about that one
//! list. So here the lists are drawn by lot, and the good ones are bred from each other.

use super::journey::MINUTE;
use super::report::average;
use super::{Group, Story, Style, play, report, share_out};
use crate::player::{CAREFUL, Habits, STYLES, Town};
use crate::random::Random;
use colossus_sim::api::{BuildingKind, Loss};
use std::error::Error;
use std::fmt::Write;

use BuildingKind::*;

/// What is drawn. Tents come first in every plan, decks by themselves once there is no more
/// room, and the altar is another way to play.
const DRAWN: [BuildingKind; 12] =
    [House, Store, Lift, Garden, Kitchen, Lodge, Drum, Lookout, Guardhouse, Nest, Ballista, Kettle];
/// The town begins with one of these already.
const THERE: [BuildingKind; 1] = [Lift];
/// Chance that a drawn building comes a second time, percent.
const TWICE: usize = 30;
/// Loads up to which somebody builds, permille.
const HEAVIEST: (u32, u32) = (620, 980);

/// What to build one after the other, and up to which load.
#[derive(Clone, Debug, PartialEq, Eq)]
struct Plan {
    order: Vec<BuildingKind>,
    heaviest: i32,
}

impl Plan {
    /// Everything that is `drawn`, in any order.
    fn of(drawn: &[BuildingKind], heaviest: i32, random: &mut Random) -> Self {
        let mut order = Vec::new();
        for kind in drawn {
            order.push(*kind);
            if random.chance(TWICE) {
                order.push(*kind);
            }
        }
        for last in (1..order.len()).rev() {
            order.swap(last, random.below(last + 1));
        }
        Plan { order, heaviest }
    }

    fn random(random: &mut Random) -> Self {
        let drawn: Vec<BuildingKind> = DRAWN.into_iter().filter(|_| random.chance(50)).collect();
        let heaviest = random.between(HEAVIEST).cast_signed();
        Self::of(&drawn, heaviest, random)
    }

    fn count(&self, kind: BuildingKind) -> usize {
        self.order.iter().filter(|other| **other == kind).count()
    }

    /// The careful player with this plan.
    fn habits(&self) -> Habits {
        let mut plan = vec![(Tent, 3)];
        for (index, kind) in self.order.iter().enumerate() {
            let before = self.order[..index].iter().filter(|other| *other == kind).count();
            plan.push((*kind, before + 1 + usize::from(THERE.contains(kind))));
        }
        Habits { town: Town { plan: plan.leak(), heaviest: self.heaviest, ..CAREFUL.town }, ..CAREFUL }
    }

    /// A child of two plans with a small mistake in it.
    fn breed(&self, other: &Plan, random: &mut Random) -> Self {
        // The first part of one, then what the other has beyond that.
        let cut = random.below(self.order.len() + 1);
        let mut order = self.order[..cut].to_vec();
        for (index, kind) in other.order.iter().enumerate() {
            let wanted = other.order[..=index].iter().filter(|one| *one == kind).count();
            if order.iter().filter(|one| *one == kind).count() < wanted {
                order.push(*kind);
            }
        }
        for _ in 0..=random.below(3) {
            let spot = random.below(order.len() + 1);
            match random.below(3) {
                0 => order.insert(spot, *random.pick(&DRAWN).unwrap_or(&Garden)),
                1 if spot < order.len() => drop(order.remove(spot)),
                _ if !order.is_empty() => {
                    let kind = order.remove(random.below(order.len()));
                    order.insert(random.below(order.len() + 1), kind);
                }
                _ => {}
            }
        }
        let heaviest = if random.chance(50) { self.heaviest } else { other.heaviest };
        let nudge = random.between((0, 80)).cast_signed() - 40;
        Plan { order, heaviest: (heaviest + nudge).clamp(HEAVIEST.0.cast_signed(), HEAVIEST.1.cast_signed()) }
    }

    fn told(&self) -> String {
        let names: Vec<String> = self.order.iter().map(|kind| format!("{kind:?}")).collect();
        format!("up to {}: {}", self.heaviest, names.join(" "))
    }
}

/// What a building has changed on average, whatever else stood in the town.
pub struct Worth {
    kind: BuildingKind,
    /// How often it has been put up when it was in the plan, of 100.
    built: f64,
    arrive: (f64, f64),
    score: (f64, f64),
    people: (f64, f64),
    /// Points more than without it if it comes among the first in the plan, and among the last.
    early: f64,
    late: f64,
    /// The same for what stands in [`ASIDE`], for whoever wants to know why.
    aside: Vec<f64>,
}

/// How many of them went like this.
fn lost_to(story: &Story, fates: &[Loss]) -> f64 {
    story.deaths.iter().filter(|fate| fates.contains(fate)).count() as f64
}

/// What else a building may have changed.
type Aside = (&'static str, fn(&Story) -> f64);
const ASIDE: [Aside; 15] = [
    ("joined", |story| f64::from(story.joined)),
    ("dead", |story| story.deaths.len() as f64),
    ("slain", |story| lost_to(story, &[Loss::Slain, Loss::Shot, Loss::Pecked, Loss::Crushed])),
    ("stayed", |story| lost_to(story, &[Loss::Stayed, Loss::Torn])),
    ("starved", |story| lost_to(story, &[Loss::Starved])),
    ("left", |story| lost_to(story, &[Loss::GaveUp])),
    ("wood", |story| f64::from(story.gathered[0])),
    ("stone", |story| f64::from(story.gathered[1])),
    ("food", |story| f64::from(story.gathered[2])),
    ("herbs", |story| f64::from(story.gathered[3])),
    ("built", |story| story.built.len() as f64),
    ("health", |story| f64::from(story.health) / 10.0),
    ("frost", |story| f64::from(story.frost)),
    ("load", |story| f64::from(story.load) / 10.0),
    ("minutes", Story::minutes),
];

/// All of them, and how these towns fared.
pub struct Lottery {
    worlds: usize,
    worths: Vec<Worth>,
    arrive: f64,
    score: f64,
    people: f64,
}

/// Every world is played twice: with a town drawn by lot, and with everything that was left
/// out of that one. So each building stands in one of the two, and what makes the world easy
/// or hard falls out of the difference.
pub fn by_lot(worlds: usize) -> Result<Lottery, String> {
    let pairs = share_out(worlds, |world| {
        let mut random = Random::new(super::seed(world as u32) ^ 0x7061_6e73);
        let heaviest = random.between(HEAVIEST).cast_signed();
        let drawn = DRAWN.map(|_| random.chance(50));
        let half = |wanted: bool| -> Vec<BuildingKind> {
            DRAWN.into_iter().zip(drawn).filter(|(_, drawn)| *drawn == wanted).map(|(kind, _)| kind).collect()
        };
        [true, false].map(|wanted| {
            let plan = Plan::of(&half(wanted), heaviest, &mut random);
            let story = super::journey::play(&Style::Planned(plan.habits()), world as u32, false);
            (plan, story)
        })
    })?;
    let worth = |kind: BuildingKind| {
        let change = |value: &dyn Fn(&Story) -> f64| {
            let changes: Vec<f64> = pairs
                .iter()
                .map(|[(plan, one), (_, other)]| {
                    let change = value(one) - value(other);
                    if plan.count(kind) > 0 { change } else { -change }
                })
                .collect();
            average(&changes)
        };
        let planned = pairs.iter().flatten().filter(|(plan, _)| plan.count(kind) > 0);
        let built = planned.map(|(_, story)| f64::from(u8::from(story.first(kind).is_some())));
        // The other town of the same world has none of it.
        let when = |early: bool| {
            let one_way = pairs.iter().map(|[one, other]| (one, other));
            let both = one_way.chain(pairs.iter().map(|[one, other]| (other, one)));
            let gains = both.filter_map(|((plan, with), (_, without))| {
                let place = plan.order.iter().position(|other| *other == kind)?;
                (early == (2 * place < plan.order.len())).then(|| f64::from(with.score - without.score))
            });
            report::mean(gains)
        };
        Worth {
            kind,
            built: 100.0 * report::mean(built),
            arrive: change(&|story| 100.0 * f64::from(u8::from(story.arrived()))),
            score: change(&|story| f64::from(story.score)),
            people: change(&|story| f64::from(story.people)),
            early: when(true),
            late: when(false),
            aside: ASIDE.iter().map(|(_, value)| change(&|story| value(story)).0).collect(),
        }
    };
    let mut worths = Vec::from(DRAWN.map(worth));
    worths.sort_by(|one, other| other.score.0.total_cmp(&one.score.0));
    let mean = |value: &dyn Fn(&Story) -> f64| report::mean(pairs.iter().flatten().map(|(_, story)| value(story)));
    Ok(Lottery {
        worlds,
        worths,
        arrive: 100.0 * mean(&|story| f64::from(u8::from(story.arrived()))),
        score: mean(&|story| f64::from(story.score)),
        people: mean(&|story| f64::from(story.people)),
    })
}

pub fn write_worth(text: &mut String, lottery: &Lottery) -> std::fmt::Result {
    let Lottery { worlds, worths, arrive, score, people } = lottery;
    writeln!(
        text,
        "The careful player with a town drawn by lot, in {worlds} worlds. Each world is played twice, the second time with everything that was left out of the first town. “Put up” says how often it came to that when it was in the plan. The rest is what the building has changed on average, whatever else stood there, with its standard error. On average {arrive:.0} of 100 of these towns arrive, with {people:.1} people and {score:.0} points.\n"
    )?;
    writeln!(text, "| Building | put up | Points | Arrived | People |\n| --- | --- | --- | --- | --- |")?;
    for Worth { kind, built, arrive, score, people, .. } in worths {
        writeln!(
            text,
            "| {} | {:.0}% | {:+.0} ± {:.0} | {:+.1}% ± {:.1} | {:+.2} ± {:.2} |",
            name(*kind),
            built,
            score.0,
            score.1,
            arrive.0,
            arrive.1,
            people.0,
            people.1,
        )?;
    }
    writeln!(text)
}

/// What the game calls it, for the report.
pub fn name(kind: BuildingKind) -> &'static str {
    match kind {
        Hearth => "Hearth",
        Tent => "Tent",
        House => "House",
        Store => "Storehouse",
        Lift => "Rope Lift",
        Garden => "Moss Garden",
        Kitchen => "Cookhouse",
        Lodge => "Keepers’ Lodge",
        Drum => "Drum Tower",
        Lookout => "Lookout",
        Deck => "High Deck",
        Altar => "Blood Altar",
        Guardhouse => "Guardhouse",
        Nest => "Archers’ Nest",
        Ballista => "Ballista",
        Kettle => "Pitch Kettle",
    }
}

/// Who has put up what, and when.
pub fn census(text: &mut String, groups: &[Group]) -> std::fmt::Result {
    writeln!(
        text,
        "How many of 100 games had it at some time, and in brackets the minute of the first one in the median.\n"
    )?;
    let kinds = &BuildingKind::ALL[2..];
    let heads: Vec<&str> = kinds.iter().map(|kind| name(*kind)).collect();
    writeln!(text, "| Style | {} |", heads.join(" | "))?;
    writeln!(text, "| --- |{}", " --- |".repeat(kinds.len()))?;
    for group in groups {
        let cells: Vec<String> = kinds
            .iter()
            .map(|kind| {
                let mut firsts: Vec<u32> = group.stories.iter().filter_map(|story| story.first(*kind)).collect();
                firsts.sort_unstable();
                match firsts.get(firsts.len() / 2) {
                    Some(tick) => {
                        format!("{} ({})", report::percent(firsts.len(), group.stories.len()), tick.div_ceil(MINUTE))
                    }
                    None => "–".into(),
                }
            })
            .collect();
        writeln!(text, "| {} | {} |", group.style.name(), cells.join(" | "))?;
    }
    writeln!(text)
}

/// The census of all styles and then the towns drawn by lot.
pub fn plans(worlds: usize) -> Result<(), Box<dyn Error>> {
    let mut text = String::new();
    census(&mut text, &play(&STYLES.map(Style::Planned), worlds.div_ceil(10), false)?)?;
    let lottery = by_lot(worlds)?;
    write_worth(&mut text, &lottery)?;
    print!("{text}");
    let heads: String = ASIDE.iter().map(|(name, _)| format!("{name:>8}")).collect();
    println!("{:<15}   early    late{heads}", "");
    for Worth { kind, early, late, aside, .. } in &lottery.worths {
        let cells: String = aside.iter().map(|value| format!("{value:+8.1}")).collect();
        println!("{:<15}{early:+8.0}{late:+8.0}{cells}", name(*kind));
    }
    Ok(())
}

/// A plan and all it has been through.
struct Breed {
    plan: Plan,
    scores: Vec<f64>,
    arrived: usize,
}

/// So many plans live at a time, and so many of them have children.
const POOL: usize = 40;
const PARENTS: usize = 12;
/// Worlds every plan is played in per generation.
const TRIALS: usize = 10;

/// Lets plans breed for some generations. Whoever has lived longer has been through more
/// worlds, so luck does not carry anybody far. Tells what the best ones have in common.
pub fn evolve(generations: usize, seed: u64) -> Result<(), Box<dyn Error>> {
    let mut random = Random::new(seed);
    let new = |plan| Breed { plan, scores: Vec::new(), arrived: 0 };
    let mut pool: Vec<Breed> = (0..POOL).map(|_| new(Plan::random(&mut random))).collect();
    for generation in 0..generations {
        let first = generation * TRIALS;
        let habits: Vec<Style> = pool.iter().map(|breed| Style::Planned(breed.plan.habits())).collect();
        let stories = share_out(pool.len() * TRIALS, |job| {
            let world = (first + job % TRIALS) as u32;
            super::journey::play(&habits[job / TRIALS], world, false)
        })?;
        for (breed, stories) in pool.iter_mut().zip(stories.chunks(TRIALS)) {
            breed.scores.extend(stories.iter().map(|story| f64::from(story.score)));
            breed.arrived += stories.iter().filter(|story| story.arrived()).count();
        }
        // Whoever has seen little counts for less than what they have shown.
        let careful = |breed: &Breed| {
            let (mean, error) = average(&breed.scores);
            mean - error
        };
        pool.sort_by(|one, other| careful(other).total_cmp(&careful(one)));
        if let Some(best) = pool.first() {
            println!("generation {generation:2}  {:5.0} points  {}", careful(best), best.plan.told());
        }
        if generation + 1 == generations {
            break;
        }
        pool.truncate(PARENTS);
        while pool.len() < POOL {
            let (one, other) = (random.below(PARENTS), random.below(PARENTS));
            let child = pool[one].plan.breed(&pool[other].plan, &mut random);
            if pool.iter().all(|breed| breed.plan != child) {
                pool.push(new(child));
            }
        }
    }
    let best = &pool[..PARENTS];
    println!("\nthe best {PARENTS}, and in how many of them each building is planned");
    for breed in best {
        let (score, error) = average(&breed.scores);
        println!(
            "{score:5.0} ± {error:3.0} points  {:3}% of {:3} arrive  {}",
            report::percent(breed.arrived, breed.scores.len()),
            breed.scores.len(),
            breed.plan.told()
        );
    }
    for kind in DRAWN {
        let with = best.iter().filter(|breed| breed.plan.count(kind) > 0).count();
        println!("{:<15} {with:2} of {PARENTS}", name(kind));
    }
    Ok(())
}
