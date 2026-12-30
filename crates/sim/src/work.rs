//! Jobs at the buildings, and who gets which job, home and building site.

use crate::Sim;
use crate::api::{BeastMotion, Bond, BuildingKind, Doing, Event, Good, Job, Place, Reject, SkyPower, Trouble};
use crate::beast::share;
use crate::people::{Act, Resident};
use crate::town::Building;
use crate::tuning::*;

/// A ladder is as long as so much way, on average with the way to it.
const LADDER_WAY: i32 = 60_000;
/// Rank of the weapons among all posts, see [`Sim::vacancy`].
const WEAPONS: u8 = 1;

impl Job {
    pub fn fights(self) -> bool {
        self >= Job::Guard
    }
}

impl Sim {
    pub(crate) fn work(&mut self, person: &mut Resident, at: u32, x: i32, left: i32) {
        let post = self.town.get(at).filter(|building| building.usable() && person.job == Some(at));
        let Some(building) = post else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        let (kind, level, center) = (building.kind, building.level, building.center());
        if kind == BuildingKind::Guardhouse {
            if let Some(building) = self.town.get_mut(at) {
                building.at_post += 1;
            }
            self.patrol(person, at, x, left);
            return;
        }
        if !person.is_in(x, level) && !self.go(person, x, level, WALK) {
            return;
        }
        if let Some(building) = self.town.get_mut(at) {
            building.at_post += 1;
        }
        person.doing = Doing::Work;
        let mut next = Act::Work { at, x, left: left - self.effort(person) };
        match kind {
            BuildingKind::Garden => {
                if let Some(harvest) = self.garden(person, at) {
                    next = harvest;
                } else if left <= 0 {
                    // On to the next bed.
                    let x = center + [-18_000, 0, 18_000][self.rng.below(3) as usize];
                    next = Act::Work { at, x, left: self.rng.range((40, 90)) * 1_000 };
                }
            }
            BuildingKind::Lodge => {
                person.place = Place::Inside;
                if let Some(who) = self.patient(person) {
                    next = Act::Tend { who, left: TEND_TICKS };
                } else if left <= 0 {
                    if !self.minds_ward(person, at) {
                        self.keeper_acts(person);
                    }
                    next = Act::Work { at, x, left: KEEPER_TICKS * 1_000 };
                }
            }
            BuildingKind::Kitchen => person.place = Place::Inside,
            BuildingKind::Nest => {
                let left = self.man_nest(person, level, left);
                next = Act::Work { at, x, left: left - self.effort(person) };
            }
            BuildingKind::Ballista => self.man_ballista(person, at),
            BuildingKind::Kettle => self.man_kettle(person, at),
            _ => person.dir = 1,
        }
        person.act = next;
    }

    /// Growth in the beds per tick for one pair of hands, 0 while the frost is too
    /// close. Under glass it is all the same what comes from the sky.
    fn garden_grows(&self, garden: &Building) -> i32 {
        if garden.improved() {
            share(GARDEN_GROWS, GLASS_GROWS)
        } else if self.cold() > HURT_COLD_ABOVE {
            0
        } else {
            self.climate().of(SkyPower::Garden, GARDEN_GROWS)
        }
    }

    /// Tends the beds. Returns the way to the store when they are ripe.
    fn garden(&mut self, person: &mut Resident, at: u32) -> Option<Act> {
        let grows = self.town.get(at).map_or(0, |garden| self.garden_grows(garden));
        if grows == 0 {
            person.doing = Doing::Idle;
            return None;
        }
        let full = self.stores_full();
        let to = self.nearest_store(person);
        let effort = self.effort(person);
        let garden = self.town.get_mut(at)?;
        garden.growth = (garden.growth + share(grows, effort)).min(FULL);
        if garden.growth < FULL || full {
            return None;
        }
        garden.growth = 0;
        let fresh = if self.town.is_helped(at, Bond::Fresh) { FRESH_MORE } else { 0 };
        person.carry = Some((Good::Food, GARDEN_HARVEST + fresh));
        if self.town.is_helped(at, Bond::Herbs) && self.rng.chance(HERB_CHANCE) {
            self.pick_herb(person.x);
        }
        to.map(|to| Act::Haul { to })
    }

    /// The keepers next door know what grows between the beds.
    fn pick_herb(&mut self, x: i32) {
        let amount = self.stores.add(Good::Herbs, 1, self.town.capacity());
        if amount > 0 {
            self.record.gathered[Good::Herbs.index()] += amount;
            self.events.push(Event::Delivered { good: Good::Herbs, amount, x });
        }
    }

    /// Angry, or about to shake itself.
    pub(crate) fn beast_is_upset(&self) -> bool {
        self.beast.anger >= KEEPER_HERB_ANGER || self.beast.motion == BeastMotion::Bristling
    }

    /// One keeper has to stay with those who lie in an Infirmary, unless the beast is
    /// upset.
    fn minds_ward(&self, keeper: &Resident, at: u32) -> bool {
        let first = self.people.iter().filter(|person| person.job == Some(at)).map(|person| person.id).min();
        first == Some(keeper.id) && self.lie_apart_in(at).next().is_some() && !self.beast_is_upset()
    }

    /// Whatever the beast needs most.
    fn keeper_acts(&mut self, person: &Resident) {
        if self.stage() >= 3 {
            return;
        }
        let herbs = self.stores.get(Good::Herbs) > self.herbs_for_bloom();
        let spare = self.stores.get(Good::Food) - i32::from(self.stores.reserve);
        let upset = self.beast_is_upset();
        if !upset && self.beast.satiety < KEEPER_FEEDS_BELOW && spare > 0 {
            let food = self.stores.take(Good::Food, spare.min(KEEPER_PORTION));
            self.beast.eat(food, self.mash_value());
            self.record.eaten_by_beast += food;
            self.events.push(Event::Fed { food, by_keepers: true });
        } else if !upset && self.beast.health < KEEPER_HEALS_BELOW && herbs {
            self.stores.take(Good::Herbs, 1);
            let heals = share(share(HERB_HEALS, self.effort(person)), self.healing());
            self.beast.health = (self.beast.health + heals).min(FULL);
            self.events.push(Event::Healed);
        } else {
            let twice = if upset && herbs { 1 + self.stores.take(Good::Herbs, 1) } else { 1 };
            self.beast.soothe(KEEPER_SOOTHES * twice);
            self.beast.calm(KEEPER_CALMS * twice);
        }
    }

    // ------------------------------------------------------ assignments

    pub(crate) fn phase_assign(&mut self) {
        if self.tick.is_multiple_of(10) {
            self.assign_homes();
            self.fill_jobs();
        }
        if self.tick.is_multiple_of(5) && self.beast.motion != BeastMotion::Shaking && !self.beast.bracing {
            self.assign_alarm();
            self.tie_rope();
            self.assign_builders();
            self.assign_trips();
        }
        self.wait_for_builders();
    }

    /// In a fight, and while everybody holds on, a building site waits as well, but
    /// then there are other worries.
    fn wait_for_builders(&mut self) {
        let busy = self.war.alarm() || self.beast.bracing || self.beast.motion == BeastMotion::Shaking;
        for index in 0..self.town.buildings.len() {
            let site = &self.town.buildings[index];
            let attended = site.done() || self.people.iter().any(|person| person.builds() == Some(site.id));
            let waits = if attended { 0 } else { site.waits + u32::from(!busy) };
            self.town.buildings[index].waits = waits;
        }
    }

    fn assign_homes(&mut self) {
        if self.people.iter().all(|person| person.home.is_some()) {
            return;
        }
        for index in 0..self.town.buildings.len() {
            let house = &self.town.buildings[index];
            if !house.usable() || house.rag {
                continue;
            }
            let (id, beds) = (house.id, house.spec().beds as usize);
            let taken = self.people.iter().filter(|person| person.home == Some(id)).count();
            for person in self.people.iter_mut().filter(|p| p.home.is_none()).take(beds.saturating_sub(taken)) {
                person.home = Some(id);
            }
        }
    }

    pub(crate) fn workers(&self, building: u32) -> usize {
        self.people.iter().filter(|person| person.job == Some(building)).count()
    }

    pub(crate) fn free_hands(&self) -> usize {
        self.people.iter().filter(|person| person.job.is_none()).count()
    }

    /// Something is waiting to be put up.
    fn builds_something(&self) -> bool {
        self.town.buildings.iter().any(|building| !building.done())
    }

    /// Somebody whose own work can wait: gatherers until a chosen site comes up,
    /// guards in times of peace.
    pub(crate) fn may_help_out(&self, person: &Resident) -> bool {
        match self.post_of(person) {
            Some(BuildingKind::Lift) => !self.site_within(LAY_DOWN_TOOLS),
            Some(BuildingKind::Guardhouse) => !self.in_danger(),
            _ => false,
        }
    }

    /// Takes the nearest free person.
    fn hire(&mut self, building: u32) -> bool {
        let Some(x) = self.town.get(building).map(Building::center) else { return false };
        // Somebody in the middle of building something is the last choice, but for whoever
        // lies there wounded and could not begin.
        let busy = |person: &Resident| match person.act {
            Act::Down { .. } | Act::Recover { .. } => 2,
            Act::Build { .. } => 1,
            _ => 0,
        };
        let Some(kind) = self.town.get(building).map(|building| building.kind) else { return false };
        let nearest = self
            .people
            .iter_mut()
            .filter(|p| p.fits(kind))
            .min_by_key(|p| (p.kept_free > 0, busy(p), (p.x - x).abs(), p.id));
        let Some(person) = nearest else { return false };
        (person.job, person.kept_free) = (Some(building), 0);
        let (id, trade) = (person.id, self.town.get(building).and_then(|building| spec_of(building.kind).job));
        self.note_trade(id, trade);
        true
    }

    /// Vacancies are filled as long as one pair of hands stays free, and while
    /// there is something to build a whole crew, counting those who help out.
    fn fill_jobs(&mut self) {
        let builds = self.builds_something();
        for person in self.people.iter_mut().filter(|_| !builds) {
            person.kept_free = person.kept_free.saturating_sub(10);
        }
        let helpers = self.people.iter().filter(|person| self.may_help_out(person)).count();
        let stay = if builds { BUILDERS.saturating_sub(helpers).max(1) } else { 1 };
        let kept = self.people.iter().filter(|person| person.job.is_none() && person.kept_free > 0).count();
        while let Some((rank, id)) = self.vacancy() {
            // A weapon that nobody stands at is worth the last pair of hands.
            let stay = if rank == WEAPONS && !builds { kept } else { stay.max(kept) };
            if self.free_hands() <= stay || !self.hire(id) {
                return;
            }
        }
    }

    /// The post that somebody is most wanted at, and its rank: first a crew for the
    /// rope, then one for every weapon and every other post that stands empty, then
    /// all the rest.
    fn vacancy(&self) -> Option<(u8, u32)> {
        let open = |building: &Building| {
            let workers = self.workers(building.id);
            let taken = !building.usable() || workers >= usize::from(building.wanted);
            // Whoever is kept free by an order stays free, also where nobody else would do.
            if taken || !self.people.iter().any(|person| person.fits(building.kind) && person.kept_free == 0) {
                return None;
            }
            let first_rope = building.kind == BuildingKind::Lift
                && !self.people.iter().any(|p| p.job != Some(building.id) && self.post_of(p) == Some(building.kind));
            let rank = match workers {
                _ if first_rope => 0,
                0 if spec_of(building.kind).job.is_some_and(Job::fights) => WEAPONS,
                0 if building.kind != BuildingKind::Lift => 2,
                _ => 3,
            };
            Some((rank, building.id))
        };
        self.town.buildings.iter().filter_map(open).min()
    }

    pub(crate) fn set_workers(&mut self, id: u32, count: u8) -> Result<(), Reject> {
        let building = self.town.get(id).ok_or(Reject::UnknownId)?;
        if count > building.spec().slots {
            return Err(Reject::OutOfBounds);
        }
        let ready = building.usable();
        let now = self.workers(id);
        // Nobody is sent to a building site, but whoever still belongs there can go.
        let settled = if ready { now == usize::from(count) } else { now <= usize::from(count) };
        if building.wanted == count && settled {
            return Err(Reject::NoEffect);
        }
        let kind = building.kind;
        if ready && usize::from(count) > now && !self.people.iter().any(|person| person.fits(kind)) {
            return Err(Reject::NoHands);
        }
        if let Some(building) = self.town.get_mut(id) {
            building.wanted = count;
        }
        if ready {
            for _ in now..usize::from(count) {
                self.hire(id);
            }
        }
        // The last to come are the first to go; whoever is on the ground finishes the trip.
        for person in self.people.iter_mut().rev().filter(|p| p.job == Some(id)).take(now.saturating_sub(count.into()))
        {
            (person.job, person.kept_free) = (None, KEPT_FREE);
        }
        Ok(())
    }

    /// Closes posts that a building does not have any more, for a save from a time when it had
    /// more of them. The last to come go.
    pub(crate) fn close_posts(&mut self) {
        for building in &mut self.town.buildings {
            let slots = building.spec().slots;
            if building.wanted <= slots {
                continue;
            }
            building.wanted = slots;
            let mut crew = self.people.iter_mut().filter(|person| person.job == Some(building.id));
            crew.by_ref().take(slots.into()).for_each(drop);
            crew.for_each(|person| person.job = None);
        }
    }

    /// Wood that may go into repairs: what a new lift needs is kept as long as
    /// there is none, and what the next fire on the road needs while the frost is
    /// not far.
    pub(crate) fn spare_wood(&self) -> i32 {
        let lift = self.town.buildings.iter().any(|building| building.kind == BuildingKind::Lift);
        let kept = if lift { 0 } else { self.costs(spec_of(BuildingKind::Lift).cost)[Good::Wood.index()] };
        // Without a rope nothing comes up any more, so that is mended first.
        let hunted = self.route.lead(self.beast.x) < KEEPS_FIRE_WOOD && self.town.ropes().next().is_some();
        let fire = if hunted { self.burn_price() } else { 0 };
        (self.stores.get(Good::Wood) - kept.max(fire)).max(0)
    }

    /// Ticks until a building site is finished if its crew goes on like this, those
    /// on their way there included. `None` without one.
    pub(crate) fn ready_in(&self, site: &Building) -> Option<u32> {
        // When each of them is there, and what they do in a tick from then on.
        let comes = |person: &Resident| match person.act {
            Act::Build { at, x } if at == site.id => {
                let ladder = i32::from(person.level.abs_diff(site.level)) * LADDER_WAY;
                let effort = self.effort(person);
                Some((((person.x - x).abs() + ladder) / share(WALK, effort), effort))
            }
            _ => None,
        };
        let mut crew: Vec<(i32, i32)> = self.people.iter().filter_map(comes).collect();
        crew.sort_unstable();
        let (mut ticks, mut left, mut effort) = (0, site.work_left, 0);
        for (comes, hands) in crew {
            let done = effort * (comes - ticks);
            if effort > 0 && done >= left {
                break;
            }
            (ticks, left, effort) = (comes, left - done, effort + hands);
        }
        (effort > 0).then(|| ticks.cast_unsigned() + left.cast_unsigned().div_ceil(effort.cast_unsigned()))
    }

    pub(crate) fn wants_hands(&self, site: &Building) -> bool {
        let crew = self.people.iter().filter(|person| person.builds() == Some(site.id)).count();
        site.needs_hands(self.spare_wood()) && crew < BUILDERS
    }

    /// Whoever leaves the fewest gaps goes: rather one of two gardeners than the
    /// only cook, and nobody from a weapon while there is danger. Those whose own
    /// work can wait come by themselves.
    pub(crate) fn call_hands(&mut self, id: u32) -> Result<(), Reject> {
        let site = self.town.get(id).ok_or(Reject::UnknownId)?;
        if !self.wants_hands(site) {
            return Err(Reject::NoEffect);
        }
        let x = site.center();
        let fights =
            |person: &Resident| self.post_of(person).is_some_and(|kind| spec_of(kind).job.is_some_and(Job::fights));
        let gap = |person: &Resident| person.job.is_some_and(|job| self.workers(job) == 1);
        let spared = (self.people.iter().enumerate())
            .filter(|(_, person)| person.job.is_some() && !self.may_help_out(person) && person.builds().is_none())
            .filter(|(_, person)| person.on_back() && person.life >= LIMPS_BELOW && person.gone.is_none())
            .filter(|(_, person)| !(fights(person) && self.in_danger()))
            .min_by_key(|(_, person)| (gap(person), (person.x - x).abs(), person.id))
            .map(|(index, _)| index);
        let person = &mut self.people[spared.ok_or(Reject::NoHands)?];
        (person.job, person.kept_free) = (None, KEPT_FREE);
        person.act = Act::Build { at: id, x };
        Ok(())
    }

    /// The lift that is mended before anything else, because no other has a rope that holds.
    pub(crate) fn torn_rope(&self) -> Option<&Building> {
        let torn = |lift: &&Building| lift.is_tied_up() && lift.done() && lift.fire == 0;
        let holds = self.town.ropes().next().is_some();
        self.town.buildings.iter().filter(torn).max_by_key(|lift| (lift.hp, lift.id)).filter(|_| !holds)
    }

    /// Without a rope nobody comes up any more. Two tie the broken one together, whatever
    /// else they have to do, unless they bear arms.
    fn tie_rope(&mut self) {
        let Some((id, x)) = self.torn_rope().map(|lift| (lift.id, lift.center())) else { return };
        let crew = self.people.iter().filter(|person| person.builds() == Some(id)).count();
        for _ in crew..ROPE_CREW {
            let looks_up = |person: &Resident| {
                let drops = matches!(person.act, Act::Work { .. } | Act::Build { .. } | Act::Hide { .. });
                (person.available() || drops) && person.builds() != Some(id)
            };
            let fit = |person: &Resident| {
                person.on_back() && person.gone.is_none() && person.life >= DOWN_BELOW && !person.blooms()
            };
            let hands = (self.people.iter().enumerate())
                .filter(|(_, person)| looks_up(person) && fit(person) && !self.bears_arms(person))
                .min_by_key(|(_, person)| (person.job.is_some(), (person.x - x).abs(), person.id))
                .map(|(index, _)| index);
            let Some(index) = hands else { return };
            self.people[index].act = Act::Build { at: id, x };
        }
    }

    /// Free hands first, then those whose own work can wait.
    pub(crate) fn assign_builders(&mut self) {
        let wood = self.spare_wood();
        // The rope first, then new buildings, then repairs, in the order they were
        // asked for.
        let quiet = self.lets_repairs_rest(false);
        let mut sites: Vec<(bool, bool, usize)> = (self.town.buildings.iter().enumerate())
            .filter(|(_, site)| site.needs_hands(wood) && !(quiet && site.done()))
            .map(|(index, site)| (site.kind != BuildingKind::Lift || site.usable(), site.done(), index))
            .collect();
        sites.sort_unstable();
        for (_, _, index) in sites {
            let site = &self.town.buildings[index];
            let (id, x, level, reach) = (site.id, site.center(), site.level, site.width() / 2 - 5_000);
            let crew: Vec<i32> = (self.people.iter())
                .filter_map(|person| match person.act {
                    Act::Build { at, x } if at == id => Some(x),
                    _ => None,
                })
                .collect();
            let spots = [-reach, reach, 4_000].map(|side| x + side);
            let mut spots: Vec<i32> = spots.into_iter().filter(|spot| !crew.contains(spot)).collect();
            for _ in crew.len()..BUILDERS {
                let near = |p: &Resident| (p.x - x).abs() + i32::from(p.level.abs_diff(level)) * LADDER_WAY;
                let hands = (self.people.iter().enumerate())
                    .filter(|(_, person)| match person.act {
                        Act::Work { .. } => person.on_back() && person.life >= LIMPS_BELOW,
                        _ => person.available(),
                    })
                    .filter(|(_, person)| person.job.is_none() || self.may_help_out(person))
                    .min_by_key(|(_, person)| (person.job.is_some(), near(person), person.id))
                    .map(|(index, _)| index);
                let Some(index) = hands else { return };
                let person = &mut self.people[index];
                // Whoever stands there already stays there, and nobody has to get past somebody else.
                spots.sort_by_key(|spot| (spot - person.x).abs());
                person.act = Act::Build { at: id, x: spots.remove(0) };
            }
        }
    }

    /// The posts that should have somebody but have nobody, once there is nobody
    /// left who would be sent there.
    pub(crate) fn unmanned(&self) -> Vec<u32> {
        if self.builds_something() {
            return Vec::new();
        }
        let spare = |kind: BuildingKind| self.people.iter().filter(|person| person.fits(kind)).count() > 1;
        let empty = |building: &&Building| {
            building.usable() && building.wanted > 0 && self.workers(building.id) == 0 && !spare(building.kind)
        };
        self.town.buildings.iter().filter(empty).map(|building| building.id).collect()
    }

    /// It should be mended, and nobody does it: what wood there is belongs to the next fire.
    fn wears_on(&self, building: &Building) -> bool {
        building.hp < REPAIR_BELOW * 1_000 && building.fire == 0 && !building.needs_hands(self.spare_wood())
    }

    /// It should be mended, and there is wood, but somebody would hear it.
    fn nobody_hammers(&self, building: &Building) -> bool {
        let worked_on = || self.people.iter().any(|person| person.builds() == Some(building.id));
        building.needs_hands(self.spare_wood()) && self.lets_repairs_rest(false) && !worked_on()
    }

    pub(crate) fn trouble(&self, building: &Building) -> Option<Trouble> {
        let slots = building.spec().slots;
        if !building.done() {
            Some(Trouble::Unfinished)
        } else if building.broken() {
            Some(Trouble::Damaged)
        } else if self.beast.bracing && slots > 0 {
            Some(Trouble::Bracing)
        } else if slots > 0 && self.workers(building.id) == 0 {
            Some(Trouble::NoWorkers)
        } else if slots > 0 && self.people.iter().filter(|p| p.job == Some(building.id)).all(Resident::lies_ill) {
            Some(Trouble::Ill)
        } else {
            match building.kind {
                BuildingKind::Garden if self.garden_grows(building) == 0 => {
                    let cold = self.cold() > HURT_COLD_ABOVE;
                    Some(if cold { Trouble::TooCold } else { Trouble::Barren })
                }
                BuildingKind::Garden | BuildingKind::Lift | BuildingKind::Store if self.stores_full() => {
                    Some(Trouble::StoresFull)
                }
                BuildingKind::Hearth | BuildingKind::Kitchen if self.stores.get(Good::Food) == 0 => {
                    Some(Trouble::NoFood)
                }
                BuildingKind::Lodge if self.stage() >= 3 => Some(Trouble::Afraid),
                BuildingKind::Lodge if self.stores.get(Good::Herbs) == 0 => Some(Trouble::NoHerbs),
                _ if self.wears_on(building) => Some(Trouble::Worn),
                _ if self.nobody_hammers(building) => Some(Trouble::Hushed),
                _ => None,
            }
        }
    }
}
