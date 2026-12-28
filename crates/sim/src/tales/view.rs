//! What the interface and the picture get to know about encounters.

use super::{Wayside, costs_one, halt};
use crate::Sim;
use crate::api::*;
use crate::frame::{CompanionSlot, WaysideSlot};
use crate::people::Resident;
use crate::tuning::*;

fn who(person: &Resident) -> Person {
    Person { id: person.id, name: person.name() }
}

impl Sim {
    pub(crate) fn encounter_hud(&self) -> Option<EncounterHud> {
        let wayside = self.tales.wayside.filter(|wayside| wayside.x <= self.seen())?;
        let ahead = wayside.x - self.beast.x;
        let open = wayside.state == WaysideState::Open;
        let road = (ahead + TALE_CLOSES).max(0);
        Some(EncounterHud {
            kind: wayside.kind,
            state: wayside.state,
            ahead: ahead / 1_000,
            left: (open && self.beast.speed > 0).then(|| (road / self.beast.speed).cast_unsigned()),
            window: if open { (road / ((TALE_OPENS + TALE_CLOSES) / 1_000)).min(1_000) } else { 0 },
            arrives: match wayside.state {
                WaysideState::Waiting => self.steady_ticks(ahead - TALE_OPENS),
                WaysideState::Busy => self.ticks_to_halt(ahead - halt(wayside.kind)),
                _ => 0,
            },
            busy: wayside.left,
            choice: wayside.choice,
            ending: wayside.ending,
            dead: wayside.about.and_then(|id| self.named(id)).filter(|named| named.fate.is_some()).cloned(),
            choices: choices(wayside.kind).iter().map(|answer| self.choice_hud(&wayside, answer)).collect(),
        })
    }

    /// At the steady pace, so that it does not jump.
    fn steady_ticks(&self, way: i32) -> u32 {
        (way.max(0) / self.route.leg.climbs(PACE_SPEED[Pace::Steady.index()])).cast_unsigned()
    }

    /// `way` until the brakes, and then what they take.
    fn ticks_to_halt(&self, way: i32) -> u32 {
        let speed = self.beast.speed;
        if speed == 0 { 0 } else { (way.max(0) / speed + speed / ACCELERATION).cast_unsigned() }
    }

    fn choice_hud(&self, wayside: &Wayside, answer: &Choice) -> ChoiceHud {
        let deal = &answer.good.1;
        let blocked = match wayside.state {
            WaysideState::Waiting | WaysideState::Open => self.may_choose(answer).err(),
            _ => Some(Reject::NothingAsked),
        };
        let cost = self.price(answer);
        let paid: i32 = cost.iter().sum();
        let room = self.town.capacity() - self.stores.used() + paid;
        ChoiceHud {
            cost,
            life: self.called(wayside, answer.whom),
            odds: (answer.odds < 1_000).then(|| self.odds(answer)),
            stand: answer.stand,
            foes: self.attackers(answer.threat),
            blocked,
            goods: deal.goods,
            people: match answer.good.0 {
                Ending::LazarLeft => (-self.may_be_left(), -self.may_be_left()),
                _ if answer.whom == Whom::Weakest => (-1, -1),
                _ => deal.people,
            },
            spirit: deal.spirit,
            mood: deal.mood,
            health: deal.health,
            stamina: deal.stamina,
            red: deal.red,
            frost: deal.frost.signum() * self.route.frost_ticks(deal.frost.abs() * 1_000).cast_signed(),
            gifts: self.gifts_at(answer.good.0, wayside.x),
            risks: answer.bad.map_or_else(Vec::new, |(ending, _)| {
                let promised = self.gifts_at(answer.good.0, wayside.x);
                let more = self.gifts_at(ending, wayside.x).into_iter().filter(|gift| !promised.contains(gift));
                // How it ended names them, but before that nobody knows whom it will be.
                costs_one(ending)
                    .then_some(GiftHud { gift: Gift::Lost, ticks: 0, count: 0 })
                    .into_iter()
                    .chain(more)
                    .collect()
            }),
            wasted: (deal.goods.iter().sum::<i32>() - room).max(0),
            peril: self.peril(deal),
        }
    }

    /// Whether the beast can afford what it pays itself.
    fn peril(&self, deal: &Deal) -> Option<Peril> {
        let left = |has: i32, change: i32| if change < 0 { has + change * 1_000 } else { FULL };
        if left(self.beast.health, deal.health) <= 0 {
            Some(Peril::Death)
        } else if left(self.beast.stamina, deal.stamina) < LAST_STEPS {
            Some(Peril::Collapse)
        } else {
            None
        }
    }

    pub(crate) fn legacy_hud(&self) -> LegacyHud {
        let legacy = &self.tales.legacy;
        let surgeon = self.people.iter().find(|person| Some(person.id) == legacy.surgeon);
        let calf = legacy.calf.filter(|calf| calf.alive());
        LegacyHud {
            blades: legacy.blades,
            forge: legacy.forge,
            surgeon: surgeon.map(who),
            truce: legacy.truce,
            echo: legacy.echo,
            foresight: legacy.foresight,
            calf: calf.map(|calf| calf.hp / 1_000),
        }
    }

    pub(crate) fn draw_wayside(&self, frame: &mut Vec<i32>) {
        if let Some(wayside) = self.tales.wayside.filter(|wayside| wayside.x <= self.seen()) {
            let mut record = [0; WaysideSlot::STRIDE];
            let mut set = |slot: WaysideSlot, value: i32| record[slot as usize] = value;
            set(WaysideSlot::Kind, wayside.kind as i32);
            set(WaysideSlot::X, wayside.x);
            set(WaysideSlot::State, wayside.state as i32);
            set(WaysideSlot::Age, wayside.age.cast_signed());
            set(WaysideSlot::Choice, wayside.choice.map_or(0, |choice| 1 + i32::from(choice)));
            set(WaysideSlot::Ending, wayside.ending.map_or(0, |ending| 1 + ending as i32));
            frame.extend(record);
        }
    }

    pub(crate) fn draw_companions(&self, frame: &mut Vec<i32>) {
        if let Some(calf) = &self.tales.legacy.calf {
            let mut record = [0; CompanionSlot::STRIDE];
            let mut set = |slot: CompanionSlot, value: i32| record[slot as usize] = value;
            set(CompanionSlot::Kind, CompanionKind::Calf as i32);
            set(CompanionSlot::X, calf.x);
            set(CompanionSlot::Act, calf.act as i32);
            set(CompanionSlot::Dir, calf.dir);
            set(CompanionSlot::Age, calf.age.cast_signed());
            set(CompanionSlot::Hp, calf.hp / 1_000);
            frame.extend(record);
        }
    }
}
