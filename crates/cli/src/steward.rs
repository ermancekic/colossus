//! A player who looks after everything: keeps the beast fed and rested, sends
//! gatherers, fills the back with a balanced town. Not brilliant, but it
//! usually gets there.

use crate::town::{Building, buildings};
use colossus_sim::Sim;
use colossus_sim::api::{AlertCode, BeastMotion, Biome, BuildingKind, Command, Good, Hud, Pace, SiteKind, Spot, Wish};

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
        let lead = hud.frost.distance;
        // The frost gets faster, so the lead has to last for the rest of the way.
        let ahead = lead > 700 + hud.route.journey_left / 14;
        // Standing in the meadow also fills the stomach.
        let hungry = |enough: i32| hud.route.biome == Biome::Meadow && beast.satiety < enough;
        let wishes_rest = beast.wish.as_ref().is_some_and(|wish| wish.wish == Wish::Rest);
        // Few long rests are better than many short ones: stopping takes time as well.
        self.resting = lead > 400
            && (beast.stamina < 180
                || ahead && (wishes_rest || hungry(450))
                || self.resting && beast.stamina < if ahead { 950 } else { 700 }
                || self.resting && ahead && hungry(800));

        let behind = hud.alerts.iter().any(|alert| alert.code == AlertCode::FallingBehind);
        let pace = match () {
            () if self.resting => Pace::Rest,
            () if behind && lead > 700 => Pace::Slow,
            () if lead < 700 && beast.stamina > 250 => Pace::Fast,
            () => Pace::Steady,
        };
        if pace != beast.pace {
            todo.push(Command::SetPace { pace });
        }

        if let Some(fork) = hud.route.fork.as_ref().filter(|fork| fork.choice.is_none()) {
            // The highlands are shorter, but there is hardly anything to eat.
            let biome = if beast.satiety > 600 && plenty(hud) { Biome::Highland } else { Biome::Meadow };
            let option = fork.options.iter().position(|option| option.biome == biome).unwrap_or(0);
            todo.push(Command::ChooseRoute { option: option as u8 });
        }
    }
}

/// Enough food for the people for some minutes.
fn plenty(hud: &Hud) -> bool {
    hud.stores.amounts[Good::Food.index()] > 4 * hud.people.count.cast_signed()
}

/// Everything that keeps the beast in good spirits.
fn care(hud: &Hud, todo: &mut Vec<Command>) {
    let beast = &hud.beast;
    let alarmed = matches!(beast.motion, BeastMotion::Bristling | BeastMotion::Shaking);
    if alarmed != beast.bracing {
        todo.push(Command::Brace { on: alarmed });
    }
    let wishes = |wish| beast.wish.as_ref().is_some_and(|wanted| wanted.wish == wish);
    if beast.feed_wait == 0 && plenty(hud) && (beast.satiety < 800 || beast.anger > 500 || wishes(Wish::Snack)) {
        todo.push(Command::Feed);
    }
    if beast.pet_wait == 0 && (beast.anger > 0 || beast.mood < 700 || wishes(Wish::Scratch)) {
        todo.push(Command::Pet);
    }
}

/// What the stores should hold of each good at most. The rest is for food.
fn enough(hud: &Hud, good: Good) -> i32 {
    match good {
        Good::Wood => hud.stores.capacity / 4,
        Good::Stone => 18,
        Good::Food => hud.stores.capacity,
        Good::Herbs => 14,
    }
}

fn gather(hud: &Hud, todo: &mut Vec<Command>) {
    // First of all, everybody has to eat.
    let plenty = plenty(hud);
    let free_beds = hud.people.beds > hud.people.count;
    for site in &hud.route.sites {
        let wanted = |good: Good| hud.stores.amounts[good.index()] < enough(hud, good);
        let wanted = match site.kind {
            SiteKind::Grove => plenty && wanted(Good::Wood),
            SiteKind::Berries => wanted(Good::Food),
            SiteKind::Rock => plenty && wanted(Good::Stone),
            SiteKind::Herbs => plenty && wanted(Good::Herbs),
            SiteKind::Travellers => plenty && free_beds,
        };
        if site.marked != wanted && site.crew == 0 && site.ahead > 0 {
            todo.push(Command::MarkSite { site: site.id, on: wanted });
        }
    }
    if hud.stores.used * 10 > hud.stores.capacity * 9 {
        let surplus = |good: &&Good| hud.stores.amounts[good.index()] - enough(hud, **good);
        if let Some(good) = Good::ALL.iter().max_by_key(surplus).filter(|good| surplus(good) > 0) {
            todo.push(Command::Discard { good: *good, amount: surplus(&good).cast_unsigned() as u16 });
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
    let [wood, stone, ..] = hud.stores.amounts;
    let home = if wood >= 18 && stone >= 14 { BuildingKind::House } else { BuildingKind::Tent };
    let wishes = [
        (hud.people.beds < hud.people.count + 2, home),
        (number(BuildingKind::Lift) < 2, BuildingKind::Lift),
        (number(BuildingKind::Drum) < 1, BuildingKind::Drum),
        (number(BuildingKind::Store) < 1, BuildingKind::Store),
        (number(BuildingKind::Garden) < 1, BuildingKind::Garden),
        (number(BuildingKind::Kitchen) < 1, BuildingKind::Kitchen),
        (number(BuildingKind::Lodge) < 1, BuildingKind::Lodge),
        (number(BuildingKind::Deck) < 1, BuildingKind::Deck),
        (number(BuildingKind::Garden) < people / 5, BuildingKind::Garden),
        (number(BuildingKind::Lookout) < 1, BuildingKind::Lookout),
        (number(BuildingKind::Store) < 2, BuildingKind::Store),
        (number(BuildingKind::Deck) < 3, BuildingKind::Deck),
    ];
    // Saves up wood for the most important one that fits on the back. Stone
    // and herbs may not turn up for a long time, so those are passed over.
    let (missing, build) = wishes.into_iter().filter(|(wanted, _)| *wanted).find_map(|(_, kind)| {
        let placement = sim.placement(kind, None);
        let [wood, others @ ..] = placement.missing;
        let balance = |spot: &&Spot| (spot.lean.abs(), spot.level);
        let free = placement.spots.iter().filter(|spot| spot.blocked.is_none() && spot.load < HEAVIEST);
        let spot = free.min_by_key(balance).filter(|_| others == [0; 3])?;
        Some((wood, Command::Build { kind, col: spot.col, level: spot.level }))
    })?;
    (missing == 0).then_some(build)
}
