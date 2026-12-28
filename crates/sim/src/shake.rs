//! The great shake: what flies off, and who.

use crate::Sim;
use crate::api::{BuildingKind, Event, Grudge, Loss};
use crate::beast::share;
use crate::town::Building;
use crate::tuning::*;

/// Buildings are hit one after the other, starting at this tick.
const FIRST_HIT: u32 = 4;
const HIT_GAP: u32 = 2;

impl Sim {
    pub(crate) fn begin_shake(&mut self) {
        for building in &mut self.town.buildings {
            building.shaken = false;
        }
        (self.shaken_off.buildings, self.shaken_off.people) = (0, 0);
        self.record.shakes += u32::from(!self.war.ordered);
        self.noise(NOISE_SHAKE);
        self.events.push(Event::ShakeBegins);
    }

    /// One tick of shaking. The upper and outer buildings are hit first.
    pub(crate) fn shake(&mut self) {
        let age = self.beast.motion_age;
        if age >= FIRST_HIT && (age - FIRST_HIT).is_multiple_of(HIT_GAP) {
            self.hit_next_building();
        }
        // Everyone outside risks a fall once, spread over the shake.
        let turns = self.beast.motion_len.max(6) - 5;
        if !(FIRST_HIT..FIRST_HIT + turns).contains(&age) {
            return;
        }
        let turn = age % turns;
        for index in 0..self.people.len() {
            let person = &self.people[index];
            if person.id % turns != turn || !person.stands_outside() {
                continue;
            }
            let risk = match (self.beast.bracing, person.level) {
                (true, _) => THROWN_BRACED,
                (false, 0) => THROWN_BACK,
                // It has rails.
                (false, _) if self.town.deck_over(person.x).is_some_and(Building::improved) => THROWN_BACK,
                (false, _) => THROWN_DECK,
            };
            let risk = if self.war.ordered { share(risk, ORDERED_SHAKE) } else { risk };
            if self.rng.chance(risk) {
                self.throw_off(index, Loss::Shaken);
            }
        }
        self.shake_foes(turn, turns);
    }

    fn hit_next_building(&mut self) -> bool {
        let next = self
            .town
            .buildings
            .iter()
            .filter(|building| !building.shaken)
            .max_by_key(|building| (building.level, building.center().abs(), building.id));
        let Some(building) = next else { return false };
        let (id, kind, name) = (building.id, building.kind, building.title());
        let mut damage = SHAKE_DAMAGE + self.rng.range((-SHAKE_SPREAD, SHAKE_SPREAD));
        if building.level > 0 {
            let braced = self.town.on_braced_deck(building);
            damage = share(damage, if braced { SHAKE_BRACED_DECK } else { SHAKE_DECK });
        }
        damage = share(damage, 1_000 + SHAKE_EDGE * building.center().abs() / -BACK_LEFT);
        if !building.done() {
            damage = share(damage, SHAKE_UNFINISHED);
        }
        if self.stage() >= 2 {
            damage = share(damage, RED_SHAKE);
        }
        if self.war.ordered {
            damage = share(damage, ORDERED_SHAKE);
        }
        if self.beast.bracing {
            damage = share(damage, SHAKE_BRACED);
        }
        let last_rope = building.usable() && self.town.ropes().all(|(lift, _)| lift == id);
        let floor = match kind {
            BuildingKind::Hearth => HEARTH_HOLDS * 1_000,
            BuildingKind::Lift if last_rope => LIFT_HOLDS * 1_000,
            BuildingKind::Lift if self.town.is_only_lift(id) => LIFT_STAYS * 1_000,
            _ => 0,
        };
        let hp = (building.hp - damage * 1_000).max(floor);
        if hp == 0 {
            self.throw_building(id);
        } else if let Some(building) = self.town.get_mut(id) {
            building.hp = hp;
            building.shaken = true;
            self.events.push(Event::BuildingDamaged { id, kind, name, hp: hp / 1_000 });
        }
        true
    }

    pub(crate) fn throw_building(&mut self, id: u32) {
        let Some(building) = self.town.get(id).cloned() else { return };
        let (kind, name, x, level) = (building.kind, building.title(), building.center(), building.level);
        if kind == BuildingKind::Deck {
            let columns = building.columns();
            let above: Vec<u32> = self
                .town
                .buildings
                .iter()
                .filter(|b| b.level == 1 && b.columns().start < columns.end && columns.start < b.columns().end)
                .map(|b| b.id)
                .collect();
            for id in above {
                self.throw_building(id);
            }
        }
        for index in 0..self.people.len() {
            if self.rests_on(&self.people[index], &building) {
                self.throw_off(index, Loss::Fell);
            }
        }
        let (storage, capacity) = self.town.get(id).map_or((0, 1), |b| (b.storage(), self.town.capacity()));
        self.stores.lose(storage, capacity);
        self.dismiss(id);
        self.town.buildings.retain(|building| building.id != id);
        // What is left of single pieces may still be too much.
        self.stores.squeeze(self.town.capacity());
        self.shaken_off.buildings += 1;
        self.record.buildings_lost += 1;
        self.grieve(GRIEF_PER_SHAKE);
        self.events.push(Event::BuildingLost { id, kind, name, x, level, thrown: true, back: [0; 4] });
    }

    pub(crate) fn end_shake(&mut self) {
        while self.hit_next_building() {}
        self.beast.bracing = false;
        if std::mem::take(&mut self.war.ordered) {
            // It did not do this for itself.
            self.beast.resent(ORDER_COSTS, Grudge::Ordered);
        } else {
            self.beast.anger = 0;
            self.beast.restless = false;
            self.beast.stamina = (self.beast.stamina - SHAKE_STRAIN).max(0);
            self.beast.remember(SHAKE_RELIEF);
            self.grieve(GRIEF_PER_SHAKE);
        }
        let (buildings, people) = (self.shaken_off.buildings, self.shaken_off.people);
        self.events.push(Event::ShakeEnds { buildings, people });
    }
}
