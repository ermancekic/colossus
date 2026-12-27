//! Simple players: one who minds the beast, one who only minds the town, and
//! one who takes the Red Way.
//! Each test file uses its own part of this.
#![allow(dead_code)]

mod tales;
mod war;

use colossus_sim::Sim;
use colossus_sim::api::*;

pub fn new_game(seed: u32) -> Sim {
    Sim::new(&NewGame { seed: format!("seed {seed}"), beast_name: "Zottel".into(), known: vec![] })
}

/// What goes where, in this order: kind, column, level.
const PLAN: [(BuildingKind, u8, u8); 16] = [
    (BuildingKind::Tent, 18, 0),
    (BuildingKind::Garden, 0, 0),
    (BuildingKind::House, 15, 0),
    (BuildingKind::Lift, 13, 0),
    (BuildingKind::Deck, 8, 0),
    (BuildingKind::Guardhouse, 8, 1),
    (BuildingKind::Deck, 12, 0),
    (BuildingKind::House, 11, 1),
    (BuildingKind::Nest, 14, 1),
    (BuildingKind::Deck, 4, 0),
    (BuildingKind::Lodge, 5, 1),
    (BuildingKind::Deck, 0, 0),
    (BuildingKind::House, 0, 1),
    (BuildingKind::Drum, 3, 1),
    (BuildingKind::Deck, 16, 0),
    (BuildingKind::Ballista, 16, 1),
];

/// The altar takes the place of the first house. The next one stands where
/// others would put a ballista.
fn red_plan(plan: (BuildingKind, u8, u8)) -> (BuildingKind, u8, u8) {
    match plan {
        (BuildingKind::House, 15, 0) => (BuildingKind::Altar, 15, 0),
        (BuildingKind::Ballista, col, level) => (BuildingKind::House, col, level),
        _ => plan,
    }
}

pub struct Pilot {
    minds_beast: bool,
    /// Builds a guardhouse and nests, lets the beast strike.
    guards: bool,
    strikes: bool,
    /// Builds the altar and uses it.
    red: bool,
    /// Stops at nothing: uses every deed whenever it can.
    greedy: bool,
    resting: bool,
    /// Stands still because somebody listens, or walks softly past somebody.
    still: bool,
    soft: bool,
}

impl Pilot {
    pub fn sensible() -> Self {
        Pilot {
            minds_beast: true,
            guards: true,
            strikes: true,
            red: false,
            greedy: false,
            resting: false,
            still: false,
            soft: false,
        }
    }

    /// Minds the beast but builds nothing against attackers.
    pub fn unguarded() -> Self {
        Pilot { guards: false, ..Pilot::sensible() }
    }

    /// The same, and never lets the beast strike.
    pub fn meek() -> Self {
        Pilot { strikes: false, ..Pilot::unguarded() }
    }

    pub fn careless() -> Self {
        Pilot { minds_beast: false, guards: false, strikes: false, ..Pilot::sensible() }
    }

    pub fn red() -> Self {
        Pilot { red: true, ..Pilot::sensible() }
    }

    pub fn greedy() -> Self {
        Pilot { red: true, greedy: true, ..Pilot::careless() }
    }

    /// Looks at the game once a second and acts.
    pub fn play(&mut self, sim: &mut Sim) {
        if !sim.tick().is_multiple_of(10) {
            return;
        }
        let hud = sim.hud();
        if self.minds_beast {
            self.mind_beast(sim, &hud);
        }
        self.face_hounds(sim, &hud);
        if self.red && hud.deeds.altar {
            self.deeds(sim, &hud);
        }
        self.wage_war(sim, &hud);
        if self.guards {
            self.man_posts(sim);
        }
        if self.minds_beast {
            self.lighten(sim, &hud);
        }
        if self.minds_beast
            && let Some(building) = hud.fever.as_ref().and_then(|fever| fever.house)
        {
            let _ = sim.apply(&Command::Isolate { building, on: true });
        }
        self.mark_sites(sim, &hud);
        self.choose_route(sim, &hud);
        self.answer(sim, &hud);
        self.build(sim, &hud);
    }

    fn mind_beast(&mut self, sim: &mut Sim, hud: &Hud) {
        let beast = &hud.beast;
        let food = hud.stores.amounts[Good::Food.index()];
        let danger = beast.motion == BeastMotion::Bristling;
        let wish = beast.wish.as_ref().map(|open| open.wish);
        let people = hud.people.count as i32;
        let hungry = beast.satiety < 600 && food > people * 4 || beast.satiety < 250 && food > people;
        if danger || hungry || wish == Some(Wish::Snack) {
            let _ = sim.apply(&Command::Feed);
        }
        if danger || beast.mood < 550 || wish == Some(Wish::Scratch) {
            let _ = sim.apply(&Command::Pet);
        }
        if danger && beast.motion_left < 40 {
            let _ = sim.apply(&Command::Brace { on: true });
        }
        let chased = hud.frost.distance < 700;
        if beast.stamina < if chased { 120 } else { 300 } || (wish == Some(Wish::Rest) && !chased) {
            self.resting = true;
        } else if wish != Some(Wish::Rest) && beast.stamina > if chased { 450 } else { 850 } {
            self.resting = false;
        }
        // Where somebody listens only the Ringer gets to hear the horn.
        let rings = hud.route.marks.iter().any(|mark| mark.state == MarkState::Active);
        if rings || wish == Some(Wish::Horn) && listeners(hud).is_none() {
            let _ = sim.apply(&Command::Recall);
        }
        self.keep_quiet(sim, hud);
        self.keep_cool(hud);
        self.hold_everybody(sim, hud);
        let pace = match () {
            _ if self.resting || self.still => Pace::Rest,
            _ if hud.frost.distance < 500 && beast.stamina > 300 => Pace::Fast,
            _ if self.soft => Pace::Slow,
            _ if wish == Some(Wish::Stroll) => Pace::Slow,
            _ => Pace::Steady,
        };
        let _ = sim.apply(&Command::SetPace { pace });
    }

    /// Stands and listens with everybody holding on, until nobody turns over any more.
    fn keep_quiet(&mut self, sim: &mut Sim, hud: &Hud) {
        let stands = hud.beast.motion == BeastMotion::Resting;
        let watch = |land: &LandHud| {
            let near = land.ringer.as_ref().filter(|he| he.state == MarkState::Idle && (0..640).contains(&he.ahead));
            near.map_or(1_000, |he| he.limit)
        };
        let loud = |land: &LandHud| {
            land.awake || land.value > if stands { 150.min(watch(land) / 3) } else { 650.min(watch(land) * 4 / 5) }
        };
        let walks = |land: &LandHud| land.walker.is_some() || watch(land) < 1_000 && land.value > watch(land) / 2;
        self.soft = listeners(hud).is_some_and(walks);
        let before = self.still;
        self.still = hud.frost.distance > 300 && listeners(hud).is_some_and(loud);
        if self.still && stands && !hud.beast.bracing {
            let _ = sim.apply(&Command::Brace { on: true });
        } else if before && !self.still && hud.beast.motion != BeastMotion::Bristling {
            let _ = sim.apply(&Command::Brace { on: false });
        }
    }

    /// At the edge of the wood everybody holds somebody, and nobody stops.
    fn hold_everybody(&mut self, sim: &mut Sim, hud: &Hud) {
        let Some(edge) = hud.land.as_ref().and_then(|land| land.edge.as_ref()) else { return };
        self.resting = false;
        if edge.calls_in == 0 && !hud.beast.bracing {
            let _ = sim.apply(&Command::Brace { on: true });
        }
    }

    /// Rests under the ribs instead of in the sun, until somebody gets up there.
    fn keep_cool(&mut self, hud: &Hud) {
        let Some(land) = hud.land.as_ref().filter(|land| land.gauge == Gauge::Heat) else { return };
        let stands = hud.beast.motion == BeastMotion::Resting;
        if land.out.is_none() {
            self.resting &= land.trend <= 0 || hud.beast.stamina < if stands { 250 } else { 100 };
        } else if hud.war.here.iter().any(|foes| foes.kind == FoeKind::Dry) {
            (self.resting, self.still) = (false, false);
        } else {
            self.still |= hud.frost.distance > 500 && land.value > if stands { 40 } else { 250 };
        }
    }

    /// Goads the beast on, lets blood when food is short, gives a life when it
    /// is asked for one or when the beast would not make it otherwise.
    fn deeds(&self, sim: &mut Sim, hud: &Hud) {
        let beast = &hud.beast;
        let food = hud.stores.amounts[Good::Food.index()];
        let sturdy = beast.health > 500 || self.greedy;
        if sturdy && (food < hud.people.count as i32 * 5 || self.greedy) {
            let _ = sim.apply(&Command::Bleed);
        }
        if sturdy && beast.pace != Pace::Rest {
            let _ = sim.apply(&Command::Goad);
        }
        let asked = beast.demand.is_some() || self.greedy;
        let boon = match () {
            () if beast.motion == BeastMotion::Bristling || asked && beast.anger > 0 => Boon::Calm,
            () if hud.frost.distance < 200 => Boon::Warmth,
            () if beast.health < 500 || asked && beast.health.min(beast.satiety) < 750 => Boon::Flesh,
            () if asked => Boon::Calm,
            () => return,
        };
        if hud.people.count > 5 {
            let _ = sim.apply(&Command::Offer { resident: None, boon });
        }
    }

    /// Throws away what nobody needs when the beast carries too much.
    fn lighten(&self, sim: &mut Sim, hud: &Hud) {
        let useful = [40, 20, 400, 12];
        if hud.load.weight <= hud.load.comfort {
            return;
        }
        for good in Good::ALL {
            let amount = (hud.stores.amounts[good.index()] - useful[good.index()]).max(0) as u16;
            let _ = sim.apply(&Command::Discard { good: *good, amount });
        }
    }

    /// Calls everybody back when the pack is near and stomps when it is under
    /// the forelegs.
    fn face_hounds(&self, sim: &mut Sim, hud: &Hud) {
        let hounds = &hud.hounds;
        if !self.minds_beast || hounds.count == 0 {
            return;
        }
        if hounds.on_ground > 0 && hounds.distance.is_some_and(|away| away < 500) {
            let _ = sim.apply(&Command::Recall);
        }
        if hounds.in_reach >= hounds.count.min(2) {
            let _ = sim.apply(&Command::Stomp);
        }
    }

    fn mark_sites(&self, sim: &mut Sim, hud: &Hud) {
        let [wood, stone, food, herbs] = hud.stores.amounts;
        for site in &hud.route.sites {
            let wanted = match site.kind {
                SiteKind::Grove => wood < 45,
                SiteKind::Rock => stone < 20,
                SiteKind::Berries => food < 200,
                SiteKind::Herbs => herbs < 15,
                // Guests who starve help nobody.
                SiteKind::Travellers => !self.minds_beast || food > hud.people.count as i32 * 3 && site.ill == 0,
            };
            if wanted && !site.marked && !site.mirage && site.ahead < 700 {
                let _ = sim.apply(&Command::MarkSite { site: site.id, on: true });
            }
        }
    }

    fn choose_route(&self, sim: &mut Sim, hud: &Hud) {
        let Some(fork) = hud.route.fork.as_ref().filter(|fork| fork.choice.is_none()) else { return };
        let best = (0..fork.options.len()).max_by_key(|option| way_worth(hud, &fork.options[*option]));
        let _ = sim.apply(&Command::ChooseRoute { option: best.unwrap_or(0) as u8 });
    }

    fn build(&self, sim: &mut Sim, hud: &Hud) {
        let standing: Vec<BuildingInfo> = sim.building_ids().filter_map(|id| sim.building(id)).collect();
        if standing.iter().any(|building| building.progress < 1_000) {
            return;
        }
        let there = |(kind, col, level): &(BuildingKind, u8, u8)| {
            standing.iter().any(|b| (b.kind, b.col, b.level) == (*kind, *col, *level))
        };
        let crowded = hud.people.count >= hud.people.beds;
        // Somebody who does not care for the beast does not build for it either.
        let cares = |kind| {
            use BuildingKind::{Ballista, Drum, Guardhouse, Lodge, Nest};
            match kind {
                Lodge | Drum => self.minds_beast,
                Guardhouse | Nest | Ballista => self.guards,
                _ => true,
            }
        };
        let plan = PLAN.map(|plan| if self.red { red_plan(plan) } else { plan });
        let next = plan.iter().filter(|plan| cares(plan.0) && !there(plan)).find(|(kind, col, level)| {
            let placement = sim.placement(*kind, None);
            let spot = &placement.spots[usize::from(*level) * 20 + usize::from(*col)];
            // Without beds nobody joins, so houses come first once they are full.
            let beds = match kind {
                BuildingKind::Tent | BuildingKind::House => true,
                // Only for a house that can really be put on it.
                BuildingKind::Deck => hud.stores.amounts[Good::Stone.index()] >= 14,
                _ => false,
            };
            let light = !self.minds_beast || spot.load < 1_000;
            // Stone may not turn up for a long time, so what needs it is passed over.
            let [_, others @ ..] = placement.missing;
            let hands = *kind != BuildingKind::Lift || hud.people.count >= 8;
            spot.blocked.is_none() && light && hands && others == [0; 3] && (!crowded || beds)
        });
        if let Some((kind, col, level)) = next {
            let _ = sim.apply(&Command::Build { kind: *kind, col: *col, level: *level });
        }
    }
}

/// Whoever sleeps in this land, as long as somebody is left who could wake.
pub fn listeners(hud: &Hud) -> Option<&LandHud> {
    hud.land.as_ref().filter(|land| land.gauge == Gauge::Stir && !land.over)
}

/// What the signpost tells of a way, against time and toil: the goods it is known
/// for, as far as we lack them, and grass.
fn way_worth(hud: &Hud, way: &ForkOption) -> i32 {
    let enough = [40, 20, hud.people.count as i32 * 9, 10];
    let lacks = |good: &&Good| hud.stores.amounts[good.index()] < enough[good.index()];
    let goods: i32 = way.known.iter().filter(lacks).map(|good| if *good == Good::Food { 60 } else { 15 }).sum();
    let grass = way.grass * (1_000 - hud.beast.satiety) / 12_500;
    let climbs = if hud.beast.stamina <= 450 { 2 } else { 1 };
    goods + grass - way.ticks as i32 / 10 * (1_000 + way.steep * climbs) / 1_000
}
