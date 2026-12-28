//! The Carrion Wyrm: one long fight with a rhythm that can be learned.
//!
//! It trembles below, bursts out before the beast, sways, rears back and
//! strikes. After some strikes it dives beneath the feet and comes up again.
//! Rearing is the moment for a toss of the horns, below is the moment to stomp.

use crate::Sim;
use crate::api::{Event, FoeAct, FoeKind, Loss};
use crate::foes::{Aim, Foe};
use crate::tuning::*;

impl Foe {
    /// Can it be seen and hit?
    pub fn above_ground(&self) -> bool {
        self.act != FoeAct::Below && !self.lies_in_the_sand()
    }
}

impl Sim {
    pub(crate) fn wyrm(&mut self, foe: &mut Foe) {
        foe.dir = -1;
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
                if !hunts && foe.x == self.beast.x + WYRM_POST && foe.age >= WYRM_TREMBLES {
                    foe.begin(FoeAct::Burst);
                }
            }
            FoeAct::Burst if foe.age >= WYRM_BURSTS => self.wyrm_sways(foe),
            FoeAct::Hurt if foe.age >= WYRM_REELS => self.wyrm_sways(foe),
            FoeAct::Sway if foe.wait == 0 => foe.begin(FoeAct::Rear),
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
                        self.events.push(Event::WyrmLeaves);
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
        foe.wait = self.rng.range(WYRM_SWAYS);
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

    // ------------------------------------------------ blows of the beast

    fn wyrm_mut(&mut self) -> Option<&mut Foe> {
        self.war.foes.iter_mut().find(|foe| foe.kind == FoeKind::Wyrm && foe.hp > 0)
    }

    /// The horns are up. `countered`: the toss was ordered at the right moment.
    /// Too early or too late, horns are still horns. Returns whether they hit.
    pub(crate) fn horns_meet_wyrm(&mut self, countered: bool) -> bool {
        let Some(wyrm) = self.wyrm_mut().filter(|wyrm| countered || wyrm.above_ground()) else { return false };
        if countered {
            wyrm.hp -= WYRM_COUNTERED;
            wyrm.begin(FoeAct::Hurt);
            self.celebrate(30, 20);
        } else {
            wyrm.hp -= WYRM_BUTTED;
        }
        true
    }

    /// The hooves come down. Only the right moment drives them into it. `kicked`:
    /// from where the beast lies, which is half as hard.
    pub(crate) fn hooves_meet_wyrm(&mut self, beneath: bool, kicked: bool) -> bool {
        let Some(wyrm) = self.wyrm_mut().filter(|_| beneath) else { return false };
        wyrm.hp -= if kicked { WYRM_CRUSHED / 2 } else { WYRM_CRUSHED };
        // Driven back to the front, where it comes up reeling.
        wyrm.age = WYRM_BELOW;
        self.celebrate(30, 20);
        true
    }

    /// Ticks left in which a toss ordered now counters the strike.
    pub(crate) fn wyrm_rears(&self) -> Option<u32> {
        let wyrm = self.war.foes.iter().find(|foe| foe.kind == FoeKind::Wyrm && foe.hp > 0)?;
        let left = (WYRM_REARS + 1).saturating_sub(wyrm.age + TOSS_RISE.cast_unsigned());
        let ready = self.may_strike(self.war.toss_wait, TOSS_STRAIN).is_ok();
        (ready && wyrm.act == FoeAct::Rear && left > 0).then_some(left)
    }

    /// On its way to the feet: ticks until its mound is under the hooves when
    /// they come down, and ticks left until it rams the belly.
    fn wyrm_below(&self) -> Option<(u32, u32)> {
        let wyrm = self.war.foes.iter().find(|foe| foe.kind == FoeKind::Wyrm && foe.hp > 0)?;
        let left = WYRM_BELOW.saturating_sub(wyrm.age + STOMP_RISE.cast_unsigned());
        let digs = !wyrm.above_ground() && wyrm.deeds > 0 && wyrm.aim != Aim::Flee && left > 0;
        let way = wyrm.x - self.beast.x - STOMP_RISE * WYRM_DIGS - WYRM_HOOVES;
        digs.then_some(((way.max(0) + WYRM_DIGS - 1).cast_unsigned() / WYRM_DIGS.cast_unsigned(), left))
    }

    /// Ticks left in which a stomp ordered now hits it beneath the feet.
    pub(crate) fn wyrm_beneath(&self) -> Option<u32> {
        let (_, left) = self.wyrm_below().filter(|(soon, _)| *soon == 0)?;
        self.may_stomp().is_ok().then_some(left)
    }

    /// Ticks until that moment, while its mound is still on the way.
    pub(crate) fn wyrm_digs(&self) -> Option<u32> {
        self.wyrm_below().map(|(soon, _)| soon).filter(|soon| *soon > 0)
    }
}
