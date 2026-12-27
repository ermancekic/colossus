//! Fire on the back: it grows, eats the building, leaps to the neighbours, and
//! dies when enough hands beat it out.

use crate::Sim;
use crate::api::{BuildingKind, Doing, Event, Good, Loss, Place, SkyPower};
use crate::beast::share;
use crate::people::{Act, Resident};
use crate::town::Building;
use crate::tuning::*;

impl Sim {
    /// Sets a building on fire, or feeds the fire that is already there.
    pub(crate) fn kindle(&mut self, id: u32, fire: i32) {
        let Some(building) = self.town.get_mut(id) else { return };
        let fresh = building.fire == 0;
        building.fire = (building.fire + fire).min(FULL);
        if fresh {
            let (kind, name, x) = (building.kind, building.title(), building.center());
            self.events.push(Event::FireBreaksOut { id, kind, name, x });
        }
    }

    pub(crate) fn phase_fire(&mut self) {
        let wood = self.stores.get(Good::Wood) * 1_000 / self.town.capacity().max(1);
        let damp = self.climate().of(SkyPower::Fire, 1_000 - self.cold() / 2);
        for index in 0..self.town.buildings.len() {
            let Some(building) = self.town.buildings.get(index).filter(|building| building.fire > 0) else { continue };
            let (id, kind, fire) = (building.id, building.kind, building.fire);
            // Wood in the stores is what a fire likes best, unless the rain puts it out.
            let fuel = if building.storage() > 0 && damp > 0 { 1_000 + 2 * wood } else { 1_000 };
            let fuel = if kind == BuildingKind::Store && building.improved() { share(fuel, TAR_BURNS) } else { fuel };
            let grown = (fire + share(share(FIRE_GROWS, fuel), damp)).clamp(0, FULL);
            self.town.buildings[index].fire = grown;
            if fire < FIRE_ROARS && grown >= FIRE_ROARS {
                self.smoke_out(id);
            }
            if grown > FIRE_LEAPS && self.rng.chance(share(FIRE_SPREADS, grown / 1_000)) {
                self.leap_over(index);
            }
            let hp = self.town.buildings[index].hp - share(FIRE_EATS, grown / 1_000);
            if kind == BuildingKind::Hearth {
                // Dug into the moss: it chars but stays, and soon there is nothing left to burn.
                self.town.buildings[index].hp = hp.max(HEARTH_HOLDS * 1_000);
                self.town.buildings[index].fire -= FIRE_GROWS * 3;
            } else if hp < 1_000 {
                self.burn_down(id);
                return;
            } else {
                self.town.buildings[index].hp = hp;
            }
            if self.town.buildings[index].fire <= 0 {
                self.town.buildings[index].fire = 0;
                self.events.push(Event::FireOut { id, kind, name: self.town.buildings[index].title() });
            }
        }
    }

    /// Everybody inside runs out, and not without burns.
    fn smoke_out(&mut self, id: u32) {
        let inside: Vec<u32> =
            self.people.iter().filter(|person| person.inside() == Some(id)).map(|person| person.id).collect();
        for person in inside {
            if let Some(person) = self.people.iter_mut().find(|other| other.id == person) {
                person.place = if person.level > 0 { Place::Deck } else { Place::Back };
                person.act = Act::Stand { left: 0 };
            }
            let harm = self.rng.range(FIRE_HURTS);
            self.hurt(person, harm, Loss::Burnt, None);
        }
    }

    /// The nearest neighbour that does not burn yet: next door, above or below.
    fn leap_over(&mut self, index: usize) {
        let from = &self.town.buildings[index];
        let (low, high) = (from.left() - FIRE_REACH, from.left() + from.width() + FIRE_REACH);
        let next = self
            .town
            .buildings
            .iter()
            .filter(|b| b.fire == 0 && b.id != from.id && b.kind != BuildingKind::Hearth)
            .filter(|b| b.left() < high && low < b.left() + b.width())
            .min_by_key(|b| ((b.center() - from.center()).abs(), b.id))
            .map(|b| b.id);
        if let Some(id) = next {
            self.kindle(id, TORCH_FIRE);
        }
    }

    fn burn_down(&mut self, id: u32) {
        let Some(building) = self.town.get(id) else { return };
        let (kind, name, x, level) = (building.kind, building.title(), building.center(), building.level);
        self.events.push(Event::BurntDown { id, kind, name, x, level });
        self.throw_building(id);
    }

    // --------------------------------------------------------- dousing

    pub(crate) fn douse(&mut self, person: &mut Resident, at: u32, x: i32) {
        let Some(level) = self.town.get(at).filter(|building| building.fire > 0).map(|building| building.level) else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        if !self.go(person, x, level, GUARD_RUN) {
            return;
        }
        person.doing = Doing::Build;
        let effort = self.effort(person);
        if let Some(building) = self.town.get_mut(at) {
            person.face(building.center());
            building.fire = (building.fire - share(DOUSE, effort)).max(0);
            if building.fire == 0 {
                let (id, kind, name) = (building.id, building.kind, building.title());
                self.events.push(Event::FireOut { id, kind, name });
                person.act = Act::Stand { left: 5 };
            }
        }
    }

    /// Everybody who has nothing better to do runs for the fire.
    pub(crate) fn assign_dousers(&mut self) {
        let food = self.stores.get(Good::Food) > 0;
        for index in 0..self.town.buildings.len() {
            let burning = &self.town.buildings[index];
            if burning.fire == 0 {
                continue;
            }
            let (id, x, level, reach) = (burning.id, burning.center(), burning.level, douse_reach(burning));
            let crew = self.people.iter().filter(|p| matches!(p.act, Act::Douse { at, .. } if at == id)).count();
            for turn in crew..DOUSERS {
                let free = self
                    .people
                    .iter_mut()
                    .filter(|p| p.minds() || p.can_drop_tools())
                    .filter(|p| p.fed >= TOO_HUNGRY || !food)
                    .min_by_key(|p| ((p.x - x).abs() + i32::from(p.level.abs_diff(level)) * 60_000, p.id));
                let Some(person) = free else { return };
                person.act = Act::Douse { at: id, x: x + [-reach, reach, -5_000, 5_000][turn] };
            }
        }
    }
}

fn douse_reach(building: &Building) -> i32 {
    building.width() / 2 - 4_000
}
