//! One game from the start to its end, and what is worth telling about it.

use super::seen::Seen;
use super::stretch::{Stretch, Walk};
use super::{Hands, Style, sound};
use crate::player::Player;
use colossus_sim::api::{BeastMotion, BuildingKind, Command, Event, FoeKind, Goods, Loss, NewGame, OutcomeKind};
use colossus_sim::{Sim, TICKS_PER_SECOND};
use std::panic::{AssertUnwindSafe, catch_unwind, resume_unwind};

pub const MINUTE: u32 = 60 * TICKS_PER_SECOND;
/// Ticks after which a journey counts as unfinished.
pub const GIVE_UP: u32 = 60 * MINUTE;
/// Ticks between two checks of the state.
const CHECKED: u32 = 50;
/// Longest time without anything to decide or to watch.
const DULL: u32 = 40 * TICKS_PER_SECOND;
/// Anger at which a shake is close, permille.
const FURIOUS: i32 = 700;
/// So long everything should be safe.
const EARLY: u32 = 3 * MINUTE;

/// How each blow of the beast went: how often it was struck, and how often it hit.
#[derive(Clone, Copy, Default)]
pub struct Blow {
    pub struck: u32,
    pub hit: u32,
}

/// Attacks in which somebody climbed up while a kettle was manned, in how many
/// of them it poured, and how many it burnt.
#[derive(Clone, Copy, Default)]
pub struct Pitch {
    pub needed: u32,
    pub poured: u32,
    pub burnt: u32,
    climbers: bool,
    pours: bool,
}

#[derive(Clone)]
pub struct Story {
    /// `None` if nothing was decided after an hour.
    pub end: Option<OutcomeKind>,
    /// Length of this journey.
    pub ticks: u32,
    pub leg: u32,
    pub people: u32,
    pub score: i32,
    pub health: i32,
    pub mood: i32,
    pub frost: i32,
    pub deaths: Vec<Loss>,
    /// So many have had the Gray Fever.
    pub ill: u32,
    pub joined: u32,
    pub raids: u32,
    pub packs: u32,
    pub wyrm: bool,
    pub shakes: u32,
    /// Times it was about to: more than 70 % angry, and calmed down again.
    pub near: u32,
    /// Mood of the beast on average and at its worst, permille.
    pub temper: i32,
    pub lowest: i32,
    pub buildings: u32,
    /// What was put up and at which tick, in order.
    pub built: Vec<(BuildingKind, u32)>,
    /// What was improved, in order.
    pub improved: Vec<BuildingKind>,
    /// Load at the end, permille of what the beast carries gladly.
    pub load: i32,
    pub buildings_lost: u32,
    /// Ticks at which something went wrong.
    pub setbacks: Vec<u32>,
    /// Losses in the first three minutes that nobody has chosen.
    pub early: u32,
    /// Stretches of time in which nothing happened, and the longest. `idle`
    /// counts a new site in sight as something to decide.
    pub dull: u32,
    pub longest_dull: u32,
    pub idle: u32,
    /// Stomp, toss, roar, shaking off.
    pub blows: [Blow; 4],
    pub pitch: Pitch,
    /// How often the road was burnt.
    pub fires: u32,
    pub reddest: i32,
    /// Leg on which each stage of red was reached, counting from 0.
    pub stages: [Option<u32>; 3],
    /// Blood let, goaded, offered, devoured.
    pub deeds: [u32; 4],
    pub gathered: Goods,
    /// The legs in their order.
    pub stretches: Vec<Stretch>,
    pub seen: Seen,
    /// The journey after this one.
    pub second: Option<Box<Story>>,
}

impl Story {
    pub fn arrived(&self) -> bool {
        self.end.is_some_and(OutcomeKind::arrived)
    }

    pub fn fights(&self) -> u32 {
        self.raids + self.packs
    }

    /// The tick at which the first building of this kind was finished.
    pub fn first(&self, kind: BuildingKind) -> Option<u32> {
        self.built.iter().find(|(built, _)| *built == kind).map(|(_, tick)| *tick)
    }

    pub fn minutes(&self) -> f64 {
        f64::from(self.ticks) / f64::from(MINUTE)
    }

    pub fn line(&self) -> String {
        let mut line = format!(
            "{:<10} {:4.1} min  leg {}  people {:2}  joined {:2}  dead {:2}  health {:4}  mood {:4}  frost {:5}  raids {}  packs {}  fires {}  shakes {}+{}  town {:2}-{} +{}  dull {} ({:.0} s)  red {:3} {:?}  gathered {:?}  score {:4}  {:?}",
            self.end.map_or("open".into(), |end| format!("{end:?}")),
            self.minutes(),
            self.leg + 1,
            self.people,
            self.joined,
            self.deaths.len(),
            self.health,
            self.mood,
            self.frost,
            self.raids,
            self.packs,
            self.fires,
            self.shakes,
            self.near,
            self.buildings,
            self.buildings_lost,
            self.improved.len(),
            self.dull,
            f64::from(self.longest_dull) / f64::from(TICKS_PER_SECOND),
            self.reddest,
            self.deeds,
            self.gathered,
            self.score,
            self.deaths,
        );
        if let Some(second) = &self.second {
            line += &format!("\n      {}", second.line());
        }
        line
    }
}

/// Something a player would look at or think about. Sites for the gatherers,
/// which come every quarter of a minute, are not counted.
pub fn matters(event: &Event) -> bool {
    !matches!(
        event,
        Event::PaceChanged { .. }
            | Event::Fed { .. }
            | Event::Petted
            | Event::Healed
            | Event::Delivered { .. }
            | Event::StoresFull
            | Event::SiteEmpty { .. }
            | Event::BuildingPlaced { .. }
            | Event::BuildingRepaired { .. }
            | Event::Horn
            | Event::ArmsTaken { .. }
            | Event::Stomped { .. }
            | Event::Tossed { .. }
            | Event::Roared { .. }
            | Event::Tended { .. }
            | Event::RoadLit { .. }
            | Event::FrostShies { .. }
            | Event::EncounterMissed { .. }
            | Event::LandLeft { .. }
            | Event::DayTurns { .. }
            | Event::WeatherBegins { .. }
            | Event::WeatherEnds { .. }
            | Event::LightReached { .. }
    )
}

fn hurts(event: &Event) -> bool {
    match event {
        Event::PersonLost { .. } | Event::BuildingLost { .. } | Event::FrostHere | Event::ShakeBegins => true,
        Event::BeastDecides { motion } => matches!(motion, BeastMotion::Grazing | BeastMotion::Exhausted),
        _ => false,
    }
}

/// What the player of a world draws its luck from.
pub fn seed(world: u32) -> u64 {
    u64::from(world) * 7_919 + 1
}

pub fn begin(world: u32) -> Sim {
    Sim::new(&NewGame { seed: format!("bot-{world}"), beast_name: "Shaggs".into(), known: vec![] })
}

/// Goes on from here to the end, with other luck of the player.
pub fn play_on(sim: &Sim, player: &Player, luck: u64) -> Sim {
    let (mut sim, mut player) = (sim.clone(), player.clone());
    player.reseed(luck);
    while sim.outcome().is_none() && sim.tick() < GIVE_UP {
        for command in player.commands(&sim) {
            // What is refused changes nothing.
            let _ = sim.apply(&command);
        }
        sim.step();
        sim.take_events();
    }
    sim
}

/// The same world number gives the same world to every style.
pub fn play(style: &Style, world: u32, second: bool) -> Story {
    let game = || {
        let mut sim = begin(world);
        let mut hands = Hands::new(style, seed(world));
        let mut story = travel(&mut sim, &mut hands);
        if second && story.arrived() && sim.apply(&Command::TravelOn).is_ok() {
            story.seen.command(&Command::TravelOn);
            story.second = Some(Box::new(travel(&mut sim, &mut hands)));
        }
        story
    };
    catch_unwind(AssertUnwindSafe(game)).unwrap_or_else(|panic| {
        eprintln!("“{}” has crashed world {world}", style.name());
        resume_unwind(panic)
    })
}

/// One journey, until it is over.
fn travel(sim: &mut Sim, hands: &mut Hands) -> Story {
    let start = sim.tick();
    let before = sim.record().clone();
    let mut seen = Seen::default();
    let mut blows = [Blow::default(); 4];
    let mut pitch = Pitch::default();
    let mut fires = 0;
    let (mut built, mut improved) = (Vec::new(), Vec::new());
    let mut stages = [None; 3];
    let (mut packs, mut wyrm, mut early, mut ill) = (0, false, 0, 0);
    let mut setbacks = Vec::new();
    let mut tempers = Vec::new();
    let (mut fury, mut near) = (0, 0);
    let (mut quiet, mut dull, mut longest_dull) = (0, 0, 0);
    let (mut still, mut idle, mut newest) = (0, 0, 0);
    let mut watch = sound::Watch::default();
    let mut walk = Walk::begin(sim);
    let mut stretches = Vec::new();
    while sim.outcome().is_none() && sim.tick() < start + GIVE_UP {
        for command in hands.commands(sim) {
            if sim.apply(&command).is_ok() {
                seen.command(&command);
                walk.command(&command);
                if command == Command::ShakeOff {
                    let war = sim.hud().war;
                    blows[3].count(war.aboard + war.climbing);
                }
            }
        }
        sim.step();
        let age = sim.tick() - start;
        quiet += 1;
        still += 1;
        let events = sim.take_events();
        watch.look(sim, &events);
        for event in events {
            seen.event(&event);
            walk.event(&event);
            if matters(&event) {
                dull += u32::from(quiet > DULL);
                longest_dull = longest_dull.max(quiet);
                quiet = 0;
                idle += u32::from(still > DULL);
                still = 0;
            }
            if hurts(&event) {
                setbacks.push(age);
            }
            match event {
                Event::HoundsComing { .. } => packs += 1,
                Event::RaidBegins { foes, .. } => wyrm |= foes.iter().any(|party| party.kind == FoeKind::Wyrm),
                Event::LegBegins { .. } => {
                    let next = Walk::begin(sim);
                    stretches.push(std::mem::replace(&mut walk, next).end(sim));
                }
                Event::ShakeBegins => fury = 0,
                Event::PersonLost { loss, .. } => early += u32::from(age < EARLY && loss != Loss::Offered),
                Event::Stomped { crushed, .. } => blows[0].count(crushed),
                Event::Tossed { hits, .. } => blows[1].count(hits),
                Event::Roared { scared } => blows[2].count(scared),
                Event::RedRises { stage } => {
                    stages[usize::from(stage) - 1].get_or_insert(sim.hud().route.leg % 8);
                }
                Event::PitchPoured { at, .. } => {
                    pitch.pours = true;
                    pitch.burnt += at.len() as u32;
                }
                Event::RaidEnds { .. } => pitch.settle(),
                Event::RoadLit { .. } => fires += 1,
                Event::BuildingDone { kind, .. } => built.push((kind, age)),
                Event::BuildingImproved { kind, .. } => improved.push(kind),
                Event::FellIll { .. } => ill += 1,
                Event::EncounterOpens { .. } => {
                    if let Some(card) = &sim.hud().encounter {
                        seen.card(card);
                    }
                }
                _ => {}
            }
        }
        if age.is_multiple_of(CHECKED) {
            let hud = sim.hud();
            sound::check(sim, &hud);
            pitch.climbers |= hud.war.climbing > 0 && kettle_is_manned(sim);
            tempers.push(hud.beast.mood);
            walk.moods(&hud);
            fury = fury.max(hud.beast.anger);
            if hud.beast.anger < 300 && hud.beast.motion != BeastMotion::Shaking {
                near += u32::from(fury >= FURIOUS);
                fury = 0;
            }
            let site = hud.route.sites.iter().map(|site| site.id).max().unwrap_or(0);
            if site > newest {
                newest = site;
                idle += u32::from(still > DULL);
                still = 0;
            }
        }
    }
    stretches.push(walk.end(sim));
    let hud = sim.hud();
    sound::check(sim, &hud);
    let record = sim.record();
    let newly = |now: u32, then: u32| now - then;
    let gone = |names: &[colossus_sim::api::Named]| names.iter().filter_map(|name| name.fate).collect::<Vec<Loss>>();
    // Whoever was lost on an earlier journey does not count again.
    let old: Vec<u32> = before.book.iter().filter(|name| name.fate.is_some()).map(|name| name.id).collect();
    let book: Vec<_> = record.book.iter().filter(|name| !old.contains(&name.id)).cloned().collect();
    Story {
        end: sim.outcome().map(|end| end.kind),
        ticks: sim.tick() - start,
        leg: hud.route.leg % 8,
        people: hud.people.count,
        score: sim.outcome().map_or(0, |end| end.score),
        health: hud.beast.health,
        mood: hud.beast.mood,
        frost: hud.frost.distance,
        deaths: gone(&book),
        ill,
        joined: newly(record.joined, before.joined),
        raids: newly(record.raids, before.raids),
        packs,
        wyrm,
        shakes: newly(record.shakes, before.shakes),
        near,
        lowest: tempers.iter().copied().min().unwrap_or(0),
        temper: tempers.iter().sum::<i32>() / (tempers.len() as i32).max(1),
        load: hud.load.weight * 1_000 / hud.load.comfort,
        buildings: sim.building_ids().count() as u32,
        built,
        improved,
        buildings_lost: newly(record.buildings_lost, before.buildings_lost),
        setbacks,
        early,
        dull,
        longest_dull,
        idle,
        blows,
        pitch,
        fires,
        reddest: record.reddest,
        stages,
        deeds: [record.bled, record.goaded, record.offered, record.devoured],
        gathered: std::array::from_fn(|good| record.gathered[good] - before.gathered[good]),
        stretches,
        seen,
        second: None,
    }
}

fn kettle_is_manned(sim: &Sim) -> bool {
    sim.building_ids()
        .filter_map(|id| sim.building(id))
        .any(|building| building.kind == BuildingKind::Kettle && !building.workers.is_empty())
}

impl Pitch {
    /// The attack is over.
    fn settle(&mut self) {
        let (climbers, pours) = (std::mem::take(&mut self.climbers), std::mem::take(&mut self.pours));
        self.needed += u32::from(climbers || pours);
        self.poured += u32::from(pours);
    }
}

impl Blow {
    fn count(&mut self, hits: u32) {
        self.struck += 1;
        self.hit += u32::from(hits > 0);
    }
}
