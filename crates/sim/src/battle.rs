//! What both sides of a fight share: shots, hits and the slain.

use crate::Sim;
use crate::api::{Bond, Downfall, Event, FoeAct, FoeKind, Good, Grudge, Loss, Place, ShotKind, SkyPower};
use crate::beast::share;
use crate::foes::Aim;
use crate::people::Resident;
use crate::tuning::*;
use crate::war::{Chain, Mark, Shot};

/// How fast a shot flies, how fast it sinks and how long it is under way at least.
fn flight(kind: ShotKind) -> (i32, i32, i32) {
    match kind {
        ShotKind::Arrow => (14_000, 420, 8),
        ShotKind::Bolt => (24_000, 160, 6),
        ShotKind::Boulder => (12_000, 800, 14),
        ShotKind::Harpoon => (20_000, 160, 8),
        ShotKind::Torch => (4_000, 800, 8),
        ShotKind::Hook => (i32::MAX, 900, HOOK_FLIES.cast_signed()),
    }
}

impl Sim {
    /// Somebody of the town who is still alive.
    pub(crate) fn person(&self, id: u32) -> Option<&Resident> {
        self.people.iter().find(|person| person.id == id && person.gone.is_none())
    }

    // ----------------------------------------------------------- shots

    /// Where a mark is now, in the world, and how far it moves per tick.
    fn sighted(&self, mark: Mark) -> Option<(i32, i32, i32)> {
        let (world, speed) = (self.beast.x, self.beast.speed);
        match mark {
            Mark::Person(id) => self.person(id).map(|person| {
                let carried = if person.aboard() { speed } else { 0 };
                (person.world(world), person.height() + 8_000, carried)
            }),
            Mark::Foe(id) if id >= HOUND_IDS => self.hound(id - HOUND_IDS).map(|hound| (hound.x, 8_000, speed)),
            Mark::Foe(id) => self.war.foe(id).map(|foe| {
                let middle = foe.kind.spec().size / 2;
                (foe.world(world), foe.height() + middle, foe.pace)
            }),
            Mark::Building(id) => self.town.get(id).map(|building| {
                let floor = BACK_HEIGHT + i32::from(building.level) * DECK_HEIGHT;
                (building.center() + world, floor + 14_000, speed)
            }),
            Mark::Flank(x) => Some((x + world, BACK_HEIGHT - 26_000, speed)),
        }
    }

    /// Sends something flying from a spot in the world.
    pub(crate) fn loose(&mut self, kind: ShotKind, x: i32, h: i32, mark: Mark, from: u32) {
        let Some((goal, height, moves)) = self.sighted(mark) else { return };
        let (speed, sinks, least) = flight(kind);
        let ticks = ((goal - x).abs() / speed).clamp(least, 45);
        let aimed = |chance: i32| self.climate().of(SkyPower::Aim, chance);
        let hits = match (kind, mark) {
            (ShotKind::Arrow, Mark::Person(_)) => aimed(self.between_the_ribs(ARCHER_HITS)),
            (ShotKind::Arrow, Mark::Foe(id)) => aimed(self.bow_hits(id, from)),
            (ShotKind::Bolt, _) => aimed(BOLT_HITS),
            _ => 1_000,
        };
        let off = if self.rng.chance(hits) { 0 } else { self.rng.range((22_000, 60_000)) * (1 - 2 * (x & 1)) };
        self.war.shots.push(Shot {
            id: 0,
            kind,
            x,
            h,
            vx: (goal + moves * ticks + off - x) / ticks,
            vh: (height - h) / ticks + sinks * (ticks - 1) / 2,
            left: ticks.cast_unsigned(),
            mark,
            from,
        });
        let id = self.war.next_id();
        if let Some(shot) = self.war.shots.last_mut() {
            shot.id = id;
        }
    }

    /// Chance to aim well at a foe, permille: runners are hard to hit, and so is
    /// whoever is small or careful. `bowman` misses less with a scout beside the nest.
    fn bow_hits(&self, id: u32, bowman: u32) -> i32 {
        let hits = match self.war.foe(id) {
            Some(foe) if self.is_scout(foe) => BOW_HITS_QUICK,
            Some(foe) if foe.place == Place::Ground => foe.kind.spec().bow_hits,
            Some(_) => BOW_HITS,
            None => FoeKind::Hound.spec().bow_hits,
        };
        let nest = self.person(bowman).and_then(|person| person.job);
        let told = nest.is_some_and(|nest| self.town.is_helped(nest, Bond::Spotter));
        if told { 1_000 - share(1_000 - hits, SPOTTER_MISSES) } else { hits }
    }

    pub(crate) fn phase_shots(&mut self) {
        for index in 0..self.war.shots.len() {
            let shot = &mut self.war.shots[index];
            shot.x += shot.vx;
            shot.h += shot.vh;
            shot.vh -= flight(shot.kind).1;
            shot.left -= 1;
            if shot.left == 0 {
                let shot = *shot;
                self.land(&shot);
            }
        }
        self.war.shots.retain(|shot| shot.left > 0);
        self.strain_chains();
        // A chain without a cart holds nothing.
        let war = &mut self.war;
        war.chains.retain(|chain| war.foes.iter().any(|foe| foe.id == chain.cart && foe.hp > 0 && !foe.done()));
    }

    fn land(&mut self, shot: &Shot) {
        let place = self.sighted(shot.mark);
        let meets = |room: i32| place.is_some_and(|(x, h, _)| (x - shot.x).abs() < room && (h - shot.h).abs() < room);
        match (shot.kind, shot.mark) {
            (ShotKind::Arrow, Mark::Person(id)) => {
                let open = self.person(id).is_some_and(|person| person.place != Place::Inside);
                if open && meets(ARROW_ROOM) {
                    let harm = self.rng.range(ARROW_HURTS);
                    self.hurt(id, harm, Loss::Shot, None);
                }
            }
            (ShotKind::Arrow | ShotKind::Bolt, Mark::Foe(id)) => {
                let kind = self.war.foe(id).map_or(FoeKind::Hound, |foe| foe.kind);
                if meets(ARROW_ROOM + kind.spec().size / 2) {
                    let harm = if shot.kind == ShotKind::Bolt { BOLT_HARM } else { 1 };
                    self.strike(id, harm, None);
                }
            }
            (ShotKind::Torch, Mark::Building(id)) => self.kindle(id, TORCH_FIRE),
            (ShotKind::Boulder, Mark::Building(id)) => self.boulder_hits(id, shot.x - self.beast.x),
            (ShotKind::Harpoon, Mark::Flank(_)) => {
                let id = self.war.next_id();
                let (x, h) = (shot.x - self.beast.x, shot.h);
                self.war.chains.push(Chain { id, cart: shot.from, x, h, holds: CHAIN_HOLDS });
                self.wound_beast(FoeKind::Cart, HARPOON_HURTS, x, h);
                let chains = self.war.chains.len() as u32;
                self.events.push(Event::Harpooned { x, chains });
            }
            _ => {}
        }
    }

    fn boulder_hits(&mut self, id: u32, x: i32) {
        let Some(building) = self.town.get(id) else { return };
        let level = building.level;
        self.events.push(Event::BoulderHits { building: id, x });
        let crushed: Vec<u32> = self
            .people
            .iter()
            .filter(|person| person.stands_outside() && person.level == level && (person.x - x).abs() < BOULDER_ROOM)
            .map(|person| person.id)
            .collect();
        for person in crushed {
            let harm = self.rng.range(BOULDER_HURTS);
            self.hurt(person, harm, Loss::Crushed, None);
        }
        let harm = self.rng.range(BOULDER_HARM);
        self.batter(id, harm);
    }

    // ------------------------------------------------------------ hits

    /// The beast is hurt by a foe at this spot, seen from its centre.
    pub(crate) fn wound_beast(&mut self, foe: FoeKind, harm: i32, x: i32, h: i32) {
        self.events.push(Event::BeastStruck { foe, harm: harm / 1_000, x, h });
        self.beast.resent(BLOW_STINGS, Grudge::Wounds);
        self.pain(harm, Downfall::Foes);
    }

    /// Damage to a building in permille of its condition. The hearth holds.
    pub(crate) fn batter(&mut self, id: u32, damage: i32) {
        let braced = self.town.get(id).is_some_and(|building| self.town.on_braced_deck(building));
        let damage = if braced { share(damage, BRACED_HARM) } else { damage };
        let only_lift = self.town.is_only_lift(id);
        let Some(building) = self.town.get_mut(id) else { return };
        let floor = match building.kind {
            crate::api::BuildingKind::Hearth => HEARTH_HOLDS * 1_000,
            _ if only_lift => LIFT_STAYS * 1_000,
            _ => 0,
        };
        let hp = (building.hp - damage * 1_000).max(floor);
        let (kind, name) = (building.kind, building.title());
        if hp < 1_000 {
            self.throw_building(id);
            return;
        }
        building.hp = hp;
        self.events.push(Event::BuildingDamaged { id, kind, name, hp: hp / 1_000 });
    }

    /// Hits a foe. `by`: who of us, if it can strike back.
    pub(crate) fn strike(&mut self, id: u32, harm: i32, by: Option<u32>) {
        if id >= HOUND_IDS {
            self.crush_hound(id, true);
            return;
        }
        let Some(foe) = self.war.foe_mut(id) else { return };
        foe.hp -= harm;
        if by.is_some() && foe.aboard() {
            foe.rival = by;
            if matches!(foe.aim, Aim::Burn | Aim::Rob) {
                foe.aim = Aim::Kill;
            }
        }
        if harm >= HARM_STAGGERS && foe.kind.spec().staggers && foe.aim != Aim::Feast {
            foe.begin(FoeAct::Hurt);
        }
    }

    // ----------------------------------------------------------- slain

    /// Everyone without life left lies down among the dead.
    pub(crate) fn count_the_slain(&mut self) {
        for kind in FoeKind::ALL {
            let mut count = 0;
            let mut last = 0;
            for index in 0..self.war.foes.len() {
                let foe = self.war.foes[index];
                if foe.kind != *kind || foe.hp > 0 {
                    continue;
                }
                count += 1;
                last = foe.world(self.beast.x) - self.beast.x;
                if foe.kind.spec().stilts {
                    self.spill_basket(&foe, true);
                }
                if foe.kind == FoeKind::Host && foe.aboard() {
                    self.host_bursts(&foe);
                } else {
                    self.lay_out_foe(&foe);
                }
                if foe.kind == FoeKind::Wyrm {
                    self.record.wyrms += 1;
                    self.beast_feasts();
                    self.route.scare_frost(WYRM_BLOOD);
                    self.events.push(Event::FrostShies { ticks: WYRM_BLOOD, blood: true });
                    self.come_and_see();
                }
                let bell = (foe.kind == FoeKind::Ringer).then(|| self.mourn_ringer(&foe));
                self.win_loot(*kind, foe.carry.or(bell), last);
            }
            if count > 0 {
                if *kind == FoeKind::Hushed {
                    self.mourn_hushed(count);
                }
                self.record.foes_slain += count;
                if let Some(raid) = &mut self.war.raid {
                    raid.slain += count;
                }
                self.events.push(Event::FoesSlain { kind: *kind, count, x: last });
            }
        }
        self.war.foes.retain(|foe| foe.hp > 0);
    }

    /// The beast eats its fill of the wyrm and walks on with new strength.
    fn beast_feasts(&mut self) {
        let beast = &mut self.beast;
        beast.remember(WYRM_TRIUMPH);
        beast.satiety = (beast.satiety + WYRM_MEAL).min(FULL);
        beast.stamina = (beast.stamina + WYRM_MEAL).min(FULL);
    }

    /// What the slain carried away comes back, and some have more on them.
    fn win_loot(&mut self, kind: FoeKind, stolen: Option<(Good, i32)>, x: i32) {
        let mut goods = [0; 4];
        if let Some((good, amount)) = stolen {
            goods[good.index()] += amount;
        }
        let (chance, amounts) = kind.spec().loot;
        if self.rng.chance(chance) {
            // Provisions are taken first as long as people go short of them.
            let short = self.stores.get(Good::Food) < 4 * self.people.len() as i32;
            let good = if short { Good::Food } else { Good::ALL[self.rng.below(4) as usize] };
            goods[good.index()] += share(amounts, LOOT_WORTH[good.index()]).max(1);
        }
        let capacity = self.town.capacity();
        for good in Good::ALL {
            goods[good.index()] = self.stores.add(*good, goods[good.index()], capacity);
        }
        if goods != [0; 4] {
            self.events.push(Event::LootWon { goods, x });
        }
    }
}
