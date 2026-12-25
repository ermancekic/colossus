//! Simple players: one who minds the beast, one who only minds the town, and
//! one who takes the Red Way.
//! Each test file uses its own part of this.
#![allow(dead_code)]

use colossus_sim::Sim;
use colossus_sim::api::*;

pub fn new_game(seed: u32) -> Sim {
    Sim::new(&NewGame { seed: format!("seed {seed}"), beast_name: "Zottel".into() })
}

/// What goes where, in this order: kind, column, level.
const PLAN: [(BuildingKind, u8, u8); 16] = [
    (BuildingKind::Tent, 18, 0),
    (BuildingKind::Lift, 13, 0),
    (BuildingKind::Garden, 0, 0),
    (BuildingKind::House, 15, 0),
    (BuildingKind::Deck, 8, 0),
    (BuildingKind::Lodge, 8, 1),
    (BuildingKind::Deck, 4, 0),
    (BuildingKind::House, 5, 1),
    (BuildingKind::Deck, 0, 0),
    (BuildingKind::Store, 0, 1),
    (BuildingKind::Deck, 12, 0),
    (BuildingKind::House, 11, 1),
    (BuildingKind::Drum, 14, 1),
    (BuildingKind::Deck, 16, 0),
    (BuildingKind::Kitchen, 16, 1),
    (BuildingKind::Lookout, 3, 1),
];

pub struct Pilot {
    minds_beast: bool,
    /// Builds the altar and uses it.
    red: bool,
    /// Stops at nothing: uses every deed whenever it can.
    greedy: bool,
    resting: bool,
}

impl Pilot {
    pub fn sensible() -> Self {
        Pilot { minds_beast: true, red: false, greedy: false, resting: false }
    }

    pub fn careless() -> Self {
        Pilot { minds_beast: false, red: false, greedy: false, resting: false }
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
        self.mark_sites(sim, &hud);
        self.choose_route(sim, &hud);
        self.build(sim, &hud);
    }

    fn mind_beast(&mut self, sim: &mut Sim, hud: &Hud) {
        let beast = &hud.beast;
        let food = hud.stores.amounts[Good::Food.index()];
        let danger = beast.motion == BeastMotion::Bristling;
        let wish = beast.wish.as_ref().map(|open| open.wish);
        let hungry = beast.satiety < 600 && food > hud.people.count as i32 * 4 || beast.satiety < 250;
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
        let pace = match () {
            _ if self.resting => Pace::Rest,
            _ if hud.frost.distance < 500 && beast.stamina > 300 => Pace::Fast,
            _ => Pace::Steady,
        };
        let _ = sim.apply(&Command::SetPace { pace });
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
            () if beast.health < 350 || asked && beast.health.min(beast.satiety) < 750 => Boon::Flesh,
            () if asked => Boon::Calm,
            () => return,
        };
        if hud.people.count > 5 {
            let _ = sim.apply(&Command::Offer { resident: None, boon });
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
                SiteKind::Travellers => true,
            };
            if wanted && !site.marked && site.ahead < 700 {
                let _ = sim.apply(&Command::MarkSite { site: site.id, on: true });
            }
        }
    }

    fn choose_route(&self, sim: &mut Sim, hud: &Hud) {
        let Some(fork) = &hud.route.fork else { return };
        let food = hud.stores.amounts[Good::Food.index()];
        let highland = food > hud.people.count as i32 * 9 && hud.beast.stamina > 450;
        let wanted = if highland { Biome::Highland } else { Biome::Meadow };
        let option = fork.options.iter().position(|option| option.biome == wanted).unwrap_or(0) as u8;
        if fork.choice.is_none() {
            let _ = sim.apply(&Command::ChooseRoute { option });
        }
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
        let cares = |kind| self.minds_beast || !matches!(kind, BuildingKind::Lodge | BuildingKind::Drum);
        let altar = hud.people.count >= 8 && !standing.iter().any(|building| building.kind == BuildingKind::Altar);
        if self.red && altar {
            // At the tail, where the others grow their moss.
            let _ = sim.apply(&Command::Build { kind: BuildingKind::Altar, col: 0, level: 0 });
        }
        let next = PLAN
            .iter()
            .filter(|plan| cares(plan.0) && !(self.red && plan.1 == 0 && plan.2 == 0) && !there(plan))
            .find(|(kind, col, level)| {
                let placement = sim.placement(*kind, None);
                let spot = &placement.spots[usize::from(*level) * 20 + usize::from(*col)];
                // Without beds nobody joins, so houses come first once they are full.
                let beds = matches!(kind, BuildingKind::Tent | BuildingKind::House | BuildingKind::Deck);
                spot.blocked.is_none() && (!crowded || beds)
            });
        if let Some((kind, col, level)) = next {
            let _ = sim.apply(&Command::Build { kind: *kind, col: *col, level: *level });
        }
    }
}
