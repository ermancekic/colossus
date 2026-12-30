//! The people of the town: needs, spirit and what they do all day.
//!
//! Everybody always has one [`Act`]. Duties (food, sleep, work) interrupt
//! leisure; the assignments in `work.rs` hand out building jobs and trips to
//! those at leisure. Nobody ever jumps: every change of place is walked,
//! climbed or fallen.

use crate::Sim;
use crate::api::{
    BeastMotion, Bond, BuildingKind, DayPart, Doing, Encounter, Event, Good, Grudge, Job, Loss, Place, SkyPower,
    Thought,
};
use crate::beast::{share, way};
use crate::illness::Illness;
use crate::lands::Bloom;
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
    /// Runs to the neck to see with their own eyes what lies there, stares and
    /// cheers. `left`: until they go back to what they did.
    Gape {
        x: i32,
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
    /// Sent to the wayside while the beast stands.
    Errand {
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
    /// Chosen for the altar: walks there, kneels.
    ToAltar,
    Kneel {
        left: i32,
    },
    // Danger, wounds and death
    /// `left`: ticks until the next blow.
    Fight {
        foe: u32,
        left: i32,
    },
    /// Out of the way of blades, behind a door if there is one.
    Hide {
        at: Option<u32>,
        x: i32,
        level: u8,
        left: i32,
    },
    /// Has gone down and gathers strength to drag themselves to bed.
    Down {
        left: i32,
    },
    /// Lies wounded, in bed or by the fire.
    Recover {
        at: Option<u32>,
        x: i32,
    },
    /// A keeper looks after somebody.
    Tend {
        who: u32,
        left: i32,
    },
    /// One of the two who carry somebody to bed, before (1) or behind (-1) them.
    Carry {
        who: u32,
        side: i32,
    },
    Douse {
        at: u32,
        x: i32,
    },
    Cut {
        chain: u32,
    },
    /// Wraps one of the dead and carries them to the rope.
    Bury {
        body: u32,
        left: i32,
    },
    Mourn {
        dead: u32,
        x: i32,
        level: u8,
        left: i32,
    },
    /// Sits by somebody ill, or before the door behind which they lie.
    Watch {
        who: u32,
        x: i32,
        level: u8,
        left: i32,
    },
    /// Cuts the cap on the roof of a building.
    Trim {
        at: u32,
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
    pub fn spot(&self) -> Option<i32> {
        match self {
            Act::Stroll { x, .. }
            | Act::Sit { x, .. }
            | Act::Chat { x, .. }
            | Act::Eat { x, .. }
            | Act::Sleep { at: None, x }
            | Act::Recover { at: None, x }
            | Act::Mourn { x, .. }
            | Act::Watch { x, .. }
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
    /// 0..=[`FULL`]. See `wounds.rs`.
    pub life: i32,
    /// Ticks until a hound can bite again.
    pub spared: u32,
    /// Whom they are closest to, and ticks they still mourn somebody.
    pub friend: Option<u32>,
    pub mourns: u32,
    /// Has been reported as falling behind.
    pub behind: bool,
    /// Why they are on the ground against their will.
    pub fallen: Option<Loss>,
    /// Ticks in which nobody gives them a post, because the player has just
    /// taken them from one. Stands still while there is something to build.
    #[serde(default)]
    pub kept_free: u32,
    /// The encounter they came from, and the last of our dead they have carried
    /// down, as a number for [`names::person`].
    pub origin: Option<Encounter>,
    pub bore: Option<u32>,
    #[serde(default)]
    pub ill: Option<Illness>,
    /// Has had the fever, and cannot catch it before this leg begins.
    #[serde(default)]
    pub immune: u32,
    /// Wants for nothing, see `lands/fungal.rs`.
    #[serde(default)]
    pub bloom: Option<Bloom>,
    /// Ticks in the water without a boat, 0 on dry land.
    #[serde(default)]
    pub swims: u32,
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
            life: FULL,
            spared: 0,
            friend: None,
            mourns: 0,
            behind: false,
            fallen: None,
            kept_free: 0,
            origin: None,
            bore: None,
            ill: None,
            immune: 0,
            bloom: None,
            swims: 0,
            gone: None,
        }
    }

    pub fn name(&self) -> String {
        names::person(self.name)
    }

    /// Has gone down, or lies wounded in bed.
    pub fn lies(&self) -> bool {
        self.life < DOWN_BELOW || matches!(self.act, Act::Down { .. } | Act::Recover { .. })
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

    /// Lies out there, or is on the way to where they will lie from now on.
    pub fn wants_bearers(&self) -> bool {
        let there = match self.act {
            Act::Down { .. } => false,
            Act::Recover { at: None, x } => x == self.x,
            Act::Recover { .. } => false,
            _ => true,
        };
        !there && self.stands_outside() && self.gone.is_none()
    }

    /// Free to be sent somewhere.
    pub fn available(&self) -> bool {
        self.act.leisure()
            && self.on_back()
            && self.rest > TOO_TIRED
            && self.carry.is_none()
            && self.life >= DOWN_BELOW
            && (self.severity() < LIES_FROM || self.blooms())
            && self.gone.is_none()
    }

    /// The same, and minds what becomes of the rest of us. Nobody in bloom does.
    pub fn minds(&self) -> bool {
        self.available() && !self.blooms()
    }

    /// The building they put up or mend, or are on their way to.
    pub fn builds(&self) -> Option<u32> {
        if let Act::Build { at, .. } = self.act { Some(at) } else { None }
    }

    /// How well they work, permille. Tired, sad, wounded and ill people are slower, and
    /// whoever is in bloom feels nothing of all that.
    pub fn effort(&self) -> i32 {
        if self.blooms() {
            return 1_000 + BLOOM_WORKS;
        }
        let hurt = SLOW_HURT * way(self.life, LIMPS_BELOW, DOWN_BELOW) / 1_000;
        let ill = share(SLOW_ILL, self.severity() / 1_000);
        1_000
            - SLOW_WORK * way(self.rest, 300_000, 0) / 1_000
            - SLOW_WORK * way(self.spirit, 400_000, 0) / 1_000
            - hurt.max(ill)
    }

    /// Whoever is wounded limps.
    pub fn gait(&self) -> Doing {
        if self.life < LIMPS_BELOW { Doing::Limp } else { Doing::Walk }
    }

    pub fn world(&self, beast_x: i32) -> i32 {
        if self.aboard() { self.x + beast_x } else { self.x }
    }

    /// Height over the ground.
    pub fn height(&self) -> i32 {
        match self.place {
            Place::Rope => self.h * (BACK_HEIGHT / 1_000),
            Place::Ladder => BACK_HEIGHT + self.h * (DECK_HEIGHT / 1_000),
            Place::Back | Place::Deck | Place::Inside => BACK_HEIGHT + i32::from(self.level) * DECK_HEIGHT,
            Place::Ground | Place::Air => self.h,
        }
    }

    /// The building they are in.
    pub fn inside(&self) -> Option<u32> {
        match self.act {
            Act::Sleep { at: Some(at), .. }
            | Act::Recover { at: Some(at), .. }
            | Act::Hide { at: Some(at), .. }
            | Act::Work { at, .. }
                if self.place == Place::Inside =>
            {
                Some(at)
            }
            _ => None,
        }
    }

    /// Already inside the building whose centre this is, not in some other one.
    pub fn is_in(&self, x: i32, level: u8) -> bool {
        self.place == Place::Inside && (self.x, self.level) == (x, level)
    }

    pub fn face(&mut self, x: i32) {
        if x != self.x {
            self.dir = (x - self.x).signum();
        }
    }

    /// Moves towards `x` on the same surface. True once there.
    pub fn step_to(&mut self, x: i32, speed: i32) -> bool {
        self.face(x);
        self.doing = self.gait();
        self.x += (x - self.x).clamp(-speed, speed);
        self.x == x
    }
}

/// Places around a building where people settle down, units from its centre,
/// best first.
pub const HEARTH_SEATS: [i32; 8] = [-19, 18, -32, 31, -45, 44, -58, 57];
const TABLE_SPOTS: [i32; 8] = [-14, 14, 0, -28, 28, -42, 42, 56];
const FIRE_BEDS: [i32; 8] = [-49, 48, -65, 64, -81, 80, -97, 96];

impl Sim {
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

    // ------------------------------------------------------------ phase

    pub(crate) fn phase_people(&mut self) {
        self.joy -= self.joy / NEWS_FADES + i32::from(self.joy > 0);
        self.grief -= self.grief / NEWS_FADES + i32::from(self.grief > 0);
        self.loss_pause = self.loss_pause.saturating_sub(1);
        let holding = self.beast.bracing || self.beast.motion == BeastMotion::Shaking;
        let wary = self.beast.motion == BeastMotion::Bristling;
        let grim = self.grim();
        let unburied = SPIRIT_UNBURIED * self.unburied().min(3) as i32;
        for index in 0..self.people.len() {
            // A copy, written back below: nothing called from here may change
            // this person in the list, others are fine.
            let mut person = self.people[index];
            self.needs(&mut person, unburied, grim);
            // Nobody has to starve so that it stays quiet, or because a storm is long.
            let patient = self.holds_breath() || self.storms() && self.beast.motion != BeastMotion::Shaking;
            let eats = patient && self.famished(&person);
            if self.hears_the_wood(&mut person) {
                // Nothing else counts at its edge.
            } else if person.stands_outside() && !eats && (holding || (wary && person.act.leisure())) {
                self.hold_on(&mut person);
            } else {
                self.act(&mut person);
            }
            self.people[index] = person;
        }
    }

    /// `gloom`: spirit lost because the dead lie among the living. `grim`: joy has to wait.
    fn needs(&mut self, person: &mut Resident, gloom: i32, grim: bool) {
        // First the fire is put out and the dead are carried away, then one may be glad.
        if !grim {
            person.happy = person.happy.saturating_sub(1);
        }
        person.mourns = person.mourns.saturating_sub(1);
        person.spared = person.spared.saturating_sub(1);
        if self.outcome.is_some() {
            return;
        }
        if person.blooms() {
            person.starving = 0;
            person.spirit += (FULL - person.spirit) / SPIRIT_INERTIA;
            self.heal_slowly(person);
            return;
        }
        let cold = self.cold();
        let asleep = matches!(person.act, Act::Sleep { .. }) && person.doing == Doing::Sleep;
        let harder = 1_000 + PEOPLE_COLD * cold / 1_000;
        let hunger = self.climate().of(SkyPower::Hunger, if asleep { PEOPLE_HUNGER / 2 } else { PEOPLE_HUNGER });
        person.fed = (person.fed - share(hunger, harder)).max(0);
        let tire = match person.act {
            Act::Sleep { .. } | Act::Sit { .. } | Act::Eat { .. } | Act::Watch { .. } => 0,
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
        target -= SPIRIT_HURT * way(person.life, LIMPS_BELOW, 0) / 1_000;
        target -= share(SPIRIT_ILL, person.severity() / 1_000);
        target -= if person.mourns > 0 { SPIRIT_MOURNS } else { 0 } + gloom;
        person.spirit += (target.clamp(0, 1_000) * 1_000 - person.spirit) / SPIRIT_INERTIA;

        person.starving = if person.fed == 0 { person.starving + 1 } else { 0 };
        self.heal_slowly(person);
        if self.loss_pause == 0 && person.gone.is_none() {
            // Whoever walks to the altar walks there also with an empty stomach.
            let given = matches!(person.act, Act::ToAltar | Act::Kneel { .. });
            if person.starving >= STARVE_TICKS && !given {
                person.gone = Some(Loss::Starved);
                self.loss_pause = LOSS_PAUSE;
            } else if person.spirit < GIVE_UP_BELOW && person.act.leisure() && self.town.ropes().next().is_some() {
                person.act = Act::Leave;
                self.loss_pause = LOSS_PAUSE;
            }
        }
    }

    /// After everybody has moved: who is gone now, and what that does to the others.
    pub(crate) fn phase_losses(&mut self) {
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
        let (lost, people): (Vec<_>, Vec<_>) =
            std::mem::take(&mut self.people).into_iter().partition(|person| person.gone.is_some());
        self.people = people;
        for person in lost {
            let Some(loss) = person.gone else { continue };
            self.record.people_lost += 1;
            match loss {
                Loss::Offered | Loss::Devoured => self.grieve(GRIEF_PER_LIFE[usize::from(self.stage())]),
                // They are in good hands. What that costs the others stands on the card.
                Loss::Nursed => {}
                _ => {
                    self.grieve(GRIEF_PER_LOSS);
                    self.beast.resent(20, Grudge::Losses);
                }
            }
            let x = person.world(self.beast.x) - self.beast.x;
            let to = self.gone_to(person.id);
            self.events.push(Event::PersonLost { name: person.name(), loss, to, x });
            self.lay_to_rest(&person, loss);
            if matches!(loss, Loss::GaveUp | Loss::Given | Loss::WentAlone | Loss::Nursed) {
                self.see_off(&person, loss);
            }
            if loss == Loss::WentAlone {
                self.remember_gone(&person);
            }
            if loss == Loss::Stayed && person.blooms() {
                self.see_off(&person, loss);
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
            && let Some(duty) = self.calling(person)
        {
            person.act = duty;
        }
        let pauses = person.act.leisure() || matches!(person.act, Act::Work { .. } | Act::Build { .. });
        if pauses && person.stands_outside() {
            if self.listens_to_wood(person) {
                person.doing = Doing::Listen;
                return;
            }
            if self.is_embraced(person.id) {
                person.doing = Doing::Idle;
                return;
            }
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
            Act::Gape { x, left } => {
                person.act = if left > 0 { Act::Gape { x, left: left - 1 } } else { Act::Stand { left: 20 } };
                if self.go(person, x, 0, RUN) {
                    person.dir = 1;
                    // They only stare at first, and then all of them shout at once.
                    let shouts = left <= SHOUT_TICKS && !self.woe();
                    person.doing = if shouts { Doing::Cheer } else { Doing::Idle };
                }
            }
            Act::Eat { at, x, left } => self.eat(person, at, x, left),
            Act::Sleep { at, x } => self.sleep(person, at, x),
            Act::Work { at, x, left } => self.work(person, at, x, left),
            Act::Build { at, x } => self.build_at(person, at, x),
            Act::Haul { to } => self.haul(person, to),
            Act::ToAltar => self.walk_to_altar(person),
            Act::Kneel { left } => self.kneel(person, left),
            Act::Fight { foe, left } => self.fight(person, foe, left),
            Act::Hide { .. } => self.hide(person),
            Act::Down { left } => self.lie_down(person, left),
            Act::Recover { at, x } => self.recover(person, at, x),
            Act::Tend { who, left } => self.tend(person, who, left),
            Act::Carry { who, side } => self.carry_to_bed(person, who, side),
            Act::Douse { at, x } => self.douse(person, at, x),
            Act::Cut { chain } => self.cut_chain(person, chain),
            Act::Bury { body, left } => self.bury(person, body, left),
            Act::Mourn { dead, x, level, left } => self.mourn(person, dead, x, level, left),
            Act::Watch { who, x, level, left } => self.watch(person, who, x, level, left),
            Act::Trim { at, left } => self.trim(person, at, left),
            Act::Leave => self.leave(person),
            Act::LeaveByRope { lift } => self.leave_by_rope(person, lift),
            Act::Errand { lift } => self.run_errand(person, lift),
            Act::Fall { vx, vy } => {
                person.doing = Doing::Fall;
                person.x += vx;
                person.h += vy;
                person.act = Act::Fall { vx, vy: vy - 1_500 };
                if person.h <= 0 && self.wet_at(person.x) {
                    (person.h, person.place) = (0, Place::Ground);
                    self.begins_to_swim(person);
                } else if person.h <= 0 {
                    (person.h, person.place) = (0, Place::Ground);
                    person.act = Act::Dazed { left: 15 };
                    let harm = self.rng.range(FALL_HURTS);
                    self.injure(person, harm, Loss::Fell, None);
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

    /// What somebody turns to who looks up from what they are doing.
    fn calling(&self, person: &Resident) -> Option<Act> {
        let drops = person.act.leisure() || matches!(person.act, Act::Work { .. } | Act::Build { .. });
        if drops && let Some(call) = self.alarm_call(person) {
            return Some(call);
        }
        // Even sleep and the way to the rope have to wait for the famished.
        let breaks_off = matches!(
            person.act,
            Act::Sleep { .. }
                | Act::ToLift { .. }
                | Act::Tend { .. }
                | Act::Carry { .. }
                | Act::Mourn { .. }
                | Act::Watch { .. }
                | Act::Hide { .. }
        );
        // Fires and chains only for those who have nothing left in the stomach.
        let toils = matches!(person.act, Act::Douse { .. } | Act::Cut { .. }) && person.fed < TOO_HUNGRY;
        if (breaks_off || toils) && self.famished(person) && self.war.aboard().next().is_none() {
            return Some(self.go_to_table(person));
        }
        if drops { self.duty(person) } else { None }
    }

    /// So hungry that only a fight comes first, and there is something to eat.
    pub(crate) fn famished(&self, person: &Resident) -> bool {
        person.fed < EAT_FIRST && !person.blooms() && self.stores.get(Good::Food) > 0
    }

    /// Whether it is their turn at the table: the last food is for the famished, the
    /// wounded and the ill.
    fn may_eat(&self, person: &Resident) -> bool {
        let food = self.stores.get(Good::Food);
        let weak = |person: &Resident| (person.life < LIMPS_BELOW || person.coughs()) && person.fed < EAT_BELOW;
        let first = |person: &Resident| person.fed < EAT_FIRST || weak(person);
        if food == 0 || person.fed >= EAT_BELOW || person.blooms() {
            return false;
        }
        first(person) || food > MEAL * self.people.iter().filter(|other| first(other)).count() as i32
    }

    /// The most pressing thing to do, if it differs from what they are doing.
    fn duty(&self, person: &Resident) -> Option<Act> {
        if self.outcome.is_some() {
            return None;
        }
        if person.carry.is_some() {
            return self.nearest_store(person).map(|to| Act::Haul { to });
        }
        // Whoever has to fight waits with a meal until it is really needed.
        let stands_to = self.stands_to(person);
        if self.may_eat(person) && (!stands_to || person.fed < TOO_HUNGRY) {
            return Some(self.go_to_table(person));
        }
        let post = person.job.and_then(|job| self.town.get(job)).filter(|building| building.usable());
        let trade = post.and_then(|building| spec_of(building.kind).job);
        let posted = trade.is_some_and(|job| job != Job::Gatherer);
        // Whoever has a post leaves it at bedtime, the others see below.
        let tired = if posted { SLEEP_BELOW.max(self.bedtime(trade)) } else { SLEEP_BELOW };
        let tired = if person.blooms() { 0 } else { tired };
        if person.rest < tired && !stands_to {
            return Some(self.go_to_bed(person));
        }
        match post {
            Some(building) if posted => match person.act {
                Act::Work { at, .. } if at == building.id => None,
                Act::Build { .. } if self.may_help_out(person) => None,
                Act::Build { at, .. } if self.torn_rope().is_some_and(|lift| lift.id == at) => None,
                _ => Some(Act::Work { at: building.id, x: building.center(), left: KEEPER_TICKS * 1_000 }),
            },
            // A chosen site comes up: back to the rope.
            Some(_) if person.builds().is_some() && !self.may_help_out(person) => Some(Act::Stand { left: 0 }),
            _ if stands_to || !person.act.leisure() || self.site_coming() => None,
            // A chosen site comes first: then whoever goes is tired, but goes.
            _ if !person.blooms() && person.rest < NAP_BELOW.max(self.bedtime(trade)) => Some(self.go_to_bed(person)),
            _ => None,
        }
    }

    /// Below this it is time for bed: at night for all but those who keep watch, and
    /// for them in the afternoon before it.
    fn bedtime(&self, trade: Option<Job>) -> i32 {
        let watches = trade.is_some_and(|job| job.fights() || job == Job::Scout);
        match self.part_of_day() {
            (DayPart::Night, _) if !watches => NIGHT_SLEEP_BELOW,
            (DayPart::Day, left) if watches && left <= WATCH_SLEEPS => WATCH_SLEEP_BELOW,
            _ => 0,
        }
    }

    pub(crate) fn hearth_x(&self) -> i32 {
        self.town.buildings.iter().find(|b| b.kind == BuildingKind::Hearth).map_or(0, Building::center)
    }

    pub(crate) fn nearest_store(&self, person: &Resident) -> Option<u32> {
        let far = |b: &Building| (b.center() - person.x).abs() + i32::from(b.level.abs_diff(person.level)) * 60_000;
        self.town.buildings.iter().filter(|b| b.done() && b.storage() > 0).min_by_key(|b| far(b)).map(|b| b.id)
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

    pub(crate) fn go_to_bed(&self, person: &Resident) -> Act {
        match person.home.and_then(|home| self.town.get(home)).filter(|home| home.usable() && home.fire == 0) {
            Some(home) => Act::Sleep { at: Some(home.id), x: home.center() },
            None => Act::Sleep { at: None, x: self.free_spot(person, self.hearth_x(), 0, &FIRE_BEDS) },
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
            let meal = if warm { MEAL_COOKED } else { MEAL };
            let food = self.stores.take(Good::Food, meal);
            person.fed = (person.fed + MEAL_VALUE / meal * food).min(FULL);
            person.cooked = warm;
            self.record.eaten_by_people += food;
            if food == 0 {
                person.act = Act::Stand { left: 20 };
                return;
            }
            if warm {
                person.life = (person.life + COOKED_HEALS).min(FULL);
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
        if !person.is_in(x, level) && !self.go(person, x, level, WALK) {
            return;
        }
        if bed {
            person.place = Place::Inside;
        }
        person.doing = Doing::Sleep;
        let warm = at.is_some_and(|home| self.town.is_helped(home, Bond::Warm));
        person.rest += match bed {
            true if warm => share(SLEEP_BED, WARM_SLEEP),
            true => SLEEP_BED,
            false => SLEEP_FIRE,
        };
        if person.rest >= if bed { FULL } else { SLEEP_FIRE_UNTIL } {
            person.rest = person.rest.min(FULL);
            person.act = Act::Stand { left: 0 };
        }
    }

    fn build_at(&mut self, person: &mut Resident, at: u32, x: i32) {
        let wood = self.spare_wood();
        let quiet = self.lets_repairs_rest(true);
        let wants =
            |building: &&Building| (building.needs_hands(wood) || building.hp < FULL) && !(quiet && building.done());
        let Some(building) = self.town.get(at).filter(wants) else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        let (level, center, fresh) = (building.level, building.center(), !building.done());
        if !self.go(person, x, level, WALK) {
            return;
        }
        person.doing = Doing::Build;
        person.face(center);
        if self.work_on(at, person.name, self.effort(person)) {
            self.note_deed(person.id, 0, u32::from(fresh));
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
            self.note_deed(person.id, stored, 0);
            if stored > 0 {
                self.events.push(Event::Delivered { good, amount: stored, x });
            }
            if stored < amount {
                self.report_full_stores();
            }
        }
    }

    pub(crate) fn leave(&mut self, person: &mut Resident) {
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
        if self.calls_back(person, lift) {
            return;
        }
        person.h = (person.h - self.on_rope(self.town.tackle(lift).down)).max(0);
        self.keep_rope_down(lift);
        if person.h == 0 {
            person.place = Place::Ground;
            person.x += self.beast.x;
            person.gone = Some(self.why_leaving(person.id));
        }
    }

    // --------------------------------------------------------- pictures

    pub(crate) fn thought(&self, person: &Resident) -> Thought {
        // Everybody knows whom the red beast may take.
        let danger = matches!(self.beast.motion, BeastMotion::Bristling | BeastMotion::Shaking)
            || (self.red.demand.is_some() && person.stands_outside());
        let chosen = matches!(person.act, Act::ToAltar | Act::Kneel { .. });
        let hides = matches!(person.act, Act::Hide { .. });
        let hunted = chosen || hides || (person.place == Place::Ground && self.hound_near(person.x, HOUND_SCENT));
        if self.outcome.is_some() {
            return if person.happy > 0 { Thought::Happy } else { Thought::None };
        }
        if (danger && !matches!(person.act, Act::Sleep { .. })) || person.behind || person.fallen.is_some() || hunted {
            Thought::Afraid
        } else if matches!(person.act, Act::Fight { .. }) {
            Thought::Armed
        } else if person.blooms() {
            Thought::Bloom
        } else if person.coughs() {
            Thought::Ill
        } else if person.life < LIMPS_BELOW {
            Thought::Wounded
        } else if person.fed < TOO_HUNGRY {
            Thought::Hungry
        } else if person.happy > 0 && !self.grim() {
            Thought::Happy
        } else if person.mourns > 0 || self.grief > GRIEF_PER_LOSS * 700 {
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
