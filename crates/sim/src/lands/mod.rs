//! What a land demands of us. Each has one number of its own, its rules stand in
//! a file of its own, and all that it remembers is kept here.
//!
//! Nobody else asks where we are. Whoever is loud says so with [`Sim::noise`];
//! what comes of it is decided here.

mod ruins;
mod street;

use crate::Sim;
use crate::api::{Biome, Catch, Event, Gauge, Goods, LandHud, Passage};
use crate::route::Leg;
use ruins::Ruins;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Lands {
    /// The leg everything here is about.
    leg: u32,
    /// Legs that stand in the record.
    told: u32,
    pub ruins: Ruins,
}

impl Sim {
    /// Every land has its turn, wherever we are: what it leaves in us goes on
    /// beyond its border.
    pub(crate) fn phase_land(&mut self) {
        if self.lands.leg != self.route.index {
            self.cross_border();
        }
        self.phase_ruins();
    }

    fn cross_border(&mut self) {
        let index = self.route.index;
        if let Some(biome) = self.route.before.filter(|_| self.lands.told < index) {
            let clean = !self.lands.ruins.woken;
            self.leave_land(biome, index);
            let quiet = clean && biome.spec().gauge == Some(Gauge::Stir);
            let goods = if quiet { self.take_basket() } else { Goods::default() };
            self.events.push(Event::LandLeft { biome, clean, goods });
        }
        self.lands.leg = index;
        self.enter_ruins();
        let land = self.route.leg.biome.spec();
        if !land.hounds {
            self.lose_hounds();
        }
        if !land.raiders.roams {
            let turned = self.lose_clan();
            // Afterwards everybody knows it.
            let known = self.record.passed.iter().any(|passage| !passage.biome.spec().raiders.roams);
            if turned || !known {
                self.events.push(Event::ClanStaysBehind);
            }
        }
    }

    /// Writes down how we got through. `legs`: how many that makes.
    pub(crate) fn leave_land(&mut self, biome: Biome, legs: u32) {
        self.lands.told = legs;
        self.record.passed.push(Passage { biome, clean: !self.lands.ruins.woken });
    }

    pub(crate) fn land_hud(&self) -> Option<LandHud> {
        if self.lands.ruins.awake {
            // Also behind the border, as long as they are among us.
            return Some(self.stir_hud());
        }
        match self.route.leg.biome.spec().gauge? {
            Gauge::Stir => (!self.is_out()).then(|| self.stir_hud()),
        }
    }

    /// What is special about a land, reckoned with our town.
    pub(crate) fn catch_of(&self, leg: &Leg) -> Option<Catch> {
        match leg.biome.spec().gauge? {
            Gauge::Stir => Some(self.stir_catch(leg)),
        }
    }
}
