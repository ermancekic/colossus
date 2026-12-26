//! What the town owns, and how fast it changes.

use crate::api::{Good, Goods};
use serde::{Deserialize, Serialize};

const WINDOW: u32 = 100;
/// The trend is kept in sixteenths so that slow changes do not round away.
const FINE: i32 = 16;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Stores {
    pub amounts: Goods,
    /// Food the keepers leave to the people.
    pub reserve: u16,
    /// Won and used since the last look.
    flow: Goods,
    trend: Goods,
}

impl Stores {
    pub fn new(amounts: Goods, reserve: u16) -> Self {
        Stores { amounts, reserve, flow: [0; 4], trend: [0; 4] }
    }

    pub fn get(&self, good: Good) -> i32 {
        self.amounts[good.index()]
    }

    pub fn used(&self) -> i32 {
        self.amounts.iter().sum()
    }

    /// Stores what fits and returns how much that was.
    pub fn add(&mut self, good: Good, amount: i32, capacity: i32) -> i32 {
        let stored = amount.min(capacity - self.used()).max(0);
        self.amounts[good.index()] += stored;
        self.flow[good.index()] += stored;
        stored
    }

    /// Uses up to `amount` and returns how much there was.
    pub fn take(&mut self, good: Good, amount: i32) -> i32 {
        let taken = amount.min(self.get(good)).max(0);
        self.amounts[good.index()] -= taken;
        self.flow[good.index()] -= taken;
        taken
    }

    /// Overboard, by the player's choice, so not part of the trend.
    pub fn discard(&mut self, good: Good, amount: i32) {
        let have = &mut self.amounts[good.index()];
        *have = (*have - amount).max(0);
    }

    pub fn missing(&self, cost: Goods) -> Goods {
        std::array::from_fn(|good| (cost[good] - self.amounts[good]).max(0))
    }

    /// What is left once this has been paid.
    pub fn after(&self, cost: Goods) -> Goods {
        std::array::from_fn(|good| (self.amounts[good] - cost[good]).max(0))
    }

    /// Building and tearing down are single events, not part of the trend.
    pub fn pay(&mut self, cost: Goods) {
        for (amount, cost) in self.amounts.iter_mut().zip(cost) {
            *amount -= cost;
        }
    }

    pub fn refund(&mut self, goods: Goods, capacity: i32) {
        for (index, amount) in goods.into_iter().enumerate() {
            self.amounts[index] += amount.min(capacity - self.used()).max(0);
        }
    }

    /// Loses the share `part / whole` of everything.
    pub fn lose(&mut self, part: i32, whole: i32) {
        for amount in &mut self.amounts {
            *amount -= *amount * part / whole.max(1);
        }
    }

    /// Throws away what no longer fits, evenly.
    pub fn squeeze(&mut self, capacity: i32) {
        let used = self.used();
        if used > capacity {
            self.amounts = self.amounts.map(|amount| amount * capacity / used);
        }
    }

    pub fn watch(&mut self, tick: u32) {
        if tick.is_multiple_of(WINDOW) {
            let per_minute = (600 / WINDOW).cast_signed() * 10 * FINE;
            for (trend, flow) in self.trend.iter_mut().zip(&mut self.flow) {
                *trend += (*flow * per_minute - *trend) / 5;
                *flow = 0;
            }
        }
    }

    /// Tenths per minute.
    pub fn trend(&self) -> Goods {
        self.trend.map(|value| value / FINE)
    }
}
