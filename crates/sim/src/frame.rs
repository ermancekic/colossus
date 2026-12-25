//! Compact per-tick picture for the renderer: one flat `i32` buffer.
//!
//! The header has fixed slots, then come four tables with fixed strides.
//! `cargo xtask wasm` writes the same indices as TypeScript constants, so
//! this file is the only place where the layout is defined.
//!
//! Units: positions are milli-units (1000 = one unit = one pixel at 1x).
//! `x` grows in walking direction, heights grow upwards.

macro_rules! slots {
    ($(#[$meta:meta])* $name:ident { $($(#[$vmeta:meta])* $variant:ident),+ $(,)? }) => {
        $(#[$meta])*
        #[derive(Clone, Copy, Debug, PartialEq, Eq)]
        #[repr(usize)]
        pub enum $name { $($(#[$vmeta])* $variant),+ }

        impl $name {
            /// Names in slot order, for the generated TypeScript constants.
            pub const NAMES: &'static [&'static str] = &[$(stringify!($variant)),+];
            /// Slots per record.
            pub const STRIDE: usize = Self::NAMES.len();
        }
    };
}

pub const FRAME_VERSION: i32 = 2;

/// Ticks between the command to stomp and the blow, see `Head::Stomp`.
pub const STOMP_HITS: i32 = crate::tuning::STOMP_RISE;

slots! {
    /// Header slots.
    Head {
        Version,
        Tick,
        /// Length of the used part of the buffer.
        Len,
        /// 0 running, 1 + `OutcomeKind` once the journey has ended.
        Outcome,
        /// World position of the beast's centre, milli-units.
        BeastX,
        /// Milli-units per tick.
        Speed,
        /// `Pace` the player asked for.
        Pace,
        /// `BeastMotion`.
        Motion,
        /// Ticks since the motion began.
        MotionAge,
        /// Planned ticks, 0 if open.
        MotionLen,
        Satiety,
        Stamina,
        Health,
        Mood,
        Anger,
        /// Permille, positive when the front is too heavy.
        Lean,
        /// Permille of the comfortable load.
        Load,
        /// Permille.
        Sway,
        Bracing,
        /// 0 none, 1 + `Wish`.
        Wish,
        /// World position of the frost, milli-units.
        FrostX,
        /// Permille.
        Cold,
        /// `Biome` of the current leg, and where it starts and ends (milli-units).
        Biome,
        LegStart,
        LegEnd,
        /// `Biome` of the previous and the chosen next leg, -1 if unknown.
        PrevBiome,
        NextBiome,
        /// World position of the goal, milli-units.
        GoalX,
        /// Offsets and counts of the tables below.
        ResidentsAt,
        ResidentsLen,
        SitesAt,
        SitesLen,
        BuildingsAt,
        BuildingsLen,
        HoundsAt,
        HoundsLen,
        /// Permille, and the stage that follows from it, 0..=3.
        Red,
        Stage,
        /// Bit sets over six fixed places on the flank, bit 0 near the tail,
        /// bit 5 near the neck: wounds that bleed, and those that have closed.
        Wounds,
        Scars,
        /// Ticks the beast is still driven on, 0 if it is not.
        Goaded,
        /// 0, or ticks since the forelegs rose for a stomp, counting from 1.
        /// They hit the ground with the event `stomped`, at `STOMP_HITS`.
        Stomp,
        /// Ticks until the Red Colossus takes a life itself, -1 while it wants none.
        Demand,
    }
}

slots! {
    /// One hound, always on the ground.
    HoundSlot {
        Id,
        /// World position, milli-units.
        X,
        /// `HoundState`.
        State,
        /// 1 looks in walking direction, -1 back.
        Dir,
        /// Ticks since it is in this state.
        Age,
    }
}

slots! {
    /// One person. Travellers at their camp and people who have just left the
    /// town are in this table too, always on the ground or on a rope;
    /// `Sim::resident` knows only those who belong to the town.
    ResidentSlot {
        Id,
        /// `Place`. `Back`, `Deck`, `Rope`, `Ladder` and `Inside` give `X`
        /// relative to the beast's centre, `Ground` and `Air` in the world.
        Place,
        X,
        /// `Rope`: permille from the ground (0) to the back (1000).
        /// `Ladder`: permille from the back to the deck.
        /// `Air`: milli-units above the ground. Otherwise 0.
        H,
        /// `Doing`.
        Doing,
        /// 1 looks in walking direction, -1 back.
        Dir,
        /// 0 nothing, 1 + `Good`.
        Carry,
        /// 0..=2, picks hair and skin.
        Look,
        /// 0 none, 1 + `Job`.
        Job,
        /// `Thought`.
        Thought,
    }
}

slots! {
    /// One site on the ground.
    SiteSlot {
        Id,
        /// `SiteKind`.
        Kind,
        /// World position, milli-units.
        X,
        Amount,
        Max,
        /// Bit 0 marked, bit 1 in reach, bit 2 being worked on.
        Flags,
        /// Picks one of several looks.
        Variant,
        /// `Biome` it belongs to.
        Biome,
    }
}

slots! {
    /// One building.
    BuildingSlot {
        Id,
        /// `BuildingKind`.
        Kind,
        /// Leftmost column, 0 is at the tail.
        Col,
        Level,
        /// Permille.
        Hp,
        /// Permille, 1000 when finished.
        Progress,
        /// Bit 0 working (altar: somebody kneels), bit 1 being built or moved, bit 2 lacks workers,
        /// bit 3 rope down (lift only).
        Flags,
        /// Permille: stock of a store, growth of a garden.
        Fill,
        Workers,
    }
}
