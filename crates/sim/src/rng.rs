//! Small deterministic random numbers (xoshiro128**).

use serde::{Deserialize, Serialize};

/// The state is kept in 32-bit words: saves pass through JavaScript, whose
/// numbers would silently round larger ones.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Rng([u32; 4]);

/// FNV-1a, also used for state hashes.
pub fn fnv(bytes: &[u8]) -> u64 {
    bytes.iter().fold(0xcbf2_9ce4_8422_2325, |hash, byte| (hash ^ u64::from(*byte)).wrapping_mul(0x0000_0100_0000_01b3))
}

impl Rng {
    /// Independent stream for a seed and a purpose.
    pub fn new(seed: [u32; 2], purpose: u32) -> Self {
        let mut mix = (u64::from(seed[0]) << 32 | u64::from(seed[1])) ^ (u64::from(purpose) << 17);
        let mut word = || {
            // splitmix64
            mix = mix.wrapping_add(0x9e37_79b9_7f4a_7c15);
            let mut z = mix;
            z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
            z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
            (z ^ (z >> 31)) as u32
        };
        Rng([word(), word(), word(), word() | 1])
    }

    pub fn next(&mut self) -> u32 {
        let s = &mut self.0;
        let result = s[1].wrapping_mul(5).rotate_left(7).wrapping_mul(9);
        let t = s[1] << 9;
        s[2] ^= s[0];
        s[3] ^= s[1];
        s[1] ^= s[2];
        s[0] ^= s[3];
        s[2] ^= t;
        s[3] = s[3].rotate_left(11);
        result
    }

    /// 0..n
    pub fn below(&mut self, n: u32) -> u32 {
        ((u64::from(self.next()) * u64::from(n)) >> 32) as u32
    }

    /// Both ends included.
    pub fn range(&mut self, (low, high): (i32, i32)) -> i32 {
        low + self.below((high - low + 1).cast_unsigned()).cast_signed()
    }

    pub fn chance(&mut self, permille: i32) -> bool {
        self.range((0, 999)) < permille
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn covers_the_whole_range_and_repeats_itself() {
        let mut a = Rng::new([1, 2], 3);
        let mut b = Rng::new([1, 2], 3);
        let mut seen = [0; 6];
        for _ in 0..6_000 {
            let value = a.range((0, 5));
            assert_eq!(value, b.range((0, 5)));
            seen[value as usize] += 1;
        }
        assert!(seen.iter().all(|&n| (800..1200).contains(&n)), "{seen:?}");
    }
}
