//! The clock of day and night.

use crate::Sim;
use crate::api::{DayPart, Event};
use crate::beast::{share, way};
use crate::route::Leg;
use crate::tuning::*;

/// The part of the day at this time, and ticks until the next one.
pub fn part_of(time: u32) -> (DayPart, u32) {
    let ends = |part: DayPart| DAY[..=part.index()].iter().sum::<u32>();
    let part = DayPart::ALL.iter().copied().find(|part| time < ends(*part)).unwrap_or(DayPart::Night);
    (part, ends(part) - time)
}

/// How dark it is at this time, permille.
fn darkness(time: u32) -> i32 {
    let begins = DAY_TICKS - DAY[DayPart::Night.index()];
    let between = |from: u32, to: u32| way(time.cast_signed(), from.cast_signed(), to.cast_signed());
    between(begins - NIGHT_FALLS, begins) - between(DAY_TICKS - NIGHT_LIFTS, DAY_TICKS)
}

impl Sim {
    /// The part of the day after so many ticks from now.
    pub(crate) fn part_in(&self, ticks: u32) -> DayPart {
        part_of((self.sky.time + ticks) % DAY_TICKS).0
    }

    /// The part of the day it is, and ticks until the next one.
    pub(crate) fn part_of_day(&self) -> (DayPart, u32) {
        part_of(self.sky.time)
    }

    pub(crate) fn day_time(&self) -> u32 {
        self.sky.time
    }

    pub(crate) fn night(&self) -> i32 {
        darkness(self.sky.time)
    }

    /// The same after so many ticks from now.
    pub(crate) fn night_in(&self, ticks: u32) -> i32 {
        darkness(if self.light_stays() { self.sky.time } else { (self.sky.time + ticks) % DAY_TICKS })
    }

    /// The same for a leg we are not on yet, for whoever sets foot on it after `begins`
    /// ticks and walks through it at this speed without a halt.
    pub(crate) fn nights_on(&self, leg: &Leg, last: bool, begins: u32, speed: i32) -> impl Fn(u32) -> i32 + use<> {
        let time = (self.sky.time + begins) % DAY_TICKS;
        let until_day = (DAY_TICKS + DAY[DayPart::Morning.index()] - time) % DAY_TICKS;
        let lit = (share(leg.length, LIGHT_BY) / speed).cast_unsigned();
        move |ticks| {
            let passed = if last { ticks.max(until_day * ticks / lit) } else { ticks };
            let stays = last && (part_of(time).0 == DayPart::Day || passed >= until_day);
            if stays { 0 } else { darkness((time + passed) % DAY_TICKS) }
        }
    }

    /// Ticks until it is lighter than that, 0 if it is.
    pub(crate) fn dark_for(&self, darkness: i32) -> u32 {
        (0..DAY_TICKS).find(|ticks| self.night_in(*ticks) < darkness).unwrap_or(0)
    }

    pub(super) fn turn_day(&mut self) {
        if self.light_stays() {
            return;
        }
        let (_, left) = part_of(self.sky.time);
        // One part after the other, so that each of them is told.
        let passes = self.time_passes().min(left);
        self.sky.time = (self.sky.time + passes) % DAY_TICKS;
        let (part, _) = part_of(self.sky.time);
        if passes == left {
            self.begin_part(part);
        }
        if part == DayPart::Night {
            self.sleep_or_walk();
        }
    }

    fn begin_part(&mut self, part: DayPart) {
        match part {
            DayPart::Morning => self.wake_up(),
            // The next evening is one of its own.
            DayPart::Day => self.sky.sat = false,
            DayPart::Evening => {}
            DayPart::Night => self.wait_for_light(),
        }
        let (lamps, sleepless) = (self.people.len() as u32, self.sky.sleepless);
        self.events.push(Event::DayTurns { part, lamps, sleepless });
    }

    /// Ticks of the day that pass in one of ours. On the last leg a night goes by as
    /// fast as we walk, or whoever hurries would stand before the gate in the dark.
    fn time_passes(&self) -> u32 {
        if !self.route.last_leg() {
            return 1;
        }
        let leg = &self.route.leg;
        let until_day = (DAY_TICKS + DAY[DayPart::Morning.index()] - self.sky.time) % DAY_TICKS;
        let walk = leg.start + share(leg.length, LIGHT_BY) - self.beast.x;
        let speed = i64::from(self.beast.speed);
        let needed = i64::from(until_day) * speed / i64::from(walk.max(1));
        needed.clamp(1, until_day.into()) as u32
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_part_of_the_day_follows_the_one_before() {
        let parts: Vec<DayPart> = (0..DAY_TICKS).map(|time| part_of(time).0).collect();
        for part in DayPart::ALL {
            let lasts = parts.iter().filter(|now| *now == part).count() as u32;
            assert_eq!(lasts, DAY[part.index()], "{part:?}");
        }
        assert!(parts.is_sorted());
        assert_eq!(part_of(DAY_TICKS - 1), (DayPart::Night, 1));
    }

    #[test]
    fn it_is_only_dark_at_night_and_never_all_at_once() {
        let mut before = darkness(DAY_TICKS - 1);
        for time in 0..DAY_TICKS {
            let (now, (part, _)) = (darkness(time), part_of(time));
            assert!((now - before).abs() <= 5, "from {before} to {now} at {time}");
            assert!(now == 0 || matches!(part, DayPart::Evening | DayPart::Night), "{now} at {time}");
            before = now;
        }
        assert_eq!(darkness(DAY_TICKS - DAY[DayPart::Night.index()]), 1_000);
    }
}
