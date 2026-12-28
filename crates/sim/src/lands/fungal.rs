//! The Sporewood. It grows on our own roofs: cut in time a cap is a meal, forgotten it
//! bursts and makes us happy, and at its edge the wood wants to keep all who are.
//! Nobody is hurt here. Those who come to fetch us are in `hosts.rs`.

use crate::Sim;
use crate::api::{
    BloomInfo, BloomSource, BuildingKind, CapInfo, CapStage, CapsHud, Catch, Doing, EdgeHud, Event, FoeKind, Gauge,
    Good, LandCause, LandHud, LandReason, Loss, Pace, Person, Place, Reject, SiteKind,
};
use crate::climate::Climate;
use crate::people::{Act, Resident};
use crate::route::Site;
use crate::town::Building;
use crate::tuning::*;
use serde::{Deserialize, Serialize};
use std::cmp::Reverse;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Fungal {
    /// Caps cut on this leg: below every third one there are herbs.
    cut: u32,
    /// Somebody of ours has stayed in the wood.
    pub kept: bool,
    /// Ticks for which its edge has called those in bloom, 0 before that.
    pub called: u32,
    /// So many have been fetched back from the rope with herbs.
    #[serde(skip_serializing_if = "crate::foes::is_zero")]
    fetched: u32,
    /// Ticks the beast still dreams and walks as it likes.
    pub dream: u32,
    /// There was a place too many at the table, and the card said Ida. Whoever climbs up
    /// next is called that.
    pub ida: bool,
}

/// Somebody who wants for nothing.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Bloom {
    pub source: BloomSource,
    /// Ticks until it falls off. `None` in the wood.
    pub falls: Option<u32>,
    /// Who has an arm around them at the edge, and whether they have torn away.
    pub held: Option<u32>,
    pub torn: bool,
}

impl Resident {
    pub fn blooms(&self) -> bool {
        self.bloom.is_some()
    }

    /// Has no task, and could take one there: whoever is in bloom sees nobody who needs anything.
    pub(crate) fn fits(&self, post: BuildingKind) -> bool {
        self.job.is_none() && !(post == BuildingKind::Lodge && self.blooms())
    }

    /// They smile now, and somebody with a clear head takes over from a keeper.
    fn begin_to_bloom(&mut self, source: BloomSource, post: Option<BuildingKind>) {
        self.bloom = Some(Bloom { source, falls: None, held: None, torn: false });
        self.happy = self.happy.max(40);
        self.job = self.job.filter(|_| post != Some(BuildingKind::Lodge));
    }

    /// Can hold somebody at the edge of the wood.
    pub(crate) fn can_hold(&self) -> bool {
        self.on_back() && !self.blooms() && !self.lies() && self.severity() < LIES_FROM && self.gone.is_none()
    }

    fn holds_still_for(&self, who: u32) -> bool {
        self.bloom.is_some_and(|bloom| bloom.held == Some(who))
    }
}

impl Building {
    /// Something can grow on it.
    pub(crate) fn roofed(&self) -> bool {
        use BuildingKind::*;
        matches!(self.kind, Tent | House | Store | Kitchen | Lodge | Drum | Lookout | Guardhouse | Nest) && self.stood()
    }

    pub(crate) fn cap_stage(&self) -> CapStage {
        match self.cap {
            0 => CapStage::None,
            age if age < CAP_RIPE => CapStage::Sprout,
            age if age < CAP_RED => CapStage::Ripe,
            _ => CapStage::Red,
        }
    }

    /// See `BuildingSlot::Cap`.
    pub(crate) fn cap_shown(&self) -> i32 {
        let (from, to) = match self.cap_stage() {
            CapStage::None => return 0,
            CapStage::Sprout => (0, CAP_RIPE),
            CapStage::Ripe => (CAP_RIPE, CAP_RED),
            CapStage::Red => (CAP_RED, CAP_BURSTS),
        };
        let part = ((self.cap - from) * 1_000 / (to - from)).min(999);
        self.cap_stage() as i32 * 1_000 + part.cast_signed()
    }

    /// Somebody sleeps here, so one may want what comes of it.
    fn has_beds(&self) -> bool {
        matches!(self.kind, BuildingKind::Tent | BuildingKind::House)
    }
}

impl Sim {
    pub(crate) fn in_wood(&self) -> bool {
        self.route.leg.biome.spec().gauge == Some(Gauge::Bloom) && self.to_edge() > 0
    }

    /// Units until we are out of it.
    fn to_edge(&self) -> i32 {
        self.route.land_ends() - self.beast.x
    }

    /// The edge calls somebody, or will before so many ticks have passed.
    pub(super) fn edge_calls_within(&self, ticks: u32) -> bool {
        let way = PACE_SPEED[Pace::Steady.index()] * ticks.cast_signed();
        self.in_wood() && self.to_edge() <= EDGE_CALLS + way && self.blooming().next().is_some()
    }

    /// So close to its edge that nothing else begins any more.
    pub(crate) fn nears_edge(&self) -> bool {
        self.in_wood() && self.to_edge() <= EDGE_NEAR
    }

    /// The Hosts have some time with us before the wood calls.
    pub(crate) fn room_to_visit(&self) -> bool {
        !self.in_wood() || self.to_edge() >= HOSTS_NEED
    }

    /// The same for a place in the world ahead.
    pub(crate) fn is_by_the_edge(&self, x: i32) -> bool {
        let Some((leg, number)) = self.route.leg_at(x) else { return false };
        leg.biome.spec().gauge == Some(Gauge::Bloom) && leg.land_ends(number) - x <= EDGE_NEAR
    }

    /// The beast has eaten of the red caps: its eyes are wide open, and it hears nobody.
    pub(crate) fn dreams(&self) -> bool {
        self.lands.fungal.dream > 0
    }

    /// The edge calls right now.
    pub(crate) fn wood_calls(&self) -> bool {
        self.lands.fungal.called > 0
    }

    pub(crate) fn blooming(&self) -> impl Iterator<Item = &Resident> {
        self.people.iter().filter(|person| person.blooms() && person.gone.is_none())
    }

    fn holders(&self) -> usize {
        self.people.iter().filter(|person| person.can_hold()).count()
    }

    pub(super) fn enter_fungal(&mut self) {
        let Fungal { dream, ida, .. } = self.lands.fungal;
        self.lands.fungal = Fungal { dream, ida, ..Fungal::default() };
        // Whoever wants it again in the next wood says so again.
        for house in &mut self.town.buildings {
            house.grows = false;
        }
    }

    pub(super) fn phase_fungal(&mut self) {
        self.grow_caps();
        self.wither();
        self.mind_edge();
        self.raise_the_dead();
        self.lands.fungal.dream = self.lands.fungal.dream.saturating_sub(1);
    }

    /// Below the hats it is dim, whatever the time.
    pub(crate) fn under_hats(&self, climate: Climate) -> Climate {
        if self.in_wood() { climate.with(HATS, 1_000) } else { climate }
    }

    // ------------------------------------------------------------ the caps

    fn grow_caps(&mut self) {
        let quiet = self.beast.x < self.route.leg.start + LAND_PEACE || self.to_edge() <= EDGE_CALLS;
        let sprouts = self.in_wood() && !quiet && self.tick.is_multiple_of(crate::TICKS_PER_SECOND);
        if !sprouts && self.town.buildings.iter().all(|house| house.cap == 0) {
            return;
        }
        if self.cold() >= CAP_FREEZES {
            self.kill_caps(true);
            return;
        }
        let chance = CAP_SPROUTS[usize::from(self.beast.speed == 0)];
        for index in 0..self.town.buildings.len() {
            let house = &self.town.buildings[index];
            let cap = match house.cap {
                _ if !house.roofed() => 0,
                0 => u32::from(sprouts && self.rng.chance(chance)),
                age => age + 1,
            };
            self.town.buildings[index].cap = cap;
            if cap >= CAP_BURSTS {
                self.burst_cap(index);
            }
        }
        if self.tick.is_multiple_of(5) {
            self.send_trimmers();
        }
    }

    /// The smoke of a burning road gets them, and so does the Frost.
    pub(crate) fn kill_caps(&mut self, frost: bool) {
        let mut count = 0;
        for house in self.town.buildings.iter_mut().filter(|house| house.cap > 0) {
            house.cap = 0;
            count += 1;
        }
        if count > 0 {
            self.events.push(Event::CapsDie { count, frost });
        }
    }

    fn burst_cap(&mut self, index: usize) {
        let house = &mut self.town.buildings[index];
        house.cap = 0;
        let (id, kind, name, x, level, wanted) =
            (house.id, house.kind, house.title(), house.center(), house.level, house.grows);
        let names = self.cloud(x, level, (CAP_REACH, CAP_BLOOMS), BloomSource::Cap, |person| {
            wanted && person.home == Some(id) || person.inside() == Some(id)
        });
        self.events.push(Event::CapBursts { building: id, kind, name, x, names });
    }

    /// Spores in the air: whoever is close may be in bloom, and whoever is `inside`
    /// has a deep breath of it.
    pub(super) fn cloud(
        &mut self,
        x: i32,
        level: u8,
        (reach, chance): (i32, i32),
        source: BloomSource,
        inside: impl Fn(&Resident) -> bool,
    ) -> Vec<String> {
        let near = |person: &Resident| {
            person.stands_outside() && person.level == level && (person.x - x).abs() <= reach || inside(person)
        };
        let there: Vec<(u32, bool)> = self
            .people
            .iter()
            .filter(|person| person.on_back() && near(person))
            .map(|person| (person.id, inside(person)))
            .collect();
        let hit: Vec<u32> =
            there.into_iter().filter(|(_, sure)| *sure || self.rng.chance(chance)).map(|(id, _)| id).collect();
        hit.into_iter().filter_map(|id| self.make_bloom(id, source)).collect()
    }

    /// Who is on the way to cut the cap on this roof.
    pub(crate) fn trimmer(&self, house: u32) -> Option<&Resident> {
        self.people.iter().find(|person| matches!(person.act, Act::Trim { at, .. } if at == house))
    }

    /// Whoever of those who `may` is next to this building.
    fn next_to(&self, house: u32, may: impl Fn(&Resident) -> bool) -> Option<usize> {
        let house = self.town.get(house)?;
        let far = |person: &Resident| {
            (person.x - house.center()).abs() + i32::from(person.level.abs_diff(house.level)) * 60_000
        };
        let free = self.people.iter().enumerate().filter(|(_, person)| may(person));
        free.min_by_key(|(_, person)| (far(person), person.id)).map(|(index, _)| index)
    }

    /// Free hands see to it by themselves, the reddest first. Whoever is in bloom would
    /// not hurt a cap.
    fn send_trimmers(&mut self) {
        let fights = self.war.aboard().any(|foe| foe.hostile() && foe.kind != FoeKind::Host);
        if fights || self.beast.bracing || self.wood_calls() {
            return;
        }
        let ripe = |house: &&Building| house.cap >= CAP_RIPE && !house.grows && self.trimmer(house.id).is_none();
        let mut caps: Vec<(Reverse<u32>, u32)> =
            self.town.buildings.iter().filter(ripe).map(|house| (Reverse(house.cap), house.id)).collect();
        caps.sort_unstable();
        for (_, id) in caps {
            let free = |person: &Resident| person.available() && !person.blooms() && person.job.is_none();
            let Some(index) = self.next_to(id, free) else { return };
            self.people[index].act = Act::Trim { at: id, left: TRIM_TICKS };
        }
    }

    /// Now, and whoever it is: also somebody at work or in bed.
    pub(crate) fn trim_cap(&mut self, id: u32) -> Result<(), Reject> {
        let house = self.town.get(id).ok_or(Reject::UnknownId)?;
        if house.cap == 0 || self.trimmer(id).is_some() {
            return Err(Reject::NothingGrows);
        }
        let drops = |act: &Act| {
            act.leisure() || matches!(act, Act::Work { .. } | Act::Build { .. } | Act::Sleep { .. } | Act::Watch { .. })
        };
        let may = |person: &Resident| person.can_hold() && person.carry.is_none() && drops(&person.act);
        let index = self.next_to(id, may).ok_or(Reject::NoHands)?;
        self.people[index].act = Act::Trim { at: id, left: TRIM_TICKS };
        Ok(())
    }

    /// Whoever wants it need not wait for the wind to bring it: the first cap is sown at once.
    pub(crate) fn let_grow(&mut self, id: u32, on: bool) -> Result<(), Reject> {
        let grows = self.in_wood() && self.to_edge() > EDGE_CALLS;
        let house = self.town.get_mut(id).ok_or(Reject::UnknownId)?;
        if !house.has_beds() || house.grows == on {
            return Err(Reject::NoEffect);
        }
        house.grows = on;
        if on {
            house.cap = house.cap.max(u32::from(grows));
            let cuts = |person: &&mut Resident| matches!(person.act, Act::Trim { at, .. } if at == id);
            for person in self.people.iter_mut().filter(cuts) {
                person.act = Act::Stand { left: 5 };
            }
        }
        Ok(())
    }

    pub(crate) fn trim(&mut self, person: &mut Resident, at: u32, left: i32) {
        let house = self.town.get(at).filter(|house| house.cap > 0);
        let Some((x, level, stage)) = house.map(|house| (house.center(), house.level, house.cap_stage())) else {
            person.act = Act::Stand { left: 0 };
            return;
        };
        let pace = if stage == CapStage::Red { RUN } else { WALK };
        if !self.go(person, x, level, pace) {
            return;
        }
        person.doing = Doing::Build;
        if left > 0 {
            person.act = Act::Trim { at, left: left - 1 };
            return;
        }
        if let Some(house) = self.town.get_mut(at) {
            house.cap = 0;
        }
        person.act = Act::Stand { left: 0 };
        if stage == CapStage::Sprout {
            return;
        }
        person.carry = Some((Good::Food, CAP_FOOD));
        self.lands.fungal.cut += 1;
        if self.lands.fungal.cut.is_multiple_of(HERBS_EVERY) {
            let amount = self.stores.add(Good::Herbs, CAP_HERBS, self.town.capacity());
            if amount > 0 {
                self.events.push(Event::Delivered { good: Good::Herbs, amount, x });
            }
        }
    }

    // ----------------------------------------------------------- the bloom

    /// From now on nothing hurts and nothing is missing. `None` if that cannot happen to
    /// them, or has already.
    pub(crate) fn make_bloom(&mut self, id: u32, source: BloomSource) -> Option<String> {
        // Whoever sits at a table down there blooms as well, and comes back up like that.
        let there = |person: &Resident| person.on_back() || matches!(person.act, Act::Errand { .. });
        let may = |person: &Resident| person.id == id && there(person) && !person.blooms() && person.gone.is_none();
        let at = self.people.iter().position(may)?;
        let post = self.post_of(&self.people[at]);
        let person = &mut self.people[at];
        person.begin_to_bloom(source, post);
        // They get up from their beds, and forget what they were about to do.
        let busy = matches!(person.act, Act::Work { .. } | Act::Build { .. } | Act::Haul { .. } | Act::Errand { .. });
        if !busy && !person.act.leisure() && person.place != Place::Ladder {
            person.act = Act::Stand { left: 0 };
        }
        Some(person.name())
    }

    /// Whoever has taken something from the wood climbs up again, and perhaps they smile.
    pub(crate) fn breathes_spores(&mut self, person: &mut Resident) {
        if !self.in_wood() || person.blooms() || !self.rng.chance(SPORES) {
            return;
        }
        let source = BloomSource::Road;
        person.begin_to_bloom(source, self.post_of(person));
        self.events.push(Event::Blooms { resident: person.id, name: person.name(), source, x: person.x });
    }

    /// Chance to come back in bloom from this site, permille.
    pub(crate) fn spores_at(&self, site: &Site) -> i32 {
        let wood = self.route.land_at(site.x).is_some_and(|land| land.spec().gauge == Some(Gauge::Bloom));
        if wood && site.kind != SiteKind::Travellers { SPORES } else { 0 }
    }

    /// More are in bloom than the healthy could hold.
    pub(crate) fn too_many_bloom(&self) -> bool {
        self.in_wood() && self.blooming().count() > self.holders()
    }

    /// Herbs that are not for the beast: they are for those whom nobody could hold at the edge.
    pub(crate) fn herbs_for_bloom(&self) -> i32 {
        if !self.in_wood() {
            return 0;
        }
        self.blooming().count().saturating_sub(self.holders()) as i32 * BLOOM_HERBS
    }

    /// Whom a keeper brings back: as many as nobody could hold at the edge.
    pub(crate) fn one_too_many(&self) -> Option<u32> {
        let herbs = self.stores.get(Good::Herbs) >= BLOOM_HERBS;
        let one = self.blooming().find(|person| person.on_back());
        one.filter(|_| herbs && self.too_many_bloom()).map(|person| person.id)
    }

    /// Two herbs, and they know us again. False for somebody who is not in bloom.
    pub(crate) fn wake_from_bloom(&mut self, id: u32) -> bool {
        let Some(person) = self.people.iter_mut().find(|person| person.id == id && person.blooms()) else {
            return false;
        };
        if self.stores.get(Good::Herbs) >= BLOOM_HERBS {
            self.stores.take(Good::Herbs, BLOOM_HERBS);
            person.bloom = None;
            self.events.push(Event::CalledBack { resident: id, name: person.name(), herbs: BLOOM_HERBS });
        }
        true
    }

    /// Stands there with a smile and listens to the wood instead of doing anything.
    pub(crate) fn listens_to_wood(&self, person: &Resident) -> bool {
        person.blooms() && self.in_wood() && (self.tick + person.id * 37) % LISTENS_EVERY < LISTENS_FOR
    }

    /// Beyond the border it falls off one after the other, and the bill comes.
    fn wither(&mut self) {
        if self.in_wood() {
            return;
        }
        for index in 0..self.people.len() {
            let Some(bloom) = self.people[index].bloom else { continue };
            // Out here nothing calls anybody away any more, also if they are halfway down.
            self.people[index].act = match self.people[index].act {
                Act::Leave => Act::Stand { left: 0 },
                Act::LeaveByRope { lift } => Act::Ascend { lift },
                act => act,
            };
            let left = match bloom.falls {
                Some(left) => left,
                None => self.rng.range(BLOOM_FALLS).cast_unsigned(),
            };
            let person = &mut self.people[index];
            if left > 0 {
                person.bloom = Some(Bloom { falls: Some(left - 1), held: None, torn: false, ..bloom });
                continue;
            }
            person.bloom = None;
            person.fed = person.fed.min(BLOOM_LEAVES_FED);
            person.rest = person.rest.min(BLOOM_LEAVES_REST);
            person.spirit = (person.spirit - BLOOM_TAKES_SPIRIT).max(0);
            person.happy = 0;
            let (resident, name) = (person.id, person.name());
            self.events.push(Event::BloomFalls { resident, name });
        }
    }

    // ------------------------------------------------------------ the edge

    fn mind_edge(&mut self) {
        if !self.in_wood() || self.to_edge() > EDGE_CALLS || self.blooming().next().is_none() {
            self.lands.fungal.called = 0;
            return;
        }
        if self.lands.fungal.called == 0 {
            let count = self.blooming().count() as u32;
            self.events.push(Event::WoodCalls { count, hold: self.holders() as u32 });
            self.hosts_go_home();
        }
        self.lands.fungal.called += 1;
        self.take_hold();
        let late = self.lands.fungal.called.saturating_sub(EDGE_HOLDS);
        if late > 0 && late.is_multiple_of(EDGE_TEARS) {
            self.tear_away();
        }
    }

    /// Everybody healthy takes one of them in their arms, first of all their friends.
    pub(crate) fn take_hold(&mut self) {
        let holds = self.beast.bracing && self.wood_calls();
        for index in 0..self.people.len() {
            let person = self.people[index];
            let Some(bloom) = person.bloom else { continue };
            let still = |id: &u32| holds && person.on_back() && self.person(*id).is_some_and(Resident::can_hold);
            let held = bloom.held.filter(still).or_else(|| {
                let free = |other: &&Resident| {
                    other.can_hold() && !self.people.iter().any(|blooms| blooms.holds_still_for(other.id))
                };
                let far = |other: &&Resident| {
                    let level = i32::from(other.level.abs_diff(person.level)) * 60_000;
                    (other.friend != Some(person.id), (other.x - person.x).abs() + level, other.id)
                };
                let may = holds && !bloom.torn && person.on_back();
                self.people.iter().filter(|_| may).filter(free).min_by_key(far).map(|other| other.id)
            });
            self.people[index].bloom = Some(Bloom { held, ..bloom });
        }
    }

    fn tear_away(&mut self) {
        let held = |person: &&mut Resident| person.bloom.is_some_and(|bloom| bloom.held.is_some());
        let Some(person) = self.people.iter_mut().find(held) else { return };
        if let Some(bloom) = &mut person.bloom {
            (bloom.held, bloom.torn) = (None, true);
        }
        let (resident, name) = (person.id, person.name());
        self.events.push(Event::TornAway { resident, name });
    }

    /// What somebody does while the wood calls. False if they go on as usual.
    pub(crate) fn hears_the_wood(&mut self, person: &mut Resident) -> bool {
        if !self.wood_calls() || !person.on_back() {
            return false;
        }
        if let Some(bloom) = person.bloom {
            // At first they only listen, and whoever sees a friend come running waits.
            let listens = self.lands.fungal.called <= EDGE_LISTENS || bloom.held.is_some();
            if listens && person.stands_outside() {
                person.act = Act::Stand { left: 5 };
                let spot = if bloom.held.is_some() { self.pair_spot(person) } else { person.x };
                if (spot - person.x).abs() < PAIR_TAKES / 6 || self.go(person, spot, person.level, WALK) {
                    person.doing = Doing::Listen;
                }
            } else {
                person.act = Act::Leave;
                self.leave(person);
                // Without a rope they can only stand there and listen.
                if matches!(person.act, Act::Stand { .. }) {
                    person.doing = Doing::Listen;
                }
            }
            return true;
        }
        let Some(whom) = self.people.iter().find(|other| other.holds_still_for(person.id)).copied() else {
            return false;
        };
        person.act = Act::Stand { left: 5 };
        self.go(person, self.at_side(whom.x, person.x, whom.level, HOLD_SIDE), whom.level, GUARD_RUN);
        if person.level == whom.level && (person.x - whom.x).abs() <= HOLD_REACH {
            person.doing = Doing::Hold;
            person.face(whom.x);
        }
        true
    }

    /// Where somebody stands who is held: side by side with the others, so that one can tell
    /// who holds whom.
    fn pair_spot(&self, person: &Resident) -> i32 {
        let held = |other: &&Resident| other.bloom.is_some_and(|bloom| bloom.held.is_some());
        let beside = |other: &&Resident| held(other) && other.on_back() && other.level == person.level;
        let all: Vec<&Resident> = self.people.iter().filter(beside).collect();
        if person.level > 0 || all.len() < 2 {
            return person.x;
        }
        let count = all.len() as i32;
        let before = all.iter().filter(|other| (other.x, other.id) < (person.x, person.id)).count() as i32;
        let middle = all.iter().map(|other| other.x).sum::<i32>() / count;
        let apart = PAIR_TAKES.min(2 * BACK_END / count);
        let room = BACK_END - apart * (count - 1) / 2;
        middle.clamp(-room, room) + apart * (2 * before - count + 1) / 2
    }

    /// Whoever is on the rope already comes back for herbs, if we hold on: two for the first
    /// of them, and for each one after that one more. Nobody can afford to stand there.
    pub(crate) fn calls_back(&mut self, person: &mut Resident, lift: u32) -> bool {
        let may = person.blooms() && self.wood_calls() && self.beast.bracing;
        let herbs = BLOOM_HERBS + self.lands.fungal.fetched.cast_signed();
        if !may || self.stores.get(Good::Herbs) < herbs {
            return false;
        }
        self.stores.take(Good::Herbs, herbs);
        self.lands.fungal.fetched += 1;
        (person.bloom, person.act) = (None, Act::Ascend { lift });
        self.events.push(Event::CalledBack { resident: person.id, name: person.name(), herbs });
        true
    }

    /// Somebody in bloom has set foot on the ground and turns to us once more.
    pub(crate) fn stays_in_wood(&mut self) -> Loss {
        self.lands.fungal.kept = true;
        Loss::Stayed
    }

    // --------------------------------------------------------------- views

    /// Ticks at the pace the beast keeps, `None` while it stands.
    fn ticks_to_edge(&self) -> Option<u32> {
        let walks = self.beast.speed > 0 && self.wanted_pace() != Pace::Rest;
        walks.then(|| (self.to_edge().max(0) / self.stride_ahead().1).cast_unsigned())
    }

    fn edge_hud(&self) -> Option<EdgeHud> {
        let blooms = self.blooming().count() as u32;
        if !self.in_wood() || self.to_edge() > EDGE_NEAR || blooms == 0 {
            return None;
        }
        let out_in = self.ticks_to_edge();
        let before = (self.to_edge() - EDGE_CALLS).max(0) / self.stride_ahead().1;
        let calls_in = if self.wood_calls() { 0 } else { before.cast_unsigned() };
        let tears_in = calls_in + EDGE_HOLDS.saturating_sub(self.lands.fungal.called);
        let held =
            self.blooming().filter(|person| person.bloom.is_some_and(|bloom| bloom.held.is_some())).count() as u32;
        Some(EdgeHud {
            calls_in,
            out_in,
            tears_in: out_in.is_none_or(|out| out > tears_in).then_some(tears_in),
            held,
            loose: blooms - held,
        })
    }

    fn caps_hud(&self) -> CapsHud {
        let count =
            |test: &dyn Fn(&Building) -> bool| self.town.buildings.iter().filter(|house| test(house)).count() as u32;
        let alone = |house: &&Building| house.cap > 0 && !house.grows && self.trimmer(house.id).is_none();
        let next = self.town.buildings.iter().filter(alone).max_by_key(|house| (house.cap, Reverse(house.id)));
        CapsHud {
            roofs: count(&Building::roofed),
            growing: count(&|house| house.cap > 0),
            ripe: count(&|house| house.cap >= CAP_RIPE),
            red: count(&|house| house.cap >= CAP_RED),
            next: next.map(|house| house.id),
            bursts_in: next.map(|house| CAP_BURSTS - house.cap),
        }
    }

    pub(super) fn bloom_hud(&self) -> LandHud {
        let hosts = self.war.aboard().filter(|foe| foe.kind == FoeKind::Host).count();
        let dead = self.war.bodies.iter().filter(|body| body.ours() && body.lies_on_back()).count();
        let caps = self.caps_hud();
        let reasons = [
            (LandCause::Hosts, hosts),
            (LandCause::Ripe, caps.ripe as usize),
            (LandCause::Dead, if self.in_wood() { dead } else { 0 }),
            (LandCause::Resting, usize::from(self.in_wood() && self.beast.speed == 0)),
        ];
        let causes = reasons
            .into_iter()
            .filter(|(_, count)| *count > 0)
            .map(|(cause, count)| LandReason { cause, count: count as u32, change: 0 })
            .take(super::CAUSES_SHOWN)
            .collect();
        LandHud {
            value: self.blooming().count() as i32,
            limit: self.holders() as i32,
            awake: self.wood_calls(),
            causes,
            over: !self.in_wood(),
            caps: Some(caps),
            edge: self.edge_hud(),
            ..LandHud::quiet(Gauge::Bloom)
        }
    }

    /// Something of the wood is still with us beyond its border.
    pub(super) fn wood_lingers(&self) -> bool {
        self.blooming().next().is_some() || self.town.buildings.iter().any(|house| house.cap > 0)
    }

    /// Our roofs, and who has nothing better to do than to keep them clean.
    pub(crate) fn bloom_catch(&self) -> Catch {
        let roofs = self.town.buildings.iter().filter(|house| house.roofed()).count() as i32;
        let hands = self.people.iter().filter(|person| person.job.is_none() && !person.lies()).count() as i32;
        let suits = hands * ROOFS_PER_HAND >= roofs;
        Catch { amount: roofs, hands: hands.cast_unsigned(), suits, ..Catch::none(Gauge::Bloom) }
    }

    pub(crate) fn cap_info(&self, house: &Building) -> Option<CapInfo> {
        if !house.roofed() || !self.in_wood() && house.cap == 0 {
            return None;
        }
        let lives = |person: &&Resident| person.home == Some(house.id) && !person.blooms();
        let blooms = self.people.iter().filter(lives).filter(|_| house.grows);
        Some(CapInfo {
            stage: house.cap_stage(),
            ripe_in: CAP_RIPE.saturating_sub(house.cap),
            bursts_in: CAP_BURSTS - house.cap,
            food: CAP_FOOD,
            grows: house.has_beds().then_some(house.grows),
            hand: self.trimmer(house.id).map(|person| Person { id: person.id, name: person.name() }),
            blooms: blooms.map(|person| Person { id: person.id, name: person.name() }).collect(),
        })
    }

    pub(crate) fn bloom_info(&self, person: &Resident) -> Option<BloomInfo> {
        let bloom = person.bloom?;
        let held_by = bloom.held.and_then(|id| self.person(id)).map(Resident::name);
        Some(BloomInfo { source: bloom.source, falls_in: bloom.falls, held_by })
    }

    /// 2: a red cap, and nobody is on the way to it.
    pub(crate) fn caps_worry(&self) -> Option<(u8, u32)> {
        // Only one clock at a time, and nobody has a hand free now.
        if self.wood_calls() {
            return None;
        }
        let caps = self.caps_hud();
        let next = caps.next.filter(|_| caps.bursts_in.is_some_and(|ticks| ticks <= CAP_BURSTS - CAP_RED))?;
        Some((2, next))
    }

    /// 3 while somebody walks away, 2 while all are held or the edge is close.
    pub(crate) fn edge_worry(&self) -> u8 {
        let Some(edge) = self.edge_hud() else { return 0 };
        match edge.calls_in {
            0 if edge.loose > 0 => 3,
            _ => 2,
        }
    }
}
