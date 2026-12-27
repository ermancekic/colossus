//! What the weather does by itself: gusts, sand, and the end of a storm. All that
//! only changes the numbers of other rules is in `climate.rs`.

use super::weather::Front;
use crate::Sim;
use crate::api::{BeastMotion, Event, Loss, Place, Weather};
use crate::beast::share;
use crate::guests::Errand;
use crate::town::Building;
use crate::tuning::*;

impl Sim {
    /// Gusts come from now on.
    pub(crate) fn storms(&self) -> bool {
        self.felt_weather() == Some(GUSTY)
    }

    /// Only one thing at a time asks for us: until the others are done the wind
    /// holds its breath.
    fn wind_waits(&self) -> bool {
        let upset = matches!(self.beast.motion, BeastMotion::Bristling | BeastMotion::Shaking);
        upset || self.in_danger() || self.tales.asks() || self.lands.ruins.awake
    }

    /// Ticks until the next gust, if it comes before the storm is over.
    pub(crate) fn next_gust(&self) -> Option<u32> {
        let front = self.sky.front.filter(|_| self.storms() && !self.wind_waits())?;
        let (_, ends) = self.passes(front, front.gust);
        (ends >= front.gust).then_some(front.gust)
    }

    pub(super) fn blow(&mut self) {
        let waits = self.wind_waits();
        let Some(front) = self.sky.front.as_mut().filter(|front| front.kind == GUSTY) else { return };
        if waits {
            front.gust = front.gust.max(GUST_WARNS);
            return;
        }
        front.gust -= 1;
        if front.gust == 0 {
            front.gust = GUST_EVERY;
            self.gust();
        }
    }

    fn gust(&mut self) {
        let (power, held) = (self.weather_power(), self.beast.bracing);
        let leg = (self.route.index % LEGS).cast_signed();
        let harm = share(GUST_HARMS + GUST_HARDER * leg, 1_000 + self.sway());
        let harm = share(harm, if held { GUST_BRACED } else { 1_000 });
        let harm = share(harm * 1_000, power);
        let braced = self.town.buildings.iter().filter(|building| self.town.on_braced_deck(building));
        let braced: Vec<u32> = braced.map(|building| building.id).collect();
        let mut hurt = 0;
        for building in self.town.buildings.iter_mut().filter(|building| building.level > 0) {
            let harm = if braced.contains(&building.id) { share(harm, BRACED_HARM) } else { harm };
            let lost = harm.min(building.hp - GUST_LEAVES * 1_000);
            if lost < 1_000 {
                continue;
            }
            building.hp -= lost;
            hurt += 1;
            let (id, kind, name, hp) = (building.id, building.kind, building.title(), building.hp / 1_000);
            match self.sky.battered.iter_mut().find(|(other, _)| *other == id) {
                Some((_, sum)) => *sum += lost,
                None => self.sky.battered.push((id, lost)),
            }
            self.events.push(Event::BuildingDamaged { id, kind, name, hp });
        }
        let mut thrown = 0;
        for index in 0..self.people.len() {
            let person = &self.people[index];
            let exposed = match person.place {
                // Nobody is blown over the rails.
                Place::Deck => !self.town.deck_over(person.x).is_some_and(Building::improved),
                place => place == Place::Rope,
            };
            if exposed && !held && self.rng.chance(share(GUST_THROWS, power)) {
                self.throw_off(index, Loss::Fell);
                thrown += 1;
            }
        }
        self.events.push(Event::Gust { hurt, thrown, held });
    }

    /// Whoever is out there walks bent double. Those in a camp have crept under something,
    /// until they run for the rope.
    pub(super) fn blow_sand(&mut self) {
        let harm = share(SAND_HURTS, self.weather_power());
        for person in self.people.iter_mut().filter(|person| person.place == Place::Ground) {
            person.life = (person.life - harm).max(person.life.min(SAND_LEAVES));
        }
        for guest in self.guests.iter_mut().filter(|guest| guest.errand == Errand::Board) {
            guest.worn = (guest.worn + harm).min(SAND_WEARS);
        }
    }

    /// Worn so thin by the sand that nothing down there is worth it any more.
    pub(crate) fn turns_back_from_sand(&self, life: i32) -> bool {
        self.felt_weather() == Some(Weather::Sandstorm) && life < SAND_TURNS
    }

    /// What is left of it once it has passed: so many buildings are the worse for it,
    /// and so much wood will go into them.
    pub(super) fn count_damage(&mut self, front: &Front) -> Event {
        let (mut hurt, mut wood) = (0, 0);
        for (id, lost) in std::mem::take(&mut self.sky.battered) {
            if let Some(building) = self.town.get(id).filter(|building| building.hp < REPAIR_BELOW * 1_000) {
                hurt += 1;
                wood += (lost.min(FULL - building.hp) + REPAIR_STEP * 1_000 - 1) / (REPAIR_STEP * 1_000);
            }
        }
        Event::WeatherEnds { kind: front.kind, hurt, wood }
    }

    // ------------------------------------------------------------- rain

    /// How hard it rains on us, permille.
    pub(crate) fn rain(&self) -> i32 {
        if self.felt_weather() == Some(Weather::Rain) { self.weather_power() } else { 0 }
    }

    // -------------------------------------------------------------- fog

    /// So loud that the fog flinches.
    pub(crate) fn tear_fog(&mut self, hoarse: bool) {
        if self.felt_weather() == Some(Weather::Fog)
            && let Some(front) = &mut self.sky.front
        {
            front.torn = if hoarse { FOG_TORN / 2 } else { FOG_TORN };
        }
    }
}
