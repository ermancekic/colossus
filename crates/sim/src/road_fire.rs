//! Burning the road: a wall of fire behind the tail. The frost shies back from
//! it, and what comes after us on the ground has to wait until it is down.
//!
//! It takes nothing but wood and an ember from the hearth, which never goes out,
//! and it works while the beast lies there worn out, so that something can still
//! be done when food, strength and lead all go down together.

use crate::Sim;
use crate::api::{BurnHud, Event, FoeKind, Good, Place, Reject};
use crate::foes::Foe;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct RoadFire {
    /// World position of its middle.
    pub x: i32,
    /// Ticks it still burns, 0 if there is none.
    pub left: u32,
    /// Ticks until the next one can be lit.
    pub wait: u32,
    /// How many have been lit on this leg.
    lit: i32,
    leg: u32,
}

impl RoadFire {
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
    fn burn_price(&self) -> i32 {
        let fire = &self.road_fire;
        let before = if fire.leg == self.route.index { fire.lit } else { 0 };
        BURN_WOOD + before * BURN_WOOD_MORE
    }

    fn may_burn(&self) -> Result<(), Reject> {
        if self.road_fire.wait > 0 {
            return Err(Reject::NotYet { ticks: self.road_fire.wait });
        }
        let missing = self.stores.missing([self.burn_price(), 0, 0, 0]);
        if missing == [0; 4] { Ok(()) } else { Err(Reject::NotEnough { missing }) }
    }

    pub(crate) fn burn_hud(&self) -> BurnHud {
        BurnHud {
            wood: self.burn_price(),
            wait: self.road_fire.wait,
            gain: BURN_GAIN,
            burns: self.road_fire.left,
            holds: self.before_fire(),
            blocked: self.may_burn().err(),
        }
    }

    /// Who would have to wait for a fire lit now, or stand in it.
    fn before_fire(&self) -> u32 {
        let fire = RoadFire { x: self.beast.x + TAIL - ROAD_FIRE_BEHIND, left: ROAD_FIRE_TICKS, ..self.road_fire };
        let foes = self.war.foes.iter().filter(|foe| foe.hp > 0 && foe.place == Place::Ground && !foe.done());
        let there = foes.map(|foe| foe.x).chain(self.hounds.hunting().map(|hound| hound.x));
        there.filter(|x| fire.bars(*x) || fire.holds(*x)).count() as u32
    }

    pub(crate) fn burn_road(&mut self) -> Result<(), Reject> {
        self.may_burn()?;
        self.stores.take(Good::Wood, self.burn_price());
        let leg = self.route.index;
        let lit = 1 + if self.road_fire.leg == leg { self.road_fire.lit } else { 0 };
        let x = TAIL - ROAD_FIRE_BEHIND;
        self.road_fire = RoadFire { x: self.beast.x + x, left: ROAD_FIRE_TICKS, wait: BURN_WAIT, lit, leg };
        self.route.scare_frost(BURN_GAIN);
        self.events.push(Event::RoadLit { x, ticks: ROAD_FIRE_TICKS });
        Ok(())
    }

    pub(crate) fn phase_road_fire(&mut self) {
        self.road_fire.wait = self.road_fire.wait.saturating_sub(1);
        if self.road_fire.left == 0 {
            return;
        }
        if (ROAD_FIRE_TICKS - self.road_fire.left).is_multiple_of(ROAD_FIRE_BITES) {
            self.scorch();
        }
        self.road_fire.left -= 1;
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
        let chained = foe.kind == FoeKind::Cart && self.war.chains.iter().any(|chain| chain.cart == foe.id);
        let prey = |x: i32| fire.bars(x) && (x - foe.x).abs() < FOE_NOTICES;
        foe.x >= self.place_before_fire(foe.id)
            && !chained
            && !self.people.iter().any(|p| p.place == Place::Ground && prey(p.x))
    }
}
