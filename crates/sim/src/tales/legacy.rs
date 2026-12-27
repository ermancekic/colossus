//! What decisions leave behind: help that lasts, and what comes back to us in
//! the next attack.

use super::calf::Calf;
use super::dunes::{Grave, Rider};
use crate::Sim;
use crate::api::{Aftermath, Event, FeverSource, FoeKind, Loss, Place};
use crate::foes::{Aim, Foe};
use crate::tuning::*;
use serde::{Deserialize, Serialize};

/// People are kept by id: whoever is not in the town any more has no effect.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Legacy {
    /// How often our blades have been made better.
    pub blades: u8,
    /// Ticks until the smith's forge is hot, 0 once it is.
    pub forge: Option<u32>,
    pub surgeon: Option<u32>,
    /// The sister from the Lazar House, and those who are on their way to her.
    #[serde(default)]
    pub sister: Option<u32>,
    #[serde(default)]
    pub lazar: Vec<u32>,
    /// Cut down from the gallows, but a man of the Marrow Clan.
    pub spy: Option<u32>,
    pub deserters: Vec<u32>,
    /// They will turn on us.
    pub traitors: bool,
    /// They have fought for us, so nobody doubts them any more.
    proved: bool,
    /// Ticks until the medicine from the plague cart shows what else it carried. At 0
    /// it only waits for its moment.
    pub fever: Option<u32>,
    /// Ticks in which the clan keeps its word.
    pub truce: u32,
    /// Given to the clan and on the way down, and the one it has taken.
    pub given: Option<u32>,
    pub captive: Option<u32>,
    /// The lift whose rope the spy has let down.
    pub spy_rope: Option<u32>,
    /// Distant giants stand by us in the next attack.
    pub echo: bool,
    /// The next fork is known.
    pub foresight: bool,
    pub calf: Option<Calf>,
    /// Our dead, in the order in which they have died.
    #[serde(default)]
    pub graves: Vec<Grave>,
    /// Who has brought the chair that stands by our fire.
    #[serde(default)]
    pub chair: Option<u32>,
    /// Somebody keeps a light burning with our wood, and others will see it.
    #[serde(default)]
    pub light: bool,
    /// Comes along on the sled we have turned around.
    #[serde(default)]
    pub sled: Option<Rider>,
    /// An attack is going on whose beginning has been seen to.
    raided: bool,
}

impl Sim {
    pub(crate) fn tell(&mut self, what: Aftermath, names: Vec<String>) {
        self.events.push(Event::Aftermath { what, names, frost: 0 });
    }

    pub(super) fn sharpen(&mut self) {
        self.tales.legacy.blades = (self.tales.legacy.blades + 1).min(BLADES_MOST);
        self.war.blades = i32::from(self.tales.legacy.blades) * BLADE_EDGE;
    }

    /// How well keepers and beds heal, permille.
    pub(crate) fn healing(&self) -> i32 {
        let surgeon = self.tales.legacy.surgeon;
        if self.people.iter().any(|person| Some(person.id) == surgeon) { SURGEON_HEALS } else { 1_000 }
    }

    /// Extra weight that stands by the hearth.
    pub(crate) fn forge_weight(&self) -> i32 {
        let legacy = &self.tales.legacy;
        legacy.forge.map_or(0, |_| FORGE_WEIGHT) + legacy.chair.map_or(0, |_| CHAIR_WEIGHT)
    }

    pub(super) fn phase_legacy(&mut self) {
        let legacy = &mut self.tales.legacy;
        legacy.truce = legacy.truce.saturating_sub(1);
        if let Some(left) = legacy.forge.filter(|left| *left > 0) {
            legacy.forge = Some(left - 1);
            if left == 1 {
                self.sharpen();
                self.tell(Aftermath::ForgeHot, Vec::new());
            }
        }
        match self.tales.legacy.fever {
            Some(0) if self.fever_may_begin() => {
                self.tales.legacy.fever = None;
                let names = self.fall_ill_at_random(FEVER_PEOPLE, FEVER_IN_CART, FeverSource::Cart);
                self.tell(Aftermath::FeverBreaksOut, names);
            }
            Some(left) => self.tales.legacy.fever = Some(left.saturating_sub(1)),
            None => {}
        }
        // Those who sleep in the city have nothing to do with all this.
        let raid = self.war.raid.is_some() && self.route.leg.biome.spec().raiders.roam();
        if raid && !self.tales.legacy.raided {
            self.raid_begins();
        }
        if raid {
            self.raid_goes_on();
        } else if self.tales.legacy.raided {
            self.raid_is_over();
        }
        self.tales.legacy.raided = raid;
    }

    // ------------------------------------------------- in the next attack

    /// Deserters know how the clan fights.
    pub(crate) fn is_deserter(&self, id: u32) -> bool {
        self.tales.legacy.deserters.contains(&id)
    }

    fn raid_begins(&mut self) {
        let reavers = self.war.foes.iter().any(|foe| foe.kind == FoeKind::Reaver && foe.hp > 0);
        if !reavers {
            return;
        }
        if let Some(id) = self.tales.legacy.captive.take() {
            self.join_raid(FoeKind::Reaver);
            self.tell(Aftermath::CaptiveReturns, vec![self.name_of(id)]);
        }
    }

    fn raid_goes_on(&mut self) {
        let world = self.beast.x;
        let near = |foe: &Foe| foe.hp > 0 && !foe.done() && (foe.world(world) - world).abs() < SHOWDOWN;
        let close = self.war.foes.iter().any(near);
        let reavers = self.war.foes.iter().any(|foe| near(foe) && foe.kind == FoeKind::Reaver);
        if close && self.tales.legacy.echo && !self.war.blocked() {
            self.tales.legacy.echo = false;
            self.tell(Aftermath::GiantsAnswer, Vec::new());
            self.break_raid(false);
            return;
        }
        if reavers {
            self.spy_strikes();
            self.deserters_turn();
        }
        self.use_spy_rope();
    }

    fn raid_is_over(&mut self) {
        self.tales.legacy.spy_rope = None;
        let legacy = &self.tales.legacy;
        if legacy.traitors || legacy.proved || legacy.deserters.is_empty() {
            return;
        }
        let there = |id: &u32| self.person(*id).map(|person| person.name());
        let names: Vec<String> = legacy.deserters.iter().filter_map(there).collect();
        self.tales.legacy.proved = true;
        if !names.is_empty() {
            self.celebrate(DESERTERS_PROVE, 40);
            self.tell(Aftermath::DesertersProve, names);
        }
    }

    fn spy_strikes(&mut self) {
        let Some(id) = self.tales.legacy.spy else { return };
        let Some(x) = self.person(id).filter(|person| person.on_back()).map(|person| person.x) else { return };
        self.tales.legacy.spy = None;
        self.tales.legacy.spy_rope = self.town.ropes().min_by_key(|(_, rope)| (rope - x).abs()).map(|(lift, _)| lift);
        let name = self.turn_coat(id);
        self.tell(Aftermath::SpyStrikes, name.into_iter().collect());
    }

    fn deserters_turn(&mut self) {
        if !self.tales.legacy.traitors {
            return;
        }
        self.tales.legacy.traitors = false;
        let ids = std::mem::take(&mut self.tales.legacy.deserters);
        let names: Vec<String> = ids.into_iter().filter_map(|id| self.turn_coat(id)).collect();
        if !names.is_empty() {
            self.tell(Aftermath::DesertersTurn, names);
        }
    }

    /// One of ours is an attacker from now on, right where they stand.
    fn turn_coat(&mut self, id: u32) -> Option<String> {
        let index = self.people.iter().position(|person| person.id == id && person.gone.is_none())?;
        let person = &mut self.people[index];
        if person.place == Place::Air {
            return None;
        }
        person.gone = Some(Loss::Turned);
        let person = *person;
        let mut foe = Foe::new(self.war.next_id(), FoeKind::Reaver, person.look % 2, person.x, person.x);
        (foe.place, foe.h, foe.level, foe.dir) = (person.place, person.h, person.level, person.dir);
        foe.aim = match person.place {
            Place::Ground => {
                foe.post = person.x.min(self.beast.x + FORE_FEET) - self.beast.x;
                Aim::Reach
            }
            Place::Rope => Aim::Climb,
            _ => Aim::Kill,
        };
        if person.place == Place::Inside {
            foe.place = if person.level > 0 { Place::Deck } else { Place::Back };
        }
        self.war.foes.push(foe);
        if let Some(raid) = &mut self.war.raid {
            raid.size += 1;
        }
        Some(person.name())
    }

    /// Climbers need no hook where a rope hangs down.
    fn use_spy_rope(&mut self) {
        let Some(lift) = self.tales.legacy.spy_rope else { return };
        let Some(rope) = self.town.rope(lift) else { return };
        let world = self.beast.x;
        self.keep_rope_down(lift);
        for index in 0..self.war.foes.len() {
            let foe = &mut self.war.foes[index];
            let comes =
                foe.kind == FoeKind::Reaver && foe.hp > 0 && foe.place == Place::Ground && foe.aim == Aim::Reach;
            if !comes || foe.frozen > 0 {
                continue;
            }
            foe.post = rope;
            if (foe.x - world - rope).abs() < ROPE_GRASP && self.grab_rope(lift) {
                let foe = &mut self.war.foes[index];
                (foe.place, foe.x, foe.h, foe.aim) = (Place::Rope, rope, 0, Aim::Climb);
            }
        }
    }
}
