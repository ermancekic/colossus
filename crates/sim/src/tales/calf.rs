//! The calf of a colossus that walks along for a while. It lifts every heart,
//! cannot keep up with haste, and everything that bites goes for it.

use crate::Sim;
use crate::api::{Aftermath, Biome, CompanionAct, Event, Grudge, Place};
use crate::foes::Foe;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Calf {
    /// World position.
    pub x: i32,
    pub hp: i32,
    pub act: CompanionAct,
    pub age: u32,
    pub dir: i32,
    /// World position at which it finds its mother's track, and whether it has.
    goal: i32,
    #[serde(default)]
    leaves: bool,
    /// Has been reported as hurt, and as falling behind.
    hurt: bool,
    behind: bool,
}

impl Calf {
    fn set(&mut self, act: CompanionAct) {
        if self.act != act {
            (self.act, self.age) = (act, 0);
        }
    }

    pub fn alive(&self) -> bool {
        self.act != CompanionAct::Lie
    }

    pub fn can_be_hunted(&self) -> bool {
        self.alive() && !self.leaves
    }
}

impl Sim {
    pub(super) fn adopt_calf(&mut self, x: i32) {
        self.tales.legacy.calf = Some(Calf {
            x,
            hp: FULL,
            act: CompanionAct::Eat,
            age: 0,
            dir: -1,
            goal: x + CALF_WAY,
            leaves: false,
            hurt: false,
            behind: false,
        });
    }

    pub(super) fn phase_calf(&mut self) {
        let Some(mut calf) = self.tales.legacy.calf else { return };
        calf.age += 1;
        let away = calf.x - self.beast.x;
        if !calf.alive() {
            self.tales.legacy.calf = (away > -SITE_FORGOTTEN).then_some(calf);
            return;
        }
        if calf.leaves || (calf.x >= calf.goal && !self.in_danger()) {
            // On to its own herd, ahead of us and out of sight. Once it has said
            // goodbye nothing calls it back.
            calf.set(CompanionAct::Walk);
            calf.dir = 1;
            calf.x += CALF_LEAVES;
            if !calf.leaves {
                calf.leaves = true;
                self.calf_parts();
            }
            self.tales.legacy.calf = (away < SITE_FORGOTTEN).then_some(calf);
            return;
        }
        self.joy = self.joy.max(CALF_CHEERS * 1_000);
        self.beast.soothed = self.beast.soothed.max(CALF_SOOTHES * 1_000);
        self.beast.stamina = (self.beast.stamina + CALF_SPURS).min(FULL);
        self.calf_walks(&mut calf);
        self.calf_suffers(&mut calf);
        self.tales.legacy.calf = Some(calf);
    }

    /// Stays under the belly, a little ahead or behind as it pleases.
    fn calf_walks(&mut self, calf: &mut Calf) {
        let drift = (self.tick / 90 % 5).cast_signed() - 2;
        let gap = self.beast.x + CALF_PLACE + drift * 14_000 - calf.x;
        if gap.abs() < CALF_STRAYS && (self.beast.speed == 0 || calf.act != CompanionAct::Walk) {
            let grass = self.route.leg.biome == Biome::Meadow && !self.hound_near(calf.x, HOUND_SCENT);
            calf.set(if grass && self.beast.speed == 0 { CompanionAct::Eat } else { CompanionAct::Stand });
            return;
        }
        calf.set(CompanionAct::Walk);
        calf.dir = gap.signum();
        let speed = if gap.abs() > CALF_STRAYS { CALF_RUNS } else { CALF_RUNS.min(self.beast.speed + 300) };
        calf.x += gap.clamp(-speed, speed);
    }

    fn calf_suffers(&mut self, calf: &mut Calf) {
        let close = |x: i32| (x - calf.x).abs() < CALF_REACH;
        let hounds = self.hounds.hunting().filter(|hound| close(hound.x)).count();
        let on_foot = |foe: &&Foe| foe.hp > 0 && foe.place == Place::Ground && !foe.done();
        let foes = self.war.foes.iter().filter(on_foot).filter(|foe| close(foe.x)).count();
        calf.hp += match hounds + foes {
            0 => CALF_HEALS,
            enemies => -(enemies as i32 * CALF_HURTS),
        };
        calf.hp = calf.hp.min(FULL);
        let behind = self.beast.x + TAIL - calf.x;
        let lost = behind > BEHIND_LOST;
        if behind > CALF_WARNS && !calf.behind {
            self.tell(Aftermath::CalfFallsBehind, Vec::new());
        }
        calf.behind = behind > 0 && (calf.behind || behind > CALF_WARNS);
        if calf.hp <= 0 || lost {
            calf.set(CompanionAct::Lie);
            self.beast.resent(CALF_MOURNED, Grudge::Calf);
            self.grieve(CALF_MOURNED);
            self.calf_ends(if lost { Aftermath::CalfLost } else { Aftermath::CalfDies });
        } else if calf.hp < FULL / 2 && !calf.hurt {
            calf.hurt = true;
            self.tell(Aftermath::CalfHurt, Vec::new());
        } else if calf.hp > FULL * 8 / 10 {
            calf.hurt = false;
        }
    }

    fn calf_parts(&mut self) {
        self.beast.remember(CALF_THANKS);
        self.beast.health = (self.beast.health + CALF_THANKS * 1_000).min(FULL);
        self.celebrate(CALF_THANKS, 60);
        self.redden(-CALF_THANKS * 1_000);
        self.route.drive_frost_back(CALF_TRACK);
        self.record.calves.push(Aftermath::CalfParts);
        let frost = self.route.frost_ticks(CALF_TRACK);
        self.events.push(Event::Aftermath { what: Aftermath::CalfParts, names: Vec::new(), frost });
    }

    fn calf_ends(&mut self, how: Aftermath) {
        self.record.calves.push(how);
        self.tell(how, Vec::new());
    }
}
