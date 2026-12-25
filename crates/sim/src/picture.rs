//! Writes the picture of a tick, see [`crate::frame`].

use crate::Sim;
use crate::api::{Biome, BuildingKind, Doing, Place, Thought};
use crate::frame::*;
use crate::guests::Errand;
use crate::people::Act;
use crate::tuning::*;

impl Sim {
    pub(crate) fn write_frame(&mut self) {
        let mut frame = std::mem::take(&mut self.frame);
        frame.clear();
        frame.resize(Head::STRIDE, 0);

        let at = frame.len();
        self.draw_people(&mut frame);
        frame[Head::ResidentsAt as usize] = at as i32;
        frame[Head::ResidentsLen as usize] = ((frame.len() - at) / ResidentSlot::STRIDE) as i32;

        let at = frame.len();
        self.draw_sites(&mut frame);
        frame[Head::SitesAt as usize] = at as i32;
        frame[Head::SitesLen as usize] = ((frame.len() - at) / SiteSlot::STRIDE) as i32;

        let at = frame.len();
        self.draw_buildings(&mut frame);
        frame[Head::BuildingsAt as usize] = at as i32;
        frame[Head::BuildingsLen as usize] = ((frame.len() - at) / BuildingSlot::STRIDE) as i32;

        let at = frame.len();
        for hound in &self.hounds.pack {
            frame.extend([hound.id.cast_signed(), hound.x, hound.state as i32, hound.dir, hound.age.cast_signed()]);
        }
        frame[Head::HoundsAt as usize] = at as i32;
        frame[Head::HoundsLen as usize] = ((frame.len() - at) / HoundSlot::STRIDE) as i32;

        self.draw_head(&mut frame);
        self.frame = frame;
    }

    fn draw_head(&self, frame: &mut [i32]) {
        let (beast, route) = (&self.beast, &self.route);
        let balance = self.balance();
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
        set(Head::Sway, balance.sway());
        set(Head::Bracing, beast.bracing.into());
        set(Head::Wish, beast.wish.map_or(0, |open| 1 + open.wish as i32));
        set(Head::FrostX, route.frost_x);
        set(Head::Cold, self.cold());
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
                person.doing as i32,
                person.dir,
                person.carry.map_or(0, |(good, _)| 1 + good as i32),
                person.look.into(),
                self.job_of(person).map_or(0, |job| 1 + job as i32),
                self.thought(person) as i32,
            ]);
        }
        let near = SITE_FORGOTTEN;
        for guest in &self.guests {
            if (guest.world(self.beast.x) - self.beast.x).abs() > near {
                continue;
            }
            let thought = match () {
                () if guest.doing == Doing::Kneel || self.hound_near(guest.world(self.beast.x), HOUND_FEAR) => {
                    Thought::Afraid
                }
                () if guest.coming() => Thought::Happy,
                () => Thought::None,
            };
            frame.extend([
                guest.id.cast_signed(),
                guest.place as i32,
                guest.x,
                guest.h,
                guest.doing as i32,
                guest.dir,
                0,
                guest.look.into(),
                0,
                thought as i32,
            ]);
        }
    }

    fn draw_sites(&self, frame: &mut Vec<i32>) {
        let sight = self.sight();
        for site in self.route.sites.iter().take_while(|site| site.x - self.beast.x <= sight) {
            let worked = self.people.iter().any(|p| matches!(p.act, Act::Gather { site: s, .. } if s == site.id));
            let boarding = self.guests.iter().any(|g| g.site == site.id && g.errand == Errand::Board);
            let flags = i32::from(site.marked)
                | i32::from(!site.passed && self.in_reach(site)) << 1
                | i32::from(worked || boarding) << 2;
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
            let flags =
                i32::from(works) | i32::from(!building.done()) << 1 | i32::from(lacks) << 2 | i32::from(rope) << 3;
            frame.extend([
                building.id.cast_signed(),
                building.kind as i32,
                building.col.into(),
                building.level.into(),
                building.hp / 1_000,
                building.progress(),
                flags,
                match building.kind {
                    BuildingKind::Garden => building.growth / 1_000,
                    _ if building.storage() > 0 => fullness,
                    _ => 0,
                },
                workers,
            ]);
        }
    }
}
