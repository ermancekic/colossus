//! What stands along the street of the Fallen City: houses with somebody asleep in
//! them, and arches we walk under. All of it follows from what else stands by the
//! road, so nothing here has to be saved, and nothing ever stands in the way.

use crate::Sim;
use crate::api::Gauge;
use crate::tuning::*;

/// A house or an arch, seen from its middle.
#[derive(Clone, Copy, Debug)]
pub(crate) struct Front {
    /// World position.
    pub x: i32,
    /// Which house, or [`ARCH`].
    pub look: usize,
}

impl Front {
    /// World position of its door. Nobody lives in an arch.
    pub fn door(&self) -> Option<i32> {
        HOUSE_DOORS.get(self.look).map(|door| self.x + door)
    }
}

/// Something that stands there already, and the room it takes to both sides.
struct Taken {
    x: i32,
    room: i32,
    site: Option<u32>,
}

impl Sim {
    /// Fills the room between everything else by the road. What stands in a gap
    /// depends on its two ends alone, and stays close to the one near the tail: that
    /// one is forgotten when both are out of sight.
    pub(crate) fn street(&self) -> Vec<Front> {
        let mut taken = self.taken();
        taken.sort_unstable_by_key(|thing| thing.x);
        let mut fronts = Vec::new();
        for pair in taken.windows(2) {
            let from = pair[0].x + pair[0].room;
            let room = pair[1].x - pair[1].room - from;
            let land = self.route.land_at(from);
            if land.is_none_or(|land| land.spec().gauge != Some(Gauge::Stir)) {
                continue;
            }
            let begins = |takes: i32| from + ((room - takes) / 2).min(STREET_SLACK);
            if room >= ARCH_ROOM && pair[0].site.is_some_and(|site| site % ARCH_EVERY == 0) {
                fronts.push(Front { x: begins(ARCH_ROOM) + ARCH_ROOM / 2, look: ARCH });
                continue;
            }
            let houses = (room / HOUSE_ROOM).min(HOUSES_IN_A_ROW);
            // Next to each other no two look the same.
            let first = pair[0].site.map_or(pair[0].x / 1_000, |site| 2 * site.cast_signed());
            fronts.extend((0..houses).map(|n| Front {
                x: begins(houses * HOUSE_ROOM) + (2 * n + 1) * HOUSE_ROOM / 2,
                look: (first + n).unsigned_abs() as usize % HOUSE_DOORS.len(),
            }));
        }
        // Behind the gate begins the valley.
        let gate = self.route.last_known().map_or(i32::MAX, |leg| leg.end() - GATE_BEFORE_END - ARCH_ROOM);
        fronts.retain(|front| (front.x - self.beast.x).abs() <= STREET_SEEN && front.x < gate);
        fronts
    }

    fn taken(&self) -> Vec<Taken> {
        let route = &self.route;
        let thing = |x, room| Taken { x, room, site: None };
        let sites = route.sites.iter().filter(|site| !site.find);
        let sites = sites.map(|site| Taken { x: site.x, room: SITE_TAKES, site: Some(site.id) });
        let marks = route.marks.iter().map(|mark| thing(mark.x, MARK_TAKES));
        let takes = |kind| if WIDE.contains(&kind) { WIDE_TALE_TAKES } else { TALE_TAKES };
        let tale = self.tales.wayside.iter().map(|wayside| thing(wayside.x, takes(wayside.kind)));
        let borders = [Some(route.leg.start), Some(route.leg.end()), route.next.map(|leg| leg.end())];
        let borders = borders.into_iter().flatten().map(|x| thing(x, BORDER_TAKES));
        sites.chain(marks).chain(tale).chain(borders).collect()
    }
}
