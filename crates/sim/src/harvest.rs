//! Trips to the ground: who goes where, and how they get back up in time.

use crate::Sim;
use crate::api::{
    Absence, BeastMotion, Bond, Chance, Doing, Event, Good, Hindrance, Loss, Place, Reject, SiteKind, SkyPower, Wish,
};
use crate::beast::share;
use crate::foes::Foe;
use crate::people::{Act, Resident};
use crate::route::{FrostStage, Site};
use crate::tuning::*;

/// Ticks to cover a distance; "never" if the speed is not enough.
const NEVER: i32 = 100_000;

fn ticks(distance: i32, speed: i32) -> i32 {
    if speed <= 0 { NEVER } else { (distance / speed).min(NEVER) }
}

impl Site {
    /// Time until the hands of a gatherer are full. Travellers have packed already.
    pub fn work(&self) -> i32 {
        self.kind.spec().hand * self.kind.spec().pick
    }
}

impl Sim {
    /// Gatherers climb down when a site is this close ahead of their rope.
    pub(crate) fn reach_ahead(&self) -> i32 {
        REACH_AHEAD + if self.town.scout_at_work() { SCOUT_AHEAD } else { 0 }
    }

    /// How fast hands are filled where a scout tells them what lies where, permille.
    fn nimble(&self) -> i32 {
        if self.town.scout_at_work() { SCOUT_PICKS } else { 1_000 }
    }

    /// Pieces that somebody who works here carries up at once beyond the usual.
    fn hoisted(&self, job: Option<u32>) -> i32 {
        if job.is_some_and(|lift| self.town.is_helped(lift, Bond::Hoist)) { HOIST_MORE } else { 0 }
    }

    /// How fast anybody gets on along a rope that is as wet as it is now. Whoever
    /// is sent down has to be promised the same time that it takes.
    pub(crate) fn on_rope(&self, usual: i32) -> i32 {
        self.climate().of(SkyPower::Rope, usual)
    }

    /// Can somebody climb down, fill their hands and catch the rope again?
    /// `ahead`: the site seen from the rope now, `speed`: of the beast,
    /// `work`: ticks needed at the site.
    pub(crate) fn within_reach(&self, ahead: i32, speed: i32, work: i32, tackle: &Tackle) -> bool {
        if ahead > self.reach_ahead() {
            return false;
        }
        let gap = ahead - speed * (1_000 / self.on_rope(tackle.down));
        let done = ticks(gap.abs(), self.rowed(RUN)) + work;
        let behind = speed * done - gap;
        behind <= 0 || ticks(behind, self.rowed(RUN_LOADED) - speed) <= TURN_BACK
    }

    pub(crate) fn stores_full(&self) -> bool {
        self.stores.used() >= self.town.capacity()
    }

    pub(crate) fn report_full_stores(&mut self) {
        if self.full_told == 0 {
            self.events.push(Event::StoresFull);
        }
        self.full_told = 300;
    }

    /// Speed the beast will most likely keep: none while it rests, and none while
    /// it lies or grazes, until it is about to go on by itself.
    pub(crate) fn expected_speed(&self) -> i32 {
        let stands = match self.beast.motion {
            BeastMotion::Resting => true,
            BeastMotion::Exhausted | BeastMotion::Grazing => self.stands_for() > GOES_ON,
            _ => false,
        };
        if stands { 0 } else { self.beast.cruise }
    }

    pub(crate) fn in_reach(&self, site: &Site) -> bool {
        let speed = self.expected_speed();
        site.amount > 0 && self.some_rope_reaches(site.x - self.beast.x, speed, site.work())
    }

    /// `ahead`: seen from the beast's centre.
    fn some_rope_reaches(&self, ahead: i32, speed: i32, work: i32) -> bool {
        self.town.ropes().any(|(lift, rope)| self.within_reach(ahead - rope, speed, work, self.town.tackle(lift)))
    }

    /// Whether anybody could climb down in time at this speed.
    fn someone_keeps_up(&self, work: i32) -> bool {
        let speed = self.expected_speed();
        self.town.ropes().any(|(lift, _)| self.within_reach(self.reach_ahead(), speed, work, self.town.tackle(lift)))
    }

    /// Whether it is worth climbing down for a site now, soon, or never again.
    pub(crate) fn chance(&self, site: &Site) -> Chance {
        let from = |rope: i32| site.x - self.beast.x - rope;
        if site.passed || site.amount == 0 {
            Chance::Gone
        } else if self.in_reach(site) {
            Chance::Now
        } else if self.town.ropes().any(|(_, rope)| from(rope) > self.reach_ahead()) {
            Chance::Coming
        } else if self.some_rope_reaches(site.x - self.beast.x, 0, site.work()) {
            Chance::Late
        } else {
            Chance::Gone
        }
    }

    /// Ticks until the first rope is close enough at the chosen pace.
    pub(crate) fn comes_in(&self, site: &Site) -> Option<u32> {
        let speed = self.expected_speed();
        if speed == 0 || self.chance(site) != Chance::Coming {
            return None;
        }
        let away = |(_, rope): (u32, i32)| site.x - self.beast.x - rope - self.reach_ahead();
        let nearest = self.town.ropes().map(away).filter(|away| *away > 0).min()?;
        Some((nearest / speed + 1).cast_unsigned())
    }

    /// Ticks until the last rope has moved out of reach.
    pub(crate) fn leaves_in(&self, site: &Site) -> Option<u32> {
        let speed = self.expected_speed();
        if speed == 0 || !self.in_reach(site) {
            return None;
        }
        let holds = |later: i32| self.some_rope_reaches(site.x - self.beast.x - speed * later, speed, site.work());
        // Once out of reach a site stays out of reach, so halving works.
        let (mut near, mut far) = (0, 1_000);
        while far - near > 1 {
            let middle = (near + far) / 2;
            if holds(middle) { near = middle } else { far = middle }
        }
        Some(far.cast_unsigned())
    }

    /// A chosen site is within reach or comes up soon, so gatherers stay close to the rope.
    pub(crate) fn site_coming(&self) -> bool {
        self.site_within(READY_AHEAD)
    }

    /// A site that gatherers should go to is less than `ahead` away, or behind us
    /// but still within reach.
    pub(crate) fn site_within(&self, ahead: i32) -> bool {
        self.route.sites.iter().any(|site| {
            site.marked
                && site.kind != SiteKind::Travellers
                && site.amount > 0
                && ((0..ahead).contains(&(site.x - self.beast.x)) || self.in_reach(site))
        })
    }

    /// People bound for a site or working there.
    pub(crate) fn crew(&self, site: u32) -> impl Iterator<Item = &Resident> {
        self.people.iter().filter(move |person| match person.act {
            Act::ToLift { site: s, .. } | Act::ToSite { site: s } | Act::Gather { site: s, .. } => s == site,
            Act::Descend { site: s, .. } => s == Some(site),
            _ => false,
        })
    }

    /// From the first word of an attack or a howl on nobody climbs down, and those
    /// below come home, until nobody on foot is near who means harm. The blind only
    /// keep us from what makes noise.
    fn hunted(&self, after: Option<Good>) -> bool {
        let loud = after.is_none_or(Good::is_loud);
        let near = |foe: &Foe| {
            let FoeSpec { dwells, blind, .. } = foe.kind.spec();
            let on_foot = foe.hostile() && foe.place == Place::Ground && !dwells && (loud || !blind);
            on_foot && (-CREW_WAITS..FOE_FROM * 2).contains(&(foe.x - self.beast.x))
        };
        let announced = self.war.coming.is_some() || self.hounds.howl.is_some();
        announced || self.hounds.hunting().next().is_some() || self.war.foes.iter().any(near)
    }

    /// The last room in the stores is for something else.
    fn has_plenty(&self, good: Good) -> bool {
        let capacity = self.town.capacity();
        self.stores.used() * 1_000 >= capacity * NEARLY_FULL && self.stores.get(good) * 2 > capacity
    }

    /// Somebody who gathers and could set out right now.
    fn ready_to_gather(person: &Resident) -> bool {
        person.available() && person.life >= LIMPS_BELOW && !person.coughs()
    }

    fn gatherers(&self) -> impl Iterator<Item = &Resident> {
        self.people.iter().filter(|person| person.job.is_some_and(|job| self.town.rope(job).is_some()))
    }

    /// Everybody who is free for a site, or beds for those who camp there.
    pub(crate) fn hands_for(&self, site: &Site) -> u32 {
        let Some(good) = site.kind.spec().good else { return self.free_beds() };
        // Whoever only helps to build comes as soon as the site is chosen.
        let comes = |person: &&Resident| Self::ready_to_gather(person) || person.builds().is_some();
        let ready = self.gatherers().filter(comes).count();
        if !self.runs_short(good) {
            return ready as u32;
        }
        let helpers = self.people.iter().filter(|person| Self::may_help_gather(person)).count();
        (ready + helpers).min(HELPERS).max(ready) as u32
    }

    /// Every gatherer and what keeps them, while none of them is free.
    pub(crate) fn absent(&self) -> impl Iterator<Item = (&Resident, Absence)> {
        self.gatherers().map(|person| {
            let why = match person.act {
                _ if person.coughs() => Absence::Ill,
                Act::Recover { .. } | Act::Down { .. } => Absence::Hurt,
                _ if person.life < LIMPS_BELOW => Absence::Hurt,
                _ if person.carry.is_some() => Absence::Brings,
                Act::Eat { .. } => Absence::Eats,
                act if act.leisure() || matches!(act, Act::Sleep { .. }) => Absence::Sleeps,
                act if !person.on_back() || matches!(act, Act::ToLift { .. }) => Absence::Away,
                _ => Absence::Busy,
            };
            (person, why)
        })
    }

    /// Whoever is on the ground now would not come up again.
    pub(crate) fn freezes_below(&self) -> bool {
        self.route.frost == FrostStage::Here || self.route.lead(self.beast.x) < FROST_KEEPS
    }

    /// What keeps everybody from a site for which nobody is on the way yet.
    pub(crate) fn hindrance(&self, site: &Site) -> Option<Hindrance> {
        let company = site.kind == SiteKind::Travellers;
        if self.town.ropes().next().is_none() {
            Some(Hindrance::NoLift)
        } else if company && self.feared() {
            Some(Hindrance::Feared)
        } else if company && self.town.is_under_rag() {
            Some(Hindrance::Rag)
        } else if company && !self.has_room() {
            Some(Hindrance::NoBeds)
        } else if !company && self.gatherers().next().is_none() {
            Some(Hindrance::NoGatherers)
        } else if !company && self.stores_full() {
            Some(Hindrance::StoresFull)
        } else if site.kind.spec().good.is_some_and(|good| self.has_plenty(good)) {
            Some(Hindrance::Plenty)
        } else if !company && self.hunted(site.kind.spec().good) {
            Some(Hindrance::Danger)
        } else if let Some(why) = self.keeps_us_up().filter(|_| !company) {
            Some(why)
        } else if !self.someone_keeps_up(site.work()) {
            Some(Hindrance::TooFast)
        } else if !company && self.hands_for(site) == 0 && self.crew(site.id).next().is_none() {
            Some(Hindrance::NoHands)
        } else {
            None
        }
    }

    // -------------------------------------------------------- commands

    pub(crate) fn mark_site(&mut self, id: u32, on: bool) -> Result<(), Reject> {
        let seen = self.seen();
        let site = self.route.site(id).filter(|site| site.x <= seen).ok_or(Reject::UnknownId)?;
        if site.marked == on {
            return Err(Reject::NoEffect);
        }
        if on {
            if site.passed || site.amount == 0 {
                return Err(Reject::OutOfReach);
            }
            if self.town.ropes().next().is_none() {
                return Err(Reject::NoLift);
            }
            if site.kind == SiteKind::Travellers && self.feared() {
                return Err(Reject::Feared);
            }
            if site.kind == SiteKind::Travellers && !self.has_room() {
                return Err(Reject::NoBeds);
            }
        }
        if let Some(site) = self.route.site_mut(id) {
            site.marked = on;
        }
        if !on {
            self.call_home(|act| match act {
                Act::ToLift { site, .. } | Act::ToSite { site } | Act::Gather { site, .. } => site == id,
                Act::Descend { site, .. } => site == Some(id),
                _ => false,
            });
        }
        Ok(())
    }

    /// The horn: everybody on a trip comes home, and their sites are given up. With
    /// nobody down there it only sounds for somebody who wants to hear it. The last
    /// watchman is relieved by it, and that costs the sites as well.
    pub(crate) fn recall(&mut self) -> Result<(), Reject> {
        let trip = |act: Act| {
            matches!(
                act,
                Act::ToLift { .. } | Act::Descend { .. } | Act::ToSite { .. } | Act::Gather { .. } | Act::Errand { .. }
            )
        };
        let wanted = self.beast.wish.is_some_and(|open| open.wish == Wish::Horn);
        let below = self.people.iter().any(|person| trip(person.act) || person.place == Place::Ground);
        let ringer = self.ringer_on_watch().map(|ringer| ringer.hears_horn);
        if !below && ringer != Some(true) {
            if wanted {
                self.blow_horn();
                return Ok(());
            }
            return Err(if ringer.is_some() { Reject::TooFarToHear } else { Reject::NoEffect });
        }
        // Everything within reach is given up, or they would climb down again at once.
        let near = self.beast.x + READY_AHEAD;
        for site in self.route.sites.iter_mut().filter(|site| site.x < near) {
            site.marked = false;
        }
        self.call_home(trip);
        self.blow_horn();
        Ok(())
    }

    fn blow_horn(&mut self) {
        self.events.push(Event::Horn);
        // They have known that sign for three hundred years, and sleep on.
        if !self.relieve_ringer() {
            self.noise(NOISE_HORN);
        }
        self.grant_wish(Wish::Horn);
    }

    fn call_home(&mut self, concerns: impl Fn(Act) -> bool) {
        for person in self.people.iter_mut().filter(|person| concerns(person.act)) {
            person.act = match person.act {
                Act::ToLift { .. } => Act::Stand { left: 0 },
                Act::Descend { lift, .. } => Act::Ascend { lift },
                Act::Errand { lift } => person.way_home(lift),
                _ => Act::Home,
            };
        }
    }

    // ------------------------------------------------------ assignment

    pub(crate) fn assign_trips(&mut self) {
        if self.stores_full() || self.keeps_us_up().is_some() || !self.site_coming() {
            return;
        }
        let ropes: Vec<(u32, i32)> = self.town.ropes().collect();
        for (lift, rope) in &ropes {
            for index in 0..self.people.len() {
                let person = &self.people[index];
                if person.job == Some(*lift)
                    && Self::ready_to_gather(person)
                    && let Some(site) = self.pick_site(person, (*lift, *rope), false)
                {
                    self.people[index].act = Act::ToLift { lift: *lift, site };
                }
            }
        }
        for index in 0..self.people.len() {
            let person = &self.people[index];
            if !Self::may_help_gather(person) {
                continue;
            }
            let near = |(_, rope): &&(u32, i32)| (person.x - rope).abs();
            if let Some((lift, rope)) = ropes.iter().min_by_key(near)
                && let Some(site) = self.pick_site(person, (*lift, *rope), true)
            {
                self.people[index].act = Act::ToLift { lift: *lift, site };
            }
        }
    }

    /// Whoever has no task helps the gatherers, but only with what runs short.
    fn may_help_gather(person: &Resident) -> bool {
        person.job.is_none() && Self::ready_to_gather(person)
    }

    /// Too little for the next few minutes.
    fn runs_short(&self, good: Good) -> bool {
        match good {
            Good::Wood => self.stores.get(good) < WOOD_IS_SHORT,
            Good::Food => self.food_lasts() < FOOD_IS_LOW,
            Good::Stone | Good::Herbs => false,
        }
    }

    /// The chosen site that somebody at this rope goes for: first what the town
    /// runs short of, then where the fewest are, then what passes first.
    fn pick_site(&self, person: &Resident, (lift, rope): (u32, i32), helps: bool) -> Option<u32> {
        let (speed, tackle) = (self.expected_speed(), self.town.tackle(lift));
        let walk = ticks((person.x - rope).abs(), WALK) + if person.level > 0 { 60 } else { 0 };
        let chosen = self.route.sites.iter().filter(|site| site.marked).filter_map(|site| {
            let good = site.kind.spec().good.filter(|good| !self.has_plenty(*good))?;
            let short = self.runs_short(good);
            let crew = self.crew(site.id).count() as i32;
            let ahead = site.x - self.beast.x - rope - speed * walk;
            let goes = !helps || short && crew < HELPERS as i32;
            let goes = goes && site.amount > crew * site.kind.spec().hand && !self.hunted(Some(good));
            (goes && self.within_reach(ahead, speed, site.work(), tackle)).then_some((!short, crew, ahead, site.id))
        });
        chosen.min().map(|(_, _, _, site)| site)
    }

    // ------------------------------------------------------------ trip

    /// The rope that is quickest to reach from the ground: lift, distance to
    /// go (negative when it comes from behind) and ticks.
    pub(crate) fn best_rope(&self, x: i32, speed: i32) -> Option<(u32, i32, i32)> {
        let beast = self.expected_speed();
        self.town
            .ropes()
            .map(|(lift, rope)| {
                let gap = self.beast.x + rope - x;
                let time = if gap >= 0 { ticks(gap, speed - beast) } else { ticks(-gap, speed + beast) };
                (lift, gap, time)
            })
            .min_by_key(|(lift, gap, time)| (*time, gap.abs(), *lift))
    }

    /// Takes the rope of a lift if nobody else has just taken it.
    pub(crate) fn grab_rope(&mut self, lift: u32) -> bool {
        match self.town.get_mut(lift) {
            Some(lift) if lift.rope_wait == 0 => {
                lift.rope_wait = lift.tackle().gap;
                true
            }
            _ => false,
        }
    }

    /// Shows the rope of this lift in use.
    pub(crate) fn keep_rope_down(&mut self, lift: u32) {
        if let Some(lift) = self.town.get_mut(lift) {
            lift.at_post = lift.at_post.max(1);
        }
    }

    pub(crate) fn trip(&mut self, person: &mut Resident) {
        match person.act {
            Act::ToLift { lift, site } => self.head_for_lift(person, lift, site),
            Act::Descend { lift, site } => {
                self.keep_rope_down(lift);
                person.doing = Doing::Climb;
                person.h = (person.h - self.on_rope(self.town.tackle(lift).down)).max(0);
                if person.h == 0 {
                    person.place = Place::Ground;
                    person.x += self.beast.x;
                    person.breath = BREATH;
                    person.act = site.map_or(Act::Home, |site| Act::ToSite { site });
                }
            }
            Act::Ascend { lift } => self.ascend(person, lift),
            _ => self.on_ground(person),
        }
    }

    fn head_for_lift(&mut self, person: &mut Resident, lift: u32, site: u32) {
        let Some(rope) = self.town.rope(lift) else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        if !self.go(person, rope, 0, WALK) {
            return;
        }
        person.doing = Doing::Idle;
        person.dir = 1;
        let place = self.route.site(site).filter(|site| site.amount > 0);
        if self.hunted(place.and_then(|site| site.kind.spec().good)) || self.keeps_us_up().is_some() {
            person.act = Act::Stand { left: 10 };
            return;
        }
        let ahead = place.map(|site| site.x - self.beast.x - rope);
        if ahead.is_some_and(|ahead| ahead > self.reach_ahead()) {
            // The beast has stopped on the way there: waits with the rope at hand.
            return;
        }
        let (speed, tackle) = (self.expected_speed(), self.town.tackle(lift));
        let worth = place.zip(ahead).is_some_and(|(site, ahead)| self.within_reach(ahead, speed, site.work(), tackle));
        if !worth {
            person.act = Act::Stand { left: 5 };
        } else if self.grab_rope(lift) {
            (person.place, person.h) = (Place::Rope, 1_000);
            person.act = Act::Descend { lift, site: Some(site) };
        }
    }

    fn ascend(&mut self, person: &mut Resident, lift: u32) {
        self.keep_rope_down(lift);
        person.doing = Doing::Climb;
        person.h += self.on_rope(self.town.tackle(lift).up);
        if person.behind || person.fallen.is_some() {
            person.behind = false;
            person.fallen = None;
            person.swims = 0;
            self.events.push(Event::CaughtUp { name: person.name() });
        }
        if person.h >= 1_000 {
            (person.place, person.h, person.level) = (Place::Back, 0, 0);
            person.act = Act::Stand { left: 0 };
            // Whoever was called and comes back has breathed it before.
            if person.carry.is_some() && !self.wood_calls() {
                self.breathes_spores(person);
            }
        }
    }

    fn on_ground(&mut self, person: &mut Resident) {
        if person.x < self.route.frost_x {
            person.gone = Some(Loss::Frozen);
            return;
        }
        if person.x < self.beast.x + TAIL - BEHIND_LOST {
            person.gone = Some(person.fallen.unwrap_or(Loss::LeftBehind));
            return;
        }
        if !self.keeps_swimming(person) {
            return;
        }
        let loaded = person.carry.is_some();
        // Turns back as soon as catching up would take too long.
        let must_go =
            self.best_rope(person.x, self.rowed(RUN_LOADED)).is_none_or(|(_, gap, time)| gap > 0 && time >= TURN_BACK);
        let after = match person.act {
            Act::ToSite { site } | Act::Gather { site, .. } => self.route.site(site).and_then(|s| s.kind.spec().good),
            _ => None,
        };
        let flees = self.hunted(after) || self.turns_back_from_sand(person.life) || self.freezes_below();
        match person.act {
            Act::ToSite { site } if !must_go && !flees => {
                let Some((x, open)) = self.route.site(site).map(|s| (s.x, s.amount > 0 && s.marked)) else {
                    person.act = Act::Home;
                    return;
                };
                let spot = x + [-14_000, 12_000, -4_000, 20_000, -24_000][(person.id % 5) as usize];
                if !open {
                    person.act = Act::Home;
                } else if self.run(person, spot, loaded) {
                    person.face(x);
                    person.act = Act::Gather { site, left: 0 };
                }
            }
            Act::Gather { site, left } if !must_go && !flees => self.gather(person, site, left),
            _ => {
                person.act = Act::Home;
                self.run_home(person, loaded);
            }
        }
    }

    fn gather(&mut self, person: &mut Resident, id: u32, left: i32) {
        person.doing = Doing::Gather;
        person.breath = (person.breath + 1).min(BREATH);
        if self.route.site(id).is_some_and(|site| site.mirage) {
            // It takes them a while to believe their own hands.
            person.act = Act::Gather { site: id, left: left + 1 };
            if left >= MIRAGE_FOOLS {
                person.act = Act::Home;
                let fooled = self.crew(id).map(Resident::name).collect();
                self.see_through(id, fooled);
            }
            return;
        }
        let effort = share(self.effort(person), self.nimble());
        let more = self.hoisted(person.job);
        let found = self.route.site_mut(id).map(|site| (site.kind.spec(), site));
        let Some((&SiteSpec { good: Some(good), hand, pick, .. }, site)) = found else {
            person.act = Act::Home;
            return;
        };
        let pick = pick * 1_000;
        let left = if left <= 0 { left + pick } else { left } - effort;
        person.act = Act::Gather { site: id, left };
        if left > 0 {
            return;
        }
        let carried = person.carry.map_or(0, |(_, amount)| amount);
        if site.amount > 0 {
            site.amount -= 1;
            person.carry = Some((good, carried + 1));
            if site.amount == 0 {
                site.marked = false;
                self.events.push(Event::SiteEmpty { site: id });
            }
        }
        if site_done(self.route.site(id)) || carried + 1 >= hand + more {
            person.act = Act::Home;
        }
    }

    fn run_home(&mut self, person: &mut Resident, loaded: bool) {
        let speed = self.ground_speed(person, loaded);
        let Some((lift, gap, time)) = self.best_rope(person.x, speed) else {
            // No rope left: keep up with the beast and hope for a new one.
            let world = self.beast.x;
            self.run(person, world, loaded);
            self.check_behind(person, NEVER);
            return;
        };
        let rope = person.x + gap;
        if gap.abs() <= speed {
            person.doing = if self.beast.speed > 500 { Doing::Run } else { Doing::Idle };
            person.dir = 1;
            person.x = rope;
            if self.grab_rope(lift) {
                self.keep_rope_down(lift);
                person.x -= self.beast.x;
                (person.place, person.h) = (Place::Rope, 0);
                person.act = Act::Ascend { lift };
            }
            return;
        }
        self.run(person, rope, loaded);
        self.check_behind(person, time);
    }

    /// Raises the alarm once when somebody may not make it.
    fn check_behind(&mut self, person: &mut Resident, time: i32) {
        let last = self.town.ropes().map(|(_, rope)| rope).min().unwrap_or(0);
        if !person.behind && person.x < self.beast.x + last - BEHIND_WARN && time > BEHIND_TICKS {
            person.behind = true;
            self.events.push(Event::FallingBehind { name: person.name() });
        }
    }

    fn ground_speed(&self, person: &Resident, loaded: bool) -> i32 {
        if person.swims > 0 {
            return SWIMS;
        }
        self.rowed(match () {
            () if person.life < LIMPS_BELOW => RUN_LIMPING,
            // Rowing takes the breath away from nobody.
            () if person.breath == 0 && !self.at_sea() => RUN_WINDED,
            () if loaded => RUN_LOADED,
            () => RUN,
        })
    }

    /// One step on the ground. True once there.
    pub(crate) fn run(&mut self, person: &mut Resident, x: i32, loaded: bool) -> bool {
        let hurry = self.beast.speed > 500;
        let speed = if hurry || person.swims > 0 { self.ground_speed(person, loaded) } else { AMBLE };
        person.breath = if hurry { (person.breath - 1).max(0) } else { (person.breath + 2).min(BREATH) };
        let there = person.step_to(x, speed);
        person.doing = match () {
            () if person.swims > 0 => Doing::Swim,
            () if hurry && person.life >= LIMPS_BELOW => Doing::Run,
            () => person.gait(),
        };
        there
    }
}

fn site_done(site: Option<&Site>) -> bool {
    site.is_none_or(|site| site.amount == 0 || !site.marked)
}
