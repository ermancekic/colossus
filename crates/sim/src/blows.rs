//! The beast fights along: horn toss, roar, and shaking itself on command.
//! The fourth blow, the stomp, is at home in `red.rs`.

use crate::Sim;
use crate::api::{BeastMotion, Event, FoeAct, FoeKind, Place, Reject};
use crate::foes::{Aim, Foe};
use crate::people::Act;
use crate::tuning::*;

impl Sim {
    /// A blow needs a beast that listens and has some strength left.
    fn may_strike(&self, wait: u32, strain: i32) -> Result<(), Reject> {
        if wait > 0 {
            return Err(Reject::NotYet { ticks: wait });
        }
        self.willing()?;
        if self.beast.motion == BeastMotion::Exhausted || self.beast.stamina < strain {
            return Err(Reject::BeastUnwilling);
        }
        Ok(())
    }

    pub(crate) fn horn_toss(&mut self) -> Result<(), Reject> {
        self.may_strike(self.war.toss_wait, TOSS_STRAIN)?;
        (self.war.toss, self.war.toss_wait) = (1, TOSS_WAIT);
        self.beast.stamina -= TOSS_STRAIN;
        Ok(())
    }

    pub(crate) fn roar(&mut self) -> Result<(), Reject> {
        self.may_strike(self.war.roar_wait, 0)?;
        (self.war.roar, self.war.roar_wait) = (1, ROAR_WAIT);
        self.beast.remember(-ROAR_COSTS);
        Ok(())
    }

    pub(crate) fn shake_off(&mut self) -> Result<(), Reject> {
        self.may_strike(self.war.shake_wait, SHAKE_OFF_STRAIN)?;
        self.war.shake_wait = SHAKE_OFF_WAIT;
        self.beast.stamina -= SHAKE_OFF_STRAIN;
        self.war.ordered = true;
        self.shake_now();
        Ok(())
    }

    pub(crate) fn phase_blows(&mut self) {
        let war = &mut self.war;
        for wait in [&mut war.toss_wait, &mut war.roar_wait, &mut war.shake_wait] {
            *wait = wait.saturating_sub(1);
        }
        let goes_on = |age: i32, end: i32| if age == 0 || age >= end { 0 } else { age + 1 };
        (war.toss, war.roar) = (goes_on(war.toss, TOSS_RISE + TOSS_SETTLES), goes_on(war.roar, ROAR_LASTS));
        let (toss, roar) = (war.toss, war.roar);
        if toss == TOSS_RISE {
            self.toss_lands();
        }
        if roar == ROAR_SOUNDS {
            self.roar_sounds();
        }
    }

    /// Foes on the ground within a reach seen from the beast's centre. The wyrm
    /// is a matter of the right moment instead.
    pub(crate) fn in_reach_of(&self, reach: (i32, i32)) -> u32 {
        let reach = self.beast.x + reach.0..=self.beast.x + reach.1;
        let foes = self.war.foes.iter().filter(|foe| foe.kind != FoeKind::Wyrm && foe.place == Place::Ground);
        let hounds = self.hounds.hunting().filter(|hound| reach.contains(&hound.x)).count();
        (foes.filter(|foe| foe.hp > 0 && reach.contains(&foe.x)).count() + hounds) as u32
    }

    /// Whom a roar would frighten.
    pub(crate) fn in_earshot(&self) -> u32 {
        let hears = |foe: &&Foe| {
            let near = (foe.world(self.beast.x) - self.beast.x).abs() < ROAR_REACH;
            let small = matches!(foe.kind, FoeKind::Crow | FoeKind::Reaver | FoeKind::Archer | FoeKind::Butcher);
            foe.hp > 0 && near && small && !matches!(foe.aim, Aim::Flee | Aim::Fall { .. })
        };
        (self.war.foes.iter().filter(hears).count() + self.hounds.hunting().count()) as u32
    }

    /// Flings away what stands before the head.
    fn toss_lands(&mut self) {
        let world = self.beast.x;
        let reach = world + TOSS_REACH.0..=world + TOSS_REACH.1;
        let mut hits = u32::from(self.wyrm_struck(false));
        hits += self.crush_hounds(&reach);
        // There is only so much room between two horns: the nearest ones fly.
        let mut before: Vec<&mut Foe> = self
            .war
            .foes
            .iter_mut()
            .filter(|foe| {
                foe.kind != FoeKind::Wyrm && foe.place == Place::Ground && reach.contains(&foe.x) && foe.hp > 0
            })
            .collect();
        before.sort_by_key(|foe| (foe.x, foe.id));
        for foe in before.into_iter().take(TOSS_MOST) {
            hits += 1;
            foe.hp -= TOSS_HARM;
            if matches!(foe.kind, FoeKind::Reaver | FoeKind::Archer | FoeKind::Butcher) {
                foe.throw(world, TOSS_FLINGS.0 + (foe.id % 4).cast_signed() * 900, TOSS_FLINGS.1);
            } else {
                foe.begin(FoeAct::Hurt);
            }
        }
        // Whoever of ours runs there is lucky to be only knocked over.
        for person in &mut self.people {
            if person.place == Place::Ground && reach.contains(&person.x) && person.gone.is_none() {
                person.act = Act::Dazed { left: STOMP_DAZES };
            }
        }
        self.events.push(Event::Tossed { x: MUZZLE, hits });
    }

    /// Crows scatter, everything else on legs stands frozen.
    fn roar_sounds(&mut self) {
        let mut scared = self.scare_hounds(ROAR_FREEZES);
        let near = |foe: &crate::foes::Foe, world: i32| (foe.world(world) - world).abs() < ROAR_REACH;
        for foe in &mut self.war.foes {
            if foe.hp <= 0 || !near(foe, self.beast.x) || foe.aim == Aim::Flee {
                continue;
            }
            match foe.kind {
                FoeKind::Crow => foe.aim = Aim::Flee,
                FoeKind::Reaver | FoeKind::Archer | FoeKind::Butcher if !matches!(foe.aim, Aim::Fall { .. }) => {
                    foe.frozen = ROAR_FREEZES;
                }
                _ => continue,
            }
            scared += 1;
        }
        self.events.push(Event::Roared { scared });
    }

    /// The stomp has come down. Returns how many foes it hit, hounds not counted.
    pub(crate) fn stomp_foes(&mut self) -> u32 {
        let world = self.beast.x;
        let reach = world + STOMP_REACH.0..=world + STOMP_REACH.1;
        let mut hits = u32::from(self.wyrm_struck(true));
        let ids: Vec<u32> = self
            .war
            .foes
            .iter()
            .filter(|foe| {
                foe.kind != FoeKind::Wyrm && foe.place == Place::Ground && reach.contains(&foe.x) && foe.hp > 0
            })
            .map(|foe| foe.id)
            .collect();
        for id in ids {
            // Whoever is small and quick sometimes leaps aside.
            let small = self.war.foe(id).is_some_and(|foe| matches!(foe.kind, FoeKind::Reaver | FoeKind::Archer));
            if small && self.rng.chance(STOMP_MISSES) {
                continue;
            }
            self.strike(id, STOMP_HARM, None);
            hits += 1;
        }
        hits
    }

    /// The beast shakes itself: whoever hangs on its flank or stands among the
    /// houses without holding on may fly off. Everybody risks it once.
    pub(crate) fn shake_foes(&mut self, turn: u32, turns: u32) {
        let world = self.beast.x;
        for index in 0..self.war.foes.len() {
            let foe = self.war.foes[index];
            if foe.id % turns != turn || foe.hp <= 0 {
                continue;
            }
            let risk = match foe.place {
                Place::Rope => SHAKES_CLIMBERS,
                Place::Back | Place::Deck | Place::Ladder => SHAKES_BOARDERS,
                _ => continue,
            };
            if self.rng.chance(risk) {
                let push = self.beast.speed + self.rng.range((-1_500, 1_500));
                self.war.foes[index].throw(world, push, 3_500);
            }
        }
        for index in 0..self.war.bodies.len() {
            let body = self.war.bodies[index];
            if body.id % turns == turn && body.lies_on_back() && self.rng.chance(SHAKES_BOARDERS) {
                self.throw_body(index, 0);
            }
        }
    }
}
