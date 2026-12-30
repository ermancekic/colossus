//! The beast fights along: stomp, horn toss, roar, and shaking itself on
//! command. A blow keeps its promise: whoever is in its reach when it is ordered
//! is hit when it lands, wherever they have run to by then.
//!
//! Worn out it is not helpless: where it lies it can still kick and roar
//! hoarsely. Both do less, and they cost health, because no strength is left.

use crate::Sim;
use crate::api::{BeastMotion, Downfall, Event, FoeAct, FoeKind, Place, Reject};
use crate::beast::share;
use crate::foes::{Aim, Foe};
use crate::people::Act;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

/// Whom a blow is meant for.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Meant {
    /// Hounds carry [`HOUND_IDS`].
    foes: Vec<u32>,
    /// The moment was right for the wyrm.
    wyrm: bool,
    /// The beast lay worn out when it was ordered.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    lying: bool,
}

impl Meant {
    /// Those it was meant for, then those who have run into it since.
    fn with(self, there: Vec<u32>) -> Vec<u32> {
        let mut all = self.foes;
        all.extend(there.into_iter().filter(|id| !all.contains(id)).collect::<Vec<u32>>());
        all
    }
}

/// The marks of the blows that are under way.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Aimed {
    pub stomp: Meant,
    pub toss: Meant,
    pub roar: Meant,
}

/// Room around the forelegs in which hooves hit, seen from the beast's centre.
fn hooves_reach(lying: bool) -> (i32, i32) {
    if lying { KICK_REACH } else { STOMP_REACH }
}

impl Sim {
    /// A blow needs a beast that listens and has some strength left.
    pub(crate) fn may_strike(&self, wait: u32, strain: i32) -> Result<(), Reject> {
        if wait > 0 {
            return Err(Reject::NotYet { ticks: wait });
        }
        self.willing()?;
        if self.beast.motion == BeastMotion::Exhausted || self.beast.stamina < strain {
            return Err(Reject::BeastUnwilling);
        }
        Ok(())
    }

    fn lies_worn_out(&self) -> bool {
        self.beast.motion == BeastMotion::Exhausted
    }

    /// What a blow from the ground costs must not be its last.
    fn survives(&self, health: i32) -> Result<(), Reject> {
        if self.lies_worn_out() && self.beast.health <= health { Err(Reject::BeastUnwilling) } else { Ok(()) }
    }

    /// An angry beast stomps gladly, also when it is about to shake itself, and
    /// one that lies worn out still kicks.
    pub(crate) fn may_stomp(&self) -> Result<(), Reject> {
        match (self.red.stomp_wait, self.beast.motion) {
            (wait @ 1.., _) => Err(Reject::NotYet { ticks: wait }),
            (_, BeastMotion::Shaking | BeastMotion::Dead) => Err(Reject::BeastUnwilling),
            _ => self.survives(KICK_HURTS),
        }
    }

    fn may_roar(&self) -> Result<(), Reject> {
        match self.war.roar_wait {
            wait @ 1.. => Err(Reject::NotYet { ticks: wait }),
            0 => self.willing().and_then(|()| self.survives(HOARSE_HURTS)),
        }
    }

    /// Ticks until the same blow is ready again: fewer among keepers, whom a red beast has long
    /// driven away.
    fn pause(&self, usual: u32) -> u32 {
        let tended = self.town.tends() && self.stage() < 3;
        if tended { share(usual.cast_signed(), LODGE_BLOWS).cast_unsigned() } else { usual }
    }

    /// Which of the four it would refuse now even if they were ready.
    pub(crate) fn refused_blows(&self) -> [bool; 4] {
        let refuses = |strain| self.may_strike(0, strain).is_err();
        let unwilling = |may: Result<(), Reject>| may == Err(Reject::BeastUnwilling);
        [unwilling(self.may_stomp()), refuses(TOSS_STRAIN), unwilling(self.may_roar()), refuses(SHAKE_OFF_STRAIN)]
    }

    pub(crate) fn stomp(&mut self) -> Result<(), Reject> {
        self.may_stomp()?;
        if self.beast.motion == BeastMotion::Bristling {
            self.beast.calm(STOMP_CALMS);
        }
        let lying = self.lies_worn_out();
        self.war.aimed.stomp = Meant { foes: self.under_hooves(), wyrm: self.wyrm_beneath().is_some(), lying };
        (self.red.stomp, self.red.stomp_wait) = (1, self.pause(if lying { KICK_WAIT } else { STOMP_WAIT }));
        if lying {
            self.hurt_beast(KICK_HURTS, Downfall::Exhaustion);
        } else {
            self.beast.stamina = (self.beast.stamina - STOMP_STRAIN).max(0);
        }
        Ok(())
    }

    pub(crate) fn horn_toss(&mut self) -> Result<(), Reject> {
        self.may_strike(self.war.toss_wait, TOSS_STRAIN)?;
        self.war.aimed.toss = Meant { foes: self.before_horns(), wyrm: self.wyrm_rears().is_some(), lying: false };
        (self.war.toss, self.war.toss_wait) = (1, self.pause(TOSS_WAIT));
        self.beast.stamina -= TOSS_STRAIN;
        Ok(())
    }

    pub(crate) fn roar(&mut self) -> Result<(), Reject> {
        self.may_roar()?;
        let lying = self.lies_worn_out();
        self.war.aimed.roar = Meant { foes: self.in_earshot(), wyrm: false, lying };
        (self.war.roar, self.war.roar_wait) = (1, self.pause(if lying { HOARSE_WAIT } else { ROAR_WAIT }));
        if lying {
            self.hurt_beast(HOARSE_HURTS, Downfall::Exhaustion);
        } else {
            self.beast.remember(-ROAR_COSTS);
        }
        Ok(())
    }

    pub(crate) fn shake_off(&mut self) -> Result<(), Reject> {
        self.may_strike(self.war.shake_wait, SHAKE_OFF_STRAIN)?;
        self.war.shake_wait = self.pause(SHAKE_OFF_WAIT);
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

    // ------------------------------------------------------- who is hit

    /// Everybody on the road within a reach seen from the beast's centre, those
    /// nearest to the tail first. The wyrm is a matter of the right moment instead.
    fn on_the_road(&self, reach: (i32, i32)) -> Vec<u32> {
        let foes = self.war.foes.iter().filter(|foe| foe.kind != FoeKind::Wyrm && foe.place == Place::Ground);
        let foes = foes.filter(|foe| foe.hp > 0 && !foe.spared()).map(|foe| (foe.x, foe.id));
        let hounds = self.hounds.alive().map(|hound| (hound.x, HOUND_IDS + hound.id));
        let reach = self.beast.x + reach.0..=self.beast.x + reach.1;
        let mut there: Vec<(i32, u32)> = foes.chain(hounds).filter(|(x, _)| reach.contains(x)).collect();
        there.sort_unstable();
        there.into_iter().map(|(_, id)| id).collect()
    }

    /// Whom a stomp would hit, or a kick from where it lies.
    pub(crate) fn under_hooves(&self) -> Vec<u32> {
        self.trampled(self.lies_worn_out())
    }

    /// In the water the same stomp makes a wave, and it reaches everybody on stilts.
    fn trampled(&self, lying: bool) -> Vec<u32> {
        let mut there = self.on_the_road(hooves_reach(lying));
        if self.at_sea() && !lying {
            let from = self.beast.x + FORE_FEET;
            let falls = |foe: &&Foe| {
                foe.kind.spec().stilts && foe.hp > 0 && !there.contains(&foe.id) && (foe.x - from).abs() < STOMP_WAVE
            };
            let wave: Vec<u32> = self.war.foes.iter().filter(falls).map(|foe| foe.id).collect();
            there.extend(wave);
        }
        there
    }

    /// There is only so much room between two horns: the nearest ones fly.
    pub(crate) fn before_horns(&self) -> Vec<u32> {
        let mut there = self.on_the_road(TOSS_REACH);
        // They do not dig.
        there.retain(|id| self.war.foe(*id).is_none_or(Foe::above_ground));
        there.truncate(TOSS_MOST);
        there
    }

    /// Whom a roar would frighten.
    pub(crate) fn in_earshot(&self) -> Vec<u32> {
        self.hear(self.lies_worn_out())
    }

    fn hear(&self, hoarse: bool) -> Vec<u32> {
        let reach = if hoarse { HOARSE_REACH } else { ROAR_REACH };
        let hears = |foe: &&Foe| {
            let near = (foe.world(self.beast.x) - self.beast.x).abs() < reach;
            let deaf = foe.spared() || !foe.above_ground() || matches!(foe.aim, Aim::Flee | Aim::Fall { .. });
            foe.hp > 0 && near && foe.kind.spec().fear != Fear::None && !deaf
        };
        let hounds = self.hounds.hunting().filter(|hound| (hound.x - self.beast.x).abs() < reach);
        self.war.foes.iter().filter(hears).map(|foe| foe.id).chain(hounds.map(|hound| HOUND_IDS + hound.id)).collect()
    }

    // --------------------------------------------------------- the blows

    /// Flings away what stands before the head.
    fn toss_lands(&mut self) {
        let world = self.beast.x;
        let aimed = std::mem::take(&mut self.war.aimed.toss);
        let mut hits = u32::from(self.horns_meet_wyrm(aimed.wyrm));
        for id in aimed.with(self.before_horns()).into_iter().take(TOSS_MOST) {
            if id >= HOUND_IDS {
                hits += self.crush_hound(id, false);
                continue;
            }
            let there = |foe: &&mut Foe| foe.place == Place::Ground && !foe.spared();
            let Some(foe) = self.war.foe_mut(id).filter(there) else { continue };
            hits += 1;
            let (harm, up) = foe.kind.spec().tossed;
            foe.hp -= harm;
            if up > 0 {
                foe.throw(world, TOSS_FLINGS.0 + (foe.id % 4).cast_signed() * 900, up);
            } else {
                foe.begin(FoeAct::Hurt);
            }
        }
        // Whoever of ours runs there is lucky to be only knocked over.
        let reach = world + TOSS_REACH.0..=world + TOSS_REACH.1;
        for person in &mut self.people {
            if person.place == Place::Ground && reach.contains(&person.x) && person.gone.is_none() {
                person.act = Act::Dazed { left: STOMP_DAZES };
            }
        }
        self.noise(NOISE_TOSS);
        self.events.push(Event::Tossed { x: MUZZLE, hits });
    }

    /// Crows scatter, the others stand frozen.
    fn roar_sounds(&mut self) {
        let aimed = std::mem::take(&mut self.war.aimed.roar);
        let mut scared = 0;
        let hoarse = aimed.lying;
        let there = self.hear(hoarse);
        for id in aimed.with(there) {
            if id >= HOUND_IDS {
                scared += u32::from(self.scare_hound(id, ROAR_FREEZES));
                continue;
            }
            let Some(foe) = self.war.foe_mut(id) else { continue };
            match foe.kind.spec().fear {
                Fear::Flees => foe.aim = Aim::Flee,
                _ if matches!(foe.aim, Aim::Flee | Aim::Fall { .. }) => continue,
                _ => foe.frozen = ROAR_FREEZES,
            }
            scared += 1;
        }
        self.noise(NOISE_ROAR);
        self.tear_fog(hoarse);
        self.events.push(Event::Roared { scared });
        self.roar_breaks_them();
    }

    /// The forelegs come down on everybody around them, or kick those beside them.
    pub(crate) fn stomp_lands(&mut self) {
        let aimed = std::mem::take(&mut self.war.aimed.stomp);
        let (reach, harm) = (hooves_reach(aimed.lying), if aimed.lying { KICK_HARM } else { STOMP_HARM });
        let mut foes = u32::from(self.hooves_meet_wyrm(aimed.wyrm, aimed.lying));
        let mut hounds = 0;
        let there = self.trampled(aimed.lying);
        for id in aimed.with(there) {
            if id >= HOUND_IDS {
                hounds += self.crush_hound(id, false);
            } else if self.war.foe(id).is_some_and(|foe| !foe.aboard() && !foe.spared()) {
                self.strike(id, harm, None);
                foes += 1;
            }
        }
        self.quench(foes);
        let crushed = hounds + foes;
        let reach = self.beast.x + reach.0..=self.beast.x + reach.1;
        for person in &mut self.people {
            // Whoever is thrown down keeps the load and gets up again.
            if person.place == Place::Ground && reach.contains(&person.x) && person.gone.is_none() {
                person.act = Act::Dazed { left: STOMP_DAZES };
            }
        }
        self.noise(NOISE_STOMP);
        self.events.push(Event::Stomped { x: FORE_FEET, crushed });
        if crushed >= STOMP_CHEER && self.stage() < 3 && !self.listens() {
            self.celebrate(20 + 10 * crushed.cast_signed(), 25);
        }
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
                Place::Rope | Place::Back | Place::Deck | Place::Ladder if foe.kind == FoeKind::Host => SHAKES_HOSTS,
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
