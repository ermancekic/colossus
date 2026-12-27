//! What the players do while somebody aboard has the Gray Fever.

use super::{Player, View};
use colossus_sim::api::{BuildingKind, Command, Good, SiteHud};

/// Herbs from which on a lodge is worth it for the sick alone.
const ENOUGH_HERBS: i32 = 8;

impl Player {
    /// Whether to call the people of this camp although one of them coughs.
    pub(super) fn dares(&self, site: &SiteHud) -> bool {
        site.ill == 0 || self.habits.nursing.dares
    }

    /// Hangs the yellow rag where it helps most, one house after the other. Whoever
    /// leaves the sick alone calls the keepers away from them.
    pub(super) fn nurse(&mut self, view: &View, todo: &mut Vec<Command>) {
        let nursing = self.habits.nursing;
        let Some(fever) = &view.hud.fever else { return };
        if fever.ill >= nursing.rag_from
            && nursing.rag_from > 0
            && let Some(building) = fever.house
        {
            todo.push(Command::Isolate { building, on: true });
        }
        let lodge = view.town().iter().any(|building| building.kind == BuildingKind::Lodge);
        if nursing.lodges && !lodge && view.stock(Good::Herbs) >= ENOUGH_HERBS {
            let placement = view.sim.placement(BuildingKind::Lodge, None);
            let open = placement.spots.iter().filter(|spot| spot.blocked.is_none()).min_by_key(|spot| spot.lean.abs());
            let pays = placement.missing == [0; 4];
            todo.extend(open.filter(|_| pays).map(|spot| Command::Build {
                kind: BuildingKind::Lodge,
                col: spot.col,
                level: spot.level,
            }));
        }
        if !nursing.tends {
            let minded = |kind| kind == BuildingKind::Lodge;
            let lodges = view.town().iter().filter(|building| minded(building.kind) && !building.workers.is_empty());
            todo.extend(lodges.map(|lodge| Command::SetWorkers { building: lodge.id, count: 0 }));
        }
    }
}
