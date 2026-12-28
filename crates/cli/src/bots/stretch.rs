//! One leg after the other: what it took, what it gave and what there was to do.
//! This is how lands are compared.

use colossus_sim::Sim;
use colossus_sim::api::{Biome, Command, Event, Gauge, Goods, Hud, Loss, Pace, Record};

/// What a player does on the way. How often a minute is the fingerprint of a land.
pub const CHORES: [&str; 11] = [
    "Rest",
    "Haste",
    "Feeding",
    "Scratching",
    "Blows",
    "Holding on",
    "Tokens",
    "Horn",
    "Building",
    "Road fires",
    "Caps",
];

/// Place in [`CHORES`], `None` for what does not depend on the land. A new command
/// has to find its place here.
fn chore(command: &Command) -> Option<usize> {
    match command {
        Command::SetPace { pace: Pace::Rest } => Some(0),
        Command::SetPace { pace: Pace::Fast } => Some(1),
        Command::Feed => Some(2),
        Command::Pet => Some(3),
        Command::Stomp | Command::Toss | Command::Roar | Command::ShakeOff => Some(4),
        Command::Brace { on: true } => Some(5),
        Command::MarkSite { on: true, .. } => Some(6),
        Command::Recall => Some(7),
        Command::Build { .. } | Command::Move { .. } | Command::Demolish { .. } | Command::Improve { .. } => Some(8),
        Command::BurnRoad { .. } => Some(9),
        Command::Trim { .. } => Some(10),
        Command::SetPace { .. }
        | Command::Brace { on: false }
        | Command::MarkSite { on: false, .. }
        | Command::ChooseRoute { .. }
        | Command::SetWorkers { .. }
        | Command::SetReserve { .. }
        | Command::Discard { .. }
        | Command::TravelOn
        | Command::Bleed
        | Command::Goad
        | Command::Offer { .. }
        | Command::Arms { .. }
        | Command::Decide { .. }
        | Command::SendHands { .. }
        | Command::Isolate { .. }
        | Command::LetGrow { .. } => None,
    }
}

/// How things stand at a signpost. Afterwards also what has changed since.
#[derive(Clone, Copy, Default)]
pub struct Standing {
    pub stores: Goods,
    /// Of the beast, permille.
    pub stamina: i32,
    pub health: i32,
    /// Ticks the frost is behind.
    pub lead: i32,
    pub people: i32,
}

impl Standing {
    fn of(sim: &Sim) -> Self {
        let hud = sim.hud();
        Standing {
            stores: hud.stores.amounts,
            stamina: hud.beast.stamina,
            health: hud.beast.health,
            lead: hud.frost.lead.cast_signed(),
            people: hud.people.count.cast_signed(),
        }
    }

    fn since(self, then: Standing) -> Self {
        Standing {
            stores: less(self.stores, then.stores),
            stamina: self.stamina - then.stamina,
            health: self.health - then.health,
            lead: self.lead - then.lead,
            people: self.people - then.people,
        }
    }
}

fn less(now: Goods, then: Goods) -> Goods {
    std::array::from_fn(|good| now[good] - then[good])
}

#[derive(Clone)]
pub struct Stretch {
    /// Counting from 0 on every journey.
    pub leg: u32,
    pub land: Biome,
    pub ticks: u32,
    /// Ticks the beast stood or lay.
    pub stood: u32,
    pub gathered: Goods,
    pub change: Standing,
    pub deaths: Vec<Loss>,
    /// How often somebody went down, and the spirit of the town on average, permille.
    pub felled: u32,
    pub spirit: i32,
    /// Attacks and packs that came here.
    pub fights: u32,
    pub shakes: u32,
    /// Groups that got up in the Fallen City, and whether nobody was left there.
    pub woken: u32,
    pub emptied: bool,
    /// Those who walked there in their sleep, and how many of them were woken.
    pub walkers: u32,
    pub startled: u32,
    /// In the Dune Sea: the greatest heat, permille, how many dropped from it, how often
    /// the beast lay down, how many of the Dry got up, and food they drank.
    pub hottest: i32,
    pub fainted: u32,
    pub sunk: u32,
    pub dry: u32,
    pub drunk: i32,
    /// Of the beast on average, permille.
    pub anger: i32,
    pub chores: [u32; CHORES.len()],
    /// The journey was lost here.
    pub lost: bool,
}

/// The leg the beast is on.
pub struct Walk {
    begun: u32,
    leg: u32,
    land: Biome,
    before: Standing,
    record: Record,
    deaths: Vec<Loss>,
    felled: u32,
    spirits: Vec<i32>,
    fights: u32,
    woken: u32,
    emptied: bool,
    walkers: u32,
    startled: u32,
    hottest: i32,
    fainted: u32,
    sunk: u32,
    dry: u32,
    drunk: i32,
    angers: Vec<i32>,
    chores: [u32; CHORES.len()],
}

impl Walk {
    pub fn begin(sim: &Sim) -> Self {
        let route = sim.hud().route;
        Walk {
            begun: sim.tick(),
            leg: route.leg % 8,
            land: route.biome,
            before: Standing::of(sim),
            record: sim.record().clone(),
            deaths: Vec::new(),
            felled: 0,
            spirits: Vec::new(),
            fights: 0,
            woken: 0,
            emptied: false,
            walkers: 0,
            startled: 0,
            hottest: 0,
            fainted: 0,
            sunk: 0,
            dry: 0,
            drunk: 0,
            angers: Vec::new(),
            chores: [0; CHORES.len()],
        }
    }

    pub fn command(&mut self, command: &Command) {
        if let Some(chore) = chore(command) {
            self.chores[chore] += 1;
        }
    }

    pub fn event(&mut self, event: &Event) {
        match event {
            Event::RaidBegins { .. } | Event::HoundsComing { .. } => self.fights += 1,
            Event::PersonLost { loss, .. } => self.deaths.push(*loss),
            Event::Wounded { health, .. } => self.felled += u32::from(*health < 300),
            Event::HushedWake { .. } => self.woken += 1,
            Event::CityEmpty { .. } => self.emptied = true,
            Event::SleepwalkerComes => self.walkers += 1,
            Event::SleepwalkerWakes => self.startled += 1,
            Event::Fainted { .. } => self.fainted += 1,
            Event::BeastSinks { .. } => self.sunk += 1,
            Event::DryRise { count } => self.dry += count,
            Event::DryDrinks { food, .. } => self.drunk += food,
            _ => {}
        }
    }

    /// How they feel and how hot it is, to be told now and then.
    pub fn moods(&mut self, hud: &Hud) {
        self.angers.push(hud.beast.anger);
        self.spirits.push(hud.people.spirit);
        let heat = hud.land.as_ref().filter(|land| land.gauge == Gauge::Heat).map_or(0, |land| land.value);
        self.hottest = self.hottest.max(heat);
    }

    /// The next leg has begun, or the journey is over.
    pub fn end(self, sim: &Sim) -> Stretch {
        let record = sim.record();
        Stretch {
            leg: self.leg,
            land: self.land,
            ticks: sim.tick() - self.begun,
            stood: record.rested_ticks - self.record.rested_ticks,
            gathered: less(record.gathered, self.record.gathered),
            change: Standing::of(sim).since(self.before),
            deaths: self.deaths,
            felled: self.felled,
            spirit: self.spirits.iter().sum::<i32>() / (self.spirits.len() as i32).max(1),
            fights: self.fights,
            woken: self.woken,
            emptied: self.emptied,
            walkers: self.walkers,
            startled: self.startled,
            hottest: self.hottest,
            fainted: self.fainted,
            sunk: self.sunk,
            dry: self.dry,
            drunk: self.drunk,
            shakes: record.shakes - self.record.shakes,
            anger: self.angers.iter().sum::<i32>() / (self.angers.len() as i32).max(1),
            chores: self.chores,
            lost: sim.outcome().is_some_and(|end| !end.kind.arrived()),
        }
    }
}
