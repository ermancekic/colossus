//! Buildings: where they may stand, what they weigh, what they do.

use crate::Sim;
use crate::api::{BuildingKind, Event, Good, Goods, NextBed, Placement, Reject, SkyPower, Spot};
use crate::beast::share;
use crate::names;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Building {
    pub id: u32,
    pub kind: BuildingKind,
    pub col: u8,
    pub level: u8,
    /// Condition, 0..=[`FULL`].
    pub hp: i32,
    /// Work still to do and in total, thousandths of a tick for one pair of hands.
    pub work_left: i32,
    pub work_total: i32,
    /// Was finished before and is only being put up again elsewhere, or better.
    pub moved: bool,
    /// 0, or 1 from the day somebody has paid for it. See `upgrades.rs`.
    pub grade: u8,
    pub improving: bool,
    /// After whom it is called since then, and until then the work everybody has
    /// put into it. Both name people by their number for [`names::person`].
    pub name: Option<u32>,
    pub hands: Vec<(u32, i32)>,
    /// Workers it should have.
    pub wanted: u8,
    /// Workers at their post in this tick.
    pub at_post: u8,
    /// Ticks its effect lasts since somebody was last at the post.
    pub active: u32,
    /// 0..=[`FULL`]. A garden is ripe when full, a ballista wound up, a kettle hot.
    pub growth: i32,
    /// Lift: ticks until the next one may take the rope.
    pub rope_wait: u32,
    /// What is left of the piece of wood used for mending.
    pub mending: i32,
    /// Ticks for which nobody has been at it, or on the way there, while it waits
    /// to be put up.
    #[serde(default)]
    pub waits: u32,
    /// Already hit by the shake that is going on.
    pub shaken: bool,
    /// How fiercely it burns, 0..=[`FULL`].
    pub fire: i32,
    /// The yellow rag hangs at the door: only the sick lie here. See `illness.rs`.
    #[serde(default)]
    pub rag: bool,
    /// Ticks since something sprouted on its roof, 0 while it is clean, and whether nobody
    /// may cut it. See `lands/fungal.rs`.
    #[serde(default)]
    pub cap: u32,
    #[serde(default)]
    pub grows: bool,
    /// What was paid for it, for as long as it is a building site.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub paid: Option<Goods>,
}

impl Building {
    pub fn left(&self) -> i32 {
        BACK_LEFT + i32::from(self.col) * COLUMN
    }

    pub fn width(&self) -> i32 {
        i32::from(spec_of(self.kind).width) * COLUMN
    }

    pub fn center(&self) -> i32 {
        self.left() + self.width() / 2
    }

    pub fn spans(&self, x: i32) -> bool {
        (self.left()..=self.left() + self.width()).contains(&x)
    }

    pub fn columns(&self) -> std::ops::Range<u8> {
        self.col..self.col + spec_of(self.kind).width
    }

    pub fn done(&self) -> bool {
        self.work_left == 0
    }

    pub fn progress(&self) -> i32 {
        1_000 - (i64::from(self.work_left) * 1_000 / i64::from(self.work_total.max(1))) as i32
    }

    pub fn broken(&self) -> bool {
        self.hp < BROKEN_BELOW * 1_000 && self.kind != BuildingKind::Hearth
    }

    /// Finished and in good enough shape to do its work. The rope of a lift
    /// hangs outside, so a fire does not keep anybody from it.
    pub fn usable(&self) -> bool {
        self.done() && !self.broken() && (self.fire < FIRE_ROARS || self.kind == BuildingKind::Lift)
    }

    /// Finished, now or before somebody took it apart.
    pub fn stood(&self) -> bool {
        self.done() || self.moved
    }

    /// Sacks stay in a store while it is carried elsewhere.
    pub fn storage(&self) -> i32 {
        if self.stood() { self.spec().storage } else { 0 }
    }

    /// What the goods in here weigh for the beast, if they weigh so much by the fire.
    pub fn presses(&self, goods: i32) -> i32 {
        if self.kind == BuildingKind::Store { share(goods, STOWED) } else { goods }
    }

    /// What is left of it once it has been taken down.
    pub fn remains(&self) -> Goods {
        let cost = spec_of(self.kind).cost;
        let more = if self.grade > 0 { self.spec().cost } else { [0; 4] };
        std::array::from_fn(|good| (cost[good] + more[good]) / 2)
    }

    /// Holds up what stands on it, also while it is being improved.
    fn carries(&self) -> bool {
        self.kind == BuildingKind::Deck && (self.done() || self.improving)
    }

    /// The one it is named after.
    pub fn title(&self) -> Option<String> {
        self.name.map(names::person)
    }

    pub fn needs_hands(&self, wood: i32) -> bool {
        let mends = wood > 0 || self.mending > 0 || self.is_tied_up();
        self.fire == 0 && (!self.done() || (self.hp < REPAIR_BELOW * 1_000 && mends))
    }

    /// A rope that holds nobody is tied together again without any wood.
    pub fn is_tied_up(&self) -> bool {
        self.kind == BuildingKind::Lift && self.broken()
    }
}

/// How long the effect of a building outlasts the worker's absence.
fn lingers(kind: BuildingKind) -> u32 {
    match kind {
        BuildingKind::Kitchen | BuildingKind::Lookout | BuildingKind::Lodge => KITCHEN_WARM,
        BuildingKind::Drum => 30,
        _ => 1,
    }
}

/// Weights on the back and where they press.
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
pub struct Balance {
    pub weight: i32,
    /// Weight times distance from the centre, milli-units.
    moment: i64,
    /// Weight on level 1.
    upper: i32,
}

impl Balance {
    pub fn add(&mut self, weight: i32, x: i32, level: u8) {
        self.weight += weight;
        self.moment += i64::from(weight) * i64::from(x);
        if level > 0 {
            self.upper += weight;
        }
    }

    /// Permille, positive when the front is too heavy.
    pub fn lean(&self, comfort: i32) -> i32 {
        (self.moment / (i64::from(comfort) * i64::from(LEAN_ARM))).clamp(-1_000, 1_000) as i32
    }

    /// Permille of the comfortable load.
    pub fn load(&self, comfort: i32) -> i32 {
        self.weight * 1_000 / comfort
    }

    pub fn sway(&self) -> i32 {
        (self.upper * 1_000 / SWAY_FULL).min(1_000)
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Town {
    pub buildings: Vec<Building>,
    next_id: u32,
    /// Our dead whose name no building has got yet, in the order they died.
    pub owed: Vec<u32>,
}

impl Town {
    pub fn new() -> Self {
        let mut town = Town { buildings: Vec::new(), next_id: 1, owed: Vec::new() };
        for (kind, col) in
            [(BuildingKind::Hearth, 8), (BuildingKind::Tent, 6), (BuildingKind::Tent, 4), (BuildingKind::Lift, 11)]
        {
            let id = town.place(kind, col, 0);
            if let Some(building) = town.get_mut(id) {
                building.work_left = 0;
            }
        }
        town
    }

    pub fn place(&mut self, kind: BuildingKind, col: u8, level: u8) -> u32 {
        let spec = spec_of(kind);
        let work = spec.build_ticks.cast_signed() * 1_000;
        let id = self.next_id;
        self.next_id += 1;
        self.buildings.push(Building {
            id,
            kind,
            col,
            level,
            hp: FULL,
            work_left: work,
            work_total: work,
            moved: false,
            grade: 0,
            improving: false,
            name: None,
            hands: Vec::new(),
            wanted: spec.slots,
            at_post: 0,
            active: 0,
            growth: 0,
            rope_wait: 0,
            mending: 0,
            waits: 0,
            shaken: false,
            fire: 0,
            rag: false,
            cap: 0,
            grows: false,
            paid: None,
        });
        id
    }

    pub fn get(&self, id: u32) -> Option<&Building> {
        self.buildings.iter().find(|building| building.id == id)
    }

    pub fn get_mut(&mut self, id: u32) -> Option<&mut Building> {
        self.buildings.iter_mut().find(|building| building.id == id)
    }

    pub fn usable(&self, kind: BuildingKind) -> impl Iterator<Item = &Building> {
        self.buildings.iter().filter(move |building| building.kind == kind && building.usable())
    }

    /// Lifts in use, with the rope seen from the beast's centre.
    pub fn ropes(&self) -> impl Iterator<Item = (u32, i32)> {
        self.usable(BuildingKind::Lift).map(|lift| (lift.id, lift.left() + ROPE_OFFSET))
    }

    /// There is no other lift, not even a broken one.
    pub fn is_only_lift(&self, id: u32) -> bool {
        let mut lifts = self.buildings.iter().filter(|building| building.kind == BuildingKind::Lift && building.done());
        lifts.next().is_some_and(|lift| lift.id == id) && lifts.next().is_none()
    }

    pub fn rope(&self, id: u32) -> Option<i32> {
        self.ropes().find(|(lift, _)| *lift == id).map(|(_, x)| x)
    }

    pub fn capacity(&self) -> i32 {
        self.buildings.iter().map(Building::storage).sum()
    }

    /// The part of their weight that goods press with on average, permille.
    pub fn pressing(&self) -> i32 {
        self.buildings.iter().map(|building| building.presses(building.storage())).sum::<i32>() * 1_000
            / self.capacity().max(1)
    }

    /// A cook keeps the pot warm.
    pub fn cooks(&self) -> bool {
        self.active(BuildingKind::Kitchen)
    }

    /// Keepers are at hand for the beast.
    pub fn tends(&self) -> bool {
        self.active(BuildingKind::Lodge)
    }

    /// Somewhere the yellow rag hangs, and strangers can see it from afar.
    pub fn is_under_rag(&self) -> bool {
        self.buildings.iter().any(|building| building.rag)
    }

    /// Beds for the healthy.
    pub fn beds(&self) -> u32 {
        self.buildings.iter().filter(|b| b.usable() && !b.rag).map(|b| b.spec().beds).sum()
    }

    fn active(&self, kind: BuildingKind) -> bool {
        self.usable(kind).any(|building| building.active > 0)
    }

    pub fn drums(&self) -> bool {
        self.active(BuildingKind::Drum)
    }

    pub fn scout_at_work(&self) -> bool {
        self.active(BuildingKind::Lookout)
    }

    // ------------------------------------------------------------ decks

    /// The finished deck whose planks reach over `x`.
    pub fn deck_over(&self, x: i32) -> Option<&Building> {
        self.buildings.iter().find(|b| b.carries() && b.spans(x))
    }

    fn deck_covers(&self, col: u8) -> bool {
        self.buildings.iter().any(|b| b.carries() && b.columns().contains(&col))
    }

    /// Can somebody walk from one spot on the decks to the other?
    pub fn deck_connects(&self, from: i32, to: i32) -> bool {
        let col = |x: i32| ((x - BACK_LEFT) / COLUMN).clamp(0, i32::from(COLUMNS) - 1) as u8;
        (col(from.min(to))..=col(from.max(to))).all(|col| self.deck_covers(col))
    }

    /// Can somebody get from one spot to the other without a ladder? The very
    /// edge of a deck belongs to it.
    pub fn planks_lead(&self, from: i32, to: i32) -> bool {
        self.deck_over(from).is_some_and(|deck| deck.spans(to)) || self.deck_connects(from, to)
    }

    fn is_built_on(&self, deck: &Building) -> bool {
        self.buildings
            .iter()
            .any(|b| b.level == 1 && b.columns().start < deck.columns().end && deck.columns().start < b.columns().end)
    }

    // -------------------------------------------------------- placement

    /// Whether the ground allows it. Costs are a separate question.
    pub fn fits(&self, kind: BuildingKind, col: u8, level: u8, moving: Option<u32>) -> Result<(), Reject> {
        let spec = spec_of(kind);
        if col > COLUMNS - spec.width || level > 1 {
            return Err(Reject::OutOfBounds);
        }
        let columns = col..col + spec.width;
        if level == 1 && !columns.clone().all(|col| self.deck_covers(col)) {
            return Err(Reject::NeedsDeck);
        }
        if level == 1 && spec.ground_only {
            return Err(Reject::GroundOnly);
        }
        let deck = kind == BuildingKind::Deck;
        for other in self.buildings.iter().filter(|other| Some(other.id) != moving) {
            let taken = other.columns();
            let same_layer = other.level == level && (other.kind == BuildingKind::Deck) == deck;
            if same_layer && taken.start < columns.end && columns.start < taken.end {
                return Err(Reject::Occupied);
            }
        }
        if let Some(old) = moving.and_then(|id| self.get(id))
            && (old.col, old.level) == (col, level)
        {
            return Err(Reject::NoEffect);
        }
        Ok(())
    }

    /// What makes room for one more bed.
    pub fn next_bed(&self) -> NextBed {
        // Its own spot counts as well, which `fits` takes for no move at all.
        let fits = |kind, instead: Option<u32>| {
            (0..2).any(|level| {
                (0..COLUMNS).any(|col| matches!(self.fits(kind, col, level, instead), Ok(()) | Err(Reject::NoEffect)))
            })
        };
        let tents = self.buildings.iter().filter(|building| building.kind == BuildingKind::Tent);
        let grows = |home: &Building| home.next_grade().is_some_and(|next| next.beds > home.spec().beds);
        if fits(BuildingKind::Tent, None) {
            NextBed::Tent
        } else if self.buildings.iter().any(grows) {
            NextBed::Improve
        } else if fits(BuildingKind::Deck, None) {
            NextBed::Deck
        } else if tents.into_iter().any(|tent| fits(BuildingKind::House, Some(tent.id))) {
            NextBed::House
        } else {
            NextBed::Nothing
        }
    }

    /// Adds buildings and goods to a balance that already holds the people.
    pub fn weigh(&self, goods: Goods, balance: &mut Balance) {
        let capacity = self.capacity().max(1);
        let weight: i32 = goods.iter().zip(GOODS_WEIGHT).map(|(amount, weight)| amount * weight).sum();
        for building in &self.buildings {
            let weight = building.spec().weight + building.presses(weight * building.storage() / capacity);
            balance.add(weight, building.center(), building.level);
            if self.on_braced_deck(building) {
                balance.upper -= share(weight, BRACED_SWAY);
            }
        }
    }
}

impl Sim {
    /// What something costs that is usually worth so much: less with a Storehouse, where
    /// nothing is wasted.
    pub(crate) fn costs(&self, usual: Goods) -> Goods {
        let thrift = if self.town.usable(BuildingKind::Store).next().is_some() { THRIFT } else { 0 };
        usual.map(|amount| amount - (amount * thrift + 500) / 1_000)
    }

    /// What comes back if it is taken down. A building site that was never finished can be
    /// cancelled for free: all that was paid for it comes back, whatever it would cost now.
    pub(crate) fn refund(&self, building: &Building) -> Goods {
        if building.stood() {
            return building.remains();
        }
        // In an older save nobody has written it down.
        building.paid.unwrap_or_else(|| self.costs(spec_of(building.kind).cost))
    }

    /// Weight of everyone who is on the beast, where they stand right now.
    pub(crate) fn crowd_now(&self) -> Balance {
        let mut balance = Balance::default();
        for person in self.people.iter().filter(|person| person.aboard()) {
            balance.add(PERSON_WEIGHT, person.x, person.level);
        }
        balance
    }

    /// The beast gets used to where people stand, only slowly to a new place.
    pub(crate) fn feel_crowd(&mut self) {
        let now = self.crowd_now();
        let moment = self.crowd.moment + (now.moment - self.crowd.moment) / CROWD_SETTLES;
        self.crowd = Balance { moment, ..now };
    }

    /// Everything on the beast but the buildings and what is stored in them.
    fn people_balance(&self) -> Balance {
        let mut balance = self.crowd;
        balance.add(self.forge_weight(), self.hearth_x(), 0);
        balance
    }

    /// Permille of the comfortable load if we had just these goods.
    pub(crate) fn load_with(&self, goods: Goods) -> i32 {
        let mut balance = self.people_balance();
        self.town.weigh(goods, &mut balance);
        balance.load(self.comfort())
    }

    pub(crate) fn balance(&self) -> Balance {
        let mut balance = self.people_balance();
        self.town.weigh(self.stores.amounts, &mut balance);
        balance
    }

    /// How much what stands on decks sways, permille.
    pub(crate) fn sway(&self) -> i32 {
        self.climate().of(SkyPower::Sway, self.balance().sway()).min(1_000)
    }

    pub(crate) fn comfort(&self) -> i32 {
        let health = (self.beast.health / 1_000).max(0);
        COMFORT * (COMFORT_SICK + (1_000 - COMFORT_SICK) * health / 1_000) / 1_000
    }

    /// Where could `kind` go, and what would it do to the balance? `moving` is
    /// the building that would leave its old spot.
    pub fn placement(&self, kind: BuildingKind, moving: Option<u32>) -> Placement {
        let comfort = self.comfort();
        let people = self.people_balance();
        let cost = if moving.is_some() { [0; 4] } else { self.costs(spec_of(kind).cost) };
        let after = self.stores.after(cost);

        let mut town = self.town.clone();
        let id = moving.unwrap_or_else(|| town.place(kind, 0, 0));
        // Its shelves count from the day it is finished.
        if let Some(building) = town.get_mut(id) {
            building.work_left = 0;
        }
        let mut spots = Vec::with_capacity(usize::from(COLUMNS) * 2);
        for level in 0..2 {
            for col in 0..COLUMNS {
                if let Some(building) = town.get_mut(id) {
                    (building.col, building.level) = (col, level);
                }
                let mut balance = people;
                town.weigh(after, &mut balance);
                spots.push(Spot {
                    col,
                    level,
                    blocked: self.may_place(kind, col, level, moving).err(),
                    lean: balance.lean(comfort),
                    load: balance.load(comfort),
                    tires: crate::beast::tires(self.felt(balance.load(comfort))),
                    reach: town.get(id).and_then(Building::reach),
                    bonds: town.get(id).map(|building| town.bonds(building)).unwrap_or_default(),
                });
            }
        }
        Placement { kind, cost, missing: self.stores.missing(cost), weak_spots: self.weak_spots(), spots }
    }

    fn may_place(&self, kind: BuildingKind, col: u8, level: u8, moving: Option<u32>) -> Result<(), Reject> {
        match moving {
            Some(id) => {
                self.may_remove(id)?;
                if self.town.get(id).is_some_and(|building| building.improving) {
                    return Err(Reject::NotReady);
                }
            }
            None if spec_of(kind).unique && self.town.buildings.iter().any(|building| building.kind == kind) => {
                return Err(Reject::AlreadyThere);
            }
            None => {}
        }
        self.town.fits(kind, col, level, moving)
    }

    /// The hearth stays, a deck must be empty, and nobody cuts the last rope
    /// while people are down on the ground.
    pub(crate) fn may_remove(&self, id: u32) -> Result<(), Reject> {
        let building = self.town.get(id).ok_or(Reject::UnknownId)?;
        let stays = match building.kind {
            BuildingKind::Hearth => true,
            BuildingKind::Deck => self.town.is_built_on(building),
            BuildingKind::Lift if self.is_last_way_up(building) => return Err(Reject::RopeInUse),
            _ => false,
        };
        if stays { Err(Reject::CannotRemove) } else { Ok(()) }
    }

    pub(crate) fn build(&mut self, kind: BuildingKind, col: u8, level: u8) -> Result<(), Reject> {
        self.may_place(kind, col, level, None)?;
        let cost = self.costs(spec_of(kind).cost);
        let missing = self.stores.missing(cost);
        if missing != [0; 4] {
            return Err(Reject::NotEnough { missing });
        }
        self.stores.pay(cost);
        let id = self.town.place(kind, col, level);
        if let Some(site) = self.town.get_mut(id) {
            site.paid = Some(cost);
        }
        self.events.push(Event::BuildingPlaced { id, kind });
        Ok(())
    }

    /// Its workers are free to put it up again. They get their post back then.
    pub(crate) fn free_crew(&mut self, id: u32) {
        for person in self.people.iter_mut().filter(|person| person.job == Some(id)) {
            person.job = None;
        }
    }

    pub(crate) fn relocate(&mut self, id: u32, col: u8, level: u8) -> Result<(), Reject> {
        let kind = self.town.get(id).ok_or(Reject::UnknownId)?.kind;
        self.may_place(kind, col, level, Some(id))?;
        self.clear_building(id);
        self.free_crew(id);
        if let Some(building) = self.town.get_mut(id) {
            building.moved |= building.done();
            building.work_left = building.work_left.max(building.work_total / MOVE_SHARE.cast_signed());
            (building.col, building.level) = (col, level);
            (building.active, building.at_post, building.rope_wait) = (0, 0, 0);
        }
        self.events.push(Event::BuildingPlaced { id, kind });
        Ok(())
    }

    pub(crate) fn demolish(&mut self, id: u32) -> Result<(), Reject> {
        self.may_remove(id)?;
        let building = self.town.get(id).ok_or(Reject::UnknownId)?;
        let (kind, x, level, refund) = (building.kind, building.center(), building.level, self.refund(building));
        let name = building.title();
        self.clear_building(id);
        self.dismiss(id);
        self.town.buildings.retain(|building| building.id != id);
        let capacity = self.town.capacity();
        let before = self.stores.used();
        self.stores.squeeze(capacity);
        self.stores.refund(refund, capacity);
        if before > capacity {
            self.events.push(Event::StoresFull);
        }
        self.events.push(Event::BuildingLost { id, kind, name, x, level, thrown: false, back: refund });
        Ok(())
    }

    /// Adds the work of one pair of hands for one tick. True when there is
    /// nothing left to do. `by`: the number of their name.
    pub(crate) fn work_on(&mut self, id: u32, by: u32, effort: i32) -> bool {
        let wood = self.spare_wood();
        let Some(building) = self.town.get_mut(id) else { return true };
        if building.improving {
            return self.improve_on(id, by, effort);
        }
        let (kind, name) = (building.kind, building.title());
        if !building.done() {
            building.work_left = (building.work_left - effort).max(0);
            if !building.done() {
                return false;
            }
            if kind == BuildingKind::Ballista {
                // Its builders wind it up before they go.
                building.growth = FULL;
            }
            building.paid = None;
            let again = std::mem::take(&mut building.moved);
            if !again {
                self.record.built += 1;
            }
            self.events.push(Event::BuildingDone { id, kind, name });
            self.meet_neighbours(id);
            return true;
        }
        if building.hp >= FULL {
            return true;
        }
        if building.mending == 0 {
            if !building.is_tied_up() {
                if wood == 0 {
                    return true;
                }
                self.stores.take(Good::Wood, 1);
            }
            building.mending = REPAIR_TICKS * 1_000;
        }
        let work = effort.min(building.mending);
        building.mending -= work;
        building.hp = (building.hp + work * REPAIR_STEP / REPAIR_TICKS).min(FULL);
        if building.hp == FULL {
            building.mending = 0;
            self.events.push(Event::BuildingRepaired { id, kind, name });
        }
        building.hp == FULL
    }

    /// Before the people move: counts down and clears what they set anew.
    pub(crate) fn phase_buildings(&mut self) {
        for building in &mut self.town.buildings {
            if building.at_post > 0 {
                building.active = lingers(building.kind);
            } else {
                building.active = building.active.saturating_sub(1);
            }
            building.at_post = 0;
            building.rope_wait = building.rope_wait.saturating_sub(1);
        }
    }
}
