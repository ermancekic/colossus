//! Compact per-tick picture for the renderer: one flat `i32` buffer.
//!
//! The header has fixed slots, then come tables with fixed strides.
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

pub const FRAME_VERSION: i32 = 12;

/// Ticks between the command to stomp and the blow, see `Head::Stomp`.
pub const STOMP_HITS: i32 = crate::tuning::STOMP_RISE;
/// The same for a toss of the horns, and how long a roar lasts.
pub const TOSS_HITS: i32 = crate::tuning::TOSS_RISE;
pub const ROAR_LASTS: i32 = crate::tuning::ROAR_LASTS;
/// How long a fire on the road stands, ticks, and how far it reaches from its
/// middle to both sides, milli-units.
pub const ROAD_FIRE_LASTS: u32 = crate::tuning::ROAD_FIRE_TICKS;
pub const ROAD_FIRE_HALF: i32 = crate::tuning::ROAD_FIRE_HALF;
/// Ticks of each part of the day, in the order of `DayPart`, and of a whole one.
pub const DAY: [u32; 4] = crate::tuning::DAY;
pub const DAY_TICKS: u32 = crate::tuning::DAY_TICKS;
/// Heat from which on every step is harder, gardens wilt, people drop, and nobody
/// climbs down any more, permille.
pub const HEAT_STEPS: [i32; 4] = [
    crate::tuning::HEAT_TELLS / 1_000,
    crate::tuning::HEAT_WILTS / 1_000,
    crate::tuning::HEAT_FELLS / 1_000,
    crate::tuning::HEAT_KEEPS / 1_000,
];
/// Strength below which the beast breaks through the sand if it runs, permille.
pub const HASTE_NEEDS: i32 = crate::tuning::HASTE_NEEDS / 1_000;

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
        FoesAt,
        FoesLen,
        ShotsAt,
        ShotsLen,
        ChainsAt,
        ChainsLen,
        BodiesAt,
        BodiesLen,
        CairnsAt,
        CairnsLen,
        WaysideAt,
        WaysideLen,
        CompanionsAt,
        CompanionsLen,
        FrontsAt,
        FrontsLen,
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
        /// 0, or ticks since the blow began, counting from 1. The horns hit at
        /// `TOSS_HITS`. For shaking on command see `Motion`.
        Toss,
        Roar,
        /// Free hands are under arms.
        Arms,
        /// Permille of the wyrm's strength, 0 while there is none.
        Wyrm,
        /// Ticks the fire on the road behind us still burns, 0 if there is none,
        /// and the world position of its middle, milli-units.
        RoadFire,
        RoadFireX,
        /// Permille: how much those who sleep in the Fallen City have heard of us. -1
        /// where nobody listens: in an empty city and everywhere else.
        Stir,
        /// 1 while all of us stand still and hold our breath.
        Breath,
        /// Ticks since the beginning of the morning, up to `DAY_TICKS`. Never to be
        /// mixed between two ticks: the sun would run back at the end of the night.
        DayTime,
        /// Permille of darkness.
        Night,
        /// So many of us live, and so many lamps burn at night. In the table of
        /// residents they come before all others.
        Lamps,
        /// Permille, negative when it is cold, without the frost.
        Warmth,
        /// 0 none, 1 + `Weather`, from the moment it can be seen on the road ahead.
        Weather,
        /// Permille of it at the beast.
        WeatherPower,
        /// World positions of its edges, milli-units.
        WeatherFrom,
        WeatherTo,
        /// Permille, negative against the way we walk.
        Wind,
        /// Ticks until the next gust, -1 if none comes.
        Gust,
        /// How far one sees from the beast's centre, milli-units.
        Sight,
        /// A single light by the road ahead at night: 0 none, 1 + `LoneLight`, and
        /// its world position, milli-units.
        Light,
        LightX,
        /// Permille: how hot the Dune Sea has made us. -1 where no sun does that.
        Heat,
        /// World position up to which the first light of the morning has come, milli-units,
        /// while it runs across the dunes from ahead of us, 0 at any other time.
        Dawn,
        /// 1 while the edge of the Sporewood calls those who are in bloom.
        EdgeCalls,
        /// Ticks until the next wave goes over us in a deep, -1 if none comes.
        Wave,
        /// 1 while a very good chair stands by our fire, 2 while whoever has brought it sits
        /// in it.
        Chair,
        MarksAt,
        MarksLen,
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
        /// 0 nothing, 1 + `Good`, and one more: their folded blanket.
        Carry,
        /// 0..=2, picks hair and skin.
        Look,
        /// 0 none, 1 + `Job`.
        Job,
        /// `Thought`.
        Thought,
        /// Permille. Travellers are never wounded.
        Health,
        /// 0 for the healthy, 1 + `Ailment` for whoever coughs, and how bad it is,
        /// permille.
        Ill,
        Severity,
        /// Permille: 1000 in bloom, less while it falls off.
        Bloom,
        /// Permille of the strength that is left for swimming, 0 for whoever does not have to.
        Swims,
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
        /// Bit 0 marked, bit 1 in reach, bit 2 being worked on, bit 3 a mirage, bit 4 a
        /// single thing that drifts by.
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
        /// bit 3 rope down (lift only), bit 4 being improved, together with bit 1,
        /// bit 5 the yellow rag hangs here.
        Flags,
        /// Permille: stock of a store, growth of a garden, how far a ballista
        /// is wound up (full: ready to shoot) or a kettle heated.
        Fill,
        Workers,
        /// Permille, 0 if it does not burn.
        Fire,
        /// 1 once it has been improved. Until that is done it looks as before.
        Grade,
        /// What grows on the roof: 0 nothing, otherwise 1000 times its `CapStage` and how
        /// far it is on the way to the next one, permille.
        Cap,
    }
}

slots! {
    /// Everything hostile that is alive, hounds included.
    FoeSlot {
        Id,
        /// `FoeKind`.
        Kind,
        /// `Place`. `X` and `H` are read as for residents: `Rope` is the
        /// climber's own rope on the flank, straight up from the ground at `X`.
        Place,
        X,
        H,
        /// `FoeAct`, and the ticks since it began.
        Act,
        Age,
        /// 1 looks in walking direction, -1 back.
        Dir,
        /// Permille of its full strength.
        Hp,
        /// 0..=1, picks one of two looks. One of the Dry has the second one once it has
        /// drunk.
        Look,
        /// 0 nothing, 1 + `Good`.
        Carry,
        /// 1 while it means harm, 0 for whoever gives up, runs or eats.
        Hostile,
    }
}

slots! {
    /// Everything that flies through the air because somebody has thrown or shot it.
    ShotSlot {
        Id,
        /// `ShotKind`.
        Kind,
        /// World position and height over the ground, milli-units.
        X,
        H,
        /// Way in the tick that comes next, milli-units.
        Vx,
        Vh,
        /// Who has thrown it: the hook and the harpoon trail a rope from there.
        From,
    }
}

slots! {
    /// A chain between the beast and a war cart.
    ChainSlot {
        Id,
        /// Id of the cart in the table of foes.
        Cart,
        /// Where the harpoon sits: seen from the beast's centre, and over the ground.
        X,
        H,
        /// Permille that still hold.
        Holds,
    }
}

slots! {
    /// Somebody dead, one of ours or a foe.
    BodySlot {
        Id,
        /// Id of the resident, 0 for a foe.
        Person,
        /// 0 for one of ours, 1 + `FoeKind`.
        Foe,
        /// `Place`, `X` and `H` as for residents. `Rope`: on the way down to the road.
        Place,
        X,
        H,
        /// 0 none, 1 + `Job`.
        Job,
        Look,
        Dir,
        /// Ticks since death.
        Age,
        Shrouded,
        /// Lies in somebody's arms, who is drawn with `Doing::Bear`.
        Borne,
        /// How far the moss has got before they get up, permille.
        Moss,
    }
}

slots! {
    /// A grave by the wayside.
    CairnSlot {
        Id,
        /// World position, milli-units.
        X,
        /// 0..=2, picks one of three looks, 3 has a blanket on it.
        Look,
    }
}

slots! {
    /// What stands by the wayside, at most one record.
    WaysideSlot {
        /// `Encounter`.
        Kind,
        /// World position of its foot, milli-units. The sled that we have turned around
        /// comes along until the border.
        X,
        /// `WaysideState`, and the ticks since it began.
        State,
        Age,
        /// 0 none, 1 + the answer that was given.
        Choice,
        /// 0 none, 1 + `Ending`.
        Ending,
    }
}

slots! {
    /// Somebody who walks along with the beast for a while.
    CompanionSlot {
        /// `CompanionKind`.
        Kind,
        /// World position, always on the ground.
        X,
        /// `CompanionAct`, and the ticks since it began.
        Act,
        Age,
        /// 1 looks in walking direction, -1 back.
        Dir,
        /// Permille of its life.
        Hp,
    }
}

slots! {
    /// What stands along the street of the Fallen City, from tail to head.
    FrontSlot {
        /// Its place in whole units: nothing else stands there.
        Id,
        /// World position of its middle, milli-units.
        X,
        /// 0..=2 picks one of three houses, 3 is an arch across the street.
        Look,
        /// World position of the door, that of the middle for an arch.
        Door,
    }
}

slots! {
    /// A place along the way that is no site, see `MarkKind`.
    MarkSlot {
        /// `MarkKind`.
        Kind,
        /// World position of its middle, milli-units.
        X,
        /// From one end to the other, milli-units. 0 for what has none.
        Width,
        /// `MarkState`.
        State,
        /// Of a deep: what it lets pass once we are there, and so much we are too heavy for
        /// it, permille of the comfortable load.
        Holds,
        Over,
    }
}
