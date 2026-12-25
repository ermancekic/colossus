//! Jobs at the buildings, and who gets which job, home and building site.

use crate::Sim;
use crate::api::{BeastMotion, BuildingKind, Doing, Event, Good, Place, Reject, Trouble};
use crate::beast::share;
use crate::people::{Act, Resident};
use crate::town::Building;
use crate::tuning::*;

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
                    self.keeper_acts(person);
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

    /// Tends the beds. Returns the way to the store when they are ripe.
    fn garden(&mut self, person: &mut Resident, at: u32) -> Option<Act> {
        if self.cold() > HURT_COLD_ABOVE {
            person.doing = Doing::Idle;
            return None;
        }
        let full = self.stores_full();
        let to = self.nearest_store(person);
        let effort = self.effort(person);
        let garden = self.town.get_mut(at)?;
        garden.growth = (garden.growth + share(GARDEN_GROWS, effort)).min(FULL);
        if garden.growth < FULL || full {
            return None;
        }
        garden.growth = 0;
        person.carry = Some((Good::Food, GARDEN_HARVEST));
        to.map(|to| Act::Haul { to })
    }

    /// Whatever the beast needs most.
    fn keeper_acts(&mut self, person: &Resident) {
        if self.stage() >= 3 {
            return;
        }
        let herbs = self.stores.get(Good::Herbs) > 0;
        let spare = self.stores.get(Good::Food) - i32::from(self.stores.reserve);
        let upset = self.beast.anger >= KEEPER_HERB_ANGER || self.beast.motion == BeastMotion::Bristling;
        if !upset && self.beast.satiety < KEEPER_FEEDS_BELOW && spare > 0 {
            let food = self.stores.take(Good::Food, spare.min(KEEPER_PORTION));
            self.beast.eat(food, self.food_value());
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
            self.assign_builders();
            self.assign_trips();
        }
    }

    fn assign_homes(&mut self) {
        if self.people.iter().all(|person| person.home.is_some()) {
            return;
        }
        for index in 0..self.town.buildings.len() {
            let house = &self.town.buildings[index];
            if !house.usable() {
                continue;
            }
            let (id, beds) = (house.id, spec_of(house.kind).beds as usize);
            let taken = self.people.iter().filter(|person| person.home == Some(id)).count();
            for person in self.people.iter_mut().filter(|p| p.home.is_none()).take(beds.saturating_sub(taken)) {
                person.home = Some(id);
            }
        }
    }

    fn workers(&self, building: u32) -> usize {
        self.people.iter().filter(|person| person.job == Some(building)).count()
    }

    fn free_hands(&self) -> usize {
        self.people.iter().filter(|person| person.job.is_none()).count()
    }

    /// Takes the nearest free person.
    fn hire(&mut self, building: u32) -> bool {
        let Some(x) = self.town.get(building).map(Building::center) else { return false };
        // Somebody in the middle of building something is the last choice.
        let busy = |person: &Resident| matches!(person.act, Act::Build { .. });
        let nearest =
            self.people.iter_mut().filter(|p| p.job.is_none()).min_by_key(|p| (busy(p), (p.x - x).abs(), p.id));
        let Some(person) = nearest else { return false };
        person.job = Some(building);
        let (id, trade) = (person.id, self.town.get(building).and_then(|building| spec_of(building.kind).job));
        self.note_trade(id, trade);
        true
    }

    /// Vacancies are filled as long as one pair of hands stays free.
    fn fill_jobs(&mut self) {
        for index in 0..self.town.buildings.len() {
            let building = &self.town.buildings[index];
            let (id, wanted) = (building.id, usize::from(building.wanted));
            if !building.usable() || wanted == 0 {
                continue;
            }
            for _ in self.workers(id)..wanted {
                if self.free_hands() <= 1 || !self.hire(id) {
                    return;
                }
            }
        }
    }

    pub(crate) fn set_workers(&mut self, id: u32, count: u8) -> Result<(), Reject> {
        let building = self.town.get(id).ok_or(Reject::UnknownId)?;
        if count > spec_of(building.kind).slots {
            return Err(Reject::OutOfBounds);
        }
        let ready = building.usable();
        let now = self.workers(id);
        let unchanged = building.wanted == count && (now == usize::from(count) || !ready);
        if unchanged {
            return Err(Reject::NoEffect);
        }
        if ready && usize::from(count) > now && self.free_hands() == 0 {
            return Err(Reject::NoHands);
        }
        if let Some(building) = self.town.get_mut(id) {
            building.wanted = count;
        }
        if ready {
            for _ in now..usize::from(count) {
                self.hire(id);
            }
            // The last to come are the first to go; whoever is on the ground finishes the trip.
            for person in
                self.people.iter_mut().rev().filter(|p| p.job == Some(id)).take(now.saturating_sub(count.into()))
            {
                person.job = None;
            }
        }
        Ok(())
    }

    fn assign_builders(&mut self) {
        let wood = self.stores.get(Good::Wood);
        // New buildings first, then repairs, in the order they were asked for.
        for repairs in [false, true] {
            for index in 0..self.town.buildings.len() {
                let site = &self.town.buildings[index];
                if site.done() != repairs || !site.needs_hands(wood) {
                    continue;
                }
                let (id, x, level, reach) = (site.id, site.center(), site.level, site.width() / 2 - 5_000);
                let crew = self.people.iter().filter(|p| matches!(p.act, Act::Build { at, .. } if at == id)).count();
                for turn in crew..BUILDERS {
                    let free = self
                        .people
                        .iter_mut()
                        .filter(|p| p.job.is_none() && p.available())
                        .min_by_key(|p| ((p.x - x).abs() + i32::from(p.level.abs_diff(level)) * 60_000, p.id));
                    let Some(person) = free else { return };
                    person.act = Act::Build { at: id, x: x + [-reach, reach, 4_000][turn] };
                }
            }
        }
    }

    pub(crate) fn trouble(&self, building: &Building) -> Option<Trouble> {
        let slots = spec_of(building.kind).slots;
        if !building.done() {
            Some(Trouble::Unfinished)
        } else if building.broken() {
            Some(Trouble::Damaged)
        } else if self.beast.bracing && slots > 0 {
            Some(Trouble::Bracing)
        } else if slots > 0 && self.workers(building.id) == 0 {
            Some(Trouble::NoWorkers)
        } else {
            match building.kind {
                BuildingKind::Garden if self.cold() > HURT_COLD_ABOVE => Some(Trouble::TooCold),
                BuildingKind::Garden | BuildingKind::Lift | BuildingKind::Store if self.stores_full() => {
                    Some(Trouble::StoresFull)
                }
                BuildingKind::Hearth | BuildingKind::Kitchen if self.stores.get(Good::Food) == 0 => {
                    Some(Trouble::NoFood)
                }
                BuildingKind::Lodge if self.stage() >= 3 => Some(Trouble::Afraid),
                BuildingKind::Lodge if self.stores.get(Good::Herbs) == 0 => Some(Trouble::NoHerbs),
                _ => None,
            }
        }
    }
}
