//! Names of people and beasts.

use crate::rng::Rng;
use serde::{Deserialize, Serialize};

pub const BEASTS: [&str; 8] = ["Zottel", "Borke", "Alma", "Grummel", "Farn", "Mumpitz", "Wolke", "Bramme"];

const PEOPLE: [&str; 72] = [
    "Mila", "Jorn", "Tove", "Emil", "Runa", "Arne", "Lotte", "Bosse", "Frida", "Ole", "Svea", "Henk", "Ida", "Kalle",
    "Greta", "Nils", "Maja", "Fiete", "Alva", "Till", "Enna", "Birk", "Juna", "Sören", "Hedda", "Lasse", "Ylva",
    "Piet", "Merle", "Aksel", "Wanda", "Joost", "Smilla", "Thure", "Elin", "Knut", "Romy", "Halvar", "Liv", "Bruno",
    "Dagny", "Matti", "Silja", "Hauke", "Nora", "Egil", "Pina", "Veit", "Astrid", "Momme", "Leni", "Ragnar", "Tilda",
    "Jasper", "Oda", "Finn", "Berit", "Malte", "Gesa", "Torben", "Inga", "Ruben", "Selma", "Kjell", "Antje", "Levi",
    "Marit", "Anton", "Swantje", "Ivar", "Thea", "Mats",
];

const COUNT: u32 = PEOPLE.len() as u32;

/// Order in which newcomers get their names, different in every game.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Order {
    start: u32,
    step: u32,
}

impl Order {
    pub fn new(rng: &mut Rng) -> Self {
        // Steps without a common factor with the length visit every name once.
        const STEPS: [u32; 8] = [5, 7, 11, 13, 17, 19, 23, 25];
        Order { start: rng.below(COUNT), step: STEPS[rng.below(STEPS.len() as u32) as usize] }
    }

    pub fn nth(self, id: u32) -> u32 {
        (id % COUNT * self.step + self.start) % COUNT + id / COUNT * COUNT
    }
}

/// After one round through the list the names come back with a numeral, as in
/// any proud family.
pub fn person(number: u32) -> String {
    let name = PEOPLE[(number % COUNT) as usize];
    match number / COUNT {
        0 => name.to_string(),
        round => format!("{name} {}", "I".repeat((round.min(4) + 1) as usize)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nobody_shares_a_name() {
        let order = Order::new(&mut Rng::new([7, 7], 0));
        let mut names: Vec<String> = (1..200).map(|id| person(order.nth(id))).collect();
        names.sort();
        names.dedup();
        assert_eq!(names.len(), 199);
    }
}
