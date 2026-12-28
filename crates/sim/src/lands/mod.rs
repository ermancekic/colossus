//! What a land demands of us. Each has one number of its own, its rules stand in
//! a file of its own, and all that it remembers is kept here.
//!
//! Nobody else asks where we are. Whoever is loud says so with [`Sim::noise`];
//! what comes of it is decided here.

mod desert;
mod dry;
mod fungal;
mod herons;
mod hosts;
mod ruins;
mod sea;
mod street;

use crate::Sim;
use crate::api::{Biome, Catch, Event, Gauge, Goods, LandHud, Pace, Passage};
use crate::route::Leg;
use crate::tuning::*;
use desert::Desert;
use fungal::Fungal;
use ruins::Ruins;
use sea::Sea;
use serde::{Deserialize, Serialize};

pub use fungal::Bloom;

/// Reasons shown at once.
const CAUSES_SHOWN: usize = 3;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Lands {
    /// The leg everything here is about.
    leg: u32,
    /// Legs that stand in the record.
    told: u32,
    pub ruins: Ruins,
    pub desert: Desert,
    pub fungal: Fungal,
    pub sea: Sea,
}

impl LandHud {
    /// Nothing is the matter. What a land has to say about itself it says on top of this.
    fn quiet(gauge: Gauge) -> Self {
        LandHud {
            gauge,
            value: 0,
            limit: 0,
            awake: false,
            trend: 0,
            ticks: None,
            causes: Vec::new(),
            over: false,
            still: false,
            lull: None,
            walker: None,
            ringer: None,
            shade: None,
            out: None,
            border: None,
            cools: None,
            light: None,
            stirs: None,
            tonight: 0,
            caps: None,
            edge: None,
            deep: None,
        }
    }
}

impl Catch {
    /// The same before we go in.
    fn none(gauge: Gauge) -> Self {
        Catch { gauge, amount: 0, causes: Vec::new(), stops: 0, ticks: 0, rest: 0, gain: 0, hands: 0, suits: true }
    }
}

impl Sim {
    /// Every land has its turn, wherever we are: what it leaves in us goes on
    /// beyond its border.
    pub(crate) fn phase_land(&mut self) {
        if self.lands.leg != self.route.index {
            self.cross_border();
        }
        self.phase_ruins();
        self.phase_desert();
        self.phase_fungal();
        self.phase_sea();
    }

    /// The number of this leg has never been at its limit because of us.
    pub(crate) fn is_clean(&self) -> bool {
        let Lands { ruins, desert, fungal, sea, .. } = &self.lands;
        !ruins.woken && !desert.sunk && !fungal.kept && !sea.soaked
    }

    fn cross_border(&mut self) {
        let index = self.route.index;
        if let Some(biome) = self.route.before.filter(|_| self.lands.told < index) {
            let clean = self.is_clean();
            self.leave_land(biome, index);
            let quiet = clean && biome.spec().gauge == Some(Gauge::Stir);
            let goods = if quiet { self.take_basket() } else { Goods::default() };
            self.events.push(Event::LandLeft { biome, clean, goods });
        }
        self.lands.leg = index;
        self.enter_ruins();
        self.enter_desert();
        self.enter_fungal();
        self.enter_sea();
        if !self.at_sea() {
            self.herons_stay(true);
        }
        self.meet_who_saw_light();
        let land = self.route.leg.biome.spec();
        if land.delay > 0 {
            let ticks = self.route.frost_ticks(land.delay);
            self.route.scare_frost(ticks);
            self.events.push(Event::FrostGoesAround { ticks });
        }
        if !land.hounds {
            self.lose_hounds();
        }
        if !land.raiders.roam() {
            let turned = self.lose_clan();
            // Afterwards everybody knows it.
            let known = self.record.passed.iter().any(|passage| !passage.biome.spec().raiders.roam());
            if turned || !known {
                self.events.push(Event::ClanStaysBehind);
            }
        }
    }

    /// Writes down how we got through. `legs`: how many that makes.
    pub(crate) fn leave_land(&mut self, biome: Biome, legs: u32) {
        self.lands.told = legs;
        self.record.passed.push(Passage { biome, clean: self.is_clean() });
    }

    pub(crate) fn land_hud(&self) -> Option<LandHud> {
        if self.lands.ruins.awake {
            // Also behind the border, as long as they are among us.
            return Some(self.stir_hud());
        }
        match self.route.leg.biome.spec().gauge {
            Some(Gauge::Stir) => (!self.is_out()).then(|| self.stir_hud()),
            Some(Gauge::Heat) if self.swelters() => Some(self.heat_hud()),
            Some(Gauge::Bloom) if self.in_wood() => Some(self.bloom_hud()),
            Some(Gauge::Draft) if self.at_sea() => Some(self.draft_hud()),
            // Beyond the wood it takes a while to fall off.
            _ if self.wood_lingers() => Some(self.bloom_hud()),
            // Beyond the dunes it takes us a while to cool down, and whoever has climbed up
            // comes along.
            _ => (self.lands.desert.heat > 0 || self.dry_are_up()).then(|| self.heat_hud()),
        }
    }

    /// Where it is a mistake to stop or to dawdle, whatever for.
    pub(crate) fn must_go_on(&self) -> bool {
        let called = self.nears_edge() && self.blooming().next().is_some();
        called || self.is_no_place_to_rest() || self.wades_within(DEEP_CALLS)
    }

    /// A deep, or the edge of a wood that calls some of us, wants all our eyes and hands, or
    /// will before so many ticks have passed.
    pub(crate) fn has_its_moment(&self, ticks: u32) -> bool {
        let way = PACE_SPEED[Pace::Steady.index()] * ticks.cast_signed();
        self.wades_within(way) || self.edge_calls_within(ticks)
    }

    /// What is special about a land, reckoned with our town.
    pub(crate) fn catch_of(&self, leg: &Leg) -> Option<Catch> {
        match leg.biome.spec().gauge? {
            Gauge::Stir => Some(self.stir_catch(leg)),
            Gauge::Heat => Some(self.heat_catch(leg)),
            Gauge::Bloom => Some(self.bloom_catch()),
            Gauge::Draft => Some(self.draft_catch()),
        }
    }
}
