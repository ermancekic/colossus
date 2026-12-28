//! The game itself: the state, the commands and the order of a tick.

use crate::api::*;
use crate::beast::Beast;
use crate::guests::Guest;
use crate::hounds::Hounds;
use crate::illness::Plague;
use crate::lands::Lands;
use crate::names;
use crate::people::Resident;
use crate::red::Red;
use crate::rng::{Rng, fnv};
use crate::road_fire::RoadFire;
use crate::route::{Route, opening_of};
use crate::sky::Sky;
use crate::stores::Stores;
use crate::tales::Tales;
use crate::town::{Balance, Town};
use crate::tuning::*;
use crate::war::War;
use serde::{Deserialize, Serialize};

/// What the current or last shake has thrown off.
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
pub(crate) struct ShakenOff {
    pub buildings: u32,
    pub people: u32,
}

/// Where the journey now under way began, for its points.
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
pub(crate) struct Start {
    /// Journeys before this one, and what they were worth together.
    pub journeys: i32,
    pub points: i32,
    /// What had been counted by then.
    pub leg: u32,
    pub decided: u32,
    pub wishes: u32,
    pub raids: u32,
    pub wyrms: u32,
}

/// One game. Everything but the two buffers at the end is state: it is saved,
/// hashed and decides the future.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Sim {
    pub(crate) tick: u32,
    pub(crate) beast_name: String,
    pub(crate) rng: Rng,
    pub(crate) route: Route,
    #[serde(default)]
    pub(crate) lands: Lands,
    pub(crate) sky: Sky,
    pub(crate) beast: Beast,
    pub(crate) stores: Stores,
    pub(crate) town: Town,
    pub(crate) people: Vec<Resident>,
    /// Where they press on the back, as the beast feels it.
    pub(crate) crowd: Balance,
    pub(crate) guests: Vec<Guest>,
    #[serde(default)]
    pub(crate) plague: Plague,
    pub(crate) red: Red,
    #[serde(default)]
    pub(crate) road_fire: RoadFire,
    pub(crate) hounds: Hounds,
    pub(crate) war: War,
    pub(crate) tales: Tales,
    pub(crate) names: names::Order,
    pub(crate) next_person: u32,
    /// Shared feelings after good and bad news, thousandths of a permille.
    pub(crate) joy: i32,
    pub(crate) grief: i32,
    /// Ticks until the next one may starve, freeze or leave.
    pub(crate) loss_pause: u32,
    pub(crate) frozen_for: u32,
    /// Ticks until full stores are worth another message.
    pub(crate) full_told: u32,
    pub(crate) shaken_off: ShakenOff,
    pub(crate) start: Start,
    pub(crate) record: Record,
    pub(crate) outcome: Option<Outcome>,
    #[serde(skip)]
    pub(crate) events: Vec<Event>,
    #[serde(skip)]
    pub(crate) frame: Vec<i32>,
}

impl Sim {
    pub fn new(options: &NewGame) -> Self {
        let hash = fnv(options.seed.trim().as_bytes());
        let seed = [(hash >> 32) as u32, hash as u32];
        let mut rng = Rng::new(seed, 0);
        let mut sim = Sim {
            tick: 0,
            beast_name: options.beast_name.clone(),
            route: Route::new(seed),
            lands: Lands::default(),
            sky: Sky::default(),
            beast: Beast::new(rng.range(WISH_PAUSE).cast_unsigned()),
            stores: Stores::new(opening_of(seed).goods, START_RESERVE),
            town: Town::new(),
            people: Vec::new(),
            crowd: Balance::default(),
            guests: Vec::new(),
            plague: Plague::default(),
            red: Red::default(),
            road_fire: RoadFire::default(),
            hounds: Hounds::new(rng.range(HOUND_PAUSE).cast_unsigned()),
            war: War::new(rng.range(WYRM_LEGS).cast_unsigned()),
            tales: Tales::new(rng.range(FIRST_TALE), &options.known),
            names: names::Order::new(&mut rng),
            next_person: 1,
            joy: 0,
            grief: 0,
            loss_pause: 0,
            frozen_for: 0,
            full_told: 0,
            shaken_off: ShakenOff::default(),
            start: Start::default(),
            record: Record::default(),
            outcome: None,
            events: Vec::new(),
            frame: Vec::new(),
            rng,
        };
        for index in 0..START_PEOPLE as i32 {
            let (id, name, look) = sim.new_person();
            let x = sim.hearth_x() + (index * 2 - START_PEOPLE as i32 + 1) * 15_000;
            let mut person = Resident::new(id, name, look, x);
            // Not everybody gets hungry and tired at the same moment.
            person.fed = 600_000 + index * 70_000;
            person.rest = 950_000 - index * 90_000;
            sim.enroll(person);
        }
        sim.crowd = sim.crowd_now();
        sim.pitch_camps();
        sim.write_frame();
        sim
    }

    /// Applies a command between two ticks. A refused command changes nothing.
    pub fn apply(&mut self, command: &Command) -> Result<(), Reject> {
        let result = match (&self.outcome, command) {
            (Some(end), Command::TravelOn) if end.kind.arrived() => self.travel_on(),
            (Some(_), _) => Err(Reject::GameOver),
            (None, command) => self.obey(command),
        };
        if result.is_ok() {
            self.write_frame();
        }
        result
    }

    fn obey(&mut self, command: &Command) -> Result<(), Reject> {
        match *command {
            Command::SetPace { pace } => self.set_pace(pace),
            Command::MarkSite { site, on } => self.mark_site(site, on),
            Command::Recall => self.recall(),
            Command::ChooseRoute { option } => self.choose_route(option),
            Command::Build { kind, col, level } => self.build(kind, col, level),
            Command::Move { building, col, level } => self.relocate(building, col, level),
            Command::Demolish { building } => self.demolish(building),
            Command::Improve { building } => self.improve(building),
            Command::SetWorkers { building, count } => self.set_workers(building, count),
            Command::SendHands { building } => self.call_hands(building),
            Command::Isolate { building, on } => self.isolate(building, on),
            Command::Trim { building } => self.trim_cap(building),
            Command::LetGrow { building, on } => self.let_grow(building, on),
            Command::Feed => self.hand_feed(),
            Command::Pet => self.pet(),
            Command::Brace { on } => self.brace(on),
            Command::SetReserve { food } if food != self.stores.reserve => {
                self.stores.reserve = food;
                Ok(())
            }
            Command::Discard { good, amount } if amount > 0 && self.stores.get(good) > 0 => {
                let food = if good == Good::Food { self.stores.get(good).min(amount.into()) } else { 0 };
                self.stores.discard(good, amount.into());
                self.feed_trolls(food);
                Ok(())
            }
            Command::Bleed => self.bleed(),
            Command::Goad => self.goad(),
            Command::Offer { resident, boon } => self.offer(resident, boon),
            Command::Stomp => self.stomp(),
            Command::Toss => self.horn_toss(),
            Command::Roar => self.roar(),
            Command::ShakeOff => self.shake_off(),
            Command::Arms { on } => self.take_arms(on),
            Command::Decide { choice } => self.decide(choice),
            Command::BurnRoad { building } => self.burn_road(building),
            Command::SetReserve { .. } | Command::Discard { .. } | Command::TravelOn => Err(Reject::NoEffect),
        }
    }

    fn choose_route(&mut self, option: u8) -> Result<(), Reject> {
        if usize::from(option) >= self.route.options.len() {
            return Err(Reject::NoFork);
        }
        if self.route.choice == Some(option) {
            return Err(Reject::NoEffect);
        }
        self.route.choice = Some(option);
        Ok(())
    }

    /// Advances one tick of 100 ms. A lost game stands still; after an arrival
    /// people go on celebrating, but nothing changes any more.
    pub fn step(&mut self) {
        let arrived = match &self.outcome {
            Some(end) if !end.kind.arrived() => return,
            end => end.is_some(),
        };
        self.tick += 1;
        if arrived {
            self.beast.come_to_rest();
        } else {
            self.phase_sky();
            self.phase_beast();
            self.phase_route();
            self.phase_land();
            self.phase_tales();
            self.phase_raids();
            self.phase_assign();
        }
        self.phase_buildings();
        self.phase_people();
        if !arrived {
            self.phase_illness();
            self.phase_red();
        }
        self.phase_hounds();
        self.phase_blows();
        self.phase_foes();
        self.phase_shots();
        self.phase_fire();
        self.phase_road_fire();
        self.phase_graves();
        self.phase_losses();
        self.phase_guests();
        self.stores.watch(self.tick);
        self.full_told = self.full_told.saturating_sub(1);
        if self.nobody_left() && self.outcome.is_none() {
            self.finish(OutcomeKind::Abandoned);
        }
        self.write_frame();
    }

    pub fn tick(&self) -> u32 {
        self.tick
    }

    pub fn outcome(&self) -> Option<&Outcome> {
        self.outcome.as_ref()
    }

    /// What has happened so far.
    pub fn record(&self) -> &Record {
        &self.record
    }

    pub fn take_events(&mut self) -> Vec<Event> {
        std::mem::take(&mut self.events)
    }

    /// See [`crate::frame`].
    pub fn frame(&self) -> &[i32] {
        &self.frame
    }

    // -------------------------------------------------------------- end

    pub(crate) fn finish(&mut self, kind: OutcomeKind) {
        if self.outcome.is_some() {
            return;
        }
        self.end_war(kind);
        if kind.arrived() {
            self.come_ashore();
            self.leave_land(self.route.leg.biome, self.route.index + 1);
            self.wait_for_spring();
        }
        let tally = self.tally(kind);
        let score: i32 = tally.iter().map(|entry| entry.points).sum();
        let own = score - self.start.points;
        let next = LEAVES.iter().find(|needed| own < **needed).filter(|_| kind.arrived());
        let leaves = if kind.arrived() { 1 + LEAVES.iter().filter(|needed| own >= **needed).count() as u8 } else { 0 };
        self.outcome = Some(Outcome {
            kind,
            cause: self.downfall(kind),
            ticks: self.tick,
            score,
            tally,
            leaves,
            next_leaf: next.map_or(0, |needed| needed - own),
            people: self.people.len() as u32,
            stage: self.stage(),
            record: self.record.clone(),
        });
        self.events.push(Event::Ended { kind });
        if kind == OutcomeKind::Arrived {
            self.celebrate(JOY_MAX, 80);
        }
    }

    /// What a lost journey failed by.
    fn downfall(&self, kind: OutcomeKind) -> Option<Downfall> {
        match kind {
            OutcomeKind::BeastDied => {
                Downfall::ALL.iter().zip(self.beast.harms).max_by_key(|(_, harm)| *harm).map(|(cause, _)| *cause)
            }
            OutcomeKind::Abandoned => Some(Downfall::NobodyLeft),
            OutcomeKind::Arrived | OutcomeKind::ArrivedRed => None,
        }
    }

    /// What the journey is worth if it ends like this now. Everybody gets points
    /// for the way behind them; the rest has to arrive to count.
    pub(crate) fn tally(&self, kind: OutcomeKind) -> Vec<Points> {
        let (beast, record, start) = (&self.beast, &self.record, &self.start);
        // The next journey only begins with its first stretch.
        let since = |now: u32, then: u32| now.saturating_sub(then).cast_signed();
        let arrived = i32::from(kind.arrived());
        // Health counts as much as the other three together.
        let shape = (beast.health / 2_000) + (beast.satiety + beast.stamina + beast.mood) / 6_000;
        let goods: i32 = self.stores.amounts.iter().zip(GOODS_WEIGHT).map(|(amount, weight)| amount * weight).sum();
        let lead = self.route.frost_distance(beast.x).max(0) / 100_000;
        let standing = self.town.buildings.iter().filter(|building| building.stood());
        let (buildings, grades) = standing.fold((0, 0), |sum, b| (sum.0 + 1, sum.1 + i32::from(b.improved())));
        let stretches = since(self.route.index, start.leg) + arrived;
        let people = self.people.len() as i32;
        let decided = since(record.decided, start.decided);
        let wishes = since(record.wishes_granted, start.wishes);
        let raids = since(record.raids, start.raids);
        let wyrms = since(record.wyrms, start.wyrms);
        let mut tally: Vec<Points> = [
            (Merit::Stretches, stretches, stretches * SCORE_STRETCH),
            (Merit::People, people, people * SCORE_PERSON),
            (Merit::Beast, shape * arrived, shape * arrived * SCORE_BEAST / 1_000),
            (Merit::Town, buildings * arrived, (buildings + grades) * arrived * SCORE_BUILDING),
            (Merit::Goods, goods * arrived, goods * arrived / 10 * SCORE_GOODS),
            (
                Merit::Lead,
                self.route.lead(beast.x).cast_signed() * arrived,
                (lead * SCORE_LEAD).min(SCORE_LEAD_MAX) * arrived,
            ),
            (Merit::Encounters, decided, decided * SCORE_TALE),
            (Merit::Wishes, wishes, wishes * SCORE_WISH),
            (Merit::Raids, raids, raids * SCORE_RAID),
            (Merit::Wyrm, wyrms, wyrms * SCORE_WYRM),
            (Merit::Earlier, start.journeys, start.points),
        ]
        .into_iter()
        .filter(|(_, _, points)| *points > 0)
        .map(|(merit, count, points)| Points { merit, count, points })
        .collect();
        tally.sort_by_key(|entry| -entry.points);
        tally
    }

    fn travel_on(&mut self) -> Result<(), Reject> {
        let record = &self.record;
        self.start = Start {
            journeys: self.start.journeys + 1,
            points: self.outcome.take().map_or(0, |end| end.score),
            leg: self.route.index + 1,
            decided: record.decided,
            wishes: record.wishes_granted,
            raids: record.raids,
            wyrms: record.wyrms,
        };
        self.route.travel_on(self.beast.x);
        self.tales.travel_on();
        self.wyrm_waits();
        self.pitch_camps();
        self.winter();
        Ok(())
    }

    /// We have wintered in the valley: nobody is ill or wants for anything, the beast has
    /// slept its fill, and the stores are not empty.
    fn winter(&mut self) {
        self.sky.begin_anew();
        for index in 0..self.people.len() {
            if self.people[index].ill.is_some() {
                self.get_well(index);
            }
        }
        for person in &mut self.people {
            (person.fed, person.rest, person.life, person.starving) = (FULL, FULL, FULL, 0);
            person.bloom = None;
        }
        for house in &mut self.town.buildings {
            house.cap = 0;
        }
        let beast = &mut self.beast;
        (beast.satiety, beast.stamina) = (FULL, FULL);
        beast.health = beast.health.max(VALLEY_HEALS * 1_000);
        let capacity = self.town.capacity();
        // What there may be no room for comes last.
        for good in [Good::Food, Good::Herbs, Good::Wood, Good::Stone] {
            let short = VALLEY_STORES[good.index()] - self.stores.get(good);
            self.stores.add(good, short.max(0), capacity);
        }
    }
}
