//! Plays games without graphics.

use colossus_sim::{Sim, api::NewGame};

fn main() {
    let mut sim = Sim::new(&NewGame { seed: "1".into(), beast_name: "Zottel".into() });
    for _ in 0..100 {
        sim.step();
    }
    println!("tick {} hash {:016x}", sim.tick(), sim.hash());
}
