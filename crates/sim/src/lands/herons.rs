//! The Herons walk beside us on stilts as high as masts and reach for whatever is
//! dry. No spear and no pitch gets at them up there. But a stomp makes a wave, and
//! they do not follow anybody into a deep.

use crate::Sim;
use crate::api::{BuildingKind, Doing, Event, FoeAct, FoeKind, Good, Loss, Pace, Person, Place};
use crate::foes::{Aim, Foe};
use crate::people::{Act, Resident};
use crate::town::Building;
use crate::tuning::*;

impl Sim {
    /// Where the next one of them turns in: beside something that stands high, as long as
    /// there is anything.
    pub(crate) fn heron_post(&self, turn: i32) -> i32 {
        let highest = self.reach_level();
        let there = self.town.buildings.iter().filter(|building| building.level == highest);
        let places: Vec<i32> = there.map(Building::center).collect();
        places.get(turn.unsigned_abs() as usize % places.len().max(1)).copied().unwrap_or_default() + HERON_ARM
    }

    /// They stand in the water: on our other side, if there is hardly any on this one once
    /// they come in so many ticks.
    pub(crate) fn wet_side(&self, ahead: bool, ticks: u32) -> bool {
        let there = self.beast.x + PACE_SPEED[Pace::Steady.index()] * ticks.cast_signed();
        let wet = |ahead: bool| self.wet_at(there + if ahead { HERONS_STAND } else { -FOE_BEHIND });
        if wet(ahead) || !wet(!ahead) { ahead } else { !ahead }
    }

    /// As far out as this, but not on the shore.
    pub(crate) fn in_the_water(&self, x: i32) -> i32 {
        let leg = self.route.leg;
        if self.wet_at(x) || !leg.biome.spec().water { x } else { x.clamp(leg.start, self.route.land_ends() - 1_000) }
    }

    /// There is some way for them to walk beside us before the next deep or the shore.
    pub(crate) fn room_to_wade(&self) -> bool {
        let leg = self.route.leg;
        let shore = self.route.land_ends();
        let ends = self.deep_ahead().map_or(shore, |deep| shore.min(deep.x - deep.half()));
        !leg.biome.spec().water || !self.in_deep() && ends - self.beast.x >= HERONS_NEED
    }

    /// The hook goes as high as we have built.
    fn reach_level(&self) -> u8 {
        self.town.buildings.iter().map(|building| building.level).max().unwrap_or(0)
    }

    pub(crate) fn heron(&mut self, foe: &mut Foe) {
        match foe.act {
            FoeAct::Reach => {
                foe.x += self.beast.speed;
                if foe.age == HERON_HOOKS {
                    self.hook(foe);
                }
                if foe.age >= HERON_REACHES {
                    foe.begin(FoeAct::Haul);
                }
            }
            FoeAct::Haul => {
                foe.x += self.beast.speed;
                if foe.age >= HERON_HAULS {
                    foe.deeds += 1;
                    foe.wait = self.rng.range(HERON_WAIT);
                    foe.set(FoeAct::Walk);
                    // With somebody in the basket it is time to go home.
                    let full = foe.kind == FoeKind::Heron && self.lands.sea.baskets.iter().any(|(id, _)| *id == foe.id);
                    if full || foe.deeds >= HERON_PULLS {
                        foe.aim = Aim::Flee;
                    }
                }
            }
            FoeAct::Hurt if foe.age < HERON_HAULS => {}
            _ => {
                foe.set(FoeAct::Walk);
                if foe.step_to(self.beast.x + foe.post, foe.kind.spec().pace) && foe.wait == 0 {
                    foe.dir = -1;
                    foe.begin(FoeAct::Reach);
                }
            }
        }
    }

    /// The hook comes down among us, on somebody who stands there or else on the stores.
    fn hook(&mut self, foe: &mut Foe) {
        let x = foe.x - self.beast.x - HERON_ARM;
        let level = self.reach_level();
        let near = |person: &Resident| {
            let there = person.stands_outside() || person.place == Place::Inside;
            there && person.level == level && person.gone.is_none() && (person.x - x).abs() < HERON_GRABS
        };
        // Whoever holds on to something is no catch, and whoever stands outside the best one.
        let all = self.people.iter().enumerate().filter(|(_, person)| near(person));
        let victim = all.max_by_key(|(index, person)| (person.stands_outside(), *index)).map(|(index, _)| index);
        if let Some(index) = victim.filter(|_| !self.beast.bracing)
            && self.rng.chance(if self.people[index].stands_outside() { HERON_CATCHES } else { HERON_CATCHES_INSIDE })
        {
            let mut person = self.people.remove(index);
            // Somebody else takes over, and nobody knows for how long.
            (person.carry, person.job, person.home) = (None, None, None);
            self.events.push(Event::Hooked { resident: person.id, name: person.name(), x: person.x });
            self.lands.sea.baskets.push((foe.id, person));
            return;
        }
        let up_there = |building: &Building| building.level == level && building.storage() > 0;
        let high = self.town.buildings.iter().any(up_there);
        if self.stores.used() == 0 || !high && self.rng.chance(500) {
            self.tear_at_roof(x, level);
            return;
        }
        let most = Good::ALL.iter().copied().max_by_key(|good| self.stores.get(*good));
        let Some(good) = foe.carry.map(|(good, _)| good).or(most) else { return };
        let had = foe.carry.map_or(0, |(_, amount)| amount);
        let amount = self.stores.take(good, if high { HERON_LOOT } else { HERON_LOOT / 2 });
        if had + amount > 0 {
            foe.carry = Some((good, had + amount));
        }
    }

    /// Nothing to be had: the hook takes a piece of the roof along.
    fn tear_at_roof(&mut self, x: i32, level: u8) {
        let roofs = self.town.buildings.iter_mut().filter(|building| {
            building.level == level && !matches!(building.kind, BuildingKind::Deck | BuildingKind::Hearth)
        });
        let Some(building) = roofs.min_by_key(|building| ((building.center() - x).abs(), building.id)) else { return };
        let hp = (building.hp - HERON_TEARS * 1_000).max(building.hp.min(WAVE_LEAVES * 1_000));
        if hp < building.hp {
            building.hp = hp;
            let (id, kind, name) = (building.id, building.kind, building.title());
            self.events.push(Event::BuildingDamaged { id, kind, name, hp: hp / 1_000 });
        }
    }

    /// We go where no stilts are long enough, or `ashore`, where nobody needs any.
    pub(super) fn herons_stay(&mut self, ashore: bool) {
        let mut stay = Vec::new();
        for foe in self.war.foes.iter_mut().filter(|foe| foe.kind.spec().stilts && foe.hp > 0) {
            if foe.aim != Aim::Flee || self.lands.sea.baskets.iter().any(|(id, _)| *id == foe.id) {
                stay.push(*foe);
            }
            foe.aim = Aim::Flee;
        }
        if stay.is_empty() {
            return;
        }
        self.events.push(Event::HeronsStay { count: stay.len() as u32, ashore });
        // Where they lose their footing nobody holds on to a basket.
        for foe in stay {
            self.spill_basket(&foe, false);
        }
    }

    /// One of them has fallen or let go, and everybody in its basket swims.
    pub(crate) fn spill_basket(&mut self, foe: &Foe, falls: bool) {
        let all = std::mem::take(&mut self.lands.sea.baskets);
        let (there, others): (Vec<_>, Vec<_>) = all.into_iter().partition(|(id, _)| *id == foe.id);
        self.lands.sea.baskets = others;
        let x = foe.world(self.beast.x);
        let mut names = Vec::new();
        for (_, person) in there {
            names.push(person.name());
            self.falls_out(person, x);
        }
        let old = foe.kind.spec().role == Role::Leader;
        let found = if falls && old && self.rng.chance(BASKET_FINDS) { self.find_lost(x) } else { None };
        if !names.is_empty() || found.is_some() {
            self.events.push(Event::BasketSpills { names, found, x: x - self.beast.x });
        }
    }

    /// From the height of the masts into the water.
    fn falls_out(&mut self, mut person: Resident, x: i32) {
        // On the shore it is set down, for it is high up there.
        if !self.wet_at(x) {
            (person.place, person.x, person.h, person.level, person.act) = (Place::Ground, x, 0, 0, Act::Home);
            self.people.push(person);
            return;
        }
        (person.place, person.x, person.h, person.level) = (Place::Air, x, HERON_HEIGHT, 0);
        (person.act, person.doing) = (Act::Fall { vx: self.beast.speed, vy: 0 }, Doing::Fall);
        person.fallen = Some(Loss::Drowned);
        self.people.push(person);
    }

    /// Somebody of whom nobody knows what became of them has been sitting there all along.
    fn find_lost(&mut self, x: i32) -> Option<String> {
        let lost =
            |loss: Loss| matches!(loss, Loss::Shaken | Loss::LeftBehind | Loss::GaveUp | Loss::Drowned | Loss::Taken);
        let known = |id: u32| crate::names::person(self.names.nth(id));
        // Whoever is still to be seen walking away down there does not sit up here.
        let away = |id: u32| self.guests.iter().all(|guest| guest.id != id);
        let entry = self.record.book.iter().rev().find(|entry| {
            entry.fate.is_some_and(lost) && !entry.sold && entry.name == known(entry.id) && away(entry.id)
        })?;
        let person = Resident::new(entry.id, self.names.nth(entry.id), entry.look, x);
        let (id, number, name) = (person.id, person.name, person.name());
        self.enroll(person);
        self.record.people_lost = self.record.people_lost.saturating_sub(1);
        self.town.owed.retain(|owed| *owed != number);
        let index = self.people.iter().position(|person| person.id == id)?;
        let person = self.people.remove(index);
        self.falls_out(person, x);
        Some(name)
    }

    pub(crate) fn in_baskets(&self) -> Vec<Person> {
        let all = self.lands.sea.baskets.iter();
        all.map(|(_, person)| Person { id: person.id, name: person.name() }).collect()
    }

    /// At the end of the journey everybody stands on dry land, whether they have been swimming
    /// or in a basket until now.
    pub(crate) fn come_ashore(&mut self) {
        let baskets = std::mem::take(&mut self.lands.sea.baskets);
        for (_, mut person) in baskets {
            (person.place, person.x, person.act) = (Place::Ground, self.beast.x, Act::Home);
            self.people.push(person);
        }
        for person in self.people.iter_mut().filter(|person| person.swims > 0) {
            (person.swims, person.fallen) = (0, None);
        }
    }

    /// Nobody is here any more, and nobody sits in a basket who could still come back.
    pub(crate) fn nobody_left(&self) -> bool {
        self.people.is_empty() && self.lands.sea.baskets.is_empty()
    }

    /// Whoever sat in the basket of one that has got away.
    pub(crate) fn carried_off(&mut self) {
        let all = std::mem::take(&mut self.lands.sea.baskets);
        let (kept, gone): (Vec<_>, Vec<_>) = all.into_iter().partition(|(id, _)| self.war.foe(*id).is_some());
        self.lands.sea.baskets = kept;
        for (_, mut person) in gone {
            (person.place, person.x, person.gone) = (Place::Ground, self.beast.x + FOE_GONE, Some(Loss::Taken));
            self.people.push(person);
        }
    }
}
