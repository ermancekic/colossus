//! Better grades of buildings: what may be improved, what that takes, and whose
//! name it bears afterwards. The numbers are in `tuning/upgrades.rs`.
//!
//! It goes like moving a building to where it stands already: everybody gets
//! out, it does nothing for a while, and builders come by themselves. Only a deck
//! goes on carrying what stands on it. Nobody can call it off.

use crate::Sim;
use crate::api::{BeastMotion, BuildingKind, BuildingSpec, Event, Good, Improvement, Loss, Reject};
use crate::beast::tires;
use crate::names;
use crate::town::{Building, Town};
use crate::tuning::*;

impl Loss {
    /// Everybody else went away, of their own will or with the clan.
    pub(crate) fn kills(self) -> bool {
        use Loss::*;
        !matches!(self, GaveUp | Given | Turned | WentAlone | Nursed | CameInSpring | Stayed | Taken)
    }
}

impl Building {
    /// The values of its kind and grade. While it is being improved they are those
    /// it will have.
    pub fn spec(&self) -> &'static BuildingSpec {
        improved_spec(self.kind).filter(|_| self.grade > 0).unwrap_or(spec_of(self.kind))
    }

    /// What it can be improved to.
    pub fn next_grade(&self) -> Option<&'static BuildingSpec> {
        improved_spec(self.kind).filter(|_| self.grade == 0)
    }

    /// Stands there in its better grade.
    pub fn improved(&self) -> bool {
        self.grade > 0 && !self.improving
    }

    pub fn tackle(&self) -> &'static Tackle {
        &TACKLE[usize::from(self.improved())]
    }

    /// The scaffold goes up. All the goods for it are in the building from now on.
    pub(crate) fn begin_improving(&mut self) {
        (self.grade, self.improving, self.moved) = (1, true, true);
        self.work_total = self.spec().build_ticks.cast_signed() * 1_000;
        self.work_left = self.work_total;
        (self.active, self.at_post, self.rope_wait) = (0, 0, 0);
    }
}

impl Town {
    pub fn tackle(&self, lift: u32) -> &'static Tackle {
        self.get(lift).map_or(&TACKLE[0], Building::tackle)
    }

    /// Stands on nothing but Braced Decks.
    pub fn on_braced_deck(&self, building: &Building) -> bool {
        let braced = |col| {
            let mut decks = self.buildings.iter().filter(|deck| deck.kind == BuildingKind::Deck && deck.improved());
            decks.any(|deck| deck.columns().contains(&col))
        };
        building.level > 0 && building.columns().all(braced)
    }
}

impl Sim {
    /// Goods are a separate question.
    fn may_improve(&self, id: u32) -> Result<&'static BuildingSpec, Reject> {
        let building = self.town.get(id).ok_or(Reject::UnknownId)?;
        let next = building.next_grade().ok_or(Reject::NoEffect)?;
        let whole = building.done() && building.hp >= REPAIR_BELOW * 1_000 && building.fire == 0;
        if !whole || self.war.raid.is_some() || self.beast.motion == BeastMotion::Shaking {
            return Err(Reject::NotReady);
        }
        if building.kind == BuildingKind::Lift && self.needs_rope(building) {
            return Err(Reject::RopeInUse);
        }
        Ok(next)
    }

    /// Somebody hangs on it, or it is the only way up for somebody who is down there.
    fn needs_rope(&self, lift: &Building) -> bool {
        lift.at_post > 0 || self.is_last_way_up(lift)
    }

    pub(crate) fn is_last_way_up(&self, lift: &Building) -> bool {
        let last = lift.usable() && self.town.ropes().count() == 1;
        last && (self.people.iter().any(|person| !person.on_back()) || self.guests.iter().any(|guest| guest.coming()))
    }

    pub(crate) fn improve(&mut self, id: u32) -> Result<(), Reject> {
        let next = self.may_improve(id)?;
        let cost = self.costs(next.cost);
        let missing = self.stores.missing(cost);
        if missing != [0; 4] {
            return Err(Reject::NotEnough { missing });
        }
        self.stores.pay(cost);
        self.raise_scaffold(id);
        self.events.push(Event::BuildingPlaced { id, kind: next.kind });
        Ok(())
    }

    fn raise_scaffold(&mut self, id: u32) {
        let Some(building) = self.town.get_mut(id) else { return };
        building.begin_improving();
        if building.kind != BuildingKind::Deck {
            self.clear_building(id);
        }
        self.free_crew(id);
    }

    /// What improving a building takes and does. `None` if there is nothing better.
    pub fn improvement(&self, id: u32) -> Option<Improvement> {
        let usual = self.town.get(id)?.next_grade()?;
        let spec = BuildingSpec { cost: self.costs(usual.cost), ..usual.clone() };
        // On a copy it is simply done, so whatever is told here comes true.
        let mut then = self.clone();
        then.stores.amounts = self.stores.after(spec.cost);
        then.raise_scaffold(id);
        then.assign_builders();
        let (balance, comfort) = (then.balance(), then.comfort());
        let load = balance.load(comfort);
        Some(Improvement {
            missing: self.stores.missing(spec.cost),
            spec,
            lean: balance.lean(comfort),
            load,
            tires: tires(self.felt(load)),
            ticks: then.town.get(id).and_then(|site| then.ready_in(site)),
            spare_wood: then.stores.get(Good::Wood) - then.burn_price(),
            blocked: self.may_improve(id).err(),
        })
    }

    /// Somebody has worked on it. True once it is done, and then the sign goes up.
    pub(crate) fn improve_on(&mut self, id: u32, name: u32, effort: i32) -> bool {
        let Some(building) = self.town.get_mut(id) else { return true };
        building.work_left = (building.work_left - effort).max(0);
        match building.hands.iter_mut().find(|(hand, _)| *hand == name) {
            Some((_, work)) => *work += effort,
            None => building.hands.push((name, effort)),
        }
        if !building.done() {
            return false;
        }
        (building.improving, building.moved) = (false, false);
        let (kind, hands) = (building.kind, std::mem::take(&mut building.hands));
        let name = self.namesake(hands);
        let free = self.free_hands();
        if let Some(building) = self.town.get_mut(id) {
            building.name = Some(name);
            // A new place is only filled at once if that leaves a whole crew of
            // builders. Otherwise it stays open until somebody is sent there.
            let slots = building.spec().slots;
            let wanted = (building.wanted + slots - spec_of(kind).slots).min(slots);
            if free >= usize::from(wanted) + BUILDERS {
                building.wanted = wanted;
            }
        }
        self.events.push(Event::BuildingImproved { id, kind, name: names::person(name) });
        true
    }

    /// The last of our dead whose name no building has got yet, or else whoever has
    /// worked on it most, or who has been aboard for longest. Nobody gets a second
    /// one while there is somebody without.
    fn namesake(&mut self, mut hands: Vec<(u32, i32)>) -> u32 {
        hands.sort_by_key(|(_, work)| -work);
        let dead = self.town.owed.iter().rev();
        let built = hands.iter().map(|(name, _)| name);
        let aboard = self.people.iter().map(|person| person.name);
        let names = dead.chain(built).copied().chain(aboard);
        let ranked: Vec<u32> = names.filter(|name| *name != names::NAMELESS).collect();
        let free = |name: &&u32| self.town.buildings.iter().all(|building| building.name != Some(**name));
        let name = ranked.iter().find(free).or(ranked.first()).copied().unwrap_or_default();
        self.town.owed.retain(|owed| *owed != name);
        name
    }
}
