//! The Carrion Wyrm: one long fight with a rhythm that can be learned.
//!
//! It trembles below, bursts out before the beast, sways, rears back and
//! strikes. After some strikes it dives beneath the feet and comes up again.
//! Rearing is the moment for a toss of the horns, below is the moment to stomp.

use crate::Sim;
use crate::api::{FoeAct, FoeKind, Loss, Place};
use crate::foes::{Aim, Foe};
use crate::people::Act;
use crate::tuning::*;

impl Foe {
    /// Can it be seen and hit?
    pub fn above_ground(&self) -> bool {
        self.act != FoeAct::Below
    }
}

impl Sim {
    pub(crate) fn wyrm(&mut self, foe: &mut Foe) {
        foe.dir = -1;
        let at = |foe: &Foe| foe.x - self.beast.x;
        match foe.act {
            FoeAct::Below => {
                // First in front of the beast, later beneath its feet and back.
                let hunts = foe.deeds > 0 && foe.age < WYRM_BELOW;
                foe.x += self.beast.speed;
                let goal = if hunts { WYRM_UNDER } else { WYRM_POST };
                foe.step_to(self.beast.x + goal, WYRM_DIGS);
                foe.dir = -1;
                if hunts && foe.age + 1 == WYRM_BELOW {
                    self.ram_belly(foe);
                }
                if !hunts && at(foe) == WYRM_POST && foe.age >= WYRM_TREMBLES {
                    foe.begin(FoeAct::Burst);
                }
            }
            FoeAct::Burst if foe.age >= WYRM_BURSTS => self.wyrm_sways(foe),
            FoeAct::Hurt if foe.age >= WYRM_REELS => self.wyrm_sways(foe),
            FoeAct::Sway if foe.age >= foe.wait_until() => foe.begin(FoeAct::Rear),
            FoeAct::Rear if foe.age >= WYRM_REARS => foe.begin(FoeAct::Strike),
            FoeAct::Strike => {
                if foe.age == WYRM_HITS {
                    self.wyrm_strikes(foe);
                }
                if foe.age >= WYRM_STRIKES {
                    foe.deeds += 1;
                    if foe.deeds >= WYRM_ENOUGH {
                        foe.aim = Aim::Flee;
                        foe.begin(FoeAct::Dive);
                    } else if foe.deeds.is_multiple_of(WYRM_ROUND) {
                        foe.begin(FoeAct::Dive);
                    } else {
                        self.wyrm_sways(foe);
                    }
                }
            }
            FoeAct::Dive if foe.age >= WYRM_DIVES => foe.begin(FoeAct::Below),
            _ => {}
        }
    }

    fn wyrm_sways(&mut self, foe: &mut Foe) {
        foe.begin(FoeAct::Sway);
        foe.rival = Some(self.rng.range(WYRM_SWAYS).cast_unsigned());
    }

    /// Down into the earth for good.
    pub(crate) fn wyrm_leaves(&mut self, foe: &mut Foe) {
        if foe.act != FoeAct::Dive && foe.above_ground() {
            foe.begin(FoeAct::Dive);
        } else if foe.act == FoeAct::Dive && foe.age >= WYRM_DIVES {
            foe.begin(FoeAct::Below);
        } else if !foe.above_ground() {
            foe.x += FOE_FLEES * 2;
        }
    }

    /// Goes for the neck of the beast or for whoever stands at the front of the town.
    fn wyrm_strikes(&mut self, foe: &Foe) {
        if self.rng.chance(WYRM_BITES_NECK) {
            self.wound_beast(foe.kind, WYRM_HURTS, MUZZLE - 40_000, 150_000);
            return;
        }
        let bracing = self.beast.bracing;
        let front = |person: &&crate::people::Resident| person.stands_outside() && person.gone.is_none();
        let victim = self
            .people
            .iter()
            .filter(front)
            .filter(|person| person.x > WYRM_REACHES)
            .max_by_key(|person| (person.x, person.id))
            .map(|person| person.id);
        if let Some(id) = victim {
            let harm = self.rng.range(WYRM_MAULS);
            self.hurt(id, if bracing { harm / 2 } else { harm }, Loss::Swallowed, None);
        }
        let town = self.town.buildings.iter().filter(|building| building.center() > WYRM_REACHES);
        let struck = town.max_by_key(|building| (building.center(), building.level, building.id)).map(|b| b.id);
        match struck {
            Some(id) => self.batter(id, if bracing { WYRM_WRECKS / 2 } else { WYRM_WRECKS }),
            None => self.wound_beast(foe.kind, WYRM_HURTS, MUZZLE - 60_000, 170_000),
        }
    }

    /// Nobody has stomped on it: it throws itself against the belly.
    fn ram_belly(&mut self, foe: &Foe) {
        self.wound_beast(foe.kind, WYRM_HURTS, WYRM_UNDER, 40_000);
        for index in 0..self.people.len() {
            let person = &self.people[index];
            let risk = if self.beast.bracing { WYRM_SHAKES / 6 } else { WYRM_SHAKES };
            if person.stands_outside() && self.rng.chance(risk) {
                self.throw_off(index, Loss::Fell);
            }
        }
    }

    /// A blow of the beast against the wyrm. Returns whether it was the right moment.
    pub(crate) fn wyrm_struck(&mut self, stomp: bool) -> bool {
        let Some(wyrm) = self.war.foes.iter_mut().find(|foe| foe.kind == FoeKind::Wyrm && foe.hp > 0) else {
            return false;
        };
        let under = !wyrm.above_ground() && wyrm.deeds > 0 && wyrm.x - self.beast.x < STOMP_REACH.1;
        let harm = match (stomp, wyrm.act) {
            (true, _) if under => WYRM_CRUSHED,
            (true, _) | (false, FoeAct::Below) => return false,
            (false, FoeAct::Rear) => WYRM_COUNTERED,
            // Too early or too late, but horns are horns.
            (false, _) => WYRM_BUTTED,
        };
        wyrm.hp -= harm;
        if harm == WYRM_BUTTED {
            return true;
        }
        if stomp {
            // Driven back to the front, where it comes up reeling.
            wyrm.age = WYRM_BELOW;
        } else {
            wyrm.begin(FoeAct::Hurt);
        }
        self.celebrate(30, 20);
        true
    }

    /// Ticks left in which a toss still counters the strike.
    pub(crate) fn wyrm_rears(&self) -> Option<u32> {
        let wyrm = self.war.foes.iter().find(|foe| foe.kind == FoeKind::Wyrm && foe.hp > 0)?;
        let left = (WYRM_REARS + 1).saturating_sub(wyrm.age + TOSS_RISE.cast_unsigned());
        (wyrm.act == FoeAct::Rear && left > 0).then_some(left)
    }

    /// Ticks left in which a stomp still hits it beneath the feet.
    pub(crate) fn wyrm_beneath(&self) -> Option<u32> {
        let wyrm = self.war.foes.iter().find(|foe| foe.kind == FoeKind::Wyrm && foe.hp > 0)?;
        let left = WYRM_BELOW.saturating_sub(wyrm.age + STOMP_RISE.cast_unsigned());
        (wyrm.deeds > 0 && !wyrm.above_ground() && left > 0).then_some(left)
    }
}

impl Foe {
    /// How long the wyrm sways this time. It fights nobody in particular, so
    /// the place for a rival holds the number.
    fn wait_until(&self) -> u32 {
        self.rival.unwrap_or_default()
    }
}
