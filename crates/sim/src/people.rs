//! The people of the town: needs, spirit and what they do all day.
//!
//! Everybody always has one [`Act`]. Duties (food, sleep, work) interrupt
//! leisure; the assignments in `sim.rs` hand out building jobs and trips to
//! those at leisure. Nobody ever jumps: every change of place is walked,
//! climbed or fallen.

use crate::Sim;
use crate::api::{BeastMotion, BuildingKind, Doing, Event, Good, Loss, Place, Thought};
use crate::beast::{share, way};
use crate::names;
use crate::route::FrostStage;
use crate::town::Building;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Act {
    // Leisure
    Stand {
        left: i32,
    },
    Stroll {
        x: i32,
        level: u8,
    },
    Sit {
        x: i32,
        left: i32,
    },
    Chat {
        with: u32,
        x: i32,
        left: i32,
    },
    Wave {
        left: i32,
    },
    Cheer {
        left: i32,
    },
    // Duties
    Eat {
        at: u32,
        x: i32,
        left: i32,
    },
    Sleep {
        at: Option<u32>,
        x: i32,
    },
    Work {
        at: u32,
        x: i32,
        left: i32,
    },
    Build {
        at: u32,
        x: i32,
    },
    Haul {
        to: u32,
    },
    // Trips to the ground
    ToLift {
        lift: u32,
        site: u32,
    },
    Descend {
        lift: u32,
        site: Option<u32>,
    },
    ToSite {
        site: u32,
    },
    Gather {
        site: u32,
        left: i32,
    },
    Home,
    Ascend {
        lift: u32,
    },
    // Mishaps
    Fall {
        vx: i32,
        vy: i32,
    },
    Dazed {
        left: i32,
    },
    /// Has given up: walks to the rope and climbs down for good.
    Leave,
    LeaveByRope {
        lift: u32,
    },
}

impl Act {
    pub fn leisure(&self) -> bool {
        use Act::*;
        matches!(self, Stand { .. } | Stroll { .. } | Sit { .. } | Chat { .. } | Wave { .. } | Cheer { .. })
    }

    /// Where this act takes place on the beast, if it has a fixed spot.
    fn spot(&self) -> Option<i32> {
        match self {
            Act::Stroll { x, .. }
            | Act::Sit { x, .. }
            | Act::Chat { x, .. }
            | Act::Eat { x, .. }
            | Act::Sleep { at: None, x }
            | Act::Work { x, .. }
            | Act::Build { x, .. } => Some(*x),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Resident {
    pub id: u32,
    /// Number for [`names::person`].
    pub name: u32,
    pub look: u8,
    pub fed: i32,
    pub rest: i32,
    pub spirit: i32,
    /// Building they work at and building they sleep in.
    pub job: Option<u32>,
    pub home: Option<u32>,
    pub place: Place,
    /// See `ResidentSlot::X` and `H`.
    pub x: i32,
    pub h: i32,
    pub level: u8,
    pub dir: i32,
    pub act: Act,
    pub doing: Doing,
    pub carry: Option<(Good, i32)>,
    /// Ticks of running left before getting out of breath.
    pub breath: i32,
    /// Ticks without anything in the stomach.
    pub starving: u32,
    /// The last meal came from a warm kitchen.
    pub cooked: bool,
    /// Ticks of showing joy.
    pub happy: u32,
    /// Has been reported as falling behind.
    pub behind: bool,
    /// Why they are on the ground against their will.
    pub fallen: Option<Loss>,
    /// Set when they are lost; removed at the end of the tick.
    pub gone: Option<Loss>,
}

impl Resident {
    pub fn new(id: u32, name: u32, look: u8, x: i32) -> Self {
        Resident {
            id,
            name,
            look,
            fed: 800_000,
            rest: 800_000,
            spirit: 650_000,
            job: None,
            home: None,
            place: Place::Back,
            x,
            h: 0,
            level: 0,
            dir: 1,
            act: Act::Stand { left: 0 },
            doing: Doing::Idle,
            carry: None,
            breath: BREATH,
            starving: 0,
            cooked: false,
            happy: 0,
            behind: false,
            fallen: None,
            gone: None,
        }
    }

    pub fn name(&self) -> String {
        names::person(self.name)
    }

    /// Adds to the weight the beast carries.
    pub fn aboard(&self) -> bool {
        !matches!(self.place, Place::Ground | Place::Air)
    }

    /// Neither on the ground nor on the way there.
    pub fn on_back(&self) -> bool {
        self.aboard() && self.place != Place::Rope
    }

    pub fn stands_outside(&self) -> bool {
        matches!(self.place, Place::Back | Place::Deck | Place::Ladder)
    }

    /// Free to be sent somewhere.
    pub fn available(&self) -> bool {
        self.act.leisure()
            && self.on_back()
            && self.fed > TOO_HUNGRY
            && self.rest > TOO_TIRED
            && self.carry.is_none()
            && self.gone.is_none()
    }

    /// How well they work, permille. Tired and sad people are slower.
    pub fn effort(&self) -> i32 {
        1_000 - SLOW_WORK * way(self.rest, 300_000, 0) / 1_000 - SLOW_WORK * way(self.spirit, 400_000, 0) / 1_000
    }

    /// The building they are in.
    pub fn inside(&self) -> Option<u32> {
        match self.act {
            Act::Sleep { at: Some(at), .. } | Act::Work { at, .. } if self.place == Place::Inside => Some(at),
            _ => None,
        }
    }

    pub fn face(&mut self, x: i32) {
        if x != self.x {
            self.dir = (x - self.x).signum();
        }
    }

    /// Moves towards `x` on the same surface. True once there.
    pub fn step_to(&mut self, x: i32, speed: i32) -> bool {
        self.face(x);
        self.doing = Doing::Walk;
        self.x += (x - self.x).clamp(-speed, speed);
        self.x == x
    }
}

/// Places around a building where people stand or sit, units from its centre,
/// best first.
const HEARTH_SEATS: [i32; 8] = [-19, 18, -32, 31, -45, 44, -58, 57];
const TABLE_SPOTS: [i32; 8] = [-14, 14, 0, -28, 28, -42, 42, 56];
const FIRE_BEDS: [i32; 8] = [-49, 48, -65, 64, -81, 80, -97, 96];
const ROPE_SPOTS: [i32; 5] = [-13, 13, -27, 27, 41];
/// People at rest keep at least this distance.
const ELBOW_ROOM: i32 = 11_000;

impl Sim {
    /// Good news lifts everybody for a while. Those at leisure cheer.
    pub(crate) fn celebrate(&mut self, joy: i32, ticks: i32) {
        self.joy = (self.joy + joy * 1_000).min(JOY_MAX * 1_000);
        for index in 0..self.people.len() {
            let left = ticks / 2 + self.rng.range((0, ticks));
            let person = &mut self.people[index];
            person.happy = person.happy.max(ticks.cast_unsigned());
            if person.act.leisure() && person.place != Place::Ladder {
                person.act = Act::Cheer { left };
            }
        }
    }

    pub(crate) fn grieve(&mut self, grief: i32) {
        self.grief = (self.grief + grief * 1_000).min(GRIEF_MAX * 1_000);
    }

    /// Nobody works or lives in this building any more.
    pub(crate) fn dismiss(&mut self, building: u32) {
        for person in &mut self.people {
            if person.job == Some(building) {
                person.job = None;
            }
            if person.home == Some(building) {
                person.home = None;
            }
        }
    }

    /// Does this person fall if the building falls?
    pub(crate) fn rests_on(&self, person: &Resident, building: &Building) -> bool {
        match person.place {
            Place::Inside => person.inside() == Some(building.id),
            Place::Deck => building.kind == BuildingKind::Deck && self.on_deck(person, building),
            Place::Rope => matches!(
                person.act,
                Act::Descend { lift, .. } | Act::Ascend { lift } | Act::LeaveByRope { lift } if lift == building.id
            ),
            _ => false,
        }
    }

    fn on_deck(&self, person: &Resident, deck: &Building) -> bool {
        (deck.left()..=deck.left() + deck.width()).contains(&person.x)
    }

    /// Everybody leaves a building that is about to be taken down.
    pub(crate) fn clear_building(&mut self, id: u32) {
        let Some(building) = self.town.get(id).cloned() else { return };
        for index in 0..self.people.len() {
            if !self.rests_on(&self.people[index], &building) {
                continue;
            }
            let person = &mut self.people[index];
            match person.place {
                Place::Inside => person.place = if person.level > 0 { Place::Deck } else { Place::Back },
                // They slide down where they stand.
                Place::Deck => (person.place, person.h, person.level) = (Place::Ladder, 1_000, 0),
                _ => {
                    self.throw_off(index, Loss::Fell);
                    continue;
                }
            }
            person.act = Act::Stand { left: 0 };
        }
    }

    /// Off the back and through the air.
    pub(crate) fn throw_off(&mut self, index: usize, why: Loss) {
        let push = self.rng.range((-900, 500));
        let speed = self.beast.speed;
        let world = self.beast.x;
        let person = &mut self.people[index];
        let height = match person.place {
            Place::Rope => person.h * (BACK_HEIGHT / 1_000),
            Place::Ladder => BACK_HEIGHT + person.h * (DECK_HEIGHT / 1_000),
            _ => BACK_HEIGHT + i32::from(person.level) * DECK_HEIGHT,
        };
        person.x += world;
        person.h = height;
        person.level = 0;
        person.place = Place::Air;
        person.doing = Doing::Fall;
        person.carry = None;
        person.fallen = Some(why);
        person.act = Act::Fall { vx: speed + push, vy: 3_500 };
        self.shaken_off.people += 1;
    }

    // ------------------------------------------------------------ phase

    pub(crate) fn phase_people(&mut self) {
        self.joy -= self.joy / NEWS_FADES + i32::from(self.joy > 0);
        self.grief -= self.grief / NEWS_FADES + i32::from(self.grief > 0);
        self.loss_pause = self.loss_pause.saturating_sub(1);
        let holding = self.beast.bracing || self.beast.motion == BeastMotion::Shaking;
        for index in 0..self.people.len() {
            let mut person = self.people[index];
            self.needs(&mut person);
            if holding && person.stands_outside() {
                person.doing = Doing::HoldOn;
            } else {
                self.act(&mut person);
                if self.beast.motion == BeastMotion::Bristling && person.act.leisure() {
                    person.doing = Doing::HoldOn;
                }
            }
            self.people[index] = person;
        }
        self.phase_losses();
    }

    fn needs(&mut self, person: &mut Resident) {
        person.happy = person.happy.saturating_sub(1);
        if self.outcome.is_some() {
            return;
        }
        let cold = self.cold();
        let asleep = matches!(person.act, Act::Sleep { .. }) && person.doing == Doing::Sleep;
        let harder = 1_000 + PEOPLE_COLD * cold / 1_000;
        let hunger = if asleep { PEOPLE_HUNGER / 2 } else { PEOPLE_HUNGER };
        person.fed = (person.fed - share(hunger, harder)).max(0);
        let tire = match person.act {
            Act::Sleep { .. } | Act::Sit { .. } | Act::Eat { .. } => 0,
            act if act.leisure() => PEOPLE_TIRE * 6 / 10,
            _ => PEOPLE_TIRE,
        };
        person.rest = (person.rest - share(tire, harder)).max(0);

        let mut target = SPIRIT_BASE + (self.joy - self.grief) / 1_000;
        target += if person.home.is_some() { SPIRIT_HOME } else { -SPIRIT_HOMELESS };
        target += if person.cooked { SPIRIT_COOKED } else { 0 };
        target -= SPIRIT_HUNGRY * way(person.fed, 250_000, 0) / 1_000;
        target -= SPIRIT_TIRED * way(person.rest, 200_000, 0) / 1_000;
        target -= SPIRIT_COLD * cold / 1_000;
        person.spirit += (target.clamp(0, 1_000) * 1_000 - person.spirit) / SPIRIT_INERTIA;

        person.starving = if person.fed == 0 { person.starving + 1 } else { 0 };
        if self.loss_pause == 0 && person.gone.is_none() {
            if person.starving >= STARVE_TICKS {
                person.gone = Some(Loss::Starved);
                self.loss_pause = LOSS_PAUSE;
            } else if person.spirit < GIVE_UP_BELOW && person.act.leisure() && self.town.ropes().next().is_some() {
                person.act = Act::Leave;
                self.loss_pause = LOSS_PAUSE;
            }
        }
    }

    fn phase_losses(&mut self) {
        // The frost takes one after the other, the hungriest first.
        if self.route.frost == FrostStage::Here && self.outcome.is_none() {
            self.frozen_for += 1;
            if self.frozen_for >= LOSS_PAUSE && self.loss_pause == 0 {
                self.loss_pause = LOSS_PAUSE;
                if let Some(weakest) = self.people.iter_mut().filter(|p| p.gone.is_none()).min_by_key(|p| p.fed) {
                    weakest.gone = Some(Loss::Frozen);
                }
            }
        } else {
            self.frozen_for = 0;
        }
        if self.people.iter().all(|person| person.gone.is_none()) {
            return;
        }
        for person in std::mem::take(&mut self.people) {
            match person.gone {
                None => self.people.push(person),
                Some(loss) => {
                    self.record.people_lost += 1;
                    self.grieve(GRIEF_PER_LOSS);
                    self.beast.remember(-20);
                    self.events.push(Event::PersonLost { name: person.name(), loss });
                    if loss == Loss::GaveUp {
                        self.see_off(&person);
                    }
                }
            }
        }
    }

    // ------------------------------------------------------------- acts

    fn act(&mut self, person: &mut Resident) {
        // Needs are looked at now and then, not every tick; staggered so that
        // people do not all drop their tools at the same moment.
        let looks_up = (self.tick + person.id).is_multiple_of(8);
        if looks_up
            && person.on_back()
            && self.interruptible(person)
            && let Some(duty) = self.duty(person)
        {
            person.act = duty;
        }
        match person.act {
            Act::Stand { left } => self.stand(person, left),
            Act::Stroll { x, level } => {
                if self.go(person, x, level, STROLL) {
                    person.act = Act::Stand { left: self.rng.range((15, 60)) };
                }
            }
            Act::Sit { x, left } => {
                if self.go(person, x, 0, STROLL) {
                    person.doing = Doing::Sit;
                    let fire = self.hearth_x();
                    person.face(fire);
                    person.act = if left > 0 { Act::Sit { x, left: left - 1 } } else { Act::Stand { left: 0 } };
                }
            }
            Act::Chat { with, x, left } => self.chat(person, with, x, left),
            Act::Wave { left } => {
                person.doing = Doing::Wave;
                person.act = if left > 0 { Act::Wave { left: left - 1 } } else { Act::Stand { left: 10 } };
            }
            Act::Cheer { left } => {
                person.doing = Doing::Cheer;
                person.act = if left > 0 { Act::Cheer { left: left - 1 } } else { Act::Stand { left: 10 } };
            }
            Act::Eat { at, x, left } => self.eat(person, at, x, left),
            Act::Sleep { at, x } => self.sleep(person, at, x),
            Act::Work { at, x, left } => self.work(person, at, x, left),
            Act::Build { at, x } => self.build_at(person, at, x),
            Act::Haul { to } => self.haul(person, to),
            Act::Leave => self.leave(person),
            Act::LeaveByRope { lift } => self.leave_by_rope(person, lift),
            Act::Fall { vx, vy } => {
                person.doing = Doing::Fall;
                person.x += vx;
                person.h += vy;
                person.act = Act::Fall { vx, vy: vy - 1_500 };
                if person.h <= 0 {
                    (person.h, person.place) = (0, Place::Ground);
                    person.act = Act::Dazed { left: 15 };
                }
            }
            Act::Dazed { left } => {
                person.doing = Doing::Sit;
                person.act = if left > 0 { Act::Dazed { left: left - 1 } } else { Act::Home };
            }
            Act::ToLift { .. }
            | Act::Descend { .. }
            | Act::ToSite { .. }
            | Act::Gather { .. }
            | Act::Home
            | Act::Ascend { .. } => self.trip(person),
        }
    }

    fn interruptible(&self, person: &Resident) -> bool {
        person.act.leisure() || matches!(person.act, Act::Work { .. } | Act::Build { .. })
    }

    /// The most pressing thing to do, if it differs from what they are doing.
    fn duty(&mut self, person: &Resident) -> Option<Act> {
        if self.outcome.is_some() {
            return None;
        }
        if person.carry.is_some() {
            return self.nearest_store(person).map(|to| Act::Haul { to });
        }
        if person.fed < EAT_BELOW && self.stores.get(Good::Food) > 0 {
            return Some(self.go_to_table(person));
        }
        if person.rest < SLEEP_BELOW {
            return Some(self.go_to_bed(person));
        }
        let post = person.job.and_then(|job| self.town.get(job)).filter(|building| building.usable());
        match post {
            Some(building) if building.kind != BuildingKind::Lift => match person.act {
                Act::Work { at, .. } if at == building.id => None,
                _ => Some(Act::Work { at: building.id, x: building.center(), left: KEEPER_TICKS * 1_000 }),
            },
            _ if person.act.leisure() && person.rest < NAP_BELOW && !self.site_coming() => Some(self.go_to_bed(person)),
            _ => None,
        }
    }

    pub(crate) fn hearth_x(&self) -> i32 {
        self.town.buildings.iter().find(|b| b.kind == BuildingKind::Hearth).map_or(0, Building::center)
    }

    pub(crate) fn nearest_store(&self, person: &Resident) -> Option<u32> {
        let far = |b: &Building| (b.center() - person.x).abs() + i32::from(b.level.abs_diff(person.level)) * 60_000;
        self.town.buildings.iter().filter(|b| b.done() && b.storage() > 0).min_by_key(|b| far(b)).map(|b| b.id)
    }

    /// First of the places around `center` that nobody else uses or heads for.
    fn free_spot(&self, person: &Resident, center: i32, level: u8, offsets: &[i32]) -> i32 {
        let bound = -BACK_LEFT - 4_000;
        let open = |x: &i32| {
            x.abs() <= bound
                && !self.people.iter().any(|other| {
                    other.id != person.id
                        && other.level == level
                        && (other.act.spot().unwrap_or(other.x) - x).abs() < ELBOW_ROOM
                })
        };
        let spots = offsets.iter().map(|offset| center + offset * 1_000);
        spots.clone().find(open).unwrap_or_else(|| {
            let turn = person.id as usize % offsets.len();
            (center + offsets[turn] * 1_000).clamp(-bound, bound)
        })
    }

    fn go_to_table(&self, person: &Resident) -> Act {
        let kitchen = self.town.usable(BuildingKind::Kitchen).find(|b| b.active > 0);
        match kitchen {
            Some(kitchen) => {
                let x = self.free_spot(person, kitchen.center(), kitchen.level, &TABLE_SPOTS);
                Act::Eat { at: kitchen.id, x, left: EAT_TICKS }
            }
            None => {
                let x = self.free_spot(person, self.hearth_x(), 0, &HEARTH_SEATS);
                let at = self.town.buildings.iter().find(|b| b.kind == BuildingKind::Hearth).map_or(0, |b| b.id);
                Act::Eat { at, x, left: EAT_TICKS }
            }
        }
    }

    fn go_to_bed(&self, person: &Resident) -> Act {
        match person.home.and_then(|home| self.town.get(home)).filter(|home| home.usable()) {
            Some(home) => Act::Sleep { at: Some(home.id), x: home.center() },
            None => Act::Sleep { at: None, x: self.free_spot(person, self.hearth_x(), 0, &FIRE_BEDS) },
        }
    }

    /// One step on the beast towards a spot, over ladders where needed. True
    /// once there.
    pub(crate) fn go(&self, person: &mut Resident, x: i32, level: u8, speed: i32) -> bool {
        let speed = share(speed, person.effort());
        match person.place {
            Place::Inside => {
                person.place = if person.level > 0 { Place::Deck } else { Place::Back };
                false
            }
            Place::Ladder => {
                let up = level > 0 && self.town.deck_over(person.x).is_some();
                person.doing = Doing::Climb;
                person.h += if up { LADDER } else { -LADDER };
                if person.h >= 1_000 {
                    (person.place, person.level, person.h) = (Place::Deck, 1, 0);
                } else if person.h <= 0 {
                    (person.place, person.level, person.h) = (Place::Back, 0, 0);
                }
                false
            }
            Place::Deck => {
                let Some(deck) = self.town.deck_over(person.x) else {
                    (person.place, person.level, person.h) = (Place::Ladder, 0, 1_000);
                    return false;
                };
                if level > 0 && self.town.deck_connects(person.x, x) {
                    return person.step_to(x, speed);
                }
                if person.step_to(deck.left() + LADDER_OFFSET, speed) {
                    (person.place, person.level, person.h) = (Place::Ladder, 0, 1_000);
                }
                false
            }
            Place::Back if level == 0 => person.step_to(x, speed),
            Place::Back => {
                match self.town.deck_over(x) {
                    Some(deck) => {
                        if person.step_to(deck.left() + LADDER_OFFSET, speed) {
                            person.place = Place::Ladder;
                        }
                    }
                    // The deck is gone, so is the reason to go there.
                    None => person.act = Act::Stand { left: 0 },
                }
                false
            }
            Place::Ground | Place::Rope | Place::Air => false,
        }
    }

    // ---------------------------------------------------------- leisure

    fn stand(&mut self, person: &mut Resident, left: i32) {
        if person.place == Place::Ladder || person.place == Place::Inside {
            self.go(person, person.x, 0, STROLL);
            return;
        }
        person.doing = Doing::Idle;
        if left > 0 {
            person.act = Act::Stand { left: left - 1 };
            if left % 20 == 0 && self.rng.chance(250) {
                person.dir = -person.dir;
            }
            return;
        }
        person.act = self.pastime(person);
    }

    fn pastime(&mut self, person: &mut Resident) -> Act {
        let world = self.beast.x;
        let camp =
            self.guests.iter().map(|guest| guest.world(world) - world - person.x).find(|away| away.abs() < 230_000);
        if let Some(away) = camp
            && self.rng.chance(600)
        {
            person.dir = if away > 0 { 1 } else { -1 };
            return Act::Wave { left: self.rng.range((12, 30)) };
        }
        // Gatherers wait by their rope when a chosen site comes up.
        if let Some(rope) = person.job.and_then(|job| self.town.rope(job))
            && self.site_coming()
        {
            let x = self.free_spot(person, rope, 0, &ROPE_SPOTS);
            person.dir = 1;
            return if person.level == 0 && person.x == x {
                Act::Stand { left: 20 }
            } else {
                Act::Stroll { x, level: 0 }
            };
        }
        match self.rng.range((0, 99)) {
            0..=29 => self.stroll(person),
            30..=57 if self.outcome.is_none() => {
                let x = self.free_spot(person, self.hearth_x(), 0, &HEARTH_SEATS);
                Act::Sit { x, left: self.rng.range((100, 260)) }
            }
            58..=87 => self.find_company(person).unwrap_or_else(|| self.stroll(person)),
            _ => Act::Stand { left: self.rng.range((30, 80)) },
        }
    }

    /// A quiet place to walk to, away from the others.
    fn stroll(&mut self, person: &Resident) -> Act {
        let decks: Vec<(i32, i32)> = self
            .town
            .buildings
            .iter()
            .filter(|b| b.kind == BuildingKind::Deck && b.done())
            .map(|b| (b.left() + 8_000, b.left() + b.width() - 8_000))
            .collect();
        let up = !decks.is_empty() && self.rng.chance(250);
        let (low, high, level) = if up {
            let (low, high) = decks[self.rng.below(decks.len() as u32) as usize];
            (low, high, 1)
        } else {
            // Mostly around the corner, now and then all the way to the neck or the tail.
            let reach = if self.rng.chance(300) { 300_000 } else { 80_000 };
            ((person.x - reach).max(-152_000), (person.x + reach).min(152_000), 0)
        };
        let mut best = (-1, person.x);
        for _ in 0..3 {
            let x = self.rng.range((low / 1_000, high / 1_000)) * 1_000;
            let room = self
                .people
                .iter()
                .filter(|other| other.id != person.id && other.level == level)
                .map(|other| (other.act.spot().unwrap_or(other.x) - x).abs())
                .min()
                .unwrap_or(i32::MAX)
                .min(24_000);
            if room > best.0 {
                best = (room, x);
            }
        }
        Act::Stroll { x: best.1, level }
    }

    /// Somebody at leisure nearby for a chat, half way between the two.
    fn find_company(&mut self, person: &Resident) -> Option<Act> {
        let with = self
            .people
            .iter()
            .filter(|other| {
                other.id != person.id
                    && other.level == person.level
                    && matches!(other.place, Place::Back | Place::Deck)
                    && matches!(other.act, Act::Stand { .. } | Act::Stroll { .. })
                    && (other.x - person.x).abs() < 90_000
            })
            .min_by_key(|other| (other.x - person.x).abs())
            .copied()?;
        if person.level > 0 && !self.town.deck_connects(person.x, with.x) {
            return None;
        }
        let middle = ((person.x + with.x) / 2).clamp(-144_000, 144_000);
        let side = if person.x <= with.x { -7_000 } else { 7_000 };
        let left = self.rng.range((70, 160));
        if let Some(other) = self.people.iter_mut().find(|other| other.id == with.id) {
            other.act = Act::Chat { with: person.id, x: middle - side, left };
        }
        Some(Act::Chat { with: with.id, x: middle + side, left })
    }

    fn chat(&mut self, person: &mut Resident, with: u32, x: i32, left: i32) {
        let partner = self
            .people
            .iter()
            .find(|other| other.id == with && matches!(other.act, Act::Chat { with, .. } if with == person.id))
            .copied();
        let Some(partner) = partner.filter(|_| left > 0) else {
            person.act = Act::Stand { left: self.rng.range((5, 30)) };
            person.doing = Doing::Idle;
            return;
        };
        if self.go(person, x, person.level, STROLL) {
            person.doing = Doing::Idle;
            person.face(partner.x);
            if partner.doing != Doing::Walk {
                person.act = Act::Chat { with, x, left: left - 1 };
            }
        }
    }

    // ----------------------------------------------------------- duties

    fn eat(&mut self, person: &mut Resident, at: u32, x: i32, left: i32) {
        let Some(table) = self.town.get(at) else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        let (center, level) = (table.center(), table.level);
        let warm = table.kind == BuildingKind::Kitchen && table.active > 0 && table.usable();
        if !self.go(person, x, level, WALK) {
            return;
        }
        person.face(center);
        person.doing = Doing::Eat;
        if left == EAT_TICKS {
            let food = self.stores.take(Good::Food, MEAL);
            let value = if warm { MEAL_COOKED } else { MEAL_VALUE };
            person.fed = (person.fed + value / MEAL * food).min(FULL);
            person.cooked = warm;
            self.record.eaten_by_people += food;
            if food == 0 {
                person.act = Act::Stand { left: 20 };
                return;
            }
        }
        person.act = if left > 0 { Act::Eat { at, x, left: left - 1 } } else { Act::Stand { left: 0 } };
    }

    fn sleep(&mut self, person: &mut Resident, at: Option<u32>, x: i32) {
        let (bed, level) = match at.map(|id| self.town.get(id).filter(|home| home.usable())) {
            Some(None) => {
                person.act = Act::Stand { left: 0 };
                return;
            }
            Some(Some(home)) => (true, home.level),
            None => (false, 0),
        };
        if person.place != Place::Inside && !self.go(person, x, level, WALK) {
            return;
        }
        if bed {
            person.place = Place::Inside;
        }
        person.doing = Doing::Sleep;
        person.rest += if bed { SLEEP_BED } else { SLEEP_FIRE };
        let starved = person.fed < TOO_HUNGRY && self.stores.get(Good::Food) > 0;
        if person.rest >= if bed { FULL } else { SLEEP_FIRE_UNTIL } || starved {
            person.rest = person.rest.min(FULL);
            person.act = Act::Stand { left: 0 };
        }
    }

    fn build_at(&mut self, person: &mut Resident, at: u32, x: i32) {
        let wood = self.stores.get(Good::Wood);
        let Some(building) = self.town.get(at).filter(|building| building.needs_hands(wood) || building.hp < FULL)
        else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        let (level, center, fresh) = (building.level, building.center(), !building.done());
        if !self.go(person, x, level, WALK) {
            return;
        }
        person.doing = Doing::Build;
        person.face(center);
        if self.work_on(at, person.effort()) {
            person.happy = if fresh { 30 } else { 0 };
            person.act = if fresh { Act::Cheer { left: 20 } } else { Act::Stand { left: 10 } };
        }
    }

    fn haul(&mut self, person: &mut Resident, to: u32) {
        let store = self.town.get(to).filter(|building| building.done()).map(|b| (b.center(), b.level));
        let (Some((x, level)), Some((good, amount))) = (store, person.carry) else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        if self.go(person, x, level, CARRY) {
            let stored = self.stores.add(good, amount, self.town.capacity());
            person.carry = None;
            person.act = Act::Stand { left: 5 };
            person.doing = Doing::Idle;
            self.record.gathered[good.index()] += stored;
            if stored > 0 {
                self.events.push(Event::Delivered { good, amount: stored, x });
            }
            if stored < amount {
                self.report_full_stores();
            }
        }
    }

    fn leave(&mut self, person: &mut Resident) {
        let Some((lift, x)) = self.town.ropes().min_by_key(|(_, x)| (x - person.x).abs()) else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        if self.go(person, x, 0, STROLL) {
            person.place = Place::Rope;
            person.h = 1_000;
            person.act = Act::LeaveByRope { lift };
        }
    }

    fn leave_by_rope(&mut self, person: &mut Resident, lift: u32) {
        person.doing = Doing::Climb;
        person.h = (person.h - ROPE_DOWN).max(0);
        self.keep_rope_down(lift);
        if person.h == 0 {
            person.place = Place::Ground;
            person.x += self.beast.x;
            person.gone = Some(Loss::GaveUp);
        }
    }

    // --------------------------------------------------------- pictures

    pub(crate) fn thought(&self, person: &Resident) -> Thought {
        let danger = matches!(self.beast.motion, BeastMotion::Bristling | BeastMotion::Shaking);
        if self.outcome.is_some() {
            return if person.happy > 0 { Thought::Happy } else { Thought::None };
        }
        if (danger && !matches!(person.act, Act::Sleep { .. })) || person.behind || person.fallen.is_some() {
            Thought::Afraid
        } else if person.fed < TOO_HUNGRY {
            Thought::Hungry
        } else if person.happy > 0 {
            Thought::Happy
        } else if self.grief > GRIEF_PER_LOSS * 700 {
            Thought::Grieving
        } else if self.cold() > 400 {
            Thought::Cold
        } else if person.rest < SLEEP_BELOW {
            Thought::Tired
        } else if person.home.is_none() {
            Thought::Homeless
        } else {
            Thought::None
        }
    }
}
