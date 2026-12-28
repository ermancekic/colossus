//! Writes the picture of a tick, see [`crate::frame`].

use crate::Sim;
use crate::api::{Ailment, Biome, BuildingKind, Doing, FoeAct, FoeKind, Good, Place, Thought};
use crate::frame::*;
use crate::graves::{Rest, Who};
use crate::guests::Errand;
use crate::hounds::HoundState;
use crate::people::Act;
use crate::tuning::*;

/// In the place of a good: the folded blanket of somebody ill who goes.
const BLANKET: i32 = 1 + Good::ALL.len() as i32;

impl Sim {
    pub(crate) fn write_frame(&mut self) {
        let mut frame = std::mem::take(&mut self.frame);
        frame.clear();
        frame.resize(Head::STRIDE, 0);

        let mut table = |start: Head, count: Head, stride: usize, draw: fn(&Sim, &mut Vec<i32>)| {
            let at = frame.len();
            draw(self, &mut frame);
            frame[start as usize] = at as i32;
            frame[count as usize] = ((frame.len() - at) / stride) as i32;
        };
        table(Head::ResidentsAt, Head::ResidentsLen, ResidentSlot::STRIDE, Sim::draw_people);
        table(Head::SitesAt, Head::SitesLen, SiteSlot::STRIDE, Sim::draw_sites);
        table(Head::BuildingsAt, Head::BuildingsLen, BuildingSlot::STRIDE, Sim::draw_buildings);
        table(Head::FoesAt, Head::FoesLen, FoeSlot::STRIDE, Sim::draw_foes);
        table(Head::ShotsAt, Head::ShotsLen, ShotSlot::STRIDE, Sim::draw_shots);
        table(Head::ChainsAt, Head::ChainsLen, ChainSlot::STRIDE, Sim::draw_chains);
        table(Head::BodiesAt, Head::BodiesLen, BodySlot::STRIDE, Sim::draw_bodies);
        table(Head::CairnsAt, Head::CairnsLen, CairnSlot::STRIDE, Sim::draw_cairns);
        table(Head::WaysideAt, Head::WaysideLen, WaysideSlot::STRIDE, Sim::draw_wayside);
        table(Head::CompanionsAt, Head::CompanionsLen, CompanionSlot::STRIDE, Sim::draw_companions);
        table(Head::FrontsAt, Head::FrontsLen, FrontSlot::STRIDE, Sim::draw_fronts);
        table(Head::MarksAt, Head::MarksLen, MarkSlot::STRIDE, Sim::draw_marks);

        self.draw_head(&mut frame);
        self.frame = frame;
    }

    fn draw_head(&self, frame: &mut [i32]) {
        let (beast, route) = (&self.beast, &self.route);
        let biome = |biome: Option<Biome>| biome.map_or(-1, |biome| biome as i32);
        let chosen = route.choice.and_then(|option| route.options.get(usize::from(option)));
        let mut set = |slot: Head, value: i32| frame[slot as usize] = value;
        set(Head::Version, FRAME_VERSION);
        set(Head::Tick, self.tick.cast_signed());
        set(Head::Outcome, self.outcome.as_ref().map_or(0, |end| 1 + end.kind as i32));
        set(Head::BeastX, beast.x);
        set(Head::Speed, beast.speed);
        set(Head::Pace, beast.pace as i32);
        set(Head::Motion, beast.motion as i32);
        set(Head::MotionAge, beast.motion_age.cast_signed());
        set(Head::MotionLen, beast.motion_len.cast_signed());
        set(Head::Satiety, beast.satiety / 1_000);
        set(Head::Stamina, beast.stamina / 1_000);
        set(Head::Health, beast.health / 1_000);
        set(Head::Mood, beast.mood / 1_000);
        set(Head::Anger, beast.anger / 1_000);
        set(Head::Lean, beast.tilt);
        set(Head::Load, beast.load);
        set(Head::Sway, self.sway());
        set(Head::Bracing, beast.bracing.into());
        set(Head::Wish, beast.wish.map_or(0, |open| 1 + open.wish as i32));
        set(Head::FrostX, route.frost_x);
        set(Head::Cold, route.winter(self.beast.x));
        set(Head::Biome, route.leg.biome as i32);
        set(Head::LegStart, route.leg.start);
        set(Head::LegEnd, route.leg.end());
        set(Head::PrevBiome, biome(route.before));
        set(Head::NextBiome, biome(route.next.as_ref().or(chosen).map(|leg| leg.biome)));
        set(Head::GoalX, beast.x + route.journey_left(beast.x));
        let red = &self.red;
        set(Head::Red, red.level / 1_000);
        set(Head::Stage, red.stage.into());
        set(Head::Wounds, red.open_wounds().into());
        set(Head::Scars, red.closed_wounds().into());
        set(Head::Goaded, red.goaded.cast_signed());
        set(Head::Stomp, red.stomp);
        set(Head::Demand, red.demand.map_or(-1, u32::cast_signed));
        set(Head::Toss, self.war.toss);
        set(Head::Roar, self.war.roar);
        set(Head::Arms, self.war.arms.into());
        set(Head::Wyrm, self.wyrm_strength().unwrap_or(0));
        set(Head::RoadFire, self.road_fire.left.cast_signed());
        set(Head::RoadFireAge, self.road_fire.age().cast_signed());
        set(Head::RoadFireX, self.road_fire.x);
        set(Head::Stir, if self.is_heard() { self.stir_shown() } else { -1 });
        set(Head::Breath, self.holds_breath().into());
        set(Head::DayTime, self.day_time().cast_signed());
        set(Head::Night, self.night());
        set(Head::Lamps, self.people.len() as i32);
        set(Head::Warmth, self.warmth());
        if let Some(front) = self.weather() {
            set(Head::Weather, 1 + front.kind as i32);
            set(Head::WeatherPower, self.weather_power());
            set(Head::WeatherFrom, front.from);
            set(Head::WeatherTo, front.to);
            set(Head::Wind, self.wind());
        }
        set(Head::Gust, self.next_gust().map_or(-1, u32::cast_signed));
        set(Head::Sight, self.sight());
        set(Head::Heat, self.heat_shown());
        set(Head::Dawn, self.first_light().unwrap_or(0));
        set(Head::EdgeCalls, self.wood_calls().into());
        set(Head::Wave, self.next_wave().map_or(-1, u32::cast_signed));
        let owner = self.tales.legacy.chair;
        set(Head::Chair, owner.map_or(0, |id| 1 + i32::from(self.person(id).is_some())));
        if let Some(light) = self.lone_light() {
            set(Head::Light, 1 + light.kind as i32);
            set(Head::LightX, light.x);
        }
        let len = frame.len() as i32;
        frame[Head::Len as usize] = len;
    }

    fn draw_people(&self, frame: &mut Vec<i32>) {
        for person in &self.people {
            frame.extend([
                person.id.cast_signed(),
                person.place as i32,
                person.x,
                person.h,
                self.shown(person.id, person.doing, person.coughs()) as i32,
                person.dir,
                if person.ill.is_some_and(|ill| ill.folded.is_some()) {
                    BLANKET
                } else {
                    person.carry.map_or(0, |(good, _)| 1 + good as i32)
                },
                person.look.into(),
                self.job_of(person).map_or(0, |job| 1 + job as i32),
                self.thought(person) as i32,
                (person.life / 1_000).max(1),
                person.ill.filter(|_| person.coughs()).map_or(0, |ill| 1 + ill.ailment as i32),
                if person.coughs() { person.severity() / 1_000 } else { 0 },
                person.bloom.map_or(0, |bloom| {
                    bloom.falls.map_or(1_000, |left| left.cast_signed() * 1_000 / BLOOM_FALLS.1).max(1)
                }),
                if person.swims > 0 { (1_000 - (person.swims * 1_000 / SWIM_TICKS).cast_signed()).max(1) } else { 0 },
            ]);
        }
        let near = SITE_FORGOTTEN;
        for guest in &self.guests {
            if (guest.world(self.beast.x) - self.beast.x).abs() > near {
                continue;
            }
            let thought = match () {
                () if guest.doing == Doing::Kneel || self.hound_near(guest.world(self.beast.x), HOUND_SCENT / 2) => {
                    Thought::Afraid
                }
                () if guest.ill => Thought::Ill,
                () if guest.coming() => Thought::Happy,
                () => Thought::None,
            };
            frame.extend([
                guest.id.cast_signed(),
                guest.place as i32,
                guest.x,
                guest.h,
                self.shown(guest.id, guest.doing, guest.ill) as i32,
                guest.dir,
                if guest.ill && guest.site == 0 { BLANKET } else { 0 },
                guest.look.into(),
                0,
                thought as i32,
                1_000,
                if guest.ill { 1 + Ailment::Fever as i32 } else { 0 },
                if guest.ill { FEVER_ABOARD / 1_000 } else { 0 },
                if guest.blooms { 1_000 } else { 0 },
                0,
            ]);
        }
    }

    /// Whoever is ill and stands or sits there coughs now and then.
    pub(crate) fn shown(&self, id: u32, doing: Doing, ill: bool) -> Doing {
        let still = matches!(doing, Doing::Idle | Doing::Sit | Doing::Wave);
        if ill && still && self.coughs_now(id) { Doing::Cough } else { doing }
    }

    fn draw_sites(&self, frame: &mut Vec<i32>) {
        let seen = self.seen();
        for site in self.route.sites.iter().take_while(|site| site.x <= seen) {
            let worked = self.people.iter().any(|p| matches!(p.act, Act::Gather { site: s, .. } if s == site.id));
            let boarding = self.guests.iter().any(|g| g.site == site.id && g.errand == Errand::Board);
            let flags = i32::from(site.marked)
                | i32::from(!site.passed && self.in_reach(site)) << 1
                | i32::from(worked || boarding) << 2
                | i32::from(site.mirage) << 3
                | i32::from(site.drifts()) << 4;
            frame.extend([
                site.id.cast_signed(),
                site.kind as i32,
                site.x,
                site.amount,
                site.max,
                flags,
                site.variant.into(),
                site.biome as i32,
            ]);
        }
    }

    fn draw_buildings(&self, frame: &mut Vec<i32>) {
        let fullness = self.stores.used() * 1_000 / self.town.capacity().max(1);
        let below = self.guests.iter().any(|guest| guest.errand == Errand::Board)
            || self.people.iter().any(|person| person.place == Place::Ground);
        for building in &self.town.buildings {
            let workers = self.people.iter().filter(|person| person.job == Some(building.id)).count() as i32;
            let usable = building.usable();
            let lacks = usable && building.wanted > 0 && workers == 0;
            let lift = building.kind == BuildingKind::Lift;
            let works = usable && (building.at_post > 0 || building.kind == BuildingKind::Hearth);
            let rope = lift && usable && (building.at_post > 0 || below);
            let flags = i32::from(works)
                | i32::from(!building.done()) << 1
                | i32::from(lacks) << 2
                | i32::from(rope) << 3
                | i32::from(building.improving) << 4
                | i32::from(building.rag) << 5;
            frame.extend([
                building.id.cast_signed(),
                building.kind as i32,
                building.col.into(),
                building.level.into(),
                building.hp / 1_000,
                building.progress(),
                flags,
                match building.kind {
                    BuildingKind::Garden | BuildingKind::Ballista | BuildingKind::Kettle => building.growth / 1_000,
                    _ if building.storage() > 0 => fullness,
                    _ => 0,
                },
                workers,
                building.fire / 1_000,
                building.improved().into(),
                building.cap_shown(),
            ]);
        }
    }

    fn draw_foes(&self, frame: &mut Vec<i32>) {
        for foe in &self.war.foes {
            frame.extend([
                foe.id.cast_signed(),
                foe.kind as i32,
                foe.place as i32,
                foe.x,
                foe.h,
                foe.act as i32,
                foe.age.cast_signed(),
                foe.dir,
                // Whoever has drunk has more of it than usual.
                (foe.hp * 1_000 / foe.kind.spec().hp).clamp(1, 1_000),
                foe.look.into(),
                foe.carry.map_or(0, |(good, _)| 1 + good as i32),
                foe.hostile().into(),
            ]);
        }
        for hound in &self.hounds.pack {
            let act = match hound.state {
                HoundState::Run => FoeAct::Run,
                HoundState::Leap => FoeAct::Leap,
                HoundState::Bite => FoeAct::Bite,
                HoundState::Flee => FoeAct::Flee,
                HoundState::Crushed => continue,
            };
            frame.extend([
                (HOUND_IDS + hound.id).cast_signed(),
                FoeKind::Hound as i32,
                Place::Ground as i32,
                hound.x,
                0,
                act as i32,
                hound.age.cast_signed(),
                hound.dir,
                1_000,
                (hound.id % 2).cast_signed(),
                0,
                hound.hunts().into(),
            ]);
        }
    }

    fn draw_shots(&self, frame: &mut Vec<i32>) {
        for shot in &self.war.shots {
            let from = shot.from.cast_signed();
            frame.extend([shot.id.cast_signed(), shot.kind as i32, shot.x, shot.h, shot.vx, shot.vh, from]);
        }
    }

    fn draw_chains(&self, frame: &mut Vec<i32>) {
        for chain in &self.war.chains {
            let holds = chain.holds / (CHAIN_HOLDS / 1_000);
            frame.extend([chain.id.cast_signed(), chain.cart.cast_signed(), chain.x, chain.h, holds]);
        }
    }

    fn draw_bodies(&self, frame: &mut Vec<i32>) {
        for body in &self.war.bodies {
            let (person, foe, job) = match body.who {
                Who::Ours { person, job, .. } => (person.cast_signed(), 0, job.map_or(0, |job| 1 + job as i32)),
                Who::Foe { kind } => (0, 1 + kind as i32, 0),
            };
            frame.extend([
                body.id.cast_signed(),
                person,
                foe,
                body.place as i32,
                body.x,
                body.h,
                job,
                body.look.into(),
                body.dir,
                body.age.cast_signed(),
                body.shrouded.into(),
                matches!(body.rest, Rest::Borne(_)).into(),
                self.moss_on(body),
            ]);
        }
        for hound in self.hounds.pack.iter().filter(|hound| hound.state == HoundState::Crushed) {
            frame.extend([
                (HOUND_IDS + hound.id).cast_signed(),
                0,
                1 + FoeKind::Hound as i32,
                Place::Ground as i32,
                hound.x,
                0,
                0,
                (hound.id % 2).cast_signed(),
                hound.dir,
                hound.age.cast_signed(),
                0,
                0,
                0,
            ]);
        }
    }

    fn draw_fronts(&self, frame: &mut Vec<i32>) {
        for front in self.street() {
            let door = front.door().unwrap_or(front.x);
            frame.extend([front.x / 1_000, front.x, front.look as i32, door]);
        }
    }

    fn draw_marks(&self, frame: &mut Vec<i32>) {
        for mark in &self.route.marks {
            let (holds, over) = self.mark_shows(mark).unwrap_or_default();
            frame.extend([mark.kind as i32, mark.x, 2 * mark.half(), mark.state as i32, holds, over]);
        }
    }

    fn draw_cairns(&self, frame: &mut Vec<i32>) {
        for cairn in &self.war.cairns {
            frame.extend([cairn.id.cast_signed(), cairn.x, cairn.look.into()]);
        }
    }
}
