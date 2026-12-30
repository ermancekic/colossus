//! Burning the road: a wall of fire behind the tail. The frost shies back from
//! it, and what comes after us on the ground has to wait until it is down.
//!
//! It takes nothing but wood and an ember from the hearth, which never goes out,
//! and it works while the beast lies there worn out, so that something can still
//! be done when food, strength and lead all go down together. And if there is no
//! wood left either, a building can go into the fire.

use crate::Sim;
use crate::api::{BeastMotion, BuildingKind, BurnFuel, BurnHud, Event, Good, Place, Reject};
use crate::beast::share;
use crate::foes::{Foe, is_zero};
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct RoadFire {
    /// World position of its middle.
    pub x: i32,
    /// Ticks it still burns, 0 if there is none.
    pub left: u32,
    /// Ticks by which it is shorter than one of wood: a small house is a small fire.
    #[serde(skip_serializing_if = "is_zero")]
    short: u32,
    /// Ticks until the next one can be lit.
    pub wait: u32,
    /// Ticks by which the frost shies back from it.
    pub gain: u32,
    /// How many have been lit on this journey, and on which leg the last one.
    lit: i32,
    leg: u32,
}

impl RoadFire {
    /// Ticks since it was lit.
    pub fn age(&self) -> u32 {
        ROAD_FIRE_TICKS.saturating_sub(self.short + self.left)
    }

    /// The side on which everybody waits who comes from behind.
    pub fn edge(&self) -> i32 {
        self.x - ROAD_FIRE_HALF
    }

    /// It stands between this spot and the beast.
    pub fn bars(&self, x: i32) -> bool {
        self.left > 0 && x <= self.edge()
    }

    fn holds(&self, x: i32) -> bool {
        self.left > 0 && (x - self.x).abs() < ROAD_FIRE_HALF
    }
}

impl Sim {
    pub(crate) fn burn_price(&self) -> i32 {
        BURN_WOOD + self.lit_before() * BURN_WOOD_MORE
    }

    /// Fires on this journey so far. The frost gets used to them.
    fn lit_before(&self) -> i32 {
        let fire = &self.road_fire;
        if fire.leg / LEGS == self.route.index / LEGS { fire.lit } else { 0 }
    }

    /// Ticks the frost would fall back. A fire in the rain is a poor one.
    fn burn_gain(&self) -> u32 {
        share(BURN_GAIN.cast_signed(), 1_000 - share(1_000 - RAIN_LEAVES, self.rain())).cast_unsigned()
    }

    fn may_burn(&self) -> Result<(), Reject> {
        if self.road_fire.wait > 0 {
            return Err(Reject::NotYet { ticks: self.road_fire.wait });
        }
        let missing = self.stores.missing([self.burn_price(), 0, 0, 0]);
        if missing == [0; 4] || self.takes_chair() { Ok(()) } else { Err(Reject::NotEnough { missing }) }
    }

    /// There is not enough wood, but there is a chair.
    fn takes_chair(&self) -> bool {
        self.tales.legacy.chair.is_some() && self.stores.get(Good::Wood) < self.burn_price()
    }

    /// What could go into the fire instead of wood that is not there: whatever
    /// stands closest to the tail and can be spared at all, and what bears a name
    /// only when nothing else is left. Only in real need.
    fn burn_fuel(&self) -> Option<BurnFuel> {
        let need = self.beast.motion == BeastMotion::Exhausted || self.route.lead(self.beast.x) < BURN_NEED;
        if !need || !matches!(self.may_burn(), Err(Reject::NotEnough { .. })) {
            return None;
        }
        let spared = |kind| !matches!(kind, BuildingKind::Hearth | BuildingKind::Lift | BuildingKind::Altar);
        let burnable = self.town.buildings.iter().filter(|building| {
            building.done() && building.fire == 0 && spared(building.kind) && self.may_remove(building.id).is_ok()
        });
        let next = burnable.min_by_key(|building| (building.grade, building.left(), building.id))?;
        let logs = next.remains()[Good::Wood.index()] * BURN_TIMBER;
        let part = (logs * 1_000 / self.burn_price()).min(1_000);
        let of = |whole: u32| share(whole.cast_signed(), part).cast_unsigned();
        let (gain, ticks) = (of(self.burn_gain()), of(ROAD_FIRE_TICKS).max(ROAD_FIRE_LEAST));
        Some(BurnFuel { id: next.id, kind: next.kind, name: next.title(), gain, ticks })
    }

    pub(crate) fn burn_hud(&self) -> BurnHud {
        BurnHud {
            wood: self.burn_price(),
            wait: self.road_fire.wait,
            gain: self.burn_gain(),
            burns: self.road_fire.left,
            holds: self.before_fire(),
            blocked: self.may_burn().err(),
            fuel: self.burn_fuel(),
            chair: self.takes_chair(),
        }
    }

    /// Who would have to wait for a fire lit now, or stand in it.
    fn before_fire(&self) -> u32 {
        let fire = RoadFire { x: self.beast.x + TAIL - ROAD_FIRE_BEHIND, left: ROAD_FIRE_TICKS, ..self.road_fire };
        let foes = self.war.foes.iter().filter(|foe| foe.hp > 0 && foe.place == Place::Ground && !foe.done());
        let there = foes.map(|foe| foe.x).chain(self.hounds.hunting().map(|hound| hound.x));
        there.filter(|x| fire.bars(*x) || fire.holds(*x)).count() as u32
    }

    /// `building`: may be burnt if there is not enough wood. With enough of it
    /// the building is spared, in case some has come in at the last moment.
    pub(crate) fn burn_road(&mut self, building: Option<u32>) -> Result<(), Reject> {
        let fuel = building
            .zip(self.burn_fuel())
            .map(|(id, fuel)| if id == fuel.id { Ok(fuel) } else { Err(Reject::CannotRemove) });
        let (mut gain, mut lasts) = (self.burn_gain(), ROAD_FIRE_TICKS);
        match (self.may_burn(), fuel) {
            (Ok(()), _) if self.stores.get(Good::Wood) >= self.burn_price() => {
                self.stores.take(Good::Wood, self.burn_price());
            }
            // It burns longer than anything we have ever built.
            (Ok(()), _) => self.burn_chair(),
            (Err(_), Some(fuel)) => {
                let fuel = fuel?;
                (gain, lasts) = (fuel.gain, fuel.ticks);
                self.feed_to_fire(fuel);
            }
            (Err(why), None) => return Err(why),
        }
        let leg = self.route.index;
        let lit = 1 + self.lit_before();
        let x = TAIL - ROAD_FIRE_BEHIND;
        let short = ROAD_FIRE_TICKS - lasts;
        self.road_fire = RoadFire { x: self.beast.x + x, left: lasts, short, wait: BURN_WAIT, gain, lit, leg };
        self.route.scare_frost(gain);
        self.events.push(Event::RoadLit { x, ticks: lasts });
        // Its smoke goes over all our roofs.
        self.kill_caps(false);
        Ok(())
    }

    /// Everybody gets out, and it is thrown down over the tail. It is burnt, not
    /// lost: nobody has taken it from us.
    fn feed_to_fire(&mut self, fuel: BurnFuel) {
        let Some(building) = self.town.get(fuel.id) else { return };
        let (x, level, storage) = (building.center(), building.level, building.storage());
        self.clear_building(fuel.id);
        self.stores.lose(storage, self.town.capacity());
        self.dismiss(fuel.id);
        self.town.buildings.retain(|building| building.id != fuel.id);
        self.stores.squeeze(self.town.capacity());
        self.grieve(GRIEF_PER_HOME);
        self.events.push(Event::BurntForRoad { id: fuel.id, kind: fuel.kind, name: fuel.name, x, level });
    }

    pub(crate) fn phase_road_fire(&mut self) {
        self.road_fire.wait = self.road_fire.wait.saturating_sub(1);
        if self.road_fire.left == 0 {
            return;
        }
        if self.road_fire.age().is_multiple_of(ROAD_FIRE_BITES) {
            self.scorch();
        }
        self.road_fire.left -= 1;
        if self.road_fire.age() == FROST_SHIES.cast_unsigned() {
            self.events.push(Event::FrostShies { ticks: self.road_fire.gain, blood: false });
        }
        if self.road_fire.left == 0 {
            self.road_fire.short = 0;
        }
    }

    /// Whoever stands in the flames burns. Those who run for their lives, and
    /// our own people, know their way around it.
    fn scorch(&mut self) {
        let fire = self.road_fire;
        let foes = self.war.foes.iter().filter(|foe| foe.hp > 0 && foe.place == Place::Ground && !foe.done());
        let foes: Vec<(u32, i32)> = foes.filter(|foe| fire.holds(foe.x)).map(|foe| (foe.id, foe.x)).collect();
        let hounds = self.hounds.hunting().filter(|hound| fire.holds(hound.x));
        let hounds: Vec<(u32, i32)> = hounds.map(|hound| (HOUND_IDS + hound.id, hound.x)).collect();
        for (id, _) in &foes {
            self.strike(*id, ROAD_FIRE_HARM, None);
        }
        for (id, _) in &hounds {
            self.slay_hound(*id);
        }
        if let Some((_, x)) = foes.iter().chain(&hounds).next() {
            let count = (foes.len() + hounds.len()) as u32;
            self.events.push(Event::FoesBurnt { count, x: x - self.beast.x });
        }
    }

    /// Where somebody waits for the flames to go down.
    pub(crate) fn place_before_fire(&self, id: u32) -> i32 {
        self.road_fire.edge() - (1 + id % 4).cast_signed() * ROAD_FIRE_ROOM
    }

    /// Stands before the flames and waits until they are down. A chained cart is
    /// dragged through them, and prey on this side is worth more than the beast.
    pub(crate) fn held_by_fire(&self, foe: &Foe) -> bool {
        let fire = &self.road_fire;
        if foe.place != Place::Ground || foe.done() || !fire.bars(foe.x) {
            return false;
        }
        let chained = self.war.chains.iter().any(|chain| chain.cart == foe.id);
        let prey = |x: i32| fire.bars(x) && (x - foe.x).abs() < FOE_NOTICES;
        foe.x >= self.place_before_fire(foe.id)
            && !chained
            && !self.people.iter().any(|p| p.place == Place::Ground && prey(p.x))
    }
}
