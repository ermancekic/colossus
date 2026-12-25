//! The state of war in one place: foes, what flies through the air, chains on
//! the beast, the dead, and the attack that is coming or going on.
//!
//! `raids.rs` decides who comes and when, `foes.rs` and `wyrm.rs` what they do,
//! `defense.rs` what the people do about it, `blows.rs` how the beast fights.
//! `battle.rs` holds what both sides share: shots, hits and the slain.

use crate::api::{FoeKind, Place, ShotKind};
use crate::blows::Aimed;
use crate::foes::Foe;
use crate::graves::{Body, Cairn};
use crate::raids::{Coming, Late, Plan, Raid};
use crate::tuning::{CLOSE_AHEAD, FOE_DREAD};
use serde::{Deserialize, Serialize};

/// What a shot is aimed at.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Mark {
    Person(u32),
    Foe(u32),
    Building(u32),
    /// The flank of the beast, seen from its centre.
    Flank(i32),
}

/// Everything thrown or shot, always in world coordinates. Its way is fixed
/// when it is loosed; what it meets is decided when it lands.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Shot {
    pub id: u32,
    pub kind: ShotKind,
    pub x: i32,
    pub h: i32,
    pub vx: i32,
    pub vh: i32,
    pub left: u32,
    pub mark: Mark,
    /// Foe or person who has loosed it.
    pub from: u32,
}

/// A harpoon that holds. The war cart hangs on to the beast until it is cut.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Chain {
    pub id: u32,
    pub cart: u32,
    /// Where it sits, seen from the beast's centre.
    pub x: i32,
    pub h: i32,
    /// Work still needed to strike it off, thousandths of a tick.
    pub holds: i32,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct War {
    pub foes: Vec<Foe>,
    pub shots: Vec<Shot>,
    pub chains: Vec<Chain>,
    pub bodies: Vec<Body>,
    pub cairns: Vec<Cairn>,

    /// Leg for which the attacks below have been planned.
    pub planned_for: u32,
    pub plans: Vec<Plan>,
    /// Leg on which the wyrm waits on this journey.
    pub wyrm_leg: u32,
    pub coming: Option<Coming>,
    pub raid: Option<Raid>,
    pub late: Vec<Late>,
    /// The second wave of the attack that is going on.
    pub wave: Option<Coming>,
    /// The one who only looks what there is to take, until he is dead or away.
    pub scout: Option<u32>,
    /// Who led the last attack, so that the next one is different.
    pub last_lead: Option<FoeKind>,
    /// Ticks since the last danger was over, hounds included.
    pub quiet: u32,
    /// Danger taken off the next attack, permille. Encounters set it.
    pub mercy: i32,

    /// Free hands have taken up arms.
    pub arms: bool,
    /// Chance that a guard's blow counts twice, permille. Good blades come from
    /// encounters.
    pub blades: i32,

    /// 0, or ticks since the blow began, counting from 1.
    pub toss: i32,
    pub roar: i32,
    pub aimed: Aimed,
    pub toss_wait: u32,
    pub roar_wait: u32,
    pub shake_wait: u32,
    /// The beast shakes itself because it was told to.
    pub ordered: bool,

    last_id: u32,
}

impl War {
    pub fn new(wyrm_leg: u32) -> Self {
        War { wyrm_leg, ..War::default() }
    }

    pub fn next_id(&mut self) -> u32 {
        self.last_id += 1;
        self.last_id
    }

    pub fn foe(&self, id: u32) -> Option<&Foe> {
        self.foes.iter().find(|foe| foe.id == id && foe.hp > 0)
    }

    pub fn foe_mut(&mut self, id: u32) -> Option<&mut Foe> {
        self.foes.iter_mut().find(|foe| foe.id == id && foe.hp > 0)
    }

    /// Foes on the back or the decks.
    pub fn aboard(&self) -> impl Iterator<Item = &Foe> {
        self.foes.iter().filter(|foe| foe.hp > 0 && foe.aboard())
    }

    /// Nobody without a weapon should be out in the open.
    pub fn open_danger(&self) -> bool {
        let shoots = |foe: &Foe| foe.hp > 0 && foe.kind == FoeKind::Archer && !foe.done();
        self.aboard().next().is_some() || self.foes.iter().any(shoots)
    }

    /// The wyrm stands in the way of the beast.
    pub fn blocked(&self) -> bool {
        self.foes.iter().any(|foe| foe.kind == FoeKind::Wyrm && foe.hp > 0)
    }

    /// Foes run about below or are about to: nobody climbs down any more. Whoever
    /// is there already has to be called back.
    pub fn below(&self, beast_x: i32) -> bool {
        let hunts = |kind| matches!(kind, FoeKind::Reaver | FoeKind::Wyrm);
        let near = |foe: &Foe| {
            let close = (foe.x - beast_x).abs() < FOE_DREAD;
            foe.hp > 0 && foe.place == Place::Ground && !foe.done() && hunts(foe.kind) && close
        };
        self.foes.iter().any(near)
            || self
                .coming
                .as_ref()
                .is_some_and(|coming| coming.left < CLOSE_AHEAD && coming.foes.iter().any(|party| hunts(party.kind)))
    }

    /// Somebody is out for blood, here or on the way.
    pub fn alarm(&self) -> bool {
        self.coming.is_some() || self.raid.is_some()
    }
}
