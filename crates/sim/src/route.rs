//! The way to the valley: legs, forks, sites by the road and the frost behind.
//!
//! Everything here follows from the seed and the branches taken, never from
//! what else happens in the game.

use crate::Sim;
use crate::api::{Biome, Event, Good, Goods, MarkKind, MarkState, OutcomeKind, Pace, RoadSign, SiteKind, SkyPower};
use crate::beast::share;
use crate::rng::Rng;
use crate::tuning::*;
use serde::{Deserialize, Serialize};
use std::cmp::Reverse;

/// Purposes of the random streams.
const FORKS: u32 = 1;
const SITES: u32 = 2;
const OPENING: u32 = 3;
const MARKS: u32 = 4;
const SKIES: u32 = 5;
const CAMPS: u32 = 6;
const DUNES: u32 = 7;
const FLOTSAM_STREAM: u32 = 8;

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Leg {
    pub biome: Biome,
    /// World positions, milli-units.
    pub start: i32,
    pub length: i32,
    /// Richness 0..=3 per good.
    pub yields: Goods,
    pub travellers: bool,
    /// Extra strain for the beast, permille.
    pub steep: i32,
    /// Danger of attacks compared with other legs, permille.
    pub danger: i32,
}

/// How a journey with this seed begins.
pub fn opening_of(seed: [u32; 2]) -> &'static Opening {
    &OPENINGS[Rng::new(seed, OPENING).below(OPENINGS.len() as u32) as usize]
}

impl Leg {
    /// Every journey starts with an easy stretch.
    fn gentle(start: i32, mut rng: Rng) -> Self {
        let opening = &OPENINGS[rng.below(OPENINGS.len() as u32) as usize];
        Leg {
            biome: FIRST_LAND,
            start,
            length: rng.range(FIRST_LEG) * 1_000,
            yields: opening.yields,
            travellers: true,
            steep: rng.range(FIRST_LAND.spec().steep),
            danger: 1_000,
        }
    }

    pub(crate) fn draw(rng: &mut Rng, biome: Biome, start: i32) -> Self {
        let land = biome.spec();
        Leg {
            biome,
            start,
            length: rng.range(land.length) * 1_000,
            yields: land.richness.map(|richness| rng.range(richness)),
            travellers: rng.chance(land.travellers),
            steep: rng.range(land.steep),
            danger: match rng.range((0, 999)) {
                roll if roll < CALM_ROAD.0 => CALM_ROAD.1,
                roll if roll < CALM_ROAD.0 + CROWS_ROAD.0 => CROWS_ROAD.1,
                _ => 1_000,
            },
        }
    }

    pub fn end(&self) -> i32 {
        self.start + self.length
    }

    /// Where its land ends. `number`: of this leg. Behind the last one of a journey the
    /// valley begins, and that right behind its gate.
    pub fn land_ends(&self, number: u32) -> i32 {
        self.end() - if number % LEGS == LEGS - 1 { GATE_BEFORE_END } else { 0 }
    }

    /// Ticks the beast needs for it at the steady pace.
    pub fn ticks(&self) -> u32 {
        (self.length / self.climbs(PACE_SPEED[Pace::Steady.index()])).cast_unsigned()
    }

    /// What is left of a speed on its slopes.
    pub fn climbs(&self, speed: i32) -> i32 {
        share(speed, 1_000 - self.steep * STEEP_SPEED_SHARE / 1_000)
    }

    /// What anybody can see of it from the signpost.
    pub fn signs(&self) -> Vec<RoadSign> {
        let there = |sign, seen: bool| seen.then_some(sign);
        [
            there(RoadSign::Smoke, self.travellers),
            there(RoadSign::Calm, self.danger < 1_000),
            there(RoadSign::Crows, self.danger > 1_000),
            there(RoadSign::NoHounds, !self.biome.spec().hounds),
        ]
        .into_iter()
        .flatten()
        .collect()
    }
}

/// The lands that may lie behind a fork: neither the one we are in nor the one
/// before it, so that three legs in a row are three lands. Where that leaves no
/// choice the one before may come again, and if there are only two, our own as well.
fn lands_ahead<T: Copy + PartialEq>(lands: &[T], here: T, before: Option<T>) -> Vec<T> {
    let without = |shunned: &[Option<T>]| -> Vec<T> {
        lands.iter().copied().filter(|land| !shunned.contains(&Some(*land))).collect()
    };
    let strict = [without(&[Some(here), before]), without(&[Some(here)])];
    strict.into_iter().find(|left| left.len() >= 2).unwrap_or_else(|| lands.to_vec())
}

/// Two different ones of them for a single number, however many there are.
fn two_of<T>(mut lands: Vec<T>, rng: &mut Rng) -> [T; 2] {
    let others = lands.len() - 1;
    let roll = rng.below((lands.len() * others) as u32) as usize;
    [roll / others, roll % others].map(|place| lands.remove(place))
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
    /// Lies before the door of a house in the Fallen City, and takes no room of its own.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub find: bool,
    /// There is nothing but hot air.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub mirage: bool,
    /// Our drum has been heard at this camp, and one more has come there because of it.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub heard: bool,
}

/// A place by the way that is no site. What happens there is a matter of its land.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Landmark {
    pub kind: MarkKind,
    /// World position.
    pub x: i32,
    pub state: MarkState,
    /// So many of the Dry lie there, and they are among the foes already.
    #[serde(default)]
    pub sleepers: u32,
    #[serde(default)]
    pub laid: bool,
    /// What a deep lets pass dry when we set foot in its land, permille of the comfortable
    /// load. See `lands/sea.rs`.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub holds: i32,
}

/// Left out of a save, so that those from before the field stay as they are.
#[expect(clippy::trivially_copy_pass_by_ref, reason = "serde asks for it")]
fn is_zero(holds: &i32) -> bool {
    *holds == 0
}

impl Landmark {
    pub fn new(kind: MarkKind, x: i32) -> Self {
        Landmark { kind, x, state: MarkState::Idle, sleepers: 0, laid: false, holds: 0 }
    }

    /// From its middle to both ends.
    pub fn half(&self) -> i32 {
        match self.kind {
            MarkKind::Bell => 0,
            MarkKind::Ribs => RIBS_HALF,
            MarkKind::Deep => DEEP_HALF,
        }
    }

    /// Something else that asks for an answer may stand there: not beside whoever asks
    /// for one as well, and out in the sun.
    fn leaves_room(&self, x: i32) -> bool {
        let behind = x - self.x;
        match self.kind {
            MarkKind::Bell => behind.abs() >= TALE_FROM_MARK,
            MarkKind::Ribs => behind >= TALE_FROM_RIBS || -behind >= self.half() + TALE_TAKES,
            MarkKind::Deep => behind >= self.half() + TALE_AFTER_DEEP || -behind >= self.half() + TALE_TAKES,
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
    #[serde(default)]
    pub marks: Vec<Landmark>,
    /// World position up to which the road has been seen. What has been seen once
    /// stays so, however dark or foggy it gets.
    #[serde(default)]
    pub seen: i32,
    pub frost_x: i32,
    frost_age: u32,
    pub frost: FrostStage,
    /// How much faster the frost is than the beast, slowly averaged.
    gain: i32,
    /// Way it still has to shy back from a fire on the road.
    #[serde(default)]
    shies: i32,
}

impl Route {
    pub fn new(seed: [u32; 2]) -> Self {
        let leg = Leg::gentle(0, Rng::new(seed, OPENING));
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
            marks: Vec::new(),
            seen: 0,
            frost_x: TAIL - FROST_START,
            frost_age: 0,
            frost: FrostStage::Far,
            gain: FROST_SPEED - PACE_SPEED[Pace::Steady.index()],
            shies: 0,
        };
        // A gentle start: food and wood right away, then the first company.
        route.scatter_sites(&leg, opening_of(seed).sites);
        for site in route.sites.iter_mut().take(opening_of(seed).sites.len()) {
            if site.kind == SiteKind::Travellers {
                let (_, most) = site.kind.spec().amount;
                (site.amount, site.max) = (most, most);
            }
        }
        route.draw_fork();
        route
    }

    fn stream(&self, purpose: u32) -> Rng {
        Rng::new([self.seed[0] ^ self.path, self.seed[1] ^ self.index], purpose)
    }

    /// For what only the Dune Sea has.
    pub fn luck_of_dunes(&self) -> Rng {
        self.stream(DUNES)
    }

    /// Two branches through different lands, so that nobody needs a lookout to tell
    /// them apart.
    fn draw_fork(&mut self) {
        self.options.clear();
        self.choice = None;
        self.announced = false;
        if self.last_leg() {
            return;
        }
        let mut rng = self.stream(FORKS);
        let fits = |land: &Biome| land.spec().early || !self.builds_up();
        let lands: Vec<Biome> = Biome::ALL.iter().copied().filter(fits).collect();
        let lands = two_of(lands_ahead(&lands, self.leg.biome, self.before), &mut rng);
        let start = self.leg.end();
        self.options.extend(lands.map(|biome| Leg::draw(&mut rng, biome, start)));
        if self.builds_up() {
            for leg in &mut self.options {
                let wood = &mut leg.yields[Good::Wood.index()];
                *wood = WOOD_AT_FIRST.max(*wood);
            }
        }
    }

    pub fn path(&self) -> u32 {
        self.path
    }

    /// The path that leads over this branch of the fork.
    pub fn path_behind(&self, option: usize) -> u32 {
        self.path.wrapping_mul(31).wrapping_add(option as u32 + 1)
    }

    /// For the weather over a leg, by the path that leads there and its number.
    pub fn luck_of_sky(&self, path: u32, number: u32) -> Rng {
        Rng::new([self.seed[0] ^ path, self.seed[1] ^ number], SKIES)
    }

    /// For what is the matter at one camp.
    pub fn luck_of_camp(&self, site: u32) -> Rng {
        Rng::new([self.seed[0] ^ self.path, self.seed[1] ^ site], CAMPS)
    }

    /// The beast has reached the signpost.
    fn take_branch(&mut self, option: usize) {
        let leg = self.options[option];
        self.path = self.path_behind(option);
        self.options.clear();
        self.next = Some(leg);
        self.scatter_sites(&leg, &[]);
        self.set_marks(&leg);
        if leg.biome.spec().water {
            self.scatter_flotsam(&leg);
        }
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
        self.path = self.path.wrapping_mul(31).wrapping_add(7);
        let leg = Leg::gentle(self.leg.end(), self.stream(OPENING));
        self.next = Some(leg);
        self.scatter_sites(&leg, &[]);
        self.frost_x = self.frost_x.min(beast_x + TAIL - FROST_AGAIN);
        self.frost_age = 0;
        self.frost = FrostStage::Far;
    }

    /// What is laid out now belongs to the first two legs of a first journey, in
    /// which the town is built and nothing is worse than to stand there without wood.
    fn builds_up(&self) -> bool {
        self.index == 0
    }

    /// Sites along a leg. The kinds of the first ones may be given.
    fn scatter_sites(&mut self, leg: &Leg, first: &[SiteKind]) {
        let land = leg.biome.spec();
        let mut rng = self.stream(SITES);
        let mut spots = Vec::new();
        let mut x = leg.start / 1_000 + SITE_MARGIN + rng.range((0, SITE_MARGIN_MORE));
        while x < leg.end() / 1_000 - SITE_MARGIN {
            spots.push(x);
            x += rng.range(land.gap);
        }
        let given = first.iter().filter(|kind| **kind == SiteKind::Travellers).count() as i32;
        let mut camps = if leg.travellers { rng.range(land.camps) - given } else { 0 };
        // Each good comes up in proportion to its richness, without long streaks.
        let shares: Goods = std::array::from_fn(|good| leg.yields[good] * SITE_SHARE[good]);
        let total: i32 = shares.iter().sum::<i32>().max(1);
        let mut due = [0; 4];
        let has_wood = |kind: SiteKind| kind.spec().good == Some(Good::Wood);
        let mut wood = self.sites.iter().rfind(|site| has_wood(site.kind)).map_or(leg.start, |site| site.x) / 1_000;
        for (index, x) in spots.iter().enumerate() {
            let left = (spots.len() - index) as i32;
            let next = spots.get(index + 1).copied().unwrap_or(leg.end() / 1_000 + SITE_MARGIN + SITE_MARGIN_MORE);
            let kind = if let Some(kind) = first.get(index) {
                *kind
            } else if self.builds_up() && next - wood > WOOD_WITHIN {
                due[Good::Wood.index()] -= total;
                land.sites[Good::Wood.index()]
            } else if rng.range((1, left)) <= camps {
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
                land.sites[best.1.index()]
            };
            if has_wood(kind) {
                wood = *x;
            }
            let amount = rng.range(kind.spec().amount);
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
                find: false,
                mirage: false,
                heard: false,
            });
            self.next_site += 1;
        }
    }

    /// What else stands on a leg that lies behind the fork, with room around it.
    fn set_marks(&mut self, leg: &Leg) {
        let mut rng = self.stream(MARKS);
        for (turn, (kind, part, from)) in leg.biome.spec().marks.iter().enumerate() {
            let part = rng.range(*part);
            let number = (self.index + 1) % LEGS;
            if number >= *from {
                // The last leg only goes as far as the gate, and there is some way to it.
                let last = if number == LEGS - 1 { GATE_BEFORE_END + MARK_BEFORE_GATE } else { 0 };
                let x = match kind {
                    MarkKind::Bell => {
                        self.room_near((leg.start + share(leg.length, part)).min(leg.end() - last), leg.start)
                    }
                    // Large enough to stand over whatever else is there.
                    MarkKind::Ribs | MarkKind::Deep => leg.start + share(leg.length - last, part),
                };
                let mut mark = Landmark::new(*kind, x);
                if *kind == MarkKind::Deep {
                    // Whoever keeps the steady pace finds it like this.
                    let steady = leg.climbs(PACE_SPEED[Pace::Steady.index()]);
                    let ebb = (x - mark.half() - leg.start) / steady / EBB_TICKS.cast_signed();
                    mark.holds = rng.range(DEEP_HOLDS[turn.min(DEEP_HOLDS.len() - 1)]) - ebb;
                }
                self.marks.push(mark);
            }
        }
    }

    /// Travellers camp near `x`, in the widest room between two sites there.
    pub fn add_camp(&mut self, x: i32) {
        let Some((leg, _)) = self.leg_at(x) else { return };
        let x = self.room_near(x, x - TALE_ROOM);
        let (_, most) = SiteKind::Travellers.spec().amount;
        self.add_site(x, SiteKind::Travellers, leg.biome, most).variant = 0;
    }

    /// Things that drift by between the other places.
    fn scatter_flotsam(&mut self, leg: &Leg) {
        let mut rng = self.stream(FLOTSAM_STREAM);
        let mut x = leg.start / 1_000 + rng.range(FLOTSAM_GAP) / 2;
        while x < leg.end() / 1_000 - SITE_MARGIN {
            let kind = [SiteKind::Grove, SiteKind::Berries, SiteKind::Herbs, SiteKind::Grove][rng.below(4) as usize];
            let (amount, variant) = (rng.range(FLOTSAM), rng.below(2) as u8);
            let site = self.add_site(self.room_near(x * 1_000, leg.start), kind, leg.biome, amount);
            (site.find, site.variant) = (true, variant);
            x += rng.range(FLOTSAM_GAP);
        }
    }

    /// Something good that has not been there before.
    pub fn add_find(&mut self, x: i32, kind: SiteKind, amount: i32) {
        self.add_site(x, kind, self.leg.biome, amount).find = true;
    }

    /// Hot air near `x` that looks like something.
    pub fn add_mirage(&mut self, x: i32, kind: SiteKind) {
        let Some((leg, _)) = self.leg_at(x) else { return };
        let x = self.room_near(x, leg.start);
        self.add_site(x, kind, leg.biome, kind.spec().amount.1).mirage = true;
    }

    /// Wood near `x` that the wind has blown free. Returns its id.
    pub fn add_wreck(&mut self, x: i32) -> u32 {
        let x = self.room_near(x, x);
        self.add_site(x, SiteKind::Grove, self.leg.biome, WRECK_WOOD).id
    }

    fn add_site(&mut self, x: i32, kind: SiteKind, biome: Biome, amount: i32) -> &mut Site {
        let index = self.sites.iter().take_while(|site| site.x < x).count();
        let id = self.next_site;
        self.next_site += 1;
        self.sites.insert(
            index,
            Site {
                id,
                kind,
                biome,
                variant: (id % 2) as u8,
                x,
                amount,
                max: amount,
                marked: false,
                passed: false,
                boarded: Vec::new(),
                find: false,
                mirage: false,
                heard: false,
            },
        );
        &mut self.sites[index]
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
        // On average as if it grew by a whole unit at a time, but without the leaps.
        let faster = (self.frost_age.saturating_sub(FROST_FASTER_TICKS / 2) * 100 / FROST_FASTER_TICKS).cast_signed();
        FROST_SPEED * (1_000 + journeys * FROST_HARDER) / 1_000 + faster
    }

    /// A life for the warmth. The frost comes on again from there.
    pub fn drive_frost_back(&mut self, way: i32) {
        self.frost_x -= way;
    }

    /// Fire on the road, or the hot blood of the wyrm: within a few seconds it
    /// falls back by so many ticks.
    pub fn scare_frost(&mut self, ticks: u32) {
        self.shies += ticks.cast_signed() * self.frost_speed();
    }

    /// Where the frost goes in this tick. `creeps`: something keeps the beast from
    /// going on, and it takes its time as well.
    fn frost_step(&mut self, creeps: bool) -> i32 {
        if self.shies == 0 {
            return if creeps { self.frost_speed() / FROST_CREEPS } else { self.frost_speed() };
        }
        let back = (BURN_GAIN.cast_signed() * self.frost_speed() / FROST_SHIES).min(self.shies);
        self.shies -= back;
        -back
    }

    /// Room between the frost and the beast's tail, negative when it is over it.
    pub fn frost_distance(&self, beast_x: i32) -> i32 {
        beast_x + TAIL - self.frost_x
    }

    /// Ticks the frost needs to reach the tail if the beast stood still.
    pub fn lead(&self, beast_x: i32) -> u32 {
        self.frost_ticks(self.frost_distance(beast_x).max(0))
    }

    /// The same after so many ticks, if the beast is at `beast_x` by then.
    pub fn lead_in(&self, beast_x: i32, ticks: u32) -> u32 {
        self.frost_ticks((self.frost_distance(beast_x) - self.frost_speed() * ticks.cast_signed()).max(0))
    }

    /// Ticks the frost needs for a way.
    pub fn frost_ticks(&self, way: i32) -> u32 {
        (way / self.frost_speed()).cast_unsigned()
    }

    /// 1 while the frost gains on the beast, -1 while it falls back.
    pub fn trend(&self) -> i32 {
        if self.gain.abs() < FROST_KEEPS_UP { 0 } else { self.gain.signum() }
    }

    /// How much of winter is in the air, permille: nothing before the frost is
    /// near, everything when it touches the tail.
    pub fn winter(&self, beast_x: i32) -> i32 {
        self.closeness(beast_x, FROST_NEAR)
    }

    /// The same, but only from where it begins to bite.
    pub fn cold(&self, beast_x: i32) -> i32 {
        self.closeness(beast_x, FROST_BITES)
    }

    fn closeness(&self, beast_x: i32, ticks: i32) -> i32 {
        let reach = ticks * self.frost_speed();
        ((reach - self.frost_distance(beast_x)).clamp(0, reach) / (reach / 1_000)).min(1_000)
    }

    /// The frost makes a leap, but never past the beast.
    pub fn call_frost(&mut self, way: i32, beast_x: i32) {
        let limit = beast_x + TAIL;
        self.frost_x = (self.frost_x + way).min(limit).max(self.frost_x);
    }

    /// The last leg that is known already and its number.
    pub fn newest_leg(&self) -> (Leg, u32) {
        self.next.map_or((self.leg, self.index), |leg| (leg, self.index + 1))
    }

    /// The last leg of the journey, as soon as it is known.
    pub fn last_known(&self) -> Option<Leg> {
        let known = [(Some(self.leg), self.index), (self.next, self.index + 1)];
        known.into_iter().find(|(_, number)| number % LEGS == LEGS - 1).and_then(|(leg, _)| leg)
    }

    /// The leg at a world position and its number, if it is known already.
    pub fn leg_at(&self, x: i32) -> Option<(Leg, u32)> {
        let next = self.next.map(|leg| (leg, self.index + 1));
        [Some((self.leg, self.index)), next].into_iter().flatten().find(|(leg, _)| (leg.start..leg.end()).contains(&x))
    }

    /// Where the first or the last deep of this leg ends, if it has any.
    pub fn behind_deep(&self, last: bool) -> Option<i32> {
        let here = |mark: &&Landmark| mark.kind == MarkKind::Deep && (self.leg.start..self.leg.end()).contains(&mark.x);
        let ends = self.marks.iter().filter(here).map(|mark| mark.x + mark.half());
        if last { ends.max() } else { ends.min() }
    }

    /// The land at a world position, also behind the border we have just crossed.
    pub fn land_at(&self, x: i32) -> Option<Biome> {
        if x < self.leg.start { self.before } else { self.leg_at(x).map(|(leg, _)| leg.biome) }
    }

    /// The middle of the widest room between two sites or marks around `x`, not
    /// closer than `from`.
    pub fn room_near(&self, x: i32, from: i32) -> i32 {
        self.widest(x, from, |_| true).unwrap_or(x)
    }

    /// The same for something that asks for an answer: far enough from the marks,
    /// which ask for one as well, and from the next land, where it has no business.
    /// `None` if there is no such place around `x`.
    pub fn room_for_tale(&self, x: i32, from: i32) -> Option<i32> {
        let margin = SITE_MARGIN * 1_000;
        let inside = |leg: Leg| (leg.start + margin..=leg.end() - margin).contains(&x);
        let apart = |spot: i32| self.marks.iter().all(|mark| mark.leaves_room(spot));
        let here = self.leg_at(x).is_some_and(|(leg, _)| inside(leg)) && apart(x);
        self.widest(x, from, apart).or(here.then_some(x)).or_else(|| self.between_ribs(x, from))
    }

    /// Between one shade and the next there is little room, so every step of it counts.
    fn between_ribs(&self, x: i32, from: i32) -> Option<i32> {
        let (leg, _) = self.leg_at(x)?;
        let ribs = || self.marks.iter().filter(|mark| mark.kind == MarkKind::Ribs && mark.x >= leg.start);
        ribs().next()?;
        let margin = SITE_MARGIN * 1_000;
        let within = (x - TALE_ROOM).max(from).max(leg.start + margin)..=(x + TALE_ROOM).min(leg.end() - margin);
        let alone = |spot: &i32| self.sites.iter().map(|site| (site.x - spot).abs()).min();
        within.step_by(20_000).filter(|spot| ribs().all(|mark| mark.leaves_room(*spot))).max_by_key(alone)
    }

    fn widest(&self, x: i32, from: i32, fits: impl Fn(i32) -> bool) -> Option<i32> {
        let (leg, _) = self.leg_at(x)?;
        let near = |spot: &i32| (leg.start..leg.end()).contains(spot) && (spot - x).abs() < TALE_ROOM && *spot >= from;
        let taken = self.sites.iter().map(|site| site.x).chain(self.marks.iter().map(|mark| mark.x));
        let mut spots: Vec<i32> = taken.filter(near).collect();
        spots.sort_unstable();
        let rooms = spots.windows(2).map(|pair| (pair[1] - pair[0], i32::midpoint(pair[0], pair[1])));
        rooms.filter(|(_, middle)| fits(*middle)).max_by_key(|(room, _)| *room).map(|(_, middle)| middle)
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
        self.marks.retain(|mark| mark.x <= end);
        gone
    }

    /// Where the land around us ends. Whoever travels on still lies in the valley at first.
    pub fn land_ends(&self) -> i32 {
        self.leg.land_ends(self.index)
    }

    pub fn last_leg(&self) -> bool {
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
    /// Never so little that a site by the road comes too suddenly to send for it.
    pub(crate) fn sight(&self) -> i32 {
        let usual = if self.town.scout_at_work() { SIGHT_SCOUT } else { SIGHT };
        self.climate().of(SkyPower::Sight, usual).max(READY_AHEAD)
    }

    /// World position up to which we know the road.
    pub(crate) fn seen(&self) -> i32 {
        self.route.seen.max(self.beast.x + self.sight())
    }

    /// Where the beast goes when nobody decides: to grass when it is hungry,
    /// around the mountains when it is weary, otherwise the short way.
    pub(crate) fn beast_prefers(&self) -> u8 {
        let hunger = (FULL - self.beast.satiety) / 1_000;
        let weary = (FULL - self.beast.stamina) / 1_000;
        let appeal = |leg: &Leg| {
            let grass = share(400 + hunger, leg.biome.spec().grass);
            grass + leg.yields[Good::Food.index()] * 100 - leg.steep * weary / 500 - leg.length / 5_000
        };
        // Of two that please it alike the first.
        let options = self.route.options.iter().map(appeal).enumerate();
        options.min_by_key(|(_, appeal)| Reverse(*appeal)).map_or(0, |(option, _)| option as u8)
    }

    pub(crate) fn phase_route(&mut self) {
        self.advance_frost();
        self.route.seen = self.seen();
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
                self.fill_dunes();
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
        let rag = self.town.is_under_rag();
        let full = (rag || self.free_beds() == 0) && !self.feared();
        for site in self.route.sites.iter_mut().filter(|site| !site.passed && site.x < x - SITE_PASSED) {
            (site.passed, site.marked) = (true, false);
            let count = site.amount.cast_unsigned();
            if self.guests.iter().any(|guest| guest.site == site.id && guest.ill && !guest.coming()) {
                self.events.push(Event::CoughLeft { count });
            } else if site.kind == SiteKind::Travellers && count > 0 && full {
                self.events.push(Event::TurnedAway { count, rag });
            }
        }
        if self.route.sites.first().is_some_and(|site| site.x < x - SITE_FORGOTTEN) {
            let gone = self.route.sites.remove(0).id;
            self.guests.retain(|guest| guest.site != gone);
        }
        // Whoever lies there may still get up at night.
        let start = self.route.leg.start;
        self.route.marks.retain(|mark| mark.x >= x - SITE_FORGOTTEN || mark.sleepers > 0 && mark.x >= start);
    }

    fn advance_frost(&mut self) {
        // Nobody can walk past the wyrm. It shall win by itself, not by the ice.
        let creeps = self.war.blocked();
        let route = &mut self.route;
        route.frost_age += 1;
        let step = route.frost_step(creeps);
        route.gain += (step - self.beast.speed - route.gain) / FROST_TREND;
        let limit = self.beast.x + TAIL + FROST_OVERLAP;
        route.frost_x = (route.frost_x + step).min(limit.max(route.frost_x));
        let distance = route.frost_distance(self.beast.x);
        let within = |ticks: i32| distance <= ticks * route.frost_speed();
        let stage = if distance <= 0 || (route.frost == FrostStage::Here && distance <= FROST_LETS_GO) {
            FrostStage::Here
        } else if within(FROST_NEAR) || (route.frost >= FrostStage::Near && within(FROST_GONE)) {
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_fork_leads_somewhere_else_as_soon_as_there_are_enough_lands() {
        let ahead = |lands: usize, before| lands_ahead(&(0..lands).collect::<Vec<usize>>(), 0, before);
        assert_eq!(ahead(2, Some(1)), [0, 1], "with two of them both are always open");
        assert_eq!(ahead(3, Some(1)), [1, 2], "with three only our own is out");
        assert_eq!(ahead(3, None), [1, 2]);
        assert_eq!(ahead(6, Some(1)), [2, 3, 4, 5]);
        assert_eq!(ahead(6, Some(0)), [1, 2, 3, 4, 5], "a new journey may begin in the land of the last one");
    }

    #[test]
    fn every_pair_of_lands_comes_up_as_often_and_costs_one_number() {
        for lands in 2..=6 {
            let (mut rng, mut other) = (Rng::new([3, 4], 0), Rng::new([3, 4], 0));
            let mut seen = vec![vec![0; lands]; lands];
            for _ in 0..6_000 {
                let [one, two] = two_of((0..lands).collect(), &mut rng);
                seen[one][two] += 1;
                other.next();
            }
            assert_eq!(rng, other);
            let usual = 6_000 / (lands * (lands - 1));
            for (one, two) in (0..lands).flat_map(|one| (0..lands).map(move |two| (one, two))) {
                let expected = if one == two { 0..=0 } else { usual * 7 / 10..=usual * 13 / 10 };
                assert!(expected.contains(&seen[one][two]), "{one} and {two} of {lands}: {}", seen[one][two]);
            }
        }
    }
}
