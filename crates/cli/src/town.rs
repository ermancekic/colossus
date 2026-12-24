//! What the players in this crate read from the frame, because no list of
//! buildings crosses the border elsewhere.

use colossus_sim::Sim;
use colossus_sim::api::BuildingKind;
use colossus_sim::frame::{BuildingSlot, Head};

pub struct Building {
    pub id: u32,
    pub kind: BuildingKind,
    pub level: i32,
    pub finished: bool,
}

pub fn buildings(sim: &Sim) -> Vec<Building> {
    let frame = sim.frame();
    let at = frame[Head::BuildingsAt as usize] as usize;
    let count = frame[Head::BuildingsLen as usize] as usize;
    let record = |slots: &[i32]| Building {
        id: slots[BuildingSlot::Id as usize].cast_unsigned(),
        kind: BuildingKind::ALL[slots[BuildingSlot::Kind as usize] as usize],
        level: slots[BuildingSlot::Level as usize],
        finished: slots[BuildingSlot::Progress as usize] >= 1000,
    };
    frame[at..].chunks(BuildingSlot::STRIDE).take(count).map(record).collect()
}
