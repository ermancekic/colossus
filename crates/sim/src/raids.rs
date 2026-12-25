//! Who attacks, when and with whom. Every leg has a budget of danger that is
//! spent on foes; every attack is announced, and there is time to breathe
//! between two of them.

use crate::Sim;
use crate::api::{Biome, BuildingKind, Event, FoeAct, FoeCount, FoeKind, OutcomeKind, Place};
use crate::beast::{share, way};
use crate::foes::{Aim, Foe};
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Plan {
    /// World position at which it is announced.
    pub x: i32,
    pub danger: i32,
    pub wyrm: bool,
}

/// Announced, but not yet in sight.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Coming {
    pub foes: Vec<FoeCount>,
    pub ahead: bool,
    pub left: u32,
}

/// The attack that is going on, and what has come of it so far.
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Raid {
    pub age: u32,
    pub size: u32,
    pub slain: u32,
    pub killed: u32,
    pub stolen: i32,
    /// They have lost heart.
    pub broken: bool,
}

fn fights(foe: &Foe) -> bool {
    foe.hp > 0 && !foe.done()
}

impl Sim {
    pub(crate) fn phase_raids(&mut self) {
        if self.war.planned_for != self.route.index {
            self.plan_raids();
        }
        match (&mut self.war.coming, &mut self.war.raid) {
            (Some(coming), _) if coming.left > 1 => coming.left -= 1,
            (Some(_), None) => self.begin_raid(),
            (_, Some(raid)) => {
                raid.age += 1;
                self.watch_raid();
            }
            (None, None) => {
                self.war.quiet = self.war.quiet.saturating_add(1);
                self.await_raid();
            }
        }
    }

    // -------------------------------------------------------- planning

    fn plan_raids(&mut self) {
        let leg = self.route.leg;
        let index = self.route.index;
        self.war.planned_for = index;
        // Other attacks may fall through, the wyrm only comes later.
        let missed = self.war.plans.iter().any(|plan| plan.wyrm);
        self.war.plans.clear();
        let stage = (index % LEGS) as usize;
        let danger = share(DANGER[stage] + (index / LEGS).cast_signed() * DANGER_HARDER, leg.danger);
        if stage == 0 {
            return;
        }
        let at = |part: i32| leg.start + share(leg.length, part);
        let wyrm = missed || index == self.war.wyrm_leg;
        let twice = !wyrm && self.rng.chance(SECOND_RAID[stage]);
        let first = if twice || wyrm { FIRST_RAID } else { ONLY_RAID };
        // Now and then a leg stays quiet, and the wyrm needs nobody beside it.
        if !wyrm && (twice || self.rng.chance(RAID_CHANCE[stage])) {
            let place = self.rng.range(first);
            self.war.plans.push(Plan { x: at(place), danger, wyrm: false });
        }
        if twice || wyrm {
            let place = self.rng.range(LATE_RAID);
            self.war.plans.push(Plan { x: at(place), danger: share(danger, SECOND_DANGER), wyrm });
        }
    }

    fn await_raid(&mut self) {
        let Some(plan) = self.war.plans.first().copied() else { return };
        if self.beast.x < plan.x
            || self.tales.keeps_peace(self.beast.x)
            || self.war.quiet < RAID_PAUSE
            || self.hounds.hunting().next().is_some()
        {
            return;
        }
        self.war.plans.remove(0);
        if plan.wyrm {
            self.announce(vec![FoeCount { kind: FoeKind::Wyrm, count: 1 }], true);
        } else {
            let (foes, ahead) = self.muster(plan.danger);
            self.announce(foes, ahead);
        }
    }

    pub(crate) fn announce(&mut self, foes: Vec<FoeCount>, ahead: bool) {
        let ticks = self.rng.range(RAID_WARNING).cast_unsigned();
        self.events.push(Event::RaidComing { foes: foes.clone(), ahead, ticks });
        self.war.coming = Some(Coming { foes, ahead, left: ticks });
    }

    /// A small town is not worth many axes.
    pub(crate) fn drawn(&self, danger: i32) -> i32 {
        let prey = way(self.people.len() as i32, PREY.0, PREY.1);
        share(danger, SMALL_PREY + share(1_000 - SMALL_PREY, prey))
    }

    /// Spends the danger: first on who leads the attack, the rest on company.
    fn muster(&mut self, danger: i32) -> (Vec<FoeCount>, bool) {
        let mercy = std::mem::take(&mut self.war.mercy);
        let mut left = share(self.drawn(danger), 1_000 - mercy).max(FOE_PRICE[FoeKind::Reaver.index()]);
        let stage = self.route.index % LEGS;
        let fells = self.route.leg.biome == Biome::Highland;
        let leaders = [
            (FoeKind::Reaver, 10, stage >= 1),
            (FoeKind::Crow, 7, stage >= 1),
            (FoeKind::Troll, 14, stage >= 2 && fells),
            (FoeKind::Butcher, 8, stage >= 3),
            (FoeKind::Cart, 9, stage >= 4),
        ];
        let open = |(kind, weight, there): (FoeKind, i32, bool)| {
            (there && FOE_PRICE[kind.index()] <= left && self.war.last_lead != Some(kind)).then_some((kind, weight))
        };
        let choice: Vec<(FoeKind, i32)> = leaders.into_iter().filter_map(open).collect();
        let total: i32 = choice.iter().map(|(_, weight)| weight).sum();
        let mut roll = self.rng.range((0, total.max(1) - 1));
        let lead = choice
            .into_iter()
            .find(|(_, weight)| {
                roll -= weight;
                roll < 0
            })
            .map_or(FoeKind::Reaver, |(kind, _)| kind);
        self.war.last_lead = Some(lead);

        let mut counts = [0; FoeKind::ALL.len()];
        let mut add = |kind: FoeKind, count: i32, left: &mut i32| {
            counts[kind.index()] += count.cast_unsigned();
            *left -= count * FOE_PRICE[kind.index()];
        };
        add(lead, if lead == FoeKind::Crow { (4 + left / 4).min(9) } else { 1 }, &mut left);
        while left >= FOE_PRICE[FoeKind::Archer.index()] {
            let shoots = stage >= 2 && self.rng.chance(ARCHER_SHARE);
            let kind =
                if shoots || left < FOE_PRICE[FoeKind::Reaver.index()] { FoeKind::Archer } else { FoeKind::Reaver };
            if kind == FoeKind::Archer && stage < 2 {
                break;
            }
            add(kind, 1, &mut left);
        }
        let foes = FoeKind::ALL
            .iter()
            .filter(|kind| counts[kind.index()] > 0)
            .map(|kind| FoeCount { kind: *kind, count: counts[kind.index()] })
            .collect();
        (foes, lead == FoeKind::Troll || self.rng.chance(FROM_AHEAD))
    }

    // ----------------------------------------------------------- begin

    fn begin_raid(&mut self) {
        let Some(coming) = self.war.coming.take() else { return };
        self.call_foes(&coming.foes, coming.ahead);
    }

    /// Sends these foes in at once.
    pub(crate) fn call_foes(&mut self, foes: &[FoeCount], ahead: bool) {
        self.events.push(Event::RaidBegins { foes: foes.to_vec(), ahead });
        let size: u32 = foes.iter().map(|party| party.count).sum();
        let raid = self.war.raid.get_or_insert_with(Raid::default);
        raid.size += size;
        let mut turn = 0;
        for party in foes {
            for _ in 0..party.count {
                self.send_in(party.kind, ahead, turn);
                turn += 1;
            }
        }
    }

    /// One more for the attack that is going on.
    pub(crate) fn join_raid(&mut self, kind: FoeKind) {
        let Some(raid) = &mut self.war.raid else { return };
        raid.size += 1;
        let turn = raid.size.cast_signed();
        let ahead = self.war.foes.first().is_some_and(|foe| foe.dir < 0);
        self.send_in(kind, ahead, turn);
    }

    fn send_in(&mut self, kind: FoeKind, ahead: bool, turn: i32) {
        let side = if ahead { 1 } else { -1 };
        // A long column would begin out of sight, where nobody takes part any more.
        let file = turn % FOE_FILE * FOE_GAP + self.rng.range((0, 9)) * 1_000;
        let from = self.beast.x + side * (FOE_FROM + file);
        let post = match kind {
            FoeKind::Reaver => self.weak_spot(),
            FoeKind::Archer => side * (if ahead { ARCHER_AHEAD } else { ARCHER_BEHIND } + (turn % 4) * 17_000),
            FoeKind::Butcher => FORE_FEET - (turn % 3) * 22_000,
            FoeKind::Cart => {
                if ahead {
                    CART_AHEAD
                } else {
                    -CART_BEHIND
                }
            }
            FoeKind::Wyrm => WYRM_POST,
            FoeKind::Crow => self.rng.range((-90, 90)) * 1_000,
            FoeKind::Hound | FoeKind::Troll => 0,
        };
        let id = self.war.next_id();
        let mut foe = Foe::new(id, kind, self.rng.below(2) as u8, from, post);
        foe.dir = -side;
        foe.wait = 10 + turn * 7;
        match kind {
            FoeKind::Crow => {
                (foe.place, foe.h) = (Place::Air, CROW_HEIGHT + 40_000);
                foe.set(FoeAct::Fly);
            }
            FoeKind::Cart => foe.set(FoeAct::Roll),
            FoeKind::Butcher => foe.set(FoeAct::Walk),
            FoeKind::Troll => foe.set(FoeAct::Idle),
            FoeKind::Wyrm => {
                foe.x = self.beast.x + WYRM_POST;
                foe.set(FoeAct::Below);
            }
            FoeKind::Hound | FoeKind::Reaver | FoeKind::Archer => {}
        }
        self.war.foes.push(foe);
    }

    /// Where a climber comes up: close to the stores, far from spears and pitch.
    fn weak_spot(&mut self) -> i32 {
        let mut best = (i32::MIN, 0);
        for _ in 0..5 {
            let x = self.rng.range((-138, 138)) * 1_000;
            let mut worth = self.rng.range((0, 60));
            for building in self.town.buildings.iter().filter(|building| building.done()) {
                let near = (building.center() - x).abs() < 45_000;
                worth += match building.kind {
                    _ if !near => 0,
                    BuildingKind::Hearth | BuildingKind::Store => 45,
                    BuildingKind::Guardhouse | BuildingKind::Kettle => -35,
                    _ => 0,
                };
            }
            best = best.max((worth, x));
        }
        best.1
    }

    // ------------------------------------------------------------- end

    fn watch_raid(&mut self) {
        let Some(mut raid) = self.war.raid else { return };
        let left = self.war.foes.iter().filter(|foe| fights(foe)).count() as u32;
        let wyrm = self.war.blocked();
        let beaten = raid.size >= 2 && left * 1_000 <= raid.size * LOSE_HEART;
        if left > 0 && !raid.broken && !wyrm && (beaten || raid.age > RAID_PATIENCE) {
            raid.broken = true;
            self.war.raid = Some(raid);
            self.rout();
            return;
        }
        // Climbers on their way down still count: they carry our goods. So do
        // those hit by the last arrows, who are not among the slain yet.
        let climbs = |foe: &Foe| foe.hp > 0 && foe.place != Place::Ground && foe.aim != Aim::Feast;
        if left > 0 || self.war.foes.iter().any(|foe| foe.hp <= 0 || climbs(foe)) {
            return;
        }
        // Whoever runs with a sack on the shoulder has got away with it.
        let sacks = self.war.foes.iter().filter(|foe| foe.hp > 0).filter_map(|foe| foe.carry);
        raid.stolen += sacks.map(|(_, amount)| amount).sum::<i32>();
        self.war.raid = None;
        self.war.quiet = 0;
        self.war.arms = false;
        self.record.raids += 1;
        self.events.push(Event::RaidEnds { slain: raid.slain, killed: raid.killed, stolen: raid.stolen });
        if raid.killed == 0 && raid.slain > 0 {
            self.celebrate(PRIDE, 40);
        }
    }

    /// Something frightens them so much that the attack is over.
    pub(crate) fn break_raid(&mut self) {
        if let Some(raid) = &mut self.war.raid {
            raid.broken = true;
        }
        self.rout();
    }

    /// All of them give up. A troll stays, it lives there.
    pub(crate) fn rout(&mut self) {
        let mut count = 0;
        let gives_up =
            |foe: &&mut Foe| fights(foe) && foe.kind != FoeKind::Troll && !matches!(foe.aim, Aim::Fall { .. });
        for foe in self.war.foes.iter_mut().filter(gives_up) {
            foe.aim = if foe.aboard() || foe.place == Place::Rope { Aim::Retreat } else { Aim::Flee };
            count += 1;
        }
        if count > 0 {
            self.events.push(Event::FoesFlee { count });
        }
    }

    /// Nobody attacks beyond the gate of the valley, and a new journey has its own dangers.
    pub(crate) fn end_war(&mut self, kind: OutcomeKind) {
        if kind.arrived() {
            self.rout();
            self.war.plans.clear();
            (self.war.coming, self.war.arms) = (None, false);
            for building in &mut self.town.buildings {
                building.fire = 0;
            }
        }
    }

    pub(crate) fn wyrm_waits(&mut self) {
        let first = self.route.legs - LEGS;
        self.war.wyrm_leg = first + self.rng.range(WYRM_LEGS).cast_unsigned();
    }
}
