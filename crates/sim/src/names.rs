//! Names of people and beasts.

use crate::rng::Rng;
use serde::{Deserialize, Serialize};

pub const BEASTS: [&str; 8] = ["Shaggs", "Bramble", "Mossback", "Bracken", "Thistle", "Rumble", "Heather", "Old Tam"];

const PEOPLE: [&str; 97] = [
    "Wren", "Tobin", "Hazel", "Rowan", "Ash", "Bryn", "Fern", "Alder", "Maud", "Edda", "Corwin", "Ivy", "Tansy",
    "Perrin", "Linnet", "Osric", "Briar", "Merle", "Hob", "Nell", "Piers", "Sorrel", "Garrick", "Tamsin", "Wilf",
    "Odo", "Juniper", "Robin", "Bess", "Alwin", "Clover", "Jory", "Marigold", "Hugh", "Elspeth", "Finch", "Rue",
    "Barnaby", "Willa", "Edric", "Poppy", "Cuthbert", "Meg", "Silas", "Dory", "Aldous", "Myrtle", "Rafe", "Lark",
    "Gilbert", "Una", "Basil", "Tam", "Bryony", "Godwin", "Olive", "Jonas", "Lettice", "Amos", "Damson", "Roderick",
    "Posy", "Walt", "Sabine", "Oswin", "Nettie", "Dunstan", "Avis", "Crispin", "Holly", "Ned", "Petra", "Aubrey",
    "Thea", "Lorcan", "Isolde", "Harker", "Mabel", "Reed", "Agnes", "Bertram", "Cecily", "Flint", "Ottilie", "Jasper",
    "Winnie", "Ansel", "Dilys", "Martin", "Rosalind", "Gideon", "Ada", "Kester", "Primrose", "Emmet", "Sybil",
    "Lowell",
];

const COUNT: u32 = PEOPLE.len() as u32;
/// For whoever has sold theirs.
pub const NAMELESS: u32 = u32::MAX;

/// For whoever sits down in the empty place at the table. Nobody else is called that.
pub const IDA: u32 = u32::MAX - 1;

/// Order in which newcomers get their names, different in every game.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Order {
    start: u32,
    step: u32,
}

impl Order {
    pub fn new(rng: &mut Rng) -> Self {
        // Their number is a prime, so every step visits every name once.
        Order { start: rng.below(COUNT), step: 5 + rng.below(30) }
    }

    pub fn nth(self, id: u32) -> u32 {
        (id % COUNT * self.step + self.start) % COUNT + id / COUNT * COUNT
    }
}

/// After one round through the list the names come back with a numeral, as in
/// any proud family.
pub fn person(number: u32) -> String {
    if number == NAMELESS {
        return "Somebody".into();
    }
    if number == IDA {
        return "Ida".into();
    }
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
