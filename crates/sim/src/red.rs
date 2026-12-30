//! The Red Way: three deeds at the blood altar, how red they make the beast,
//! and what the Red Colossus asks for in the end.
//!
//! The effects of the stages sit where the rules are that they change; look
//! for `stage()`.

use crate::Sim;
use crate::api::{BeastMotion, Boon, BuildingKind, Doing, Downfall, Event, Good, Loss, Pace, Place, Reject};
use crate::beast::share;
use crate::foes::Foe;
use crate::names;
use crate::people::{Act, Resident};
use crate::tuning::*;
use serde::{Deserialize, Serialize};

/// Places on the flank where blood can be let, tail to neck.
pub const WOUND_PLACES: usize = 6;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Offering {
    pub person: u32,
    /// Number for [`names::person`]: told even if somebody else took them.
    pub name: u32,
    pub boon: Boon,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Red {
    /// How red the beast is, 0..=[`FULL`], and the stage that follows from it.
    pub level: i32,
    pub stage: u8,
    /// Leg on which it was last raised to a new stage. One stage in a leg is
    /// enough, and it does not leave that stage before the leg is over. The last
    /// one takes a leg more.
    pub raised_on: Option<u32>,
    /// Ticks since the last deed.
    pub since_deed: u32,
    /// Mood the deeds cost, thousandths of a permille.
    pub cruelty: i32,
    /// Ticks each wound still bleeds, and the closed ones as bits.
    pub bleeding: [u32; WOUND_PLACES],
    pub scars: u8,
    /// Ticks until the blood on the path is too old for hounds.
    pub trail: u32,
    pub bleed_wait: u32,
    pub goad_wait: u32,
    pub offer_wait: u32,
    pub stomp_wait: u32,
    pub goaded: u32,
    /// 0, or ticks since the forelegs rose, counting from 1.
    pub stomp: i32,
    pub offering: Option<Offering>,
    /// Ticks in which anger cannot grow.
    pub calm: u32,
    /// Stage 3: ticks until it wants a life, then until it takes one.
    pub craving: u32,
    pub demand: Option<u32>,
}

impl Red {
    /// Whoever kneels there has sold it.
    pub fn forget_name(&mut self, person: u32) {
        if let Some(offering) = self.offering.as_mut().filter(|offering| offering.person == person) {
            offering.name = names::NAMELESS;
        }
    }

    pub fn open_wounds(&self) -> u8 {
        self.bleeding.iter().enumerate().filter(|(_, left)| **left > 0).fold(0, |bits, (place, _)| bits | 1 << place)
    }

    /// Closed wounds; a place that bleeds again is not one of them.
    pub fn closed_wounds(&self) -> u8 {
        self.scars & !self.open_wounds()
    }

    /// Never below a stage that is reached, never above one that is left for good.
    fn stage_for(&self) -> u8 {
        let red = self.level / 1_000;
        let begun = |lower: i32| STAGES.iter().filter(|at| red >= **at - lower).count() as u8;
        self.stage.clamp(begun(0), begun(STAGE_HOLDS))
    }
}

impl Sim {
    /// Stage of red, 0..=3.
    pub(crate) fn stage(&self) -> u8 {
        self.red.stage
    }

    /// Nobody new joins the Red Colossus.
    pub(crate) fn feared(&self) -> bool {
        self.stage() >= 3
    }

    /// How well somebody works, permille. Fear of the red beast makes them quick.
    pub(crate) fn effort(&self, person: &Resident) -> i32 {
        if self.stage() > 0 { share(person.effort(), FEAR_HASTE) } else { person.effort() }
    }

    /// What one piece of food is worth to the beast. A red one craves meat.
    pub(crate) fn food_value(&self) -> i32 {
        if self.stage() >= 2 { share(FOOD_VALUE, RED_PLANTS) } else { FOOD_VALUE }
    }

    /// The same for what it gets from us, which is warm while a cook is at the pot.
    pub(crate) fn mash_value(&self) -> i32 {
        share(self.food_value(), if self.town.cooks() { MASH } else { 1_000 })
    }

    /// What is left of the effects of cold and weariness, permille.
    pub(crate) fn hardy(&self) -> i32 {
        if self.stage() >= 3 { RED_HARDY } else { 1_000 }
    }

    // ----------------------------------------------------------- deeds

    /// The finished altar: building and centre.
    pub(crate) fn altar(&self) -> Option<(u32, i32)> {
        self.town.usable(BuildingKind::Altar).next().map(|altar| (altar.id, altar.center()))
    }

    /// Whether the beast can be made to do something right now.
    pub(crate) fn willing(&self) -> Result<(), Reject> {
        match self.beast.motion {
            BeastMotion::Bristling | BeastMotion::Shaking | BeastMotion::Dead => Err(Reject::BeastUnwilling),
            _ if self.lands.desert.lies => Err(Reject::BeastUnwilling),
            _ => Ok(()),
        }
    }

    fn may_do(&self, wait: u32) -> Result<(), Reject> {
        self.altar().ok_or(Reject::NoAltar)?;
        if wait > 0 { Err(Reject::NotYet { ticks: wait }) } else { Ok(()) }
    }

    pub(crate) fn deed(&mut self, red: i32, cruelty: i32) {
        self.red.since_deed = 0;
        self.red.cruelty = (self.red.cruelty + cruelty * 1_000).min(CRUELTY_MAX * 1_000);
        self.redden(red);
    }

    pub(crate) fn redden(&mut self, red: i32) {
        let stage = usize::from(self.red.stage);
        let before = |stage: usize| STAGES.get(stage).map_or(FULL, |at| at * 1_000 - 1);
        // Within a leg it rises by one stage at most, and does not fall again. And
        // before the last one it walks at least one whole leg in crimson.
        let legs = self.red.raised_on.map(|leg| self.route.index - leg);
        let (least, most) = match legs {
            Some(0) => (stage.checked_sub(1).map_or(0, |last| STAGES[last] * 1_000), before(stage)),
            Some(1) if stage == 2 => (0, before(stage)),
            _ => (0, before(stage + 1)),
        };
        self.red.level = (self.red.level + red).clamp(least, most);
        self.record.reddest = self.record.reddest.max(self.red.level / 1_000);
        let stage = self.red.stage_for();
        if stage > self.red.stage {
            self.red.raised_on = Some(self.route.index);
            self.red.craving = CRAVING_TICKS;
            self.events.push(Event::RedRises { stage });
        } else if stage < self.red.stage {
            self.red.demand = None;
            self.events.push(Event::RedFalls { stage });
        }
        self.red.stage = stage;
    }

    pub(crate) fn bleed(&mut self) -> Result<(), Reject> {
        self.may_do(self.red.bleed_wait)?;
        self.willing()?;
        let (food, harm) = self.bloodletting();
        let food = self.stores.add(Good::Food, food, self.town.capacity());
        if food == 0 {
            return Err(Reject::NoEffect);
        }
        let wound = self.open_wound();
        self.red.bleed_wait = BLEED_WAIT;
        self.record.bled += 1;
        self.events.push(Event::Bled { food, wound });
        self.deed(BLEED_RED, BLEED_CRUEL);
        self.hurt_beast(harm, Downfall::Wounds);
        Ok(())
    }

    /// Food won and health lost by letting blood now: less and more for every
    /// wound that is still open.
    pub(crate) fn bloodletting(&self) -> (i32, i32) {
        let open = self.red.open_wounds().count_ones().min(2);
        (0..open).fold((BLEED_FOOD, BLEED_HURTS), |(food, harm), _| (share(food, FRESH_FOOD), share(harm, FRESH_HURTS)))
    }

    /// Lets it bleed from a new place as long as there is one, otherwise from an
    /// old scar.
    pub(crate) fn open_wound(&mut self) -> u8 {
        let taken = self.red.open_wounds();
        let marked = taken | self.red.scars;
        let free = |used: u8| (0..WOUND_PLACES).filter(move |place| used & 1 << place == 0);
        let places: Vec<usize> = if free(marked).next().is_some() { free(marked) } else { free(taken) }.collect();
        let place = if places.is_empty() { 0 } else { places[self.rng.below(places.len() as u32) as usize] };
        self.red.bleeding[place] = WOUND_TICKS;
        self.red.trail = TRAIL_TICKS;
        place as u8
    }

    pub(crate) fn goad(&mut self) -> Result<(), Reject> {
        self.may_do(self.red.goad_wait)?;
        self.willing()?;
        (self.red.goaded, self.red.goad_wait) = (GOAD_TICKS, GOAD_WAIT);
        self.record.goaded += 1;
        self.events.push(Event::Goaded { ticks: GOAD_TICKS });
        if self.beast.pace == Pace::Rest {
            self.set_pace(Pace::Steady)?;
        }
        self.get_up();
        self.deed(GOAD_RED, GOAD_CRUEL);
        self.hurt_beast(GOAD_HURTS, Downfall::Wounds);
        Ok(())
    }

    /// Could this one walk to the altar? Whoever is on a rope or on the ground
    /// is out of reach.
    pub(crate) fn can_be_given(person: &Resident) -> bool {
        person.on_back() && person.gone.is_none() && !matches!(person.act, Act::Leave)
    }

    /// The one with the least hope left.
    pub(crate) fn weakest(&self) -> Option<&Resident> {
        if self.people.len() < 2 {
            return None;
        }
        self.people.iter().filter(|person| Self::can_be_given(person)).min_by_key(|person| (person.spirit, person.id))
    }

    pub(crate) fn offer(&mut self, resident: Option<u32>, boon: Boon) -> Result<(), Reject> {
        self.may_do(self.red.offer_wait)?;
        let weakest = self.weakest().ok_or(Reject::NobodyToOffer)?.id;
        let id = resident.unwrap_or(weakest);
        let person = self.people.iter_mut().find(|person| person.id == id).ok_or(Reject::UnknownId)?;
        if !Self::can_be_given(person) {
            return Err(Reject::OutOfReach);
        }
        person.act = Act::ToAltar;
        let (number, name) = (person.name, person.name());
        self.red.offering = Some(Offering { person: id, name: number, boon });
        self.red.offer_wait = OFFER_WAIT;
        self.events.push(Event::OfferingBegins { resident: id, name, boon });
        Ok(())
    }

    // -------------------------------------------------- at the altar

    pub(crate) fn walk_to_altar(&mut self, person: &mut Resident) {
        match self.altar() {
            Some((_, x)) => {
                if self.go(person, x, 0, STROLL) {
                    person.act = Act::Kneel { left: KNEEL_TICKS };
                }
            }
            None => person.act = Act::Stand { left: 0 },
        }
    }

    pub(crate) fn kneel(&mut self, person: &mut Resident, left: i32) {
        let offering = self.red.offering.filter(|offering| offering.person == person.id);
        let (Some(offering), Some((altar, _))) = (offering, self.altar()) else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        if let Some(altar) = self.town.get_mut(altar) {
            altar.at_post = 1;
        }
        person.doing = Doing::Kneel;
        person.dir = 1;
        person.act = Act::Kneel { left: left - 1 };
        if left > 0 {
            return;
        }
        person.gone = Some(Loss::Offered);
        self.red.offering = None;
        self.record.offered += 1;
        self.events.push(Event::OfferingMade { name: person.name(), boon: offering.boon, x: person.x });
        self.deed(OFFER_RED, OFFER_CRUEL);
        // A life given early counts as well.
        (self.red.demand, self.red.craving) = (None, CRAVING_TICKS);
        match offering.boon {
            Boon::Calm => {
                self.beast.anger = 0;
                self.beast.restless = false;
                self.red.calm = CALM_TICKS;
            }
            Boon::Warmth => self.route.drive_frost_back(WARMTH_REACH),
            Boon::Flesh => {
                self.beast.health = (self.beast.health + FLESH_VALUE).min(FULL);
                self.beast.satiety = (self.beast.satiety + FLESH_VALUE).min(FULL);
            }
        }
    }

    // ----------------------------------------------------------- phase

    pub(crate) fn phase_red(&mut self) {
        // No hound follows blood that the rain has taken.
        let washed = self.rain() > 0;
        let red = &mut self.red;
        for wait in [
            &mut red.bleed_wait,
            &mut red.goad_wait,
            &mut red.offer_wait,
            &mut red.stomp_wait,
            &mut red.goaded,
            &mut red.calm,
            &mut red.trail,
        ] {
            *wait = wait.saturating_sub(1);
        }
        for (place, left) in red.bleeding.iter_mut().enumerate().filter(|(_, left)| **left > 0) {
            *left -= 1;
            red.trail = TRAIL_TICKS;
            red.scars |= if *left == 0 { 1 << place } else { 0 };
        }
        red.trail = if washed { 0 } else { red.trail };
        red.cruelty -= red.cruelty / CRUELTY_FADES + i32::from(red.cruelty > 0);
        red.since_deed = red.since_deed.saturating_add(1);
        self.carry_out_stomp();
        self.fade();
        self.watch_offering();
        self.crave();
    }

    /// Only time and good care wash the red away.
    fn fade(&mut self) {
        let beast = &self.beast;
        let cared = beast.satiety >= RED_FED && beast.stamina >= RED_RESTED && beast.soothed >= RED_TENDED * 1_000;
        if self.red.level > 0 && self.red.since_deed > RED_FADES_AFTER && cared {
            self.redden(if self.at_sea() { -share(RED_FADES, SALT) } else { -RED_FADES });
        }
    }

    /// Is the chosen one still on the way?
    fn watch_offering(&mut self) {
        let Some(offering) = self.red.offering else { return };
        let person = self.people.iter().find(|person| person.id == offering.person);
        if person.is_some_and(|person| matches!(person.act, Act::ToAltar | Act::Kneel { .. }) && person.gone.is_none())
        {
            return;
        }
        (self.red.offering, self.red.offer_wait) = (None, 0);
        self.events.push(Event::OfferingBroken { name: names::person(offering.name) });
    }

    fn crave(&mut self) {
        // While it is beside itself with anger it wants nothing else.
        let furious = matches!(self.beast.motion, BeastMotion::Bristling | BeastMotion::Shaking);
        if self.stage() < 3 || furious {
            return;
        }
        match self.red.demand {
            None => {
                // What happens among the houses has their eyes and hands, and a moment after. And
                // it asks for nothing that would still be open when the land wants all of us.
                let busy = self.houses_are_busy() || self.has_its_moment(DEMAND_TICKS);
                let least = if busy { CRAVING_WAITS } else { 0 };
                self.red.craving = self.red.craving.saturating_sub(1).max(least);
                if self.red.craving == 0 {
                    self.red.demand = Some(DEMAND_TICKS);
                    self.events.push(Event::DemandsLife { ticks: DEMAND_TICKS });
                }
            }
            // It waits for whoever is already on the way.
            Some(_) if self.red.offering.is_some() => {}
            Some(left) if left > 1 => self.red.demand = Some(left - 1),
            Some(_) => self.red.demand = if self.devour() { None } else { Some(1) },
        }
    }

    /// Foes are up here or on their way, or the first light of the morning gets them.
    fn houses_are_busy(&self) -> bool {
        let up = |foe: &Foe| foe.hostile() && (foe.aboard() || foe.place == Place::Rope);
        self.war.foes.iter().any(up) || self.dry_are_up() || self.first_light().is_some()
    }

    /// Takes somebody from the ground, or from the back where it can reach
    /// them. False if everybody is out of its reach.
    fn devour(&mut self) -> bool {
        let world = self.beast.x;
        let reach = world + DEVOUR_REACH.0..world + DEVOUR_REACH.1;
        let ground = |person: &&mut Resident| person.place == Place::Ground && reach.contains(&person.x);
        let victim = self
            .people
            .iter_mut()
            .filter(|person| person.gone.is_none())
            .filter(|person| ground(person) || person.stands_outside())
            .max_by_key(|person| (person.place == Place::Ground, person.x, person.id));
        let Some(person) = victim else { return false };
        person.gone = Some(Loss::Devoured);
        let x = if person.place == Place::Ground { person.x - world } else { person.x };
        let name = person.name();
        self.red.craving = CRAVING_TICKS;
        // For a moment it is content, and there is time to say who it was.
        self.red.calm = self.red.calm.max(SATED_TICKS);
        self.record.devoured += 1;
        self.beast.satiety = (self.beast.satiety + DEVOUR_VALUE).min(FULL);
        self.events.push(Event::Devoured { name, x });
        true
    }

    /// The blood of enemies keeps the Red Colossus content for a while. Only a
    /// life takes back a demand, but blood buys time.
    pub(crate) fn quench(&mut self, crushed: u32) {
        let more = crushed * QUENCH_TICKS;
        match &mut self.red.demand {
            Some(left) => *left = (*left + more).min(DEMAND_TICKS),
            None => self.red.craving = (self.red.craving + more).min(QUENCH_MOST.max(self.red.craving)),
        }
    }

    /// Up with the forelegs and down again. Everything else about it is in `blows.rs`.
    fn carry_out_stomp(&mut self) {
        if self.red.stomp == 0 {
            return;
        }
        self.red.stomp += 1;
        if self.red.stomp == STOMP_RISE {
            self.stomp_lands();
        } else if self.red.stomp > STOMP_RISE + STOMP_SETTLES {
            self.red.stomp = 0;
        }
    }
}
