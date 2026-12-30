//! Good neighbours: some buildings help whoever stands right beside them. The table and the
//! numbers are in `tuning/bonds.rs`, what a bond does is wherever the rule concerned is.
//!
//! Nothing of it is part of the state: it follows from where the buildings stand.

use crate::Sim;
use crate::api::{Bond, BondInfo, BuildingKind, Event};
use crate::town::{Building, Town};
use crate::tuning::*;

impl Building {
    /// Side by side on the same boards. A deck is no neighbour, it only carries.
    fn touches(&self, other: &Building) -> bool {
        let (here, there) = (self.columns(), other.columns());
        let decks = [self.kind, other.kind].contains(&BuildingKind::Deck);
        !decks && self.level == other.level && (here.end == there.start || there.end == here.start)
    }

    /// There, in good shape, and with somebody at the post if it has one.
    fn can_help(&self) -> bool {
        self.usable() && (self.active > 0 || spec_of(self.kind).job.is_none())
    }
}

/// How the first kind helps the second one, if it stands beside it.
fn helps(helper: BuildingKind, helped: BuildingKind) -> Option<Bond> {
    BONDS.iter().find(|row| row.helpers.contains(&helper) && row.helped.contains(&helped)).map(|row| row.bond)
}

impl Town {
    fn neighbours(&self, building: &Building) -> impl Iterator<Item = &Building> {
        self.buildings.iter().filter(move |other| building.touches(other))
    }

    /// Whether somebody beside this building helps it in this way right now.
    pub fn is_helped(&self, id: u32, bond: Bond) -> bool {
        self.get(id).is_some_and(|building| {
            self.neighbours(building).any(|other| other.can_help() && helps(other.kind, building.kind) == Some(bond))
        })
    }

    /// All bonds of a building with those beside it, whoever helps whom, and whether they work
    /// right now.
    pub fn bonds(&self, building: &Building) -> Vec<BondInfo> {
        let mut bonds: Vec<BondInfo> = self
            .neighbours(building)
            .flat_map(|other| {
                let of = |helper: &Building, helped: &Building| {
                    let works = helper.can_help() && helped.usable();
                    helps(helper.kind, helped.kind).map(|bond| BondInfo { bond, with: other.id, works })
                };
                of(building, other).into_iter().chain(of(other, building))
            })
            .collect();
        bonds.sort_unstable_by_key(|info| (info.bond, info.with));
        bonds
    }
}

impl Sim {
    /// It has just been finished. Tells who beside it is glad of that.
    pub(crate) fn meet_neighbours(&mut self, id: u32) {
        let Some(building) = self.town.get(id) else { return };
        let met = self.town.bonds(building).into_iter().filter_map(|BondInfo { bond, with, .. }| {
            let other = self.town.get(with).filter(|other| other.done())?;
            let x = building.left().max(other.left());
            Some(Event::Bonded { id, kind: building.kind, with, other: other.kind, bond, x })
        });
        self.events.extend(met.collect::<Vec<Event>>());
    }
}
