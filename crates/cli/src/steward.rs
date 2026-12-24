//! A player who looks after everything: keeps the beast fed and rested, sends
//! gatherers, fills the back with a balanced town. Not brilliant, but it
//! usually gets there.

use crate::town::{Building, buildings};
use colossus_sim::Sim;
use colossus_sim::api::{BeastMotion, Biome, BuildingKind, Command, Good, Hud, Pace, SiteKind, Spot, Wish};

/// Ticks between two looks at the game.
const ATTENTION: u32 = 10;
/// Load in permille of comfort beyond which nothing more is built.
const HEAVIEST: i32 = 950;

#[derive(Default)]
pub struct Steward {
    resting: bool,
}

impl Steward {
    /// What to do before the next tick.
    pub fn commands(&mut self, sim: &Sim) -> Vec<Command> {
        if !sim.tick().is_multiple_of(ATTENTION) {
            return Vec::new();
        }
        let hud = sim.hud();
        let mut todo = Vec::new();
        if hud.outcome.is_some() {
            // Refused after a lost game, which does no harm.
            return vec![Command::TravelOn];
        }
        care(&hud, &mut todo);
        self.walk(&hud, &mut todo);
        gather(&hud, &mut todo);
        let town = buildings(sim);
        staff(sim, &hud, &town, &mut todo);
        todo.extend(build(sim, &hud, &town));
        todo
    }

    fn walk(&mut self, hud: &Hud, todo: &mut Vec<Command>) {
        let beast = &hud.beast;
        let chased = hud.frost.distance < 700;
        let wishes_rest = beast.wish.as_ref().is_some_and(|wish| wish.wish == Wish::Rest);
        let enough = if wishes_rest { 0 } else { 850 };
        self.resting = !chased && (beast.stamina < 300 || wishes_rest || self.resting && beast.stamina < enough);

        let behind = hud.route.sites.iter().any(|site| site.crew > 0 && site.ahead < -180);
        let pace = match () {
            () if self.resting => Pace::Rest,
            () if behind && !chased => Pace::Slow,
            () if chased && beast.stamina > 250 => Pace::Fast,
            () => Pace::Steady,
        };
        if pace != beast.pace {
            todo.push(Command::SetPace { pace });
        }

        if let Some(fork) = hud.route.fork.as_ref().filter(|fork| fork.choice.is_none()) {
            let fit = beast.satiety > 600 && beast.health > 700 && hud.stores.amounts[Good::Stone.index()] < 25;
            let biome = if fit { Biome::Highland } else { Biome::Meadow };
            let option = fork.options.iter().position(|option| option.biome == biome).unwrap_or(0);
            todo.push(Command::ChooseRoute { option: option as u8 });
        }
    }
}

/// Everything that keeps the beast in good spirits.
fn care(hud: &Hud, todo: &mut Vec<Command>) {
    let beast = &hud.beast;
    let alarmed = matches!(beast.motion, BeastMotion::Bristling | BeastMotion::Shaking);
    if alarmed != beast.bracing {
        todo.push(Command::Brace { on: alarmed });
    }
    let wishes = |wish| beast.wish.as_ref().is_some_and(|wanted| wanted.wish == wish);
    let spare = hud.stores.amounts[Good::Food.index()] > 12 + 2 * hud.people.count.cast_signed();
    if beast.feed_wait == 0 && spare && (beast.satiety < 800 || beast.anger > 500 || wishes(Wish::Snack)) {
        todo.push(Command::Feed);
    }
    if beast.pet_wait == 0 && (beast.anger > 0 || beast.mood < 700 || wishes(Wish::Scratch)) {
        todo.push(Command::Pet);
    }
}

fn gather(hud: &Hud, todo: &mut Vec<Command>) {
    let free_beds = hud.people.beds > hud.people.count;
    for site in &hud.route.sites {
        let stock = |good: Good, enough: i32| hud.stores.amounts[good.index()] < enough;
        let wanted = match site.kind {
            SiteKind::Grove => stock(Good::Wood, 90),
            SiteKind::Berries => stock(Good::Food, 160),
            SiteKind::Rock => stock(Good::Stone, 40),
            SiteKind::Herbs => stock(Good::Herbs, 30),
            SiteKind::Travellers => free_beds,
        };
        if site.marked != wanted && site.crew == 0 && site.ahead > 0 {
            todo.push(Command::MarkSite { site: site.id, on: wanted });
        }
    }
}

/// Fills open posts as long as somebody is left to build.
fn staff(sim: &Sim, hud: &Hud, town: &[Building], todo: &mut Vec<Command>) {
    if hud.people.idle < 3 {
        return;
    }
    let open = town.iter().filter(|building| building.finished).find_map(|building| {
        let info = sim.building(building.id)?;
        (info.workers.len() < usize::from(info.slots)).then_some((info.id, info.workers.len() as u8 + 1))
    });
    if let Some((building, count)) = open {
        todo.push(Command::SetWorkers { building, count });
    }
}

/// The next building, one at a time.
fn build(sim: &Sim, hud: &Hud, town: &[Building]) -> Option<Command> {
    if town.iter().any(|building| !building.finished) {
        return None;
    }
    let number = |kind| town.iter().filter(|building| building.kind == kind).count();
    let people = hud.people.count as usize;
    let wishes = [
        (hud.people.beds < hud.people.count + 3, BuildingKind::House),
        (hud.people.beds < hud.people.count + 1, BuildingKind::Tent),
        (number(BuildingKind::Lift) < 2, BuildingKind::Lift),
        (number(BuildingKind::Lodge) < 1, BuildingKind::Lodge),
        (hud.stores.used * 10 > hud.stores.capacity * 8, BuildingKind::Store),
        (number(BuildingKind::Garden) < people / 5, BuildingKind::Garden),
        (number(BuildingKind::Kitchen) < 1, BuildingKind::Kitchen),
        (number(BuildingKind::Drum) < 1, BuildingKind::Drum),
        (number(BuildingKind::Lookout) < 1, BuildingKind::Lookout),
        (number(BuildingKind::Deck) < 2, BuildingKind::Deck),
    ];
    wishes.into_iter().filter(|(wanted, _)| *wanted).find_map(|(_, kind)| {
        let placement = sim.placement(kind, None);
        if placement.missing.iter().any(|missing| *missing > 0) {
            return None;
        }
        let balance = |spot: &&Spot| (spot.lean.abs(), spot.level);
        let free = placement.spots.iter().filter(|spot| spot.blocked.is_none() && spot.load < HEAVIEST);
        free.min_by_key(balance).map(|spot| Command::Build { kind, col: spot.col, level: spot.level })
    })
}
