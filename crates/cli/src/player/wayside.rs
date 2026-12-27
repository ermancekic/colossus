//! How the players answer what lies by the wayside.

use super::habits::Taste;
use super::{Player, View};
use colossus_sim::api::{ChoiceHud, Command, Gift, Good, WaysideState};

/// Ticks it takes to read a card.
const READING: u32 = 30;

impl Player {
    pub(super) fn answer(&mut self, view: &View, todo: &mut Vec<Command>) {
        let Some(card) = view.hud.encounter.as_ref().filter(|card| card.state == WaysideState::Open) else {
            self.reading = None;
            return;
        };
        let since = *self.reading.get_or_insert(view.hud.tick);
        if view.hud.tick < since + READING {
            return;
        }
        let taste = self.habits.taste;
        let open: Vec<usize> = (0..card.choices.len()).filter(|index| card.choices[*index].blocked.is_none()).collect();
        let whim = open.iter().map(|_| self.random.below(100) as i32).collect::<Vec<i32>>();
        let best = open.iter().zip(whim).max_by_key(|(index, whim)| {
            let choice = &card.choices[**index];
            match taste {
                Taste::Weighs => worth(view, choice),
                // The kind answer more often than not.
                Taste::Feels => (choice.spirit + choice.mood) / 3 + choice.people.0 * 15 - choice.red / 3 + whim,
                Taste::Takes => {
                    let won: i32 = choice.goods.iter().zip(choice.cost).map(|(won, paid)| won - paid * 2).sum();
                    won * 10 + choice.people.0 * 30
                }
                Taste::Fights => {
                    worth(view, choice) + choice.foes.iter().map(|foes| foes.count.cast_signed() * 22).sum::<i32>()
                }
                Taste::Bleeds => worth(view, choice) + choice.red + if choice.life.is_some() { 60 } else { 0 },
                Taste::Whim => *whim,
            }
        });
        if let Some((index, _)) = best {
            todo.push(Command::Decide { choice: *index as u8 });
        }
    }
}

/// What an answer is worth right now, as far as the card tells it.
fn worth(view: &View, choice: &ChoiceHud) -> i32 {
    let hud = view.hud;
    let room = hud.stores.capacity - hud.stores.used;
    let won = |good: &Good| choice.goods[good.index()].min(room) - choice.cost[good.index()];
    let goods: i32 = Good::ALL.iter().map(|good| won(good) * view.price(*good)).sum();
    let beds = hud.people.beds.cast_signed() - view.people();
    let company = choice.people.0.min(beds + 1).max(0) * 40;
    // Whoever stays with the sister cannot make anybody else ill, and one is as good as
    // lost here if nobody looks after them.
    let relief = choice.gifts.iter().filter(|gift| gift.gift == Gift::Relief).count() as i32;
    let alone = hud.fever.as_ref().map_or(0, |fever| fever.alone.cast_signed());
    let relief = relief * (alone * 45 + choice.people.0 * 20);
    let haste = if hud.frost.distance < 1_000 { 4 } else { 1 };
    let body = choice.health * if hud.beast.health < 600 { 2 } else { 1 } / 4;
    let feelings = (choice.spirit + choice.mood) / 4 - choice.red / 5;
    let danger: i32 = choice.foes.iter().map(|foes| foes.count.cast_signed() * 12).sum();
    let risk = choice.odds.map_or(1_000, |odds| 1_000 - odds);
    goods + company + relief + body + feelings + (choice.frost / 20 - choice.stand.cast_signed() / 16) * haste
        - danger * risk / 1_000
        - if choice.life.is_some() { 120 } else { 0 }
}
