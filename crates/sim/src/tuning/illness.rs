//! Illness in numbers: where the Gray Fever comes from, how it goes, who catches
//! it and what helps.

use crate::api::Ailment;

/// How an ailment goes: severity per tick, of [`super::FULL`].
pub struct AilmentSpec {
    /// What it gains before anybody can tell, on one's feet, and in a bed or by the
    /// fire with nobody there.
    pub hides: i32,
    pub walks: i32,
    pub alone: i32,
    /// What it loses with somebody at the bedside.
    pub watched: i32,
    /// In a bed apart from the healthy it burns itself out: ticks that takes under the
    /// yellow rag as long as somebody watches at the door, and in an Infirmary with a
    /// keeper. Under the rag it still rises until then, so for some it comes too late.
    pub rag: i32,
    pub ward: i32,
    /// What a herb takes off it at once. Whoever is below the bound then is well: the
    /// sooner, the fewer herbs.
    pub herb: i32,
    pub gone_below: i32,
}

/// In the order of [`Ailment::ALL`]: the Gray Fever.
pub static AILMENTS: [AilmentSpec; Ailment::ALL.len()] = [AilmentSpec {
    hides: 190,
    walks: 556,
    alone: 300,
    watched: 280,
    rag: 1_500,
    ward: 1_000,
    herb: 200_000,
    gone_below: 50_000,
}];

/// How severe it is for whoever catches it, for whoever comes aboard with it, and
/// after the medicine from the plague cart.
pub const FEVER_BEGINS: i32 = 50_000;
pub const FEVER_ABOARD: i32 = 350_000;
pub const FEVER_IN_CART: i32 = 300_000;
/// Others catch it from the beginning, but only from here on do they cough, and
/// everybody can tell. From the second bound on they lie down, in a fight only from
/// the third.
pub const COUGHS_FROM: i32 = 200_000;
pub const LIES_FROM: i32 = 600_000;
pub const LIES_IN_FIGHT: i32 = 850_000;
/// Life that it takes per tick at its height.
pub const FEVER_KILLS: i32 = 900;
/// Ticks for which it does not rise any more after a herb.
pub const HERB_EASES: u32 = 200;
/// So many borders later whoever has got well can catch it again.
pub const IMMUNE_LEGS: u32 = 2;

/// So close to each other people breathe the same air, milli-units.
pub const SAME_AIR: i32 = 16_000;
/// Chance to catch it there, permille a second, and for whoever nurses them.
pub const CATCHES: i32 = 15;
pub const NURSE_CATCHES: i32 = 20;

/// How much slower they work at its height, permille, and what it takes from their
/// spirit.
pub const SLOW_ILL: i32 = 400;
pub const SPIRIT_ILL: i32 = 200;
/// Ticks from one fit of coughing to the next, and how long one lasts.
pub const COUGH_EVERY: u32 = 70;
pub const COUGH_LASTS: u32 = 12;

/// It breaks out by itself on this leg at the earliest, counting from 0, never on
/// two legs in a row, and not so close before a border.
pub const FEVER_LEG: u32 = 2;
pub const FEVER_PAUSE: u32 = 2;
pub const FEVER_BEFORE_BORDER: i32 = 1_200_000;
/// Chance that one of several travellers at a camp coughs where that may be, permille,
/// and how far from the middle of the camp they sit.
pub const CAMP_COUGHS: i32 = 300;
pub const COUGHS_ASIDE: i32 = 50_000;
/// Whoever is so close to somebody unburied breathes the air of the dead.
pub const AIR_OF_THE_DEAD: i32 = 60_000;

/// Ticks for which somebody sits at a bedside before they look after themselves, and
/// how far from the middle of the bed that can be, milli-units.
pub const WATCH_TICKS: i32 = 450;
pub const BESIDE_BED: i32 = 48_000;

/// Who goes alone: with a fever above this and spirit below that, so many ticks
/// after they have folded their blanket.
pub const FOLDS_FROM: i32 = 800_000;
pub const FOLDS_BELOW: i32 = 450_000;
pub const FOLDED_TICKS: u32 = 200;
/// How far ahead we meet them again, about one leg and a half, how much road there
/// must be behind that, and how many of them are alive then, permille.
pub const MEETS_AGAIN: i32 = 4_600_000;
pub const MEETS_BEFORE_GOAL: i32 = 1_500_000;
pub const LIVES_ALONE: i32 = 500;
/// The look of a cairn with our blanket on it, after those of all the others.
pub const CAIRN_WITH_BLANKET: u8 = 3;

/// Beds of an Infirmary, and how fast people get well there and under the yellow
/// rag with the sister from the Lazar House, permille.
pub const WARD_BEDS: usize = 3;
pub const SISTER_HEALS: i32 = 2_000;
