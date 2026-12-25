//! A player who looks after everything: keeps the beast fed and rested, sends
//! gatherers, fills the back with a balanced town. Not brilliant, but it
//! usually gets there.

use colossus_sim::Sim;
use colossus_sim::api::{
    AlertCode, BeastMotion, Biome, Boon, BuildingInfo, BuildingKind, Command, FoeKind, Good, Hud, Pace, SiteKind, Spot,
    WaysideState, Wish,
};

/// Ticks between two looks at the game.
const ATTENTION: u32 = 10;
/// Load in permille of comfort beyond which nothing more is built.
const HEAVIEST: i32 = 950;

#[derive(Default)]
pub struct Steward {
    resting: bool,
    /// Takes the Red Way: builds the altar and uses it.
    red: bool,
}

impl Steward {
    pub fn red() -> Self {
        Steward { red: true, ..Steward::default() }
    }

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
        face_hounds(&hud, &mut todo);
        wage_war(&hud, &mut todo);
        if self.red {
            deeds(&hud, &mut todo);
        }
        self.walk(&hud, &mut todo);
        gather(&hud, &mut todo);
        todo.extend(answer(&hud));
        let town: Vec<BuildingInfo> = sim.building_ids().filter_map(|id| sim.building(id)).collect();
        staff(&hud, &town, &mut todo);
        let altar = self.red && hud.deeds.weakest.is_some();
        todo.extend(build(sim, &hud, &town, altar));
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

/// Calls people to arms against climbers and lets the beast strike whenever it
/// would hit something.
fn wage_war(hud: &Hud, todo: &mut Vec<Command>) {
    let (war, beast) = (&hud.war, &hud.beast);
    let number = |kind| war.here.iter().find(|foes| foes.kind == kind).map_or(0, |foes| foes.count);
    let climbers = number(FoeKind::Reaver) > 0;
    if war.arms != climbers {
        todo.push(Command::Arms { on: climbers });
    }
    if war.coming.is_some() && hud.people.on_ground > 0 {
        todo.push(Command::Recall);
    }
    let blows = &war.blows;
    if blows.toss == 0 && blows.before_horns > 0 {
        todo.push(Command::Toss);
    }
    if blows.stomp == 0 && blows.under_hooves > 0 && hud.hounds.count == 0 {
        todo.push(Command::Stomp);
    }
    if blows.roar == 0 && (number(FoeKind::Crow) > 3 || war.aboard > 2) {
        todo.push(Command::Roar);
    }
    // Everybody holds on first. `care` lets go when it is over.
    if blows.shake_off == 0 && war.aboard > 1 && beast.stamina > 250 && beast.motion == BeastMotion::Walking {
        todo.extend([Command::Brace { on: true }, Command::ShakeOff]);
    }
}

/// Everybody up when the pack comes, and a stomp when it is under the forelegs.
fn face_hounds(hud: &Hud, todo: &mut Vec<Command>) {
    let hounds = &hud.hounds;
    if hounds.on_ground > 0 && hounds.distance.is_some_and(|away| away < 500) {
        todo.push(Command::Recall);
    }
    if hounds.in_reach > 0 && hounds.in_reach >= hounds.count.min(2) && hud.deeds.stomp_wait == 0 {
        todo.push(Command::Stomp);
    }
}

/// Uses the altar as soon as there is something to gain.
fn deeds(hud: &Hud, todo: &mut Vec<Command>) {
    let (beast, deeds) = (&hud.beast, &hud.deeds);
    if !deeds.altar {
        return;
    }
    let sturdy = beast.health > 450;
    if sturdy && deeds.bleed_wait == 0 && !plenty(hud) {
        todo.push(Command::Bleed);
    }
    if sturdy && deeds.goad_wait == 0 && beast.motion != BeastMotion::Bristling {
        todo.push(Command::Goad);
    }
    let boon = match () {
        () if beast.health < 400 => Some(Boon::Flesh),
        () if beast.anger > 700 => Some(Boon::Calm),
        () if hud.frost.distance < 300 => Some(Boon::Warmth),
        () => beast.demand.map(|_| Boon::Flesh),
    };
    if let Some(boon) = boon.filter(|_| deeds.offer_wait == 0 && hud.people.count > 5) {
        todo.push(Command::Offer { resident: None, boon });
    }
}

/// Takes the first answer by the wayside that is possible and brings no fight.
fn answer(hud: &Hud) -> Option<Command> {
    let card = hud.encounter.as_ref().filter(|card| card.state == WaysideState::Open)?;
    let good = card.choices.iter().position(|choice| choice.blocked.is_none() && choice.foes.is_empty());
    Some(Command::Decide { choice: good.unwrap_or(card.choices.len() - 1) as u8 })
}

/// What the stores should hold of each good at most. The rest is for food.
fn enough(hud: &Hud, good: Good) -> i32 {
    match good {
        Good::Wood => hud.stores.capacity / 4,
        Good::Stone => 30,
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
fn staff(hud: &Hud, town: &[BuildingInfo], todo: &mut Vec<Command>) {
    let open = |building: &&BuildingInfo| building.progress == 1000 && building.workers.len() < building.slots.into();
    if let Some(building) = town.iter().find(open).filter(|_| hud.people.idle >= 3) {
        todo.push(Command::SetWorkers { building: building.id, count: building.workers.len() as u8 + 1 });
    }
}

/// The next building, one at a time.
fn build(sim: &Sim, hud: &Hud, town: &[BuildingInfo], altar: bool) -> Option<Command> {
    if town.iter().any(|building| building.progress < 1000) {
        return None;
    }
    let number = |kind| town.iter().filter(|building| building.kind == kind).count();
    let crowded = hud.people.beds < hud.people.count + 2;
    let altar = altar && number(BuildingKind::Altar) < 1;
    let wishes = [
        (altar, BuildingKind::Altar),
        (crowded && number(BuildingKind::Tent) < 3, BuildingKind::Tent),
        (crowded, BuildingKind::House),
        (number(BuildingKind::Guardhouse) < 1, BuildingKind::Guardhouse),
        (number(BuildingKind::Garden) < 1, BuildingKind::Garden),
        (number(BuildingKind::Lift) < 2, BuildingKind::Lift),
        (number(BuildingKind::Drum) < 1, BuildingKind::Drum),
        (number(BuildingKind::Store) < 1, BuildingKind::Store),
        (number(BuildingKind::Deck) < 1, BuildingKind::Deck),
        (number(BuildingKind::Nest) < 1, BuildingKind::Nest),
        (number(BuildingKind::Kitchen) < 1, BuildingKind::Kitchen),
        (number(BuildingKind::Lodge) < 1, BuildingKind::Lodge),
        (number(BuildingKind::Deck) < 3, BuildingKind::Deck),
        (number(BuildingKind::Lookout) < 1, BuildingKind::Lookout),
        (number(BuildingKind::Garden) < 2, BuildingKind::Garden),
        (number(BuildingKind::Store) < 2, BuildingKind::Store),
        (number(BuildingKind::Deck) < 5, BuildingKind::Deck),
        (true, BuildingKind::Tent),
    ];
    // Saves up wood for the most important one that fits on the back. Stone
    // and herbs may not turn up for a long time, so those are passed over.
    // The altar comes before everything else, or its place is taken by then.
    let first = if altar { 1 } else { wishes.len() };
    let (missing, build) = wishes.into_iter().take(first).filter(|(wanted, _)| *wanted).find_map(|(_, kind)| {
        let placement = sim.placement(kind, None);
        let [wood, others @ ..] = placement.missing;
        let balance = |spot: &&Spot| (spot.lean.abs(), spot.level);
        let free = placement.spots.iter().filter(|spot| spot.blocked.is_none() && spot.load < HEAVIEST);
        let spot = free.min_by_key(balance).filter(|_| others == [0; 3])?;
        Some((wood, Command::Build { kind, col: spot.col, level: spot.level }))
    })?;
    (missing == 0).then_some(build)
}
