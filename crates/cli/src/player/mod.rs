//! Players with a plan. They look at the game now and then like a person does,
//! see only what the interface shows, and need a moment for every click.

mod beast;
mod bloom;
mod fever;
mod habits;
mod hush;
mod shade;
mod sky;
mod tide;
mod town;
mod war;
mod wayside;

use crate::random::Random;
pub use bloom::{DREAMY, HAPPY, TIDY, Wood};
use colossus_sim::Sim;
use colossus_sim::api::{BeastMotion, Biome, BuildingInfo, Command, FoeCount, FoeKind, Good, Hud};
#[cfg(test)]
pub use habits::NEGLECTFUL;
pub use habits::{
    CAREFUL, CARELESS, CARELESS_NURSE, Crossing, DARING, DECISIONS, HAPPY_TOWN, Habits, LATE, RED, Route, STYLES, Town,
    UNARMED, WARLIKE, crossings, land_name, manners, nurses, travellers,
};
use std::cell::OnceCell;
use std::collections::{BTreeSet, VecDeque};
pub use tide::{HEEDLESS, LIGHT, PATIENT, SAILOR, Tide};
pub use town::carried;

/// A plan for one land.
#[derive(Clone, Copy)]
pub enum Way {
    Dunes(Crossing),
    Wood(Wood),
    Sea(Tide),
}

#[derive(Clone)]
pub struct Player {
    habits: Habits,
    random: Random,
    next_look: u32,
    /// Clicks on their way and the ticks they arrive at.
    clicks: VecDeque<(u32, Command)>,
    resting: bool,
    /// Stands still because somebody listens or because there is shade, or walks softly
    /// past somebody, and has sent the drummers away.
    still: bool,
    soft: bool,
    muted: bool,
    /// Has everybody hold on because of the wind.
    leans: bool,
    /// Runs through the sun.
    runs: bool,
    /// Waits for the ebb.
    ebbs: bool,
    /// Tick at which the last horn was blown, and when the open card was first seen.
    recalled: u32,
    reading: Option<u32>,
    /// The one life has been given.
    offered: bool,
    /// Lands this player has been in.
    walked: BTreeSet<Biome>,
}

/// What a player sees at one look.
struct View<'a> {
    sim: &'a Sim,
    hud: &'a Hud,
    /// Fetched when somebody asks for it.
    town: OnceCell<Vec<BuildingInfo>>,
}

impl View<'_> {
    fn town(&self) -> &[BuildingInfo] {
        self.town.get_or_init(|| self.sim.building_ids().filter_map(|id| self.sim.building(id)).collect())
    }

    fn stock(&self, good: Good) -> i32 {
        self.hud.stores.amounts[good.index()]
    }

    fn people(&self) -> i32 {
        self.hud.people.count.cast_signed()
    }

    /// What one piece counts: more as long as there are few.
    fn price(&self, good: Good) -> i32 {
        let enough = match good {
            Good::Wood => 30,
            Good::Stone => 15,
            Good::Food => 5 * self.people(),
            Good::Herbs => 6,
        };
        if self.stock(good) < enough { 3 } else { 1 }
    }

    fn number(&self, kind: FoeKind) -> u32 {
        self.hud.war.here.iter().find(|foes| foes.kind == kind).map_or(0, |foes| foes.count)
    }

    /// Foes among the houses or on their way up.
    fn boarders(&self) -> u32 {
        self.hud.war.aboard + self.hud.war.climbing
    }

    /// Somebody who goes for people on the ground is here or about to come.
    fn hunted(&self) -> bool {
        // Those who get up at night are everywhere.
        if self.hud.land.as_ref().is_some_and(|land| land.tonight > 0) {
            return true;
        }
        let hunts = |foes: &FoeCount| matches!(foes.kind, FoeKind::Reaver | FoeKind::Butcher | FoeKind::Wyrm);
        // Of torches in the dark one expects the worst.
        let coming = self.hud.war.coming.as_ref();
        let coming = coming.is_some_and(|raid| raid.ticks < 100 && (!raid.known || raid.foes.iter().any(hunts)));
        // Those among the houses do nobody below any harm.
        let below: u32 = self.hud.war.here.iter().filter(|foes| hunts(foes)).map(|foes| foes.count).sum();
        coming || below > self.boarders() || self.hud.hounds.distance.is_some_and(|away| away < 650)
    }

    fn danger(&self) -> bool {
        let war = &self.hud.war;
        let upset = matches!(self.hud.beast.motion, BeastMotion::Bristling | BeastMotion::Shaking);
        let blows = self.hud.sky.weather.as_ref().is_some_and(|weather| weather.gust.is_some());
        let attacked = !war.here.is_empty() || war.coming.is_some() || self.hud.hounds.count > 0;
        upset || attacked || war.fires > 0 || blows
    }
}

/// One matter a player may care about: what to do about it now.
type Matter = fn(&mut Player, &View, &mut Vec<Command>);

/// The most urgent first.
const MATTERS: [Matter; 21] = [
    Player::mind_the_wood,
    Player::mind_the_deep,
    Player::keep_quiet,
    Player::keep_cool,
    Player::mind_the_wind,
    Player::calm_the_beast,
    Player::strike,
    Player::call_back,
    Player::call_to_arms,
    Player::burn_road,
    Player::set_pace,
    Player::roar_at_fog,
    Player::do_deeds,
    Player::answer,
    Player::nurse,
    Player::care,
    Player::choose_route,
    Player::mark_sites,
    Player::staff,
    Player::build,
    Player::tidy_up,
];

impl Player {
    pub fn new(habits: Habits, seed: u64) -> Self {
        Player {
            habits,
            random: Random::new(seed),
            next_look: 0,
            clicks: VecDeque::new(),
            resting: false,
            still: false,
            soft: false,
            muted: false,
            leans: false,
            runs: false,
            ebbs: false,
            recalled: 0,
            reading: None,
            offered: false,
            walked: BTreeSet::new(),
        }
    }

    /// The same player with other luck from now on.
    pub fn reseed(&mut self, seed: u64) {
        self.random = Random::new(seed);
    }

    /// The same player with a plan for one land.
    pub fn through(&self, way: Way) -> Self {
        let mut player = self.clone();
        match way {
            Way::Dunes(crossing) => player.habits.cool.crossing = crossing,
            Way::Wood(wood) => player.habits.wood = wood,
            Way::Sea(tide) => player.habits.tide = tide,
        }
        player
    }

    /// What to do before the next tick.
    pub fn commands(&mut self, sim: &Sim) -> Vec<Command> {
        let now = sim.tick();
        if self.clicks.is_empty() && now >= self.next_look {
            self.look(sim);
        }
        let due = self.clicks.iter().take_while(|(at, _)| *at <= now).count();
        self.clicks.drain(..due).map(|(_, command)| command).collect()
    }

    fn look(&mut self, sim: &Sim) {
        let hud = sim.hud();
        let view = View { sim, hud: &hud, town: OnceCell::new() };
        let attention = self.habits.attention;
        let mut todo = Vec::new();
        self.walked.insert(hud.route.biome);
        if hud.outcome.is_none() {
            for matter in MATTERS {
                if !self.random.chance(attention.overlooks) {
                    matter(self, &view, &mut todo);
                }
                if todo.len() >= attention.hands {
                    break;
                }
            }
        }
        let mut at = sim.tick();
        for command in todo {
            at += self.random.between(attention.reaction);
            self.clicks.push_back((at, command));
        }
        self.next_look =
            sim.tick() + self.random.between(if view.danger() { attention.danger } else { attention.calm });
    }
}
