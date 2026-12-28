//! What a night is good for: the beast sleeps when it stands, and the town sits
//! down by the fire if it is let.

use crate::Sim;
use crate::api::{BeastMotion, DayPart, Encounter, Ending, Event, FireTale, Loss};
use crate::people::{Act, HEARTH_SEATS};
use crate::route::FrostStage;
use crate::tuning::*;

/// Walking on is no story.
fn is_worth_telling(ending: Ending) -> bool {
    let passes = |kind: &Encounter| choices(*kind).last().is_some_and(|answer| answer.good.0 == ending);
    !Encounter::ALL.iter().any(passes)
}

impl Sim {
    // -------------------------------------------------- the beast sleeps

    /// Called in every tick in which it can sleep.
    pub(crate) fn sleep_or_walk(&mut self) {
        let lies = matches!(self.beast.motion, BeastMotion::Resting | BeastMotion::Exhausted);
        self.sky.slept += u32::from(lies && self.beast.speed == 0);
    }

    /// Ticks it still has to lie tonight. The last night is as short as our way through
    /// it, so nobody expects it to sleep.
    pub(super) fn sleep_missing(&self) -> u32 {
        // Nor does anybody send it to bed while it dreams with open eyes.
        let counts = self.part_of_day().0 == DayPart::Night && !self.route.last_leg() && !self.dreams();
        if counts { BEAST_SLEEPS.saturating_sub(self.sky.slept) } else { 0 }
    }

    /// The night is over. One without sleep makes every step harder until it has had
    /// a better one.
    pub(super) fn wake_up(&mut self) {
        let slept = std::mem::take(&mut self.sky.slept) >= BEAST_SLEEPS;
        if !self.route.last_leg() {
            self.sky.sleepless = if slept { 0 } else { (self.sky.sleepless + 1).min(SLEEPLESS_MOST) };
        }
    }

    // ------------------------------------------------- the evening circle

    /// Ticks the beast still has to stand until everybody sits down by the fire.
    /// `None` if it is not the time for it, or something else is on our minds.
    pub(super) fn circle_in(&self) -> Option<u32> {
        let (part, left) = self.part_of_day();
        let time = match part {
            DayPart::Evening => true,
            // Whoever has begun in time may come to the end of it.
            DayPart::Night => {
                let early = self.sky.stood > 0 || DAY[part.index()] - left < CIRCLE_LATEST;
                early && !self.dry_come_tonight()
            }
            DayPart::Morning | DayPart::Day => false,
        };
        (time && !self.sky.sat && self.at_ease()).then(|| CIRCLE_STANDS - self.sky.stood)
    }

    /// Nothing threatens us, nothing asks for an answer, and most of us have eaten.
    fn at_ease(&self) -> bool {
        let upset = matches!(self.beast.motion, BeastMotion::Bristling | BeastMotion::Shaking);
        let starving = self.people.iter().filter(|person| person.fed == 0 && !person.blooms()).count();
        let hungry = starving * CIRCLE_STARVES > self.people.len();
        let busy = upset || hungry || self.in_danger() || self.tales.asks() || self.storms();
        !busy && self.sky_may_speak() && self.route.frost == FrostStage::Far && self.people.len() > 1
    }

    /// They come together while the beast stands, and nobody disturbs them.
    pub(crate) fn gathers(&self) -> bool {
        self.sky.stood > 0
    }

    pub(super) fn gather_circle(&mut self) {
        let Some(left) = self.circle_in().filter(|_| self.beast.speed == 0) else {
            self.sky.stood = 0;
            return;
        };
        self.sky.stood += 1;
        if left == 1 {
            self.sit_down();
        }
    }

    fn sit_down(&mut self) {
        (self.sky.stood, self.sky.sat) = (0, true);
        self.grief = 0;
        self.joy = (self.joy + CIRCLE_CHEERS * 1_000).min(JOY_MAX * 1_000);
        for index in 0..self.people.len() {
            self.people[index].mourns = 0;
            let person = self.people[index];
            if person.act.leisure() && person.on_back() && person.gone.is_none() {
                let x = self.free_spot(&person, self.hearth_x(), 0, &HEARTH_SEATS);
                self.people[index].act = Act::Sit { x, left: self.rng.range(CIRCLE_SITS) };
            }
        }
        let tale = self.tale_for_tonight();
        self.sky.told.push(tale.clone());
        self.events.push(Event::EveningCircle { tale });
    }

    /// What has not been told yet comes first, one of the dead before our own deeds.
    fn tale_for_tonight(&mut self) -> FireTale {
        let lives = |loss: Loss| matches!(loss, Loss::GaveUp | Loss::Given | Loss::Turned);
        // Of a name we have sold nobody knows anything any more.
        let dead = self.record.book.iter().rev().filter(|entry| !entry.sold).filter_map(|entry| {
            let loss = entry.fate.filter(|loss| !lives(*loss))?;
            Some(FireTale::Dead { name: entry.name.clone(), loss })
        });
        let deeds = self.record.tales.iter().rev().copied().filter(|ending| is_worth_telling(*ending));
        let all: Vec<FireTale> = dead.chain(deeds.map(|ending| FireTale::Choice { ending })).collect();
        if let Some(fresh) = all.iter().find(|tale| !self.sky.told.contains(tale)) {
            return fresh.clone();
        }
        // A good one is told more than once.
        let again = self.rng.below(all.len().max(1) as u32) as usize;
        all.get(again).cloned().unwrap_or(FireTale::Road)
    }
}
