//! The Shallow Sea weighs what we have gathered. Before each deep stands a mark: what
//! is above it the sea takes, wave by wave. It is ebb tide, so whoever waits gets more
//! across. Who reaches for our high decks is in `herons.rs`.

use crate::Sim;
use crate::api::{
    BuildingKind, Catch, DeepHud, Downfall, Event, Gauge, Goods, Hindrance, LandHud, Loss, MarkKind, Place,
};
use crate::beast::share;
use crate::climate::Climate;
use crate::people::{Act, Resident};
use crate::route::{Landmark, Site};
use crate::town::Building;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Sea {
    /// Ticks since we came here.
    ebb: u32,
    /// What our gifts have bought: every deep lets so much more pass, permille.
    pub gift: i32,
    crossing: Option<Crossing>,
    /// It has taken something from us on this leg.
    pub soaked: bool,
    /// Nobody keeps the light any more.
    pub dark: bool,
    /// Who sits in the basket of which Heron.
    pub(crate) baskets: Vec<(u32, Resident)>,
}

/// Our way through a deep.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
struct Crossing {
    /// World position of its middle.
    x: i32,
    /// What it has let pass when we waded in, and it stays at that.
    holds: i32,
    /// Waves that have gone over us, and ticks since the last one.
    waves: u32,
    since: u32,
    /// All that they have taken, and whether one of them has done any harm.
    taken: Goods,
    wet: bool,
}

/// What a wave does if nothing changes before it comes.
struct Surge {
    goods: Goods,
    /// Buildings, and how much of their condition it takes.
    breaks: Vec<(u32, i32)>,
    tears: Option<u32>,
}

impl Site {
    /// A single thing in the water, and no place of its own.
    pub(crate) fn drifts(&self) -> bool {
        self.find && self.biome.spec().water
    }
}

impl Building {
    /// No wave gets at what is in there.
    fn stays_dry(&self) -> bool {
        self.level > 0 || self.kind == BuildingKind::Store && self.improved()
    }
}

impl Sim {
    /// Nothing but water where we are.
    pub(crate) fn at_sea(&self) -> bool {
        self.route.leg.biome.spec().water && self.beast.x < self.route.land_ends()
    }

    /// What the beast feels of a load, permille: the water carries some of it.
    pub(crate) fn felt(&self, load: i32) -> i32 {
        if self.at_sea() { share(load, BUOYANCY) } else { load }
    }

    /// Whoever falls there gets wet instead of hurt.
    pub(crate) fn wet_at(&self, x: i32) -> bool {
        let valley = self.route.land_ends()..self.route.leg.end();
        !valley.contains(&x) && self.route.land_at(x).is_some_and(|land| land.spec().water)
    }

    /// What is left of a speed on the ground where one has to row.
    pub(crate) fn rowed(&self, speed: i32) -> i32 {
        if self.at_sea() { share(speed, ROWS) } else { speed }
    }

    pub(crate) fn afloat(&self, climate: Climate) -> Climate {
        let climate = if self.at_sea() { climate.with(FLOATS, 1_000) } else { climate };
        if self.lands.sea.dark { climate.with(UNLIT, 1_000) } else { climate }
    }

    pub(super) fn enter_sea(&mut self) {
        let baskets = std::mem::take(&mut self.lands.sea.baskets);
        self.lands.sea = Sea { baskets, ..Sea::default() };
    }

    pub(super) fn phase_sea(&mut self) {
        if !self.at_sea() {
            // Before the last gate the shore lies in the middle of the leg.
            if self.route.leg.biome.spec().water {
                self.herons_stay(true);
            }
            return;
        }
        self.lands.sea.ebb += 1;
        let x = self.beast.x;
        let here = |mark: &&Landmark| mark.kind == MarkKind::Deep && (mark.x - x).abs() < mark.half();
        match (self.route.marks.iter().find(here).copied(), self.lands.sea.crossing) {
            (Some(deep), None) => self.wade_in(&deep),
            (Some(_), Some(crossing)) => self.wade(crossing),
            (None, Some(Crossing { taken, wet, .. })) => {
                self.lands.sea.crossing = None;
                self.events.push(Event::DeepEnds { dry: !wet, goods: taken });
            }
            (None, None) => {}
        }
    }

    // ------------------------------------------------------------ the marks

    pub(crate) fn in_deep(&self) -> bool {
        self.lands.sea.crossing.is_some()
    }

    pub(super) fn deep_ahead(&self) -> Option<&Landmark> {
        let ahead = |mark: &&Landmark| mark.kind == MarkKind::Deep && mark.x - mark.half() > self.beast.x;
        self.route.marks.iter().filter(ahead).min_by_key(|mark| mark.x)
    }

    /// A deep lies between two places in the world.
    pub(crate) fn wades_behind(&self, x: i32, end: i32) -> bool {
        let there = |mark: &Landmark| mark.kind == MarkKind::Deep && (x..end).contains(&(mark.x - mark.half()));
        self.route.marks.iter().any(there)
    }

    /// We are in a deep, or as good as in it.
    pub(crate) fn nears_deep(&self) -> bool {
        self.wades_within(DEEP_NEAR)
    }

    /// In a deep, or less than so many units before one.
    pub(super) fn wades_within(&self, units: i32) -> bool {
        self.in_deep() || self.deep_ahead().is_some_and(|deep| deep.x - deep.half() - self.beast.x < units)
    }

    /// What a deep lets pass so many ticks from now.
    fn holds(&self, deep: &Landmark, ticks: u32) -> i32 {
        deep.holds + self.lands.sea.gift + ((self.lands.sea.ebb + ticks) / EBB_TICKS).cast_signed()
    }

    /// The load we wade in with. Whoever is still down there climbs up before that.
    fn load_there(&self, goods: Goods) -> i32 {
        let below =
            if self.in_deep() { 0 } else { self.people.iter().filter(|person| !person.aboard()).count() as i32 };
        self.load_with(goods) + below * PERSON_WEIGHT * 1_000 / self.comfort()
    }

    fn too_heavy(&self, holds: i32) -> i32 {
        (self.load_there(self.stores.amounts) - holds).max(0)
    }

    /// Ticks to a place ahead, at the pace the beast is to keep or at the steady one while it
    /// is to stand.
    fn ticks_to(&self, x: i32) -> u32 {
        ((x - self.beast.x).max(0) / self.stride_ahead().1).cast_unsigned()
    }

    /// What the mark before a deep shows us: what it lets pass once we are there, and so
    /// much we are too heavy.
    pub(crate) fn mark_shows(&self, mark: &Landmark) -> Option<(i32, i32)> {
        if mark.kind != MarkKind::Deep || mark.x + mark.half() <= self.beast.x {
            return None;
        }
        let holds = match self.lands.sea.crossing {
            Some(crossing) if crossing.x == mark.x => crossing.holds,
            _ => self.holds(mark, self.ticks_to(mark.x - mark.half())),
        };
        Some((holds, self.too_heavy(holds)))
    }

    /// Nobody pushes off so close to a deep.
    pub(crate) fn sea_keeps_us_up(&self) -> Option<Hindrance> {
        self.nears_deep().then_some(Hindrance::Deep)
    }

    // ------------------------------------------------------------- the deep

    fn wade_in(&mut self, deep: &Landmark) {
        let holds = self.holds(deep, 0);
        self.lands.sea.crossing = Some(Crossing { x: deep.x, holds, waves: 0, since: 0, taken: [0; 4], wet: false });
        self.events.push(Event::DeepBegins { over: self.too_heavy(holds) });
        self.herons_stay(false);
    }

    fn wade(&mut self, crossing: Crossing) {
        let mut crossing = Crossing { since: crossing.since + 1, ..crossing };
        let way = (self.beast.x - crossing.x + DEEP_HALF) / (2 * DEEP_HALF / 1_000);
        let comes = WAVES_AT.get(crossing.waves as usize).is_some_and(|at| way >= *at);
        if comes || crossing.since >= WAVE_AGAIN {
            let over = self.too_heavy(crossing.holds);
            let goods = self.roll_over(crossing.waves, over);
            for (all, more) in crossing.taken.iter_mut().zip(goods) {
                *all += more;
            }
            crossing.wet |= over > 0;
            (crossing.waves, crossing.since) = (crossing.waves + 1, 0);
        }
        self.lands.sea.crossing = Some(crossing);
    }

    /// What the wave with this number does to these goods and to what stands on the back.
    fn surge(&self, number: u32, over: i32, goods: Goods) -> Surge {
        let kind = (number as usize).min(WAVES_AT.len() - 1);
        let wet: i32 = self.town.buildings.iter().filter(|building| !building.stays_dry()).map(Building::storage).sum();
        let part = share(over, WAVE_TAKES[kind]).min(1_000) * wet / self.town.capacity().max(1);
        // It takes a piece rather than half a piece.
        let goods = goods.map(|amount| (amount * part + 999) / 1_000);
        let there = |building: &&Building| !building.stays_dry() && building.kind != BuildingKind::Deck;
        let harm = |building: &Building| {
            let edge = WAVE_EDGE * building.center().abs() / -BACK_LEFT;
            share(share(over, WAVE_BREAKS[kind]), 1_000 + edge) * 1_000
        };
        let breaks = self.town.buildings.iter().filter(there).map(|building| (building.id, harm(building)));
        let breaks = breaks.filter(|(_, harm)| *harm > 0).collect();
        // The fire is dug in, and the lifts are tied to the horns.
        let stays = |building: &&Building| matches!(building.kind, BuildingKind::Hearth | BuildingKind::Lift);
        let loose = self.town.buildings.iter().filter(there).filter(|building| !stays(building));
        let outermost = loose.max_by_key(|building| (building.center().abs(), building.id));
        let tears = outermost.filter(|_| number + 1 == WAVES_AT.len() as u32 && over >= WAVE_TEARS);
        Surge { goods, breaks, tears: tears.map(|building| building.id) }
    }

    fn is_last_rope(&self, building: &Building) -> bool {
        building.usable()
            && building.kind == BuildingKind::Lift
            && self.town.ropes().all(|(lift, _)| lift == building.id)
    }

    /// A wave goes over us. Returns the goods it has taken.
    pub(crate) fn roll_over(&mut self, number: u32, over: i32) -> Goods {
        let Surge { goods, breaks, tears } = self.surge(number, over, self.stores.amounts);
        for (good, amount) in crate::api::Good::ALL.iter().zip(goods) {
            self.stores.discard(*good, amount);
        }
        let mut hurt = 0;
        for (id, harm) in breaks {
            let Some(building) = self.town.get(id) else { continue };
            // Whoever swims needs a rope.
            let holds = if self.is_last_rope(building) { LIFT_HOLDS } else { WAVE_LEAVES };
            let hp = (building.hp - harm).max(building.hp.min(holds * 1_000));
            hurt += u32::from(hp < building.hp);
            if let Some(building) = self.town.get_mut(id) {
                building.hp = hp;
            }
        }
        let names = self.wash_overboard(over);
        let chokes = share(over, WAVE_CHOKES);
        self.events.push(Event::Wave { number: number + 1, goods, hurt, names, chokes });
        if chokes > 0 {
            self.hurt_beast(chokes * 1_000, Downfall::Burden);
        }
        if let Some(id) = tears {
            self.throw_building(id);
        }
        self.lands.sea.soaked |= over > 0;
        goods
    }

    // --------------------------------------------------------- in the water

    /// Whoever stands on the back and does not hold on may lose their footing.
    fn wash_overboard(&mut self, over: i32) -> Vec<String> {
        let risk = share(over, WAVE_WASHES).min(WAVE_WASHES_MOST);
        if risk == 0 || self.beast.bracing {
            return Vec::new();
        }
        let mut names = Vec::new();
        for index in 0..self.people.len() {
            let person = &self.people[index];
            let stands = person.place == Place::Back && person.gone.is_none();
            if stands && self.rng.chance(risk) {
                names.push(person.name());
                self.throw_off(index, Loss::Drowned);
                // The water is up to our planks, so it is not far.
                self.people[index].h = WASHED_FROM;
            }
        }
        names
    }

    pub(crate) fn begins_to_swim(&mut self, person: &mut Resident) {
        (person.swims, person.carry, person.act) = (1, None, Act::Home);
        person.fallen = Some(Loss::Drowned);
        self.events.push(Event::Swims { resident: person.id, name: person.name(), ticks: SWIM_TICKS });
    }

    /// One more tick in the water. False once somebody has no strength left. Whoever gets
    /// to the shore has ground under their feet.
    pub(crate) fn keeps_swimming(&self, person: &mut Resident) -> bool {
        if person.swims > 0 && !self.wet_at(person.x) {
            (person.swims, person.fallen) = (0, None);
        }
        if person.swims > 0 {
            person.swims += 1;
        }
        if person.swims > SWIM_TICKS {
            person.gone = Some(Loss::Drowned);
        }
        person.gone.is_none()
    }

    /// Whoever has been in the water for longest.
    fn tired_swimmer(&self) -> Option<&Resident> {
        self.people.iter().filter(|person| person.swims > 0).max_by_key(|person| person.swims)
    }

    pub(crate) fn swims_for(&self) -> Option<u32> {
        self.tired_swimmer().map(|person| SWIM_TICKS.saturating_sub(person.swims))
    }

    /// Who has the least time left in the water. Nothing is worse as long as it lasts.
    pub(crate) fn swim_worry(&self) -> Option<(u8, u32)> {
        self.tired_swimmer().map(|person| (3, person.id))
    }

    // ---------------------------------------------------------------- views

    /// Ticks until the next wave, if we go on like this.
    pub(crate) fn next_wave(&self) -> Option<u32> {
        let crossing = self.lands.sea.crossing?;
        // Whoever stands or dawdles gets one after the other.
        let again = WAVE_AGAIN - crossing.since.min(WAVE_AGAIN);
        if self.beast.speed == 0 {
            return Some(again);
        }
        let place = |way: &i32| crossing.x - DEEP_HALF + way * (2 * DEEP_HALF / 1_000);
        let due = WAVES_AT.get(crossing.waves as usize).map(|way| self.ticks_to(place(way)));
        let out = self.ticks_to(crossing.x + DEEP_HALF);
        due.map(|ticks| ticks.min(again)).or((again < out).then_some(again))
    }

    /// 1: a little too heavy for what comes, 2: far too heavy, or in it and holding on,
    /// 3: in it and not.
    pub(crate) fn deep_worry(&self) -> u8 {
        let Some(deep) = self.deep_hud().filter(|deep| deep.over > 0 && deep.waves > 0) else { return 0 };
        match () {
            () if self.in_deep() => 3 - u8::from(self.beast.bracing),
            () if deep.ticks > DEEP_TOLD => 0,
            () => 1 + u8::from(deep.over >= WAVE_TEARS / 2),
        }
    }

    pub(crate) fn deep_hud(&self) -> Option<DeepHud> {
        let (ticks, out, holds, first) = if let Some(crossing) = self.lands.sea.crossing {
            let out = (self.beast.speed > 0).then(|| self.ticks_to(crossing.x + DEEP_HALF));
            (0, out, crossing.holds, crossing.waves)
        } else {
            let deep = self.deep_ahead()?;
            let ticks = self.ticks_to(deep.x - deep.half());
            (ticks, None, self.holds(deep, ticks), 0)
        };
        let over = self.too_heavy(holds);
        let mut left = self.stores.clone();
        let (mut hurt, mut tears, mut chokes) = (0, None, 0);
        let next = self.next_wave();
        let last = (WAVES_AT.len() as u32).max(first + u32::from(next.is_some()));
        for number in first..last {
            let over = (self.load_there(left.amounts) - holds).max(0);
            let surge = self.surge(number, over, left.amounts);
            chokes += share(over, WAVE_CHOKES);
            for (amount, lost) in left.amounts.iter_mut().zip(surge.goods) {
                *amount -= lost;
            }
            hurt = hurt.max(surge.breaks.len() as u32);
            if let Some(building) = surge.tears.and_then(|id| self.town.get(id)) {
                tears = Some(building.id);
                left.lose(building.storage(), self.town.capacity());
                left.squeeze(self.town.capacity() - building.storage());
            }
        }
        let takes = std::array::from_fn(|good| self.stores.amounts[good] - left.amounts[good]);
        let (waves, waits) = (last - first, over.cast_unsigned() * EBB_TICKS);
        Some(DeepHud { ticks, out, holds, over, takes, hurt, tears, chokes, waves, next, waits })
    }

    pub(super) fn draft_hud(&self) -> LandHud {
        let deep = self.deep_hud();
        LandHud {
            value: self.beast.load,
            limit: deep.as_ref().map_or(1_000, |deep| deep.holds),
            awake: self.in_deep(),
            ticks: deep.as_ref().map(|deep| deep.ticks),
            over: deep.is_none(),
            deep,
            ..LandHud::quiet(Gauge::Draft)
        }
    }

    /// So much we are too heavy for the second of the two deeps of that leg, as we are now,
    /// and how long we would have to wait there.
    pub(super) fn draft_catch(&self) -> Catch {
        let (least, most) = DEEP_HOLDS[DEEP_HOLDS.len() / 2];
        let over = self.too_heavy(i32::midpoint(least, most));
        let ticks = over.cast_unsigned() * EBB_TICKS;
        Catch { amount: over, ticks, suits: over == 0, ..Catch::none(Gauge::Draft) }
    }
}
