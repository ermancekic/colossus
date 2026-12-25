//! The way to the valley: legs, forks, sites by the road and the frost behind.
//!
//! Everything here follows from the seed and the branches taken, never from
//! what else happens in the game.

use crate::Sim;
use crate::api::{Biome, Event, Good, Goods, OutcomeKind, SiteKind};
use crate::rng::Rng;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

/// Purposes of the random streams.
const FORKS: u32 = 1;
const SITES: u32 = 2;

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Leg {
    pub biome: Biome,
    /// World positions, milli-units.
    pub start: i32,
    pub length: i32,
    /// Richness 0..=3 per good.
    pub yields: Goods,
    pub travellers: bool,
}

impl Leg {
    /// Every journey starts with an easy stretch of meadow.
    fn gentle(start: i32) -> Self {
        Leg { biome: Biome::Meadow, start, length: FIRST_LEG, yields: [2, 1, 3, 1], travellers: true }
    }

    pub fn end(&self) -> i32 {
        self.start + self.length
    }

    pub fn steep(&self) -> i32 {
        STEEP[self.biome.index()]
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Site {
    pub id: u32,
    pub kind: SiteKind,
    pub biome: Biome,
    pub variant: u8,
    pub x: i32,
    pub amount: i32,
    pub max: i32,
    pub marked: bool,
    /// Too far behind to go back for it.
    pub passed: bool,
    /// Travellers from here who have already climbed up.
    pub boarded: Vec<u32>,
}

impl SiteKind {
    pub fn good(self) -> Option<Good> {
        match self {
            SiteKind::Grove => Some(Good::Wood),
            SiteKind::Berries => Some(Good::Food),
            SiteKind::Rock => Some(Good::Stone),
            SiteKind::Herbs => Some(Good::Herbs),
            SiteKind::Travellers => None,
        }
    }

    fn of(good: Good) -> Self {
        match good {
            Good::Wood => SiteKind::Grove,
            Good::Food => SiteKind::Berries,
            Good::Stone => SiteKind::Rock,
            Good::Herbs => SiteKind::Herbs,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum FrostStage {
    Far,
    Near,
    Here,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Route {
    seed: [u32; 2],
    /// Grows with every branch taken, so that each path has its own world.
    path: u32,
    pub index: u32,
    pub legs: u32,
    pub leg: Leg,
    pub before: Option<Biome>,
    /// Branches of the fork at the end of this leg. Empty once one is taken
    /// and on the last leg.
    pub options: Vec<Leg>,
    pub choice: Option<u8>,
    /// The branch that was taken, until the beast walks on it.
    pub next: Option<Leg>,
    pub announced: bool,
    pub sites: Vec<Site>,
    next_site: u32,
    pub frost_x: i32,
    frost_age: u32,
    pub frost: FrostStage,
}

impl Route {
    pub fn new(seed: [u32; 2]) -> Self {
        let leg = Leg::gentle(0);
        let mut route = Route {
            seed,
            path: 0,
            index: 0,
            legs: LEGS,
            leg,
            before: None,
            options: Vec::new(),
            choice: None,
            next: None,
            announced: false,
            sites: Vec::new(),
            next_site: 1,
            frost_x: TAIL - FROST_START,
            frost_age: 0,
            frost: FrostStage::Far,
        };
        route.scatter_sites(&leg);
        // A gentle start: food and wood right away, then the first company.
        for (index, kind) in [SiteKind::Berries, SiteKind::Grove, SiteKind::Travellers].into_iter().enumerate() {
            let site = &mut route.sites[index];
            let amount = SITE_AMOUNT[kind.index()].1.min(30);
            (site.kind, site.amount, site.max) = (kind, amount, amount);
        }
        route.draw_fork();
        route
    }

    fn stream(&self, purpose: u32) -> Rng {
        Rng::new([self.seed[0] ^ self.path, self.seed[1] ^ self.index], purpose)
    }

    /// Two branches, mostly one through each landscape.
    fn draw_fork(&mut self) {
        self.options.clear();
        self.choice = None;
        self.announced = false;
        if self.last_leg() {
            return;
        }
        let mut rng = self.stream(FORKS);
        let first = Biome::ALL[rng.below(2) as usize];
        let second = match first {
            _ if rng.chance(250) => first,
            Biome::Meadow => Biome::Highland,
            Biome::Highland => Biome::Meadow,
        };
        for biome in [first, second] {
            let richness = RICHNESS[biome.index()];
            self.options.push(Leg {
                biome,
                start: self.leg.end(),
                length: rng.range(LEG_LENGTH[biome.index()]) * 1_000,
                yields: std::array::from_fn(|good| rng.range(richness[good])),
                travellers: rng.chance(TRAVELLERS_CHANCE),
            });
        }
    }

    /// The beast has reached the signpost.
    fn take_branch(&mut self, option: usize) {
        let leg = self.options[option];
        self.path = self.path.wrapping_mul(31).wrapping_add(option as u32 + 1);
        self.options.clear();
        self.next = Some(leg);
        self.scatter_sites(&leg);
    }

    fn enter_next(&mut self) -> bool {
        let Some(leg) = self.next.take() else { return false };
        self.before = Some(self.leg.biome);
        self.leg = leg;
        self.index += 1;
        self.draw_fork();
        true
    }

    /// A new journey starts where the last one ended.
    pub fn travel_on(&mut self, beast_x: i32) {
        self.legs += LEGS;
        let leg = Leg::gentle(self.leg.end());
        self.next = Some(leg);
        self.path = self.path.wrapping_mul(31).wrapping_add(7);
        self.scatter_sites(&leg);
        self.frost_x = self.frost_x.min(beast_x + TAIL - FROST_AGAIN);
        self.frost_age = 0;
        self.frost = FrostStage::Far;
    }

    fn scatter_sites(&mut self, leg: &Leg) {
        let mut rng = self.stream(SITES);
        let mut spots = Vec::new();
        let mut x = leg.start / 1_000 + SITE_MARGIN + rng.range((0, 100));
        while x < leg.end() / 1_000 - SITE_MARGIN {
            spots.push(x);
            x += rng.range(SITE_GAP);
        }
        let mut camps = if leg.travellers { rng.range(TRAVELLERS_CAMPS) } else { 0 };
        // Each good comes up in proportion to its richness, without long streaks.
        let shares: Goods = std::array::from_fn(|good| leg.yields[good] * SITE_SHARE[good]);
        let total: i32 = shares.iter().sum::<i32>().max(1);
        let mut due = [0; 4];
        for (index, x) in spots.iter().enumerate() {
            let left = (spots.len() - index) as i32;
            let kind = if rng.range((1, left)) <= camps {
                camps -= 1;
                SiteKind::Travellers
            } else {
                let mut best = (i32::MIN, Good::Food);
                for good in Good::ALL {
                    due[good.index()] += shares[good.index()];
                    let wish = due[good.index()] + rng.range((0, total / 2));
                    if shares[good.index()] > 0 && wish > best.0 {
                        best = (wish, *good);
                    }
                }
                due[best.1.index()] -= total;
                SiteKind::of(best.1)
            };
            let amount = rng.range(SITE_AMOUNT[kind.index()]);
            self.sites.push(Site {
                id: self.next_site,
                kind,
                biome: leg.biome,
                variant: rng.below(2) as u8,
                x: x * 1_000,
                amount,
                max: amount,
                marked: false,
                passed: false,
                boarded: Vec::new(),
            });
            self.next_site += 1;
        }
    }

    pub fn site(&self, id: u32) -> Option<&Site> {
        self.sites.iter().find(|site| site.id == id)
    }

    pub fn site_mut(&mut self, id: u32) -> Option<&mut Site> {
        self.sites.iter_mut().find(|site| site.id == id)
    }

    /// Speed of the frost, milli-units per tick.
    pub fn frost_speed(&self) -> i32 {
        let journeys = (self.legs / LEGS).cast_signed() - 1;
        let faster = (self.frost_age / FROST_FASTER_TICKS).cast_signed() * 100;
        FROST_SPEED * (1_000 + journeys * FROST_HARDER) / 1_000 + faster
    }

    /// A life for the warmth. The frost comes on again from there.
    pub fn drive_frost_back(&mut self, way: i32) {
        self.frost_x -= way;
    }

    /// Room between the frost and the beast's tail, negative when it is over it.
    pub fn frost_distance(&self, beast_x: i32) -> i32 {
        beast_x + TAIL - self.frost_x
    }

    /// Permille, full when the frost touches the tail.
    pub fn cold(&self, beast_x: i32) -> i32 {
        let near = FROST_NEAR - self.frost_distance(beast_x);
        (near.clamp(0, FROST_NEAR) / (FROST_NEAR / 1_000)).min(1_000)
    }

    /// The frost makes a leap, but never past the beast.
    pub fn call_frost(&mut self, way: i32, beast_x: i32) {
        let limit = beast_x + TAIL;
        self.frost_x = (self.frost_x + way).min(limit).max(self.frost_x);
    }

    /// The leg at a world position and its number, if it is known already.
    pub fn leg_at(&self, x: i32) -> Option<(Leg, u32)> {
        let next = self.next.map(|leg| (leg, self.index + 1));
        [Some((self.leg, self.index)), next].into_iter().flatten().find(|(leg, _)| (leg.start..leg.end()).contains(&x))
    }

    /// The middle of the widest room between two sites around `x`, not closer than `from`.
    pub fn room_near(&self, x: i32, from: i32) -> i32 {
        let Some((leg, _)) = self.leg_at(x) else { return x };
        let near =
            |site: &&Site| (leg.start..leg.end()).contains(&site.x) && (site.x - x).abs() < TALE_ROOM && site.x >= from;
        let spots: Vec<i32> = self.sites.iter().filter(near).map(|site| site.x).collect();
        let widest = spots.windows(2).max_by_key(|pair| pair[1] - pair[0]);
        widest.map_or(x, |pair| i32::midpoint(pair[0], pair[1]))
    }

    /// Whether the leg can end earlier without anybody seeing it.
    pub fn can_shorten(&self, beast_x: i32, way: i32) -> bool {
        self.next.is_none() && self.leg.end() - way >= beast_x + STAG_UNSEEN
    }

    /// Ends the leg earlier. Returns the sites that are not on the way any more.
    pub fn shorten(&mut self, way: i32) -> Vec<u32> {
        self.leg.length -= way;
        for option in &mut self.options {
            option.start -= way;
        }
        let end = self.leg.end() - SITE_MARGIN * 1_000;
        let gone = self.sites.iter().filter(|site| site.x > end).map(|site| site.id).collect();
        self.sites.retain(|site| site.x <= end);
        gone
    }

    fn last_leg(&self) -> bool {
        self.index + 1 >= self.legs && self.next.is_none()
    }

    /// Milli-units to the gate at the end of the journey, partly a guess.
    pub fn journey_left(&self, beast_x: i32) -> i32 {
        let known = self.leg.end() - beast_x + self.next.map_or(0, |leg| leg.length);
        let unknown = self.legs - self.index - 1 - u32::from(self.next.is_some());
        known + unknown.cast_signed() * LEG_GUESS * 1_000
    }
}

impl Sim {
    pub(crate) fn sight(&self) -> i32 {
        if self.town.scout_at_work() { SIGHT_SCOUT } else { SIGHT }
    }

    /// Where the beast goes when nobody decides: to grass when it is hungry,
    /// around the mountains when it is weary, otherwise the short way.
    pub(crate) fn beast_prefers(&self) -> u8 {
        let hunger = (FULL - self.beast.satiety) / 1_000;
        let weary = (FULL - self.beast.stamina) / 1_000;
        let appeal = |leg: &Leg| {
            let grass = if leg.biome == Biome::Meadow { 400 + hunger } else { 0 };
            grass + leg.yields[Good::Food.index()] * 100 - leg.steep() * weary / 500 - leg.length / 5_000
        };
        let options = &self.route.options;
        (options.len() == 2 && appeal(&options[1]) > appeal(&options[0])).into()
    }

    pub(crate) fn phase_route(&mut self) {
        self.advance_frost();
        let x = self.beast.x;

        let ahead = self.route.leg.end() - x;
        if !self.route.options.is_empty() {
            if !self.route.announced && ahead <= self.sight() + FORK_SIGHT {
                self.route.announced = true;
                self.events.push(Event::ForkAhead);
            }
            if ahead <= FORK_LOCK {
                let option = self.route.choice.unwrap_or_else(|| self.beast_prefers());
                let by_beast = self.route.choice.is_none();
                self.route.take_branch(usize::from(option));
                self.tales.legacy.foresight = false;
                let biome = self.route.next.map_or(self.route.leg.biome, |leg| leg.biome);
                self.events.push(Event::ForkTaken { option, biome, by_beast });
                self.pitch_camps();
            }
        }
        if ahead <= 0 && self.route.enter_next() {
            self.events.push(Event::LegBegins { leg: self.route.index, biome: self.route.leg.biome });
        } else if self.route.last_leg() && ahead <= GOAL_STOP {
            self.finish(if self.stage() == 3 { OutcomeKind::ArrivedRed } else { OutcomeKind::Arrived });
        }

        self.leave_sites_behind();
    }

    fn leave_sites_behind(&mut self) {
        let x = self.beast.x;
        let full = self.free_beds() == 0 && !self.feared();
        for site in self.route.sites.iter_mut().filter(|site| !site.passed && site.x < x - SITE_PASSED) {
            (site.passed, site.marked) = (true, false);
            if site.kind == SiteKind::Travellers && site.amount > 0 && full {
                self.events.push(Event::TurnedAway { count: site.amount.cast_unsigned() });
            }
        }
        if self.route.sites.first().is_some_and(|site| site.x < x - SITE_FORGOTTEN) {
            let gone = self.route.sites.remove(0).id;
            self.guests.retain(|guest| guest.site != gone);
        }
    }

    fn advance_frost(&mut self) {
        let route = &mut self.route;
        route.frost_age += 1;
        let limit = self.beast.x + TAIL + FROST_OVERLAP;
        route.frost_x = (route.frost_x + route.frost_speed()).min(limit).max(route.frost_x);
        let distance = route.frost_distance(self.beast.x);
        let stage = if distance <= 0 || (route.frost == FrostStage::Here && distance <= FROST_LETS_GO) {
            FrostStage::Here
        } else if distance <= FROST_NEAR || (route.frost >= FrostStage::Near && distance <= FROST_GONE) {
            FrostStage::Near
        } else {
            FrostStage::Far
        };
        if stage != route.frost {
            let event = match stage {
                FrostStage::Here => Some(Event::FrostHere),
                FrostStage::Near if route.frost == FrostStage::Far => Some(Event::FrostNear),
                FrostStage::Near => None,
                FrostStage::Far => Some(Event::FrostGone),
            };
            route.frost = stage;
            self.events.extend(event);
        }
    }
}
