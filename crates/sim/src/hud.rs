//! Read-only views for the interface and for bots.

use crate::Sim;
use crate::api::*;
use crate::beast::{share, tires};
use crate::foes::{Aim, Foe};
use crate::people::{Act, Resident};
use crate::route::{FrostStage, Leg};
use crate::town::Building;
use crate::tuning::*;
use crate::{guide, names};

/// Mood causes shown at once; weaker ones than this are not worth a word.
const CAUSES_SHOWN: usize = 4;
const CAUSE_MATTERS: i32 = 10;

fn person(resident: &Resident) -> Person {
    Person { id: resident.id, name: resident.name() }
}

/// Too badly wounded to stand. What a fever takes is another matter.
fn is_down(resident: &Resident) -> bool {
    resident.life < DOWN_BELOW && resident.severity() < FULL
}

fn buildings_alert(code: AlertCode, level: u8, buildings: Vec<u32>) -> Option<Alert> {
    let subject = buildings.first().copied()?;
    Some(Alert { code, level, subject: Some(subject), people: Vec::new(), buildings, missing: [0; 4] })
}

impl Sim {
    pub fn catalog() -> Catalog {
        Catalog {
            ticks_per_second: crate::TICKS_PER_SECOND,
            columns: COLUMNS,
            column_width: COLUMN / 1_000,
            levels: 2,
            goods_weight: GOODS_WEIGHT,
            buildings: BUILDINGS.to_vec(),
            improved: IMPROVED.to_vec(),
            bonds: BONDS
                .iter()
                .map(|row| BondSpec { bond: row.bond, helpers: row.helpers.to_vec(), helped: row.helped.to_vec() })
                .collect(),
            counters: FoeKind::ALL.iter().map(|foe| Counter { foe: *foe, by: foe.stopped_by() }).collect(),
            deeds: DeedFacts {
                goad_ticks: GOAD_TICKS,
                goad_speed: GOAD_SPEED,
                calm_ticks: CALM_TICKS,
                flesh: FLESH_VALUE / 1_000,
                demand_ticks: DEMAND_TICKS,
                burn_more: BURN_WOOD_MORE,
            },
            appetite: (MEAL * PEOPLE_HUNGER * 6_000 / MEAL_VALUE, HUNGER[Pace::Steady.index()] * 600 / FOOD_VALUE),
            beast_names: names::BEASTS.map(String::from).to_vec(),
            sites: guide::sites(),
            lands: guide::lands(),
            foes: guide::foes(),
            gist: guide::gist(),
        }
    }

    pub(crate) fn job_of(&self, resident: &Resident) -> Option<Job> {
        spec_of(self.town.get(resident.job?)?.kind).job
    }

    pub fn hud(&self) -> Hud {
        Hud {
            tick: self.tick,
            outcome: self.outcome.clone(),
            beast: self.beast_hud(),
            deeds: self.deeds_hud(),
            hounds: self.hounds_hud(),
            war: self.war_hud(),
            load: self.load_hud(),
            stores: StoresHud {
                amounts: self.stores.amounts,
                trend: self.stores.trend(),
                used: self.stores.used(),
                capacity: self.town.capacity(),
                reserve: self.stores.reserve,
                food_lasts: self.food_lasts(),
                presses: self.town.pressing(),
            },
            people: self.people_hud(),
            frost: FrostHud {
                distance: self.route.frost_distance(self.beast.x).max(0) / 1_000,
                lead: self.route.lead(self.beast.x),
                trend: self.route.trend(),
                winter: self.route.winter(self.beast.x),
            },
            route: self.route_hud(),
            land: self.land_hud(),
            fever: self.fever_hud(),
            sky: self.sky_hud(),
            encounter: self.encounter_hud(),
            legacy: self.legacy_hud(),
            alerts: self.alerts(),
            prices: BUILDINGS.iter().map(|spec| self.costs(spec.cost)).collect(),
        }
    }

    fn beast_hud(&self) -> BeastHud {
        let beast = &self.beast;
        let mut causes: Vec<Cause> = MoodCause::ALL
            .iter()
            .zip(self.mood_causes())
            .filter(|(_, weight)| weight.abs() >= CAUSE_MATTERS)
            .map(|(cause, weight)| Cause { cause: *cause, weight })
            .collect();
        causes.sort_by_key(|cause| -cause.weight.abs());
        causes.truncate(CAUSES_SHOWN);
        BeastHud {
            name: self.beast_name.clone(),
            satiety: beast.satiety / 1_000,
            stamina: beast.stamina / 1_000,
            health: beast.health / 1_000,
            mood: beast.mood / 1_000,
            anger: beast.anger / 1_000,
            offence: beast.offence,
            pace: beast.pace,
            motion: beast.motion,
            motion_left: self.stands_for(),
            haste: self.haste(),
            helps: self.helps(),
            causes,
            misses: self.mood_misses(),
            grudge: beast.grudge.filter(|_| beast.memory < 0),
            wish: beast.wish.map(|open| WishHud {
                wish: open.wish,
                left: open.left,
                total: WISH_TICKS,
                granted: open.enjoyed * 1_000 / open.takes().max(1),
            }),
            feed_wait: beast.feed_wait,
            pet_wait: self.pet_wait(),
            bracing: beast.bracing,
            red: self.red.level / 1_000,
            stage: self.stage(),
            wounds: self.red.open_wounds().count_ones() as u8,
            demand: self.red.demand,
        }
    }

    /// What would bring an exhausted beast to its feet sooner.
    fn helps(&self) -> Vec<Help> {
        let beast = &self.beast;
        // In the heat nothing helps but the time.
        if beast.motion != BeastMotion::Exhausted || self.lies_for() > 0 {
            return Vec::new();
        }
        let possible = |help: &Help| match help {
            Help::Feed => beast.feed_wait == 0 && self.stores.get(Good::Food) > 0,
            Help::Scratch => self.pet_wait() == 0,
            Help::Lighten => beast.load > LIGHT_ENOUGH,
        };
        Help::ALL.iter().copied().filter(possible).collect()
    }

    /// Ticks until the last meal is eaten if nothing is added.
    pub(crate) fn food_lasts(&self) -> u32 {
        let meal = if self.town.cooks() { MEAL_COOKED } else { MEAL };
        let need = i64::from(self.climate().of(SkyPower::Hunger, PEOPLE_HUNGER)) * self.people.len().max(1) as i64;
        (i64::from(self.stores.get(Good::Food)) * i64::from(MEAL_VALUE / meal) / need) as u32
    }

    fn deeds_hud(&self) -> DeedsHud {
        let red = &self.red;
        let offering = red.offering.and_then(|offering| {
            let person = self.people.iter().find(|person| person.id == offering.person)?;
            Some(OfferingHud { resident: person.id, name: person.name(), boon: offering.boon })
        });
        DeedsHud {
            altar: self.altar().is_some(),
            bleed_food: self.bloodletting().0,
            bleed_health: self.bloodletting().1 / 1_000,
            bleed_wait: red.bleed_wait,
            bleed_kills: self.dies_bled(self.bloodletting().1),
            goad_health: self.goading() / 1_000,
            goad_kills: self.dies_goaded(),
            goad_wait: red.goad_wait,
            offer_wait: red.offer_wait,
            stomp_wait: red.stomp_wait,
            goaded: red.goaded,
            warmth: self.route.frost_ticks(WARMTH_REACH),
            weakest: self.weakest().map(person),
            offering,
            burn: self.burn_hud(),
        }
    }

    fn hounds_hud(&self) -> HoundsHud {
        let feet = self.beast.x + HIND_FEET..=self.beast.x + FORE_FEET;
        let away = |x: i32| (feet.start() - x).max(x - feet.end()).max(0) / 1_000;
        let heard = self.hounds.howl;
        HoundsHud {
            count: heard.map_or(self.hounds.hunting().count() as u32, |howl| howl.count),
            coming: self.hounds_arrive(),
            distance: match heard {
                Some(_) => Some(away(self.beast.x - HOUND_FROM)),
                None => self.hounds.hunting().map(|hound| away(hound.x)).min(),
            },
            in_reach: self.under_hooves().iter().filter(|id| **id >= HOUND_IDS).count() as u32,
            on_ground: self.people.iter().filter(|person| person.place == Place::Ground).count() as u32,
        }
    }

    /// `None` as soon as it has had enough: nobody has to fight it any more.
    pub(crate) fn wyrm_strength(&self) -> Option<i32> {
        let full = FoeKind::Wyrm.spec().hp;
        let fights = |foe: &&Foe| foe.kind == FoeKind::Wyrm && foe.hp > 0 && foe.aim != Aim::Flee;
        let wyrm = self.war.foes.iter().find(fights)?;
        Some((wyrm.hp * 1_000 / full).max(1))
    }

    fn war_hud(&self) -> WarHud {
        let war = &self.war;
        // As long as they are only torches nobody can say who they are and how many.
        let told = !war.coming.as_ref().is_some_and(|coming| coming.dark);
        let hostile = || war.foes.iter().filter(|foe| told && foe.hostile());
        let late = || war.late.iter().filter(|_| told);
        // Of the second wave, which is not here yet.
        let waits = |kind: FoeKind| {
            let waves = war.wave.iter().filter(|_| told);
            let parties = waves.flat_map(|wave| &wave.foes).filter(|party| party.kind == kind);
            parties.map(|party| party.count as usize).sum::<usize>()
        };
        let here = FoeKind::ALL.iter().filter_map(|kind| {
            let late = late().filter(|late| late.kind == *kind).count() + waits(*kind);
            let hounds = if *kind == FoeKind::Hound { self.hounds.hunting().count() } else { 0 };
            let count = late + hounds + hostile().filter(|foe| foe.kind == *kind).count();
            (count > 0).then_some(FoeCount { kind: *kind, count: count as u32 })
        });
        // Hounds never leave the road.
        let away = |foe: &Foe| (foe.world(self.beast.x) - self.beast.x).abs() > FOE_NEAR;
        let hounds = self.hounds.hunting().filter(|hound| (hound.x - self.beast.x).abs() > FOE_NEAR).count();
        let late: usize = late().count() + FoeKind::ALL.iter().map(|kind| waits(*kind)).sum::<usize>();
        let far = (hostile().filter(|foe| away(foe)).count() + hounds + late) as u32;
        let aboard = hostile().filter(|foe| foe.aboard()).count() as u32;
        let climbing = hostile().filter(|foe| foe.place == Place::Rope).count() as u32;
        let all = (hostile().count() + self.hounds.hunting().count() + late) as u32;
        WarHud {
            coming: war.coming.as_ref().map(|coming| RaidHud {
                foes: if coming.dark { Vec::new() } else { coming.foes.clone() },
                ahead: coming.ahead,
                scout: coming.scout && !coming.dark,
                ticks: coming.left,
                known: !coming.dark,
            }),
            here: here.collect(),
            aboard,
            climbing,
            on_ground: all - aboard - climbing - far,
            far,
            blows: BlowsHud {
                stomp: self.red.stomp_wait,
                toss: war.toss_wait,
                roar: war.roar_wait,
                shake_off: war.shake_wait,
                under_hooves: self.under_hooves().len() as u32 + u32::from(self.wyrm_beneath().is_some()),
                before_horns: self.before_horns().len() as u32 + u32::from(self.wyrm_rears().is_some()),
                in_earshot: self.in_earshot().len() as u32,
                refused: self.refused_blows(),
            },
            arms: war.arms,
            chains: war.chains.len() as u32,
            cart: self.cart_hud(),
            fires: self.town.buildings.iter().filter(|building| building.fire > 0).count() as u32,
            wounded: self.people.iter().filter(|person| is_down(person)).count() as u32,
            unburied: war.bodies.iter().filter(|body| body.ours() && body.lies_on_back()).count() as u32,
            wyrm: self.wyrm_strength().map(|strength| WyrmHud {
                strength,
                toss_now: self.wyrm_rears(),
                stomp_now: self.wyrm_beneath(),
                stomp_soon: self.wyrm_digs(),
            }),
        }
    }

    fn cart_hud(&self) -> Option<CartHud> {
        let cart = self.war.foes.iter().find(|foe| foe.kind == FoeKind::Cart && foe.hostile())?;
        Some(CartHud {
            ahead: cart.x > self.beast.x,
            cutters: self.people.iter().filter(|person| matches!(person.act, Act::Cut { .. })).count() as u32,
            tears: self.tears_chains(),
            holds: self.war.chains.iter().map(|chain| chain.holds / (CHAIN_HOLDS / 1_000)).min().unwrap_or(0),
            tears_in: self
                .war
                .chains
                .iter()
                .map(|chain| (chain.holds / CHAIN_TEARS).cast_unsigned())
                .max()
                .unwrap_or(0),
        })
    }

    fn load_hud(&self) -> LoadHud {
        let (balance, comfort) = (self.balance(), self.comfort());
        LoadHud {
            weight: balance.weight,
            comfort,
            lean: balance.lean(comfort),
            sway: self.sway(),
            weakness: 1_000 - comfort * 1_000 / COMFORT,
            tires: tires(self.felt(balance.load(comfort))),
        }
    }

    /// How the town feels on average, permille.
    pub(crate) fn spirit(&self) -> i32 {
        self.people.iter().map(|p| p.spirit / 1_000).sum::<i32>() / (self.people.len() as i32).max(1)
    }

    fn people_hud(&self) -> PeopleHud {
        let people = &self.people;
        let count = |test: fn(&Resident) -> bool| people.iter().filter(|person| test(person)).count() as u32;
        let mut jobs: Vec<JobHud> = Vec::new();
        for job in Job::ALL {
            let posts = || self.town.buildings.iter().filter(|b| b.usable() && spec_of(b.kind).job == Some(*job));
            let slots = posts().map(|b| u32::from(b.spec().slots)).sum();
            if slots > 0 {
                let there =
                    |person: &&Resident| person.job.and_then(|id| self.town.get(id)).is_some_and(Building::usable);
                let filled = people.iter().filter(there).filter(|p| self.job_of(p) == Some(*job)).count() as u32;
                let free = people.iter().filter(|p| posts().any(|b| p.fits(b.kind))).count() as u32;
                jobs.push(JobHud { job: *job, filled, slots, free });
            }
        }
        PeopleHud {
            count: people.len() as u32,
            beds: self.town.beds(),
            room: self.has_room(),
            bed: self.bed_to_come(),
            next_bed: self.town.next_bed(),
            idle: count(|person| person.job.is_none()),
            on_ground: count(|person| !person.on_back()),
            spirit: self.spirit(),
            hungry: count(|person| person.fed < TOO_HUNGRY && !person.blooms()),
            starving: count(|person| person.fed == 0 && !person.blooms()),
            swims: self.swims_for(),
            taken: self.in_baskets(),
            jobs,
        }
    }

    fn route_hud(&self) -> RouteHud {
        let (route, x) = (&self.route, self.beast.x);
        let left = (route.journey_left(x) - GOAL_STOP).max(0) / 1_000;
        let ahead = route.leg.end() - x;
        let seen = self.seen();
        let known = route.leg.end() <= seen + FORK_SIGHT || self.tales.legacy.foresight;
        let fork = !route.options.is_empty() && known;
        RouteHud {
            leg: route.index,
            legs: route.legs,
            biome: route.leg.biome,
            grass: route.leg.biome.spec().grass,
            leg_left: ahead.max(0) / 1_000,
            leg_length: route.leg.length / 1_000,
            journey_left: left,
            journey_ticks: (left * 1_000 / PACE_SPEED[Pace::Steady.index()]).cast_unsigned(),
            journey_length: x / 1_000 + left,
            sight: self.sight() / 1_000,
            sites: route
                .sites
                .iter()
                .filter(|site| site.x <= seen && !site.passed)
                .map(|site| SiteHud {
                    id: site.id,
                    kind: site.kind,
                    biome: site.biome,
                    ahead: (site.x - x) / 1_000,
                    amount: site.amount,
                    marked: site.marked,
                    chance: self.chance(site),
                    crew: self.crew(site.id).count() as u32,
                    ill: self.coughing_at(site.id),
                    mirage: site.mirage,
                    wakes: self.wakes_beside(site.x),
                    spores: self.spores_at(site),
                    drifts: site.drifts(),
                })
                .collect(),
            marks: route
                .marks
                .iter()
                // Bones as large as cathedrals can be seen from the border.
                .filter(|mark| mark.kind != MarkKind::Bell && mark.x < route.leg.end() || mark.x <= seen)
                .filter(|mark| mark.x >= x - SITE_PASSED)
                .map(|mark| (mark, self.mark_shows(mark)))
                .map(|(mark, shows)| MarkHud {
                    kind: mark.kind,
                    ahead: (mark.x - x) / 1_000,
                    state: mark.state,
                    width: 2 * mark.half() / 1_000,
                    sleepers: self.known_sleepers(mark),
                    holds: shows.map(|(holds, _)| holds),
                    over: shows.map(|(_, over)| over),
                })
                .collect(),
            fork: fork.then(|| self.fork_hud(ahead)),
        }
    }

    pub(crate) fn fork_hud(&self, ahead: i32) -> ForkHud {
        let scouted = self.town.scout_at_work() || self.tales.legacy.foresight;
        let ahead = (ahead - FORK_LOCK).max(0);
        let options = &self.route.options;
        let signs = |(option, leg): (usize, &Leg)| {
            let clouds = self.clouds_over(option).then_some(RoadSign::Clouds);
            leg.signs().into_iter().chain(clouds).collect()
        };
        let signs: Vec<Vec<RoadSign>> = options.iter().enumerate().map(signs).collect();
        // What is the same on both ways helps nobody to decide.
        let everywhere = |sign: &RoadSign| signs.iter().all(|signs| signs.contains(sign));
        let ticks = (ahead / self.route.leg.climbs(PACE_SPEED[Pace::Steady.index()])).cast_unsigned();
        ForkHud {
            ahead: ahead / 1_000,
            ticks,
            part: self.part_in(ticks),
            choice: self.route.choice,
            options: options
                .iter()
                .zip(&signs)
                .map(|(leg, signs)| ForkOption {
                    biome: leg.biome,
                    length: leg.length / 1_000,
                    ticks: leg.ticks(),
                    steep: leg.steep,
                    grass: leg.biome.spec().grass,
                    known: leg.biome.spec().known(),
                    signs: signs.iter().copied().filter(|sign| !everywhere(sign)).collect(),
                    yields: scouted.then_some(leg.yields),
                    travellers: scouted.then_some(leg.travellers),
                    catch: self.catch_of(leg),
                })
                .collect(),
            beast_prefers: self.beast_prefers(),
        }
    }

    fn alerts(&self) -> Vec<Alert> {
        let mut alerts = Vec::new();
        if self.outcome.is_some() {
            return alerts;
        }
        let mut tell = |code, level: u8, subject| {
            if level > 0 {
                alerts.push(Alert { code, level, subject, people: Vec::new(), buildings: Vec::new(), missing: [0; 4] });
            }
        };
        let beast = &self.beast;
        // Level 3 below the first bound, 2 below the second.
        let low = |value: i32, now: i32, soon: i32| match value {
            value if value < now => 3,
            value if value < soon => 2,
            _ => 0,
        };
        tell(AlertCode::BeastHungry, low(beast.satiety, HURT_HUNGER_BELOW, 300_000), None);
        // While it lies there nothing else matters, however much strength is back.
        let lies = beast.motion == BeastMotion::Exhausted;
        tell(AlertCode::BeastTired, if lies { 3 } else { low(beast.stamina, HURT_TIRED_BELOW, 250_000) }, None);
        tell(AlertCode::BeastHurt, low(beast.health, 250_000, 500_000), None);
        let angry = match beast.motion {
            BeastMotion::Bristling | BeastMotion::Shaking => 3,
            _ if beast.restless => 2,
            _ => 0,
        };
        tell(AlertCode::BeastAngry, angry, None);
        let LoadHud { weight, comfort, lean, .. } = self.load_hud();
        tell(AlertCode::Leaning, u8::from(lean.abs() > 200) + u8::from(lean.abs() > 350), None);
        let load = weight * 1_000 / comfort;
        tell(AlertCode::Overloaded, if load > HURT_LOAD_ABOVE { 3 } else { 2 * u8::from(load > 1_000) }, None);

        let food = self.stores.get(Good::Food);
        tell(AlertCode::FoodLow, 2 * u8::from(food > 0 && self.food_lasts() < FOOD_IS_LOW), None);
        tell(AlertCode::StoresFull, u8::from(self.stores.used() * 100 >= self.town.capacity() * 97), None);
        let frost = match self.route.frost {
            FrostStage::Far => 0,
            FrostStage::Near => 2,
            FrostStage::Here => 3,
        };
        tell(AlertCode::FrostNear, frost, None);
        let hounds = self.hounds_hud();
        tell(AlertCode::Hounds, if hounds.count > 0 { 2 + u8::from(hounds.on_ground > 0) } else { 0 }, None);
        let war = self.war_hud();
        let attack = match (&war.coming, self.war.raid) {
            _ if war.aboard + war.climbing > 0 || war.wyrm.is_some() => 3,
            (None, None) => 0,
            _ => 2,
        };
        tell(AlertCode::Attack, attack, None);
        let burning = self.town.buildings.iter().find(|building| building.fire > 0).map(|building| building.id);
        tell(AlertCode::Fire, 3 * u8::from(burning.is_some()), burning);
        tell(AlertCode::Chained, 2 * u8::from(war.chains > 0), None);
        tell(AlertCode::Unburied, 2 * u8::from(self.unburied() > 0), None);
        tell(AlertCode::Demand, 3 * u8::from(self.red.demand.is_some()), None);
        tell(AlertCode::Stirring, self.stir_worry(), None);
        tell(AlertCode::Heat, self.heat_worry(), None);
        tell(AlertCode::Trapped, self.trap_worry(), None);
        tell(AlertCode::Edge, self.edge_worry(), None);
        tell(AlertCode::Deep, self.deep_worry(), None);
        let (worry, swimmer) = self.swim_worry().unzip();
        tell(AlertCode::Swims, worry.unwrap_or(0), swimmer);
        let (worry, house) = self.caps_worry().unzip();
        tell(AlertCode::Caps, worry.unwrap_or(0), house);
        if !self.route.options.is_empty() && self.route.choice.is_none() {
            let ahead = self.route.leg.end() - beast.x;
            let level = u8::from(self.route.announced) + u8::from(ahead < FORK_LOCK * 2);
            tell(AlertCode::ForkSoon, level, None);
        }
        alerts.extend(self.lift_alert());
        let waiting = self.town.buildings.iter().filter(|site| site.waits >= NOBODY_BUILDS);
        alerts.extend(buildings_alert(AlertCode::NoBuilders, 2, waiting.map(|site| site.id).collect()));
        if !self.war.alarm() {
            // In a fight there are other worries.
            alerts.extend(buildings_alert(AlertCode::Idle, 1, self.unmanned()));
        }
        alerts.extend(self.people_alerts());
        alerts.extend(self.fever_alert());
        alerts
    }

    /// `buildings`: where the yellow rag helps most.
    fn fever_alert(&self) -> Option<Alert> {
        let fever = self.fever_hud()?;
        let mut sick: Vec<&Resident> = self.coughing().collect();
        sick.sort_by_key(|person| (-person.severity(), person.life, person.id));
        let urgent = fever.dies_in.is_some() || fever.leaves_in.is_some();
        // In a bed apart they are looked after.
        let calm = fever.apart == fever.ill && fever.more == 0;
        Some(Alert {
            code: AlertCode::Ill,
            level: if urgent { 3 } else { 2 - u8::from(calm) },
            subject: sick.first().map(|person| person.id),
            people: sick.iter().map(|person| person.id).collect(),
            buildings: fever.house.into_iter().collect(),
            missing: [0; 4],
        })
    }

    /// Without a rope nothing comes up any more, so this must never go unsaid.
    fn lift_alert(&self) -> Option<Alert> {
        if self.town.ropes().next().is_some() {
            return None;
        }
        let old = self.town.buildings.iter().find(|building| building.kind == BuildingKind::Lift);
        let cost = if old.is_some() { [0; 4] } else { self.costs(spec_of(BuildingKind::Lift).cost) };
        Some(Alert {
            code: AlertCode::NoLift,
            level: 3,
            subject: old.map(|lift| lift.id),
            people: Vec::new(),
            buildings: Vec::new(),
            missing: self.stores.missing(cost),
        })
    }

    /// Worries about people, each with the names of all it is about.
    fn people_alerts(&self) -> Vec<Alert> {
        let empty = self.stores.get(Good::Food) == 0;
        let who = |concerned: &dyn Fn(&Resident) -> bool, worst: fn(&Resident) -> i32| {
            let mut people: Vec<&Resident> = self.people.iter().filter(|person| concerned(person)).collect();
            people.sort_by_key(|person| (worst(person), person.id));
            people.iter().map(|person| person.id).collect::<Vec<u32>>()
        };
        // Whoever is in bloom wants for nothing.
        let starving = who(&|person| person.fed == 0 && !person.blooms(), |person| -person.starving.cast_signed());
        let hungry = who(&|person| (1..TOO_HUNGRY).contains(&person.fed) && !person.blooms(), |person| person.fed);
        let wounded = who(&|person| is_down(person), |person| person.life);
        let behind = who(&|person| person.behind, |person| person.x / 1_000);
        let homeless = who(&|person| person.home.is_none(), |person| person.rest);
        // The house under the yellow rag comes back by itself.
        let rags: u32 = self.town.buildings.iter().filter(|b| b.usable() && b.rag).map(|b| b.spec().beds).sum();
        let crowded = self.town.beds() + rags < self.people.len() as u32;
        let anybody = |people: &[u32], level: u8| if people.is_empty() { 0 } else { level };
        let many = |count: usize| count > 1 && count * 3 >= self.people.len();
        [
            (AlertCode::FallingBehind, anybody(&behind, 3), behind),
            (AlertCode::Starving, anybody(&starving, 3), starving),
            (AlertCode::NoFood, if empty { 2 + u8::from(!hungry.is_empty()) } else { 0 }, Vec::new()),
            (AlertCode::PeopleHungry, anybody(&hungry, if empty { 2 } else { 1 }), hungry),
            // When every third lies there it is told in the middle of a fight, too.
            (AlertCode::Wounded, anybody(&wounded, 2 + u8::from(many(wounded.len()))), wounded),
            (AlertCode::NoBeds, u8::from(crowded), homeless),
        ]
        .into_iter()
        .filter(|(_, level, _)| *level > 0)
        .map(|(code, level, people)| Alert {
            code,
            level,
            subject: people.first().copied(),
            people,
            buildings: Vec::new(),
            missing: [0; 4],
        })
        .collect()
    }

    // ---------------------------------------------------------- details

    /// Every building, finished or not, in the order they were placed.
    pub fn building_ids(&self) -> impl Iterator<Item = u32> {
        self.town.buildings.iter().map(|building| building.id)
    }

    /// Everybody who has travelled along so far, in the order they came.
    pub fn book(&self) -> &[Named] {
        &self.record.book
    }

    pub fn resident_ids(&self) -> impl Iterator<Item = u32> {
        self.people.iter().map(|person| person.id)
    }

    pub fn building(&self, id: u32) -> Option<BuildingInfo> {
        let building = self.town.get(id)?;
        let stored = self.stored_in(building);
        let goods: i32 = stored.iter().zip(GOODS_WEIGHT).map(|(amount, weight)| amount * weight).sum();
        Some(BuildingInfo {
            id,
            kind: building.kind,
            grade: building.improved().into(),
            improvable: building.next_grade().is_some(),
            improving: building.improving,
            name: building.title(),
            col: building.col,
            level: building.level,
            weight: building.spec().weight + building.presses(goods),
            hp: (building.hp / 1_000).max(1),
            progress: building.progress(),
            workers: self.people.iter().filter(|p| p.job == Some(id)).map(person).collect(),
            builders: self.people.iter().filter(|p| p.builds() == Some(id)).map(person).collect(),
            wants_hands: self.wants_hands(building),
            slots: building.spec().slots,
            sleepers: self.people.iter().filter(|p| p.home == Some(id)).map(person).collect(),
            stored,
            refund: self.refund(building),
            removable: self.may_remove(id).is_ok(),
            trouble: self.trouble(building),
            reach: building.reach(),
            bonds: self.town.bonds(building),
            rag: self.rag_info(building),
            patients: self.lie_apart_in(id).map(person).collect(),
            cap: self.cap_info(building),
        })
    }

    /// Goods are spread evenly over everything that can hold them.
    fn stored_in(&self, building: &Building) -> Goods {
        let part = building.storage() * 1_000 / self.town.capacity().max(1);
        self.stores.amounts.map(|amount| share(amount, part))
    }

    pub fn resident(&self, id: u32) -> Option<ResidentInfo> {
        let resident = self.people.iter().find(|person| person.id == id)?;
        Some(ResidentInfo {
            id,
            name: resident.name(),
            look: resident.look,
            job: self.job_of(resident),
            building: resident.job,
            home: resident.home,
            fed: resident.fed / 1_000,
            rest: resident.rest / 1_000,
            spirit: resident.spirit / 1_000,
            doing: self.shown(id, resident.doing, resident.coughs()),
            place: resident.place,
            offerable: Self::can_be_given(resident),
            thought: self.thought(resident),
            carrying: resident.carry,
            health: (resident.life / 1_000).max(1),
            friend: resident.friend.and_then(|id| self.person(id)).map(person),
            origin: resident.origin,
            bore: resident.bore.map(names::person),
            ill: self.ill_info(resident),
            immune: resident.immune > self.route.index,
            bloom: self.bloom_info(resident),
        })
    }

    pub fn site(&self, id: u32) -> Option<SiteInfo> {
        let site = self.route.site(id).filter(|site| site.x <= self.seen())?;
        let hindrance = self.hindrance(site);
        let hands = self.hands_for(site);
        let crowded = site.kind == SiteKind::Travellers && site.amount > hands.cast_signed();
        let absent = self.absent().map(|(resident, why)| Absent { person: person(resident), why });
        Some(SiteInfo {
            id,
            kind: site.kind,
            biome: site.biome,
            good: site.kind.spec().good,
            amount: site.amount,
            max: site.max,
            crew: self.crew(id).map(person).collect(),
            ahead: (site.x - self.beast.x) / 1_000,
            marked: site.marked,
            chance: self.chance(site),
            comes_in: self.comes_in(site),
            leaves_in: self.leaves_in(site),
            hands,
            absent: if hindrance == Some(Hindrance::NoHands) { absent.collect() } else { Vec::new() },
            bed: self.bed_to_come().filter(|_| crowded),
            hindrance,
            ill: self.coughing_at(id),
            mirage: site.mirage,
            wakes: self.wakes_beside(site.x),
            spores: self.spores_at(site),
            drifts: site.drifts(),
        })
    }
}
