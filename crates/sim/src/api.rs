//! Everything that crosses the border of the simulation: commands in,
//! events and read-only views out. The frontend gets TypeScript types
//! generated from this file, so names here are names there.

use serde::{Deserialize, Serialize};

/// Derives shared by all border types.
macro_rules! border {
    ($(#[$meta:meta])* $vis:vis enum $name:ident $body:tt) => {
        #[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
        #[cfg_attr(feature = "ts", derive(ts_rs::TS))]
        $(#[$meta])*
        $vis enum $name $body
    };
    ($(#[$meta:meta])* $vis:vis struct $name:ident $body:tt) => {
        #[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
        #[cfg_attr(feature = "ts", derive(ts_rs::TS))]
        $(#[$meta])*
        $vis struct $name $body
    };
}

/// Small ordered enums that also serve as array indices.
macro_rules! kinds {
    ($(#[$meta:meta])* $name:ident { $($(#[$vmeta:meta])* $variant:ident),+ $(,)? }) => {
        $(#[$meta])*
        #[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
        #[cfg_attr(feature = "ts", derive(ts_rs::TS))]
        #[serde(rename_all = "snake_case")]
        #[repr(u8)]
        pub enum $name { $($(#[$vmeta])* $variant),+ }

        impl $name {
            pub const ALL: &'static [$name] = &[$($name::$variant),+];

            pub const fn index(self) -> usize {
                self as usize
            }
        }
    };
}

// ---------------------------------------------------------------- kinds

kinds! {
    /// What the player asks of the beast.
    Pace { Rest, Slow, Steady, Fast }
}

kinds! {
    Biome { Meadow, Highland, Ruins, Desert, Fungal, Sea }
}

kinds! {
    /// The one number a land has of its own. `Stir`: how much those who sleep in
    /// the Fallen City have heard of us. `Heat`: how hot the Dune Sea has made us.
    /// `Bloom`: so many of us are in bloom, and so many can hold somebody. `Draft`: our
    /// load, and how much of it the next deep of the Shallow Sea lets pass dry.
    Gauge { Stir, Heat, Bloom, Draft }
}

kinds! {
    /// What drives the number of a land. `Creaking`: houses on decks while we
    /// walk. `Breaking`: gatherers at wood and stone. `Growling`: a crimson or a
    /// goaded beast. `Ringing`: the bell of the Ringer. `Rain`: what it swallows of
    /// all the others. `Shade`: of the ribs. `FrostNear`: its clouds are a shade, too.
    /// `Resting`: while the beast stands our roofs sprout much faster. `Ripe`: caps on
    /// them that nobody has cut. `Hosts`: among us. `Dead`: ours, who will get up again.
    LandCause {
        Pace, Drum, Building, Creaking, Breaking, Fighting, Growling, Ringing, Rain,
        Sun, Shade, Night, FrostNear, Sandstorm,
        Resting, Ripe, Hosts, Dead,
    }
}

kinds! {
    /// Places along the way that are no sites. `Bell`: here the Ringer stands.
    /// `Ribs`: what is left of a colossus, and the only shade in the Dune Sea. `Deep`:
    /// here the water comes up to our planks.
    MarkKind { Bell, Ribs, Deep }
}

kinds! {
    /// `Idle` until we have woken it or got there, `Active` while it demands
    /// something of us, `Over` from then on.
    MarkState { Idle, Active, Over }
}

kinds! {
    /// Why nobody in the Fallen City gets up for now, however loud it is. `Edge`: on
    /// the first units they sleep too deep. `Answer`: something by the wayside waits
    /// for ours. `Wyrm`: while it is there they hear nothing else. `Border`: we are
    /// almost out.
    Lull { Edge, Answer, Wyrm, Border }
}

kinds! {
    Good { Wood, Stone, Food, Herbs }
}

/// Amounts per good, in the order of [`Good::ALL`].
pub type Goods = [i32; 4];

kinds! {
    BuildingKind {
        /// Heart of the town: small store, meals, company. One per game, cannot be removed.
        Hearth,
        Tent,
        House,
        Store,
        /// Rope lift: gatherers climb down and up here.
        Lift,
        Garden,
        Kitchen,
        /// Keepers' lodge: feeds, heals and soothes the beast.
        Lodge,
        Drum,
        Lookout,
        /// Raised deck that carries a second level.
        Deck,
        /// Blood altar: without it none of the three deeds is possible. One per town.
        Altar,
        /// Guards with spears: patrol the back and meet whoever climbs up.
        Guardhouse,
        /// Archers' nest: shoots what is in reach, further from a deck.
        Nest,
        /// Slow and heavy, for the big ones.
        Ballista,
        /// Pours burning pitch on whoever climbs up below it.
        Kettle,
    }
}

kinds! {
    /// How one building helps another that stands right beside it. `Hoist`: bigger loads for a
    /// rope beside a Storehouse. `Bolts`: a Ballista beside one is wound up faster. `Fresh`: more
    /// from a garden beside a Cookhouse. `Herbs`: some for the keepers next door to a garden.
    /// `Embers`: pitch beside a fire is hot sooner. `Warm`: whoever sleeps beside one is rested
    /// sooner. `Drill`: guards beside a drum strike faster. `Spotter`: archers beside a scout miss
    /// less.
    Bond { Hoist, Bolts, Fresh, Herbs, Embers, Warm, Drill, Spotter }
}

kinds! {
    Job { Gatherer, Gardener, Cook, Keeper, Drummer, Scout, Guard, Bowman }
}

kinds! {
    SiteKind { Grove, Berries, Rock, Herbs, Travellers }
}

kinds! {
    /// What the beast is doing right now.
    BeastMotion {
        Walking,
        /// Standing or lying because the player asked for a rest.
        Resting,
        /// Stopped by itself to eat grass.
        Grazing,
        /// Lay down by itself, too tired to go on.
        Exhausted,
        /// Winding up to shake: the last chance to calm it.
        Bristling,
        Shaking,
        Dead,
    }
}

kinds! {
    /// `Stroll`: to walk slowly for a while. `Horn`: to hear it.
    Wish { Rest, Snack, Scratch, Stroll, Horn }
}

kinds! {
    /// What brings a beast that lies exhausted back to its feet sooner. `Lighten`:
    /// every weight that is taken off its back.
    Help { Feed, Scratch, Lighten }
}

kinds! {
    /// Why the mood is what it is. `Rested`, `Fed`, `Soothed` can be positive.
    MoodCause { Fed, Rested, Balance, Load, Pace, Soothed, Cold, Pain, Memory, Cruelty, Weather }
}

kinds! {
    /// Where a resident is. Decides how `x` and `h` of a frame record are read.
    Place { Back, Deck, Ground, Rope, Ladder, Inside, Air }
}

kinds! {
    /// What a resident is doing. Decides the animation.
    /// `Limp` walks wounded, `Down` lies wounded, `Bear` carries one of the dead,
    /// `Kneel` is for the altar, `Tend` for somebody who lies there.
    /// `Watch`: sits by somebody ill.
    Doing {
        Idle, Walk, Run, Climb, Gather, Work, Build, Sleep, Eat, Sit, HoldOn, Fall, Wave, Cheer, Kneel,
        Fight, Limp, Down, Mourn, Bear, Tend, Cough, Watch,
        /// Has an arm around somebody in bloom who wants to go.
        Hold,
        /// In bloom: stands still and listens to the wood.
        Listen,
        /// Without a boat.
        Swim,
    }
}

kinds! {
    /// Topmost need, shown as a bubble over the head. `None` is the normal case.
    Thought { None, Hungry, Tired, Cold, Homeless, Afraid, Grieving, Happy, Wounded, Armed, Ill, Bloom }
}

kinds! {
    /// What somebody can fall ill with. `Fever`: the Gray Fever, which goes from one
    /// to the next.
    Ailment { Fever }
}

kinds! {
    /// Where somebody has a fever from: another `Person`, the `Camp` they came from,
    /// the medicine from the plague `Cart`, or the `Dead` who lay there too long.
    FeverSource { Person, Camp, Cart, Dead }
}

kinds! {
    /// Who looks after somebody ill: a `Friend` at the bedside, `Herbs` a moment ago,
    /// the others under the yellow `Rag`, or a keeper in the `Ward` of an Infirmary.
    Care { Nobody, Herbs, Friend, Rag, Ward }
}

kinds! {
    /// `ArrivedRed`: the goal is reached, but what arrives is the Red Colossus.
    OutcomeKind { Arrived, BeastDied, Abandoned, ArrivedRed }
}

impl OutcomeKind {
    /// Reached the goal, one way or the other.
    pub const fn arrived(self) -> bool {
        matches!(self, OutcomeKind::Arrived | OutcomeKind::ArrivedRed)
    }
}

kinds! {
    /// What a lost journey failed by, as seen from its last minutes. `Exhaustion`:
    /// no strength left. `Burden`: it had to carry too much. `Wounds` are those
    /// that we have opened ourselves.
    Downfall { Frost, Hunger, Exhaustion, Burden, Wounds, Foes, Hounds, NobodyLeft }
}

kinds! {
    /// What gives points. Of `Beast`, `Town`, `Goods` and `Lead` only what
    /// arrives counts. `Earlier`: all journeys with this beast before this one.
    Merit { Stretches, People, Beast, Town, Goods, Lead, Encounters, Wishes, Raids, Wyrm, Earlier }
}

kinds! {
    /// Why something fell off or somebody is gone.
    /// `Offered` at the altar, `Devoured` by the beast, `Torn` by hounds,
    /// `Slain` by blades, `Crushed` by boulders, `Pecked` by crows, `Swallowed`
    /// by the wyrm.
    /// `Stayed` with somebody who waved.
    Loss {
        Shaken, LeftBehind, Starved, Frozen, GaveUp, Fell, Offered, Devoured, Torn,
        Slain, Shot, Crushed, Burnt, Pecked, Swallowed,
        /// `Given` to the Marrow Clan, `Turned` against us, dead of the `Fever`.
        Given, Turned, Fever,
        /// Ill, and gone so that nobody else would catch it. `Nursed`: left at the Lazar
        /// House. `CameInSpring`: one of these two who came after us, as we know at the end.
        WentAlone, Nursed, CameInSpring,
        Stayed,
        /// In the Shallow Sea: nobody came for them in time, or the Herons did.
        Drowned, Taken,
    }
}

kinds! {
    FoeKind {
        Hound, Reaver, Archer, Butcher, Cart, Crow, Troll, Wyrm, Hushed, Ringer, Dry, Host, Heron, OldHeron,
    }
}

kinds! {
    /// What a foe is doing. Decides the animation; most names are tags of its
    /// picture. The slain move to the table of bodies.
    FoeAct {
        Idle, Walk, Run, Roll, Fly, Climb, Flee, Fall,
        /// A hook from below, or a boulder.
        Throw,
        /// Boulder over the head, about to be thrown.
        Lift,
        Shoot, Fight, Torch,
        /// Fills a sack with our goods.
        Rob,
        /// Over somebody it has killed.
        Cheer,
        /// Hacks into a leg of the beast.
        Hew,
        /// A crow comes down on somebody, or the wyrm vanishes into the earth.
        Dive,
        Peck, Eat,
        /// Staggers from a heavy blow.
        Hurt,
        /// Stands stiff with fear after a roar.
        Frozen,
        /// The wyrm: under the earth, where only trembling tells of it.
        Below,
        Burst, Sway,
        /// Draws back: the moment for a toss of the horns.
        Rear,
        Strike,
        /// The hounds.
        Leap, Bite,
        /// The Hushed: out of a door, with the head on one side, with both hands
        /// over the ears, and back to bed. The Dry lie under the sand and rise from it.
        Rise, Listen, Cover, Lie,
        /// The Ringer. `Sit`: somebody else has the watch.
        Sleep, Wake, Ring, Sit,
        /// One of the Hushed who walks along the road and does not know it.
        Sleepwalk,
        /// The Dry: on the knees at our stores, and turning to dust in the light.
        Drink, Crumble,
        /// The Hosts: sits there and hums, and puts an arm around somebody. Whoever of
        /// them dies up here goes up in a cloud, which is `Burst`.
        Hum, Embrace,
        /// The Herons: the long hook goes out over our decks, and comes back with something.
        Reach, Haul,
    }
}

kinds! {
    ShotKind { Arrow, Bolt, Boulder, Harpoon, Torch, Hook }
}

kinds! {
    /// What a life is given for: it calms the beast, drives the frost back, or
    /// heals and feeds the beast.
    Boon { Calm, Warmth, Flesh }
}

kinds! {
    /// What lies by the wayside and asks for a decision. Each comes at most
    /// once per journey.
    Encounter {
        DeadGiant, Gallows, Toll, PlagueCart, Well, Surgeon, Spears, Stag, Deserters, BurningVillage, BoneShrine,
        Calf, FrozenChoir, Smith, Dream, GreatHorn, IndoorVoices, BookLikeOurs, BellRope, Stable, WeighingHouse,
        LazarHouse,
        SomebodyWeKnow, WaterSeller, WrongDirection, TheShip,
        LaidTable, NobodyDiesHere, GapInTheRing, RedCaps,
        EverythingTheyHad, GoodChair, KeepsTheLight, ItPasses,
    }
}

kinds! {
    /// `Waiting` ahead, `Open` while it asks, `Busy` while the beast stands for
    /// the answer, `Over` from then on.
    WaysideState { Waiting, Open, Busy, Over }
}

kinds! {
    /// Every end of every encounter. New ones go last, so that the numbers stay.
    Ending {
        GiantCarved, GiantStripped,
        /// Crows have nested in it.
        GiantStirred,
        GiantMourned, GiantPassed,
        HangedFreed, HangedRobbed, HangedPassed,
        TollPaid, TollLife, TollBroken,
        PlagueTaken, PlagueBurnt, PlaguePassed,
        WellSaved,
        /// The child is up, the one who went down is not.
        WellRopeTorn,
        WellPassed,
        SurgeonCut, SurgeonJoined, SurgeonPassed,
        SpearsTaken,
        /// The blades are ours, but the dead want them back.
        SpearsRise,
        SpearsBuried, SpearsPassed,
        StagHunted, StagFollowed, StagSpared,
        DesertersJoined, DesertersFed, DesertersSlain, DesertersPassed,
        VillageSaved, VillageLooted, VillagePassed,
        ShrineFed, ShrineSmashed, ShrinePassed,
        CalfFed, CalfSlaughtered, CalfChased,
        ChoirThawed, ChoirSilent, ChoirHeard, ChoirPassed,
        SmithPaid, SmithJoined, SmithPassed,
        DreamShared, DreamBroken,
        HornBlown, HornSawn, HornPassed,
        VoicesTaken,
        /// They are aboard, but the child has cried.
        VoicesCried,
        VoicesHushed, VoicesPassed,
        BookFinished, BookStripped, BookPassed,
        BellRung, BellCut, BellPassed,
        StableSlept, StableStripped, StableLeft,
        ScalesBread, ScalesHerbs, ScalesPassed,
        LazarLeft, LazarSister, LazarPassed,
        DuneFetched,
        /// Whoever went up there did not come back.
        DuneStayed,
        DuneHeld, DuneWaved,
        SellerPaid, SellerRobbed,
        /// He was one of the Dry himself.
        SellerDry,
        SellerPassed,
        SledAsked, SledTurned, SledPassed,
        ShipStripped,
        /// Some of the Dry lay under the keel.
        ShipStirred,
        ShipRested, ShipPassed,
        TableSat, TableTaken, TablePassed,
        BedsTreated, BedsStocked,
        /// All forty of them have got up.
        BedsRisen,
        BedsPassed,
        RingBroken,
        /// Somebody of ours has taken the empty place.
        RingClosed,
        RingBurnt, RingPassed,
        CapsEaten,
        /// The beast dreams and walks where it likes.
        CapsDreamt,
        CapsPicked, CapsPassed,
        SunkRaised,
        /// Whoever dived for it has not come up again.
        SunkKept,
        SunkGiven, SunkPassed,
        ChairTaken, ChairLeft, ChairPassed,
        LightFed, LightTaken, LightPassed,
        GreatHushed,
        /// It took us along for a while, or came up to see who was calling.
        GreatCarried, GreatRose,
        GreatPassed,
    }
}

kinds! {
    /// How a decision comes back later on.
    Aftermath {
        /// The one from the gallows lets down a rope for the attackers.
        SpyStrikes,
        /// The deserters turn on us, or fight for us and have proved true.
        DesertersTurn, DesertersProve,
        /// The one we gave to the clan comes back with it.
        CaptiveReturns,
        FeverBreaksOut,
        /// Distant giants call, and the attackers run.
        GiantsAnswer,
        /// The smith's forge is hot: the first blades are done.
        ForgeHot,
        /// Whoever has climbed up is called Ida, as the card at the table said.
        IdaComes,
        /// Three travellers have found us, because somebody kept a light burning.
        LightSeen,
        /// There was no wood for the road, so the old woman has burnt her chair.
        ChairBurnt,
        CalfHurt, CalfDies,
        /// The beast is too fast for it, and then it is gone.
        CalfFallsBehind, CalfLost,
        /// It has found its mother's track and thanks us.
        CalfParts,
    }
}

kinds! {
    /// What an answer brings that is neither goods nor people nor a feeling.
    Gift {
        /// Our blades strike better from now on.
        Blades,
        /// The same, but only once the forge aboard is hot.
        Forge,
        /// People and beast heal twice as fast.
        Healer,
        /// The Marrow Clan keeps its word.
        Truce,
        /// Fewer of them in the next attack.
        FewerFoes,
        /// Distant giants stand by us in the next attack.
        GiantsHelp,
        /// We know what lies behind the next fork.
        Foresight,
        /// The way gets shorter.
        ShorterWay,
        /// It walks along with us.
        Calf,
        /// Nobody is left in the Fallen City who could hear us.
        Quiet,
        /// Loud enough to wake somebody there.
        Noise,
        /// More names in our book.
        Names,
        /// Whoever lies apart from the healthy gets well twice as fast.
        Nurse,
        /// The sick are in good hands and make nobody else ill.
        Relief,
        /// No heat until the next border.
        Cool,
        /// So many of us will be in bloom, everybody has eaten their fill, and so many
        /// are well again.
        Bloom, Feast, Healed,
        /// The beast has eaten its fill, or dreams and walks where it likes.
        BeastFed, Dream,
        /// Every deep of this leg lets more of us pass.
        Tide,
        /// It stands by our fire from now on, and weighs so much.
        Chair,
        /// It goes over our planks, as in a deep.
        Swell,
        /// Whoever has gone there for it does not come back.
        Lost,
    }
}

kinds! {
    /// Whether the chance came off. `Open`: that shows later.
    Luck { CameOff, Failed, Open }
}

kinds! {
    /// What anybody can see of a road from the signpost.
    /// `Smoke`: people camp there. `Calm`: fewer attackers. `Crows`: more of them.
    /// `Clouds`: weather gathers over it. `NoHounds`: there the pack loses our scent.
    RoadSign { Smoke, Calm, Crows, Clouds, NoHounds }
}

kinds! {
    /// Parts of the day, in their order. A journey begins in the morning.
    DayPart { Morning, Day, Evening, Night }
}

kinds! {
    Weather { Rain, Storm, Fog, Sandstorm }
}

kinds! {
    /// What a light by the road at night may be. `Camp`: people who would come along.
    LoneLight { Camp, Fireflies, Nothing }
}

kinds! {
    /// What night and weather change. `Sight`: how far one sees. `Rope`: climbing
    /// on it. `Aim`: hitting with bows and engines, on both sides. `Fire`: how it
    /// grows on board. `Garden`: the same. `Sway`: of what stands on decks.
    /// `Pace` of the beast, the `Strain` of its steps and its `Recovery` at rest.
    /// `Hunger`: of beast and people. `Noise`: how much of ours is heard.
    SkyPower { Sight, Rope, Aim, Fire, Garden, Sway, Pace, Strain, Hunger, Recovery, Noise }
}

kinds! {
    CompanionKind { Calf }
}

kinds! {
    /// `Lie`: dead by the way.
    CompanionAct { Stand, Walk, Eat, Lie }
}

// ------------------------------------------------------------- commands

border! {
    /// Everything a player or a bot can do. Commands take effect between
    /// two ticks, in the order they are given.
    #[serde(tag = "do", rename_all = "snake_case")]
    pub enum Command {
        SetPace { pace: Pace },
        /// Send free gatherers to a site, or call them off.
        MarkSite { site: u32, on: bool },
        /// Blow the horn: everyone on the ground runs home at once. Works without
        /// anybody down there if the beast wants to hear it.
        Recall,
        /// Pick a branch of the next fork. Can be changed until it is reached.
        ChooseRoute { option: u8 },
        Build { kind: BuildingKind, col: u8, level: u8 },
        /// Take a building apart and put it up elsewhere for free, which takes time.
        Move { building: u32, col: u8, level: u8 },
        Demolish { building: u32 },
        /// Make a finished building a better one, see [`Improvement`]. It stands
        /// still meanwhile, and nobody can call it off.
        Improve { building: u32 },
        SetWorkers { building: u32, count: u8 },
        /// Call somebody off a post to help at this building site, whoever can be
        /// spared most easily. They go back once nothing is left to build.
        SendHands { building: u32 },
        /// Hang the yellow rag on a tent or a house, or take it down. While it hangs
        /// there only the sick lie in it, and nobody outside catches it from them.
        Isolate { building: u32, on: bool },
        /// Cut the cap on this roof now, whoever is next to it and whatever they do.
        Trim { building: u32 },
        /// Let the caps on this house grow until they burst, or have them cut again. All
        /// who live there will be in bloom.
        LetGrow { building: u32, on: bool },
        /// Hand-feed the beast from the stores.
        Feed,
        /// Scratch the beast behind the ear.
        Pet,
        /// "Hold on!": all work stops, shaking does far less harm.
        Brace { on: bool },
        /// Food the keepers must leave for the people.
        SetReserve { food: u16 },
        /// Throw goods overboard to save weight.
        Discard { good: Good, amount: u16 },
        /// Walk on after the goal has been reached.
        TravelOn,
        /// Deed at the altar: take blood from the beast, which is food.
        Bleed,
        /// Deed at the altar: drive the beast on, however tired it is.
        Goad,
        /// Deed at the altar: give a life. `None` takes the one with the lowest spirit.
        Offer { resident: Option<u32>, boon: Boon },
        /// A heavy blow with the forelegs. Needs no altar.
        Stomp,
        /// Fling away with the horns what stands before the head.
        Toss,
        /// Crows scatter, people and hounds stand frozen for a moment.
        Roar,
        /// The beast shakes itself: throws climbers off, but hits the town as well.
        ShakeOff,
        /// Call free hands and gatherers to arms, or let them go back to work.
        Arms { on: bool },
        /// Answer the encounter by the wayside. The last answer of a card is what
        /// happens when nobody decides; while the beast stands for another one,
        /// it calls that off.
        Decide { choice: u8 },
        /// Set the road behind the tail on fire with wood from the stores: the
        /// frost falls back, and nobody comes past it from behind for a while.
        /// Works at any time, also while the beast lies there worn out. `building`:
        /// goes into the fire if there is not enough wood, see [`BurnHud::fuel`].
        BurnRoad { building: Option<u32> },
    }
}

border! {
    /// Why a command was refused. Nothing changes when a command is refused.
    #[serde(tag = "why", rename_all = "snake_case")]
    pub enum Reject {
        GameOver,
        UnknownId,
        /// Goods that are missing, zero where there is enough.
        NotEnough { missing: Goods },
        Occupied,
        OutOfBounds,
        /// Level 1 needs a finished deck under the whole footprint.
        NeedsDeck,
        /// There is a deck, but this can only stand on the back itself.
        GroundOnly,
        /// A deck that still carries buildings, or the hearth.
        CannotRemove,
        /// Somebody hangs on this rope, or is down there and has no other.
        RopeInUse,
        /// Not whole, on fire or still being worked on, or this is no time for it:
        /// foes are here, or the beast shakes itself.
        NotReady,
        /// Only one of this kind.
        AlreadyThere,
        OutOfReach,
        NoLift,
        NoBeds,
        /// Everybody already has work.
        NoHands,
        /// The beast is healthy: there is nothing to cut out of it.
        NothingToHeal,
        /// None of us is ill or wounded.
        NobodyHurt,
        /// It would not survive this, or has no strength left for it.
        TooWeak,
        TooTired,
        /// The road is too short from here on for a shorter way.
        NoShortcut,
        NotYet { ticks: u32 },
        NoFork,
        /// The command would change nothing.
        NoEffect,
        /// No finished altar in the town.
        NoAltar,
        /// Nobody on the back who could be given, or only one is left.
        NobodyToOffer,
        /// Travellers do not climb up to the Red Colossus.
        Feared,
        /// Nobody aboard has the fever.
        NobodyIll,
        /// No cap grows on this roof, or somebody is about to cut it already.
        NothingGrows,
        /// The beast lies down, bristles or shakes itself and does not obey.
        BeastUnwilling,
        /// Nothing by the wayside asks for a decision.
        NothingAsked,
        /// The horn would be for the last watchman, and he cannot hear it from here.
        TooFarToHear,
    }
}

// --------------------------------------------------------------- events

border! {
    /// Things worth a sound, a puff of dust or a line in the log.
    /// Positions `x` are in milli-units relative to the beast's centre.
    #[serde(tag = "ev", rename_all = "snake_case")]
    pub enum Event {
        PaceChanged { pace: Pace },
        /// The beast stopped or went on by its own will.
        BeastDecides { motion: BeastMotion },
        Fed { food: i32, by_keepers: bool },
        Petted,
        Healed,
        WishMade { wish: Wish },
        WishGranted { wish: Wish },
        WishIgnored { wish: Wish },
        /// Mood has dropped so far that anger builds up.
        Restless,
        Bristles { ticks: u32 },
        ShakeAverted,
        ShakeBegins,
        ShakeEnds { buildings: u32, people: u32 },
        Horn,
        /// `x` here and in every event below: thousandths of a unit from the beast's centre.
        Delivered { good: Good, amount: i32, x: i32 },
        StoresFull,
        SiteEmpty { site: u32 },
        BuildingPlaced { id: u32, kind: BuildingKind },
        /// `name` here and below: whose name it bears, only once it was improved.
        BuildingDone { id: u32, kind: BuildingKind, name: Option<String> },
        /// It stands beside another one, and one of them helps the other from now on.
        /// `x`: the wall between them.
        Bonded { id: u32, kind: BuildingKind, with: u32, other: BuildingKind, bond: Bond, x: i32 },
        /// It is a better one now, and bears a name.
        BuildingImproved { id: u32, kind: BuildingKind, name: String },
        BuildingDamaged { id: u32, kind: BuildingKind, name: Option<String>, hp: i32 },
        BuildingRepaired { id: u32, kind: BuildingKind, name: Option<String> },
        /// `thrown` off or burnt down, otherwise taken down by order, and `back`
        /// is what that gave.
        BuildingLost {
            id: u32,
            kind: BuildingKind,
            name: Option<String>,
            x: i32,
            level: u8,
            thrown: bool,
            back: Goods,
        },
        Joined { names: Vec<String> },
        /// Travellers waved goodbye because there was no bed, or did not want to come up
        /// because they saw a yellow `rag`.
        TurnedAway { count: u32, rag: bool },
        /// Somebody on the ground is about to be left behind.
        FallingBehind { name: String },
        CaughtUp { name: String },
        /// Comes for every loss, whatever else tells about it.
        /// `to`: with whom they have `Stayed`.
        PersonLost { name: String, loss: Loss, to: Option<String>, x: i32 },
        ForkAhead,
        ForkTaken { option: u8, biome: Biome, by_beast: bool },
        LegBegins { leg: u32, biome: Biome },
        /// `lamps`: when it is night one burns for each of us. `sleepless`: see
        /// [`SkyHud::sleepless`]; it changes with the morning.
        DayTurns { part: DayPart, lamps: u32, sleepless: u32 },
        /// Weather can be seen on the road ahead and is here in so many ticks.
        WeatherSighted { kind: Weather, ticks: u32 },
        WeatherBegins { kind: Weather },
        /// It is behind us. `hurt`: so many buildings are the worse for it, and mending
        /// that takes so much `wood`.
        WeatherEnds { kind: Weather, hurt: u32, wood: i32 },
        /// A gust of the storm. `hurt`: so many buildings it has damaged, `thrown`: so
        /// many people it has blown off a deck or a rope, `held`: everybody held on.
        Gust { hurt: u32, thrown: u32, held: bool },
        /// All who were free have sat down by the fire, and somebody tells a story.
        EveningCircle { tale: FireTale },
        /// A single light on the road ahead of us at night. `kind`: what it is, if
        /// a scout can tell.
        LightSeen { kind: Option<LoneLight> },
        /// We are close enough to see for ourselves.
        LightReached { kind: LoneLight },
        FrostNear,
        FrostHere,
        FrostGone,
        /// The road behind the tail burns for so many ticks, `x` is the middle.
        RoadLit { x: i32, ticks: u32 },
        /// A building of ours went into that fire because there was no wood.
        BurntForRoad { id: u32, kind: BuildingKind, name: Option<String>, x: i32, level: u8 },
        /// The frost has shied back by so many ticks: from the fire on the road, or
        /// before the hot blood of the wyrm, and then it only begins to.
        FrostShies { ticks: u32, blood: bool },
        /// The flames on the road have caught so many foes, hounds included.
        /// Those who die of it have their own events as well, but not the hounds.
        FoesBurnt { count: u32, x: i32 },
        Ended { kind: OutcomeKind },
        /// Blood was let: how much food it gave, and which place on the flank
        /// (0..=5, tail to neck) is open now.
        Bled { food: i32, wound: u8 },
        Goaded { ticks: u32 },
        /// Somebody is on the way to the altar.
        OfferingBegins { resident: u32, name: String, boon: Boon },
        /// They did not get there: the altar or their way to it is gone.
        OfferingBroken { name: String },
        /// The boon takes effect. `PersonLost` tells who it was.
        OfferingMade { name: String, boon: Boon, x: i32 },
        /// The beast has reached or left a stage of red, 0..=3.
        RedRises { stage: u8 },
        RedFalls { stage: u8 },
        /// Howling from behind: a pack will be in sight in so many ticks.
        HoundsComing { count: u32, ticks: u32 },
        /// The pack gives up. `barred`: it does not follow us into this land.
        HoundsGone { crushed: u32, barred: bool },
        /// Under the hooves or on the horns, or `shot` by one of us.
        HoundCrushed { x: i32, shot: bool },
        /// A hound has bitten somebody. `health` is permille; the second bite kills.
        Bitten { resident: u32, name: String, health: i32, x: i32 },
        /// The pack was at a camp by the road, and nobody has stopped it.
        TravellersTorn { names: Vec<String> },
        /// The forelegs hit the ground. Every crushed hound also has its own event.
        Stomped { x: i32, crushed: u32 },
        /// The Red Colossus wants a life and takes one itself after so many ticks.
        DemandsLife { ticks: u32 },
        /// It has taken somebody. `PersonLost` follows.
        Devoured { name: String, x: i32 },
        /// An attack is on its way: horns, pennants, birds take off. The first of
        /// them are at the beast in so many ticks. `known`: see [`RaidHud::known`].
        RaidComing { foes: Vec<FoeCount>, ahead: bool, ticks: u32, known: bool },
        /// The scout of the clan is dead, or he has got away and `told` the others
        /// what there is to take.
        ScoutGone { told: bool },
        /// They are here.
        RaidBegins { foes: Vec<FoeCount>, ahead: bool },
        /// The second wave of an attack is in sight. Its foes were announced with
        /// the first one.
        MoreComing { foes: Vec<FoeCount>, ahead: bool },
        /// Those who are left lose heart and run. `dread`: they would still fight if
        /// the beast were not as red as it is.
        FoesFlee { count: u32, dread: bool },
        /// It is over. `killed` are ours, `stolen` counts pieces of goods.
        RaidEnds { slain: u32, killed: u32, stolen: i32 },
        /// Foes of one kind who died in this tick, `x` of the last one.
        FoesSlain { kind: FoeKind, count: u32, x: i32 },
        /// Goods found on the slain or taken back from them.
        LootWon { goods: Goods, x: i32 },
        Robbed { good: Good, amount: i32, x: i32 },
        /// Somebody can only limp from now on, or goes down. `health` is permille.
        Wounded { resident: u32, name: String, foe: Option<FoeKind>, health: i32, x: i32 },
        /// A keeper has treated somebody with herbs.
        Tended { resident: u32, name: String },
        /// A foe has hurt the beast, `harm` in permille of its health.
        BeastStruck { foe: FoeKind, harm: i32, x: i32, h: i32 },
        /// The horns have been flung up. `hits` counts foes.
        Tossed { x: i32, hits: u32 },
        Roared { scared: u32 },
        /// A harpoon holds: `chains` now slow the beast down.
        Harpooned { x: i32, chains: u32 },
        ChainCut { x: i32, left: u32 },
        BoulderHits { building: u32, x: i32 },
        /// `at`: where it runs down the flank, one place for everybody it hits.
        PitchPoured { building: u32, x: i32, at: Vec<i32> },
        TrollFed { x: i32 },
        ArmsTaken { on: bool },
        FireBreaksOut { id: u32, kind: BuildingKind, name: Option<String>, x: i32 },
        FireOut { id: u32, kind: BuildingKind, name: Option<String> },
        /// Nothing is left of it. `BuildingLost` follows.
        BurntDown { id: u32, kind: BuildingKind, name: Option<String>, x: i32, level: u8 },
        /// Lowered to the road, where a cairn stays. `mourners` stood by.
        Buried { resident: u32, name: String, mourners: Vec<String>, x: i32 },
        /// Has been lying there for so long that crows come and spirits sink.
        Unburied { resident: u32, name: String, x: i32 },
        /// Something by the wayside has come into sight.
        EncounterAhead { kind: Encounter },
        /// It is close enough to decide.
        EncounterOpens { kind: Encounter },
        /// We are past it, and it never came to a decision: because there was
        /// fighting all the way, or because we had nothing that would have helped.
        EncounterMissed { kind: Encounter, fought: bool },
        /// The answer takes time: the beast stops, hands climb down.
        EncounterBegins { kind: Encounter, choice: u8, ticks: u32 },
        /// `by_itself`: nobody has decided. `goods` won, or paid if negative.
        /// `joined` are on their way to the rope, `lost` have gone.
        EncounterEnds {
            kind: Encounter,
            choice: u8,
            ending: Ending,
            by_itself: bool,
            goods: Goods,
            joined: Vec<String>,
            lost: Vec<String>,
            /// Whose names it was about, see [`EncounterHud::dead`]: first the one who is
            /// dead, or whose name was sold, then whoever wanted to go there.
            whom: Vec<String>,
            /// `None` if nothing was left to luck.
            luck: Option<Luck>,
            /// The rest of what it brought and took, as in [`ChoiceHud`].
            spirit: i32,
            mood: i32,
            health: i32,
            stamina: i32,
            red: i32,
            frost: i32,
            gifts: Vec<GiftHud>,
        },
        /// An earlier decision shows its consequence.
        /// `frost`: ticks the frost falls back for it, 0 if it does not.
        Aftermath { what: Aftermath, names: Vec<String>, frost: u32 },
        /// We are through. `clean`: as in [`Passage`]. `goods`: what somebody gave us
        /// for it.
        LandLeft { biome: Biome, clean: bool, goods: Goods },
        /// We have gone where the clan does not follow us.
        ClanStaysBehind,
        /// The number of a land is close to its limit.
        LandWarns { gauge: Gauge },
        /// Somebody has come out of a door ahead of us, asleep, and walks along the
        /// road. He harms nobody unless he wakes, see [`WalkerHud`].
        SleepwalkerComes,
        /// We were too loud beside him: now he looks for us.
        SleepwalkerWakes,
        /// So many of them have got up and come out of their doors.
        HushedWake { count: u32 },
        /// It is quiet enough: they climb down and go back to bed.
        HushedLoseUs,
        /// The first of them is dead, and everybody has seen the nightgown. From now
        /// on each one costs spirit. Once on every leg.
        HushedMourned,
        /// Nobody is left to wake. The houses stand open: so many of them ahead are
        /// worth a visit.
        CityEmpty { finds: u32 },
        /// The last watchman comes into sight. Below `limit` permille of noise he does
        /// not hear us. Before the gate he is not `asleep`, but listens.
        RingerSeen { asleep: bool, limit: i32 },
        /// He has heard us, but it takes him a while until he rings.
        RingerWakes,
        /// He has heard our horn and sits down.
        RingerAnswered,
        /// We have got past him, and he has never heard us.
        RingerPassed { asleep: bool },
        /// The child from behind the curtain has slept long enough.
        ChildAwake,
        /// Somebody begins to cough. They have it `from` somebody else or not.
        FellIll {
            resident: u32,
            name: String,
            ailment: Ailment,
            from: Option<String>,
            source: FeverSource,
            x: i32,
        },
        /// `left`: so many are still ill.
        Cured { resident: u32, name: String, left: u32 },
        /// Nobody is ill any more. So many yellow `rags` come down.
        FeverOver { rags: u32 },
        /// The yellow rag hangs on this house, or no longer does.
        RagHung { id: u32, kind: BuildingKind, name: Option<String>, on: bool },
        /// Somebody means to go down the rope alone, so that nobody else catches it.
        /// `stays`: somebody has looked after them in time.
        BlanketFolded { resident: u32, name: String, stays: bool },
        /// Whoever went alone stands by the road, well again, and comes back, or there is
        /// only a cairn.
        MetAgain { resident: u32, name: String, lives: bool },
        /// We have left a camp behind in which somebody coughed.
        CoughLeft { count: u32 },
        /// The Frost goes around the Dune Sea, so it falls back by so many ticks.
        FrostGoesAround { ticks: u32 },
        /// It got too hot: the beast lies down where it stands, for so many ticks,
        /// whatever we tell it.
        BeastSinks { ticks: u32 },
        /// Somebody has dropped in the heat and needs a bed.
        Fainted { resident: u32, name: String, x: i32 },
        /// So many of the Dry have got up from under their mounds.
        DryRise { count: u32 },
        /// One of them has drunk from our stores.
        DryDrinks { food: i32, x: i32 },
        /// The sun has got one of them.
        DryCrumbles { x: i32 },
        /// It gets dark, and whoever of the Dry is left on this leg gets up: so many, and
        /// in so many ticks the first light sweeps them away. 0 if nobody can tell, see
        /// [`SkyHud::left`].
        NightRaises { count: u32, ticks: u32 },
        /// The first light of the morning runs across the dunes and turns so many of
        /// them to dust at once.
        LightSweeps { count: u32 },
        /// The sandstorm has laid a wreck bare on the road ahead.
        StormBares { site: u32 },
        /// There is nothing where a place has shimmered. `names`: who went down for it
        /// and has brought back sand.
        MirageFades { site: u32, names: Vec<String> },
        /// A cap on a roof has burst. `names`: who is in bloom because of it.
        CapBursts { building: u32, kind: BuildingKind, name: Option<String>, x: i32, names: Vec<String> },
        /// A Host has died among the houses and gone up in a cloud. `names` as above.
        HostBursts { x: i32, names: Vec<String> },
        /// Somebody is in bloom from now on, and not because of a cloud.
        Blooms { resident: u32, name: String, source: BloomSource, x: i32 },
        /// The smoke of the road has got every cap on our roofs, or the `frost` has.
        CapsDie { count: u32, frost: bool },
        /// All who are in bloom hear the edge of the wood, and so many can hold somebody.
        WoodCalls { count: u32, hold: u32 },
        /// Somebody has torn away from whoever held them.
        TornAway { resident: u32, name: String },
        /// So many herbs, and somebody climbs up the rope again.
        CalledBack { resident: u32, name: String, herbs: i32 },
        /// The bloom has fallen off somebody, and they feel all they have not felt.
        BloomFalls { resident: u32, name: String },
        /// One of our dead has got up, and smiles.
        DeadGetsUp { name: String, x: i32 },
        /// Somebody who has gone away or stayed in the wood walks before the Hosts.
        FriendAmongThem { name: String },
        /// The beast dreams: for so many ticks it walks as it likes.
        BeastDreams { ticks: u32 },
        /// We wade into a deep and are so much too heavy for it, permille of the comfortable
        /// load. 0: it will not touch us.
        DeepBegins { over: i32 },
        /// A wave has gone over us, counting from 1: the goods it has taken, how many
        /// buildings are the worse for it, who is in the water now, and what it has cost
        /// the beast, permille of its health.
        Wave { number: u32, goods: Goods, hurt: u32, names: Vec<String>, chokes: i32 },
        /// The water runs off the planks. `goods`: all that this deep has kept.
        DeepEnds { dry: bool, goods: Goods },
        /// Somebody has fallen into the water and can swim for so long.
        Swims { resident: u32, name: String, ticks: u32 },
        /// The Herons do not follow us into a deep, and not `ashore` either.
        HeronsStay { count: u32, ashore: bool },
        /// It has had enough of us and goes back into the earth, alive.
        WyrmLeaves,
        /// One of them has got somebody with its hook, and puts them into its basket.
        Hooked { resident: u32, name: String, x: i32 },
        /// A Heron has fallen, and so has everybody in its basket. `found`: somebody we
        /// believed lost sat there, too.
        BasketSpills { names: Vec<String>, found: Option<String>, x: i32 },
    }
}

// ------------------------------------------------------------------ hud

border! {
    /// Summary for the interface. Cheap enough to fetch a few times a second.
    /// All `*_pm` values and beast stats are permille, 0..=1000.
    pub struct Hud {
        pub tick: u32,
        pub outcome: Option<Outcome>,
        pub beast: BeastHud,
        pub deeds: DeedsHud,
        pub hounds: HoundsHud,
        pub war: WarHud,
        pub load: LoadHud,
        pub stores: StoresHud,
        pub people: PeopleHud,
        pub frost: FrostHud,
        pub route: RouteHud,
        /// What the land we are in demands of us, `None` where it demands nothing.
        pub land: Option<LandHud>,
        /// `None` while nobody is ill.
        pub fever: Option<FeverHud>,
        pub sky: SkyHud,
        /// What lies by the wayside, from the moment it is in sight.
        pub encounter: Option<EncounterHud>,
        pub legacy: LegacyHud,
        pub alerts: Vec<Alert>,
        /// What each `BuildingKind` costs right now, in their order.
        pub prices: Vec<Goods>,
    }
}

border! {
    pub struct BeastHud {
        pub name: String,
        /// Full is good for all four.
        pub satiety: i32,
        pub stamina: i32,
        pub health: i32,
        pub mood: i32,
        /// Reaches 1000 right before the beast bristles.
        pub anger: i32,
        /// What the anger comes from. It lasts longer than its reason.
        pub offence: Option<Offence>,
        pub pace: Pace,
        pub motion: BeastMotion,
        /// Ticks until the current motion ends by itself, 0 if open.
        pub motion_left: u32,
        /// Ticks it could hurry from here on before weariness begins to hurt it.
        pub haste: u32,
        /// While it lies exhausted: what we can do for it right now.
        pub helps: Vec<Help>,
        /// Strongest reasons for the mood first, at most four.
        pub causes: Vec<Cause>,
        /// What would do it good and is not there. Worth a word while its mood
        /// is low and nothing in `causes` speaks against us.
        pub misses: Option<MoodCause>,
        /// What the bad memory in `causes` is about.
        pub grudge: Option<Grudge>,
        pub wish: Option<WishHud>,
        /// Ticks until hand-feeding or petting works again, 0 if ready.
        pub feed_wait: u32,
        pub pet_wait: u32,
        pub bracing: bool,
        /// How red the deeds have made it, and the stage that follows from it, 0..=3.
        pub red: i32,
        pub stage: u8,
        /// Wounds that still bleed.
        pub wounds: u8,
        /// Ticks until it takes a life itself, `None` while it wants none.
        pub demand: Option<u32>,
    }
}

border! {
    /// The deeds of the Red Way. Waiting times are ticks, 0 if ready.
    pub struct DeedsHud {
        /// A finished altar stands: without it only `Stomp` works.
        pub altar: bool,
        /// What letting blood gives and takes now, health in permille: less and
        /// more while an earlier wound is still open.
        pub bleed_food: i32,
        pub bleed_health: i32,
        pub bleed_wait: u32,
        /// It would not outlive that.
        pub bleed_kills: bool,
        /// Health in permille that goading takes now, more once there is no
        /// strength left to run on, and whether that would be the end of it.
        pub goad_health: i32,
        pub goad_kills: bool,
        pub goad_wait: u32,
        pub offer_wait: u32,
        pub stomp_wait: u32,
        /// Ticks the beast is still driven on.
        pub goaded: u32,
        /// Ticks the frost falls back for a life.
        pub warmth: u32,
        /// Who would be given if nobody is named.
        pub weakest: Option<Person>,
        /// Who is on the way to the altar.
        pub offering: Option<OfferingHud>,
        /// Burning the road needs no altar.
        pub burn: BurnHud,
    }
}

border! {
    /// What setting the road behind us on fire costs and brings.
    pub struct BurnHud {
        /// Price now. It rises with every time on the same journey.
        pub wood: i32,
        /// Ticks until it can be done again, 0 if ready.
        pub wait: u32,
        /// Ticks the frost falls back.
        pub gain: u32,
        /// Ticks the last fire still stands, 0 if there is none.
        pub burns: u32,
        /// How many of those who come after us on the road one lit now would hold
        /// up or burn, hounds included.
        pub holds: u32,
        /// Why it is not possible now.
        pub blocked: Option<Reject>,
        /// In real need, when there is not enough wood: the building that could go
        /// into the fire instead. Its id has to come with the command.
        pub fuel: Option<BurnFuel>,
        /// There is not enough wood, and before any building a very good chair goes into it.
        pub chair: bool,
    }
}

border! {
    pub struct BurnFuel {
        pub id: u32,
        pub kind: BuildingKind,
        /// See [`BuildingInfo::name`].
        pub name: Option<String>,
        /// Ticks by which the frost shies back from it, and how long the fire stands:
        /// a small house is a small fire.
        pub gain: u32,
        pub ticks: u32,
    }
}

border! {
    pub struct OfferingHud {
        pub resident: u32,
        pub name: String,
        pub boon: Boon,
    }
}

border! {
    pub struct HoundsHud {
        /// Alive and not fleeing, also while they can only be heard.
        pub count: u32,
        /// Ticks until the first of them can bite, counted from the first howl.
        /// `None` once one has been there.
        pub coming: Option<u32>,
        /// Units between the nearest one and the feet of the beast, 0 when it is
        /// among them. `None` if there is no hound.
        pub distance: Option<i32>,
        /// How many a stomp would crush if the forelegs came down now.
        pub in_reach: u32,
        /// People on the ground, whom they go for first.
        pub on_ground: u32,
    }
}

border! {
    pub struct FoeCount {
        pub kind: FoeKind,
        pub count: u32,
    }
}

border! {
    /// Attackers, and what the town and the beast can do about them.
    pub struct WarHud {
        pub coming: Option<RaidHud>,
        /// Everything hostile that is here, hounds included, without those who flee.
        pub here: Vec<FoeCount>,
        /// Where they are. The four together are `here`: among the houses, on
        /// their ropes, close to the beast on the road or in the air, and still
        /// too far away to be seen, to hit or to be hit.
        pub aboard: u32,
        pub climbing: u32,
        pub on_ground: u32,
        pub far: u32,
        pub blows: BlowsHud,
        pub arms: bool,
        /// Chains that slow the beast down.
        pub chains: u32,
        /// The war cart that is here.
        pub cart: Option<CartHud>,
        /// Buildings on fire.
        pub fires: u32,
        /// People who lie wounded.
        pub wounded: u32,
        /// Our dead who still wait for their burial.
        pub unburied: u32,
        pub wyrm: Option<WyrmHud>,
    }
}

border! {
    pub struct RaidHud {
        pub foes: Vec<FoeCount>,
        /// They wait on the road ahead, otherwise they come from behind.
        pub ahead: bool,
        /// It is only a scout of the clan: he steals and runs, and if he gets away
        /// the next attack is stronger.
        pub scout: bool,
        /// Until the first of them are at the beast. They can be seen before.
        pub ticks: u32,
        /// Somebody could tell who they are and how many. Otherwise `foes` is empty
        /// and `scout` false until they are close: in the dark they are only torches.
        pub known: bool,
    }
}

border! {
    /// Ticks until each blow of the beast works again, 0 if ready.
    pub struct BlowsHud {
        pub stomp: u32,
        pub toss: u32,
        pub roar: u32,
        pub shake_off: u32,
        /// Foes a stomp, a toss and a roar will hit if they are ordered now,
        /// hounds included.
        pub under_hooves: u32,
        pub before_horns: u32,
        pub in_earshot: u32,
        /// Which of them the beast would refuse now even if it were ready: stomp,
        /// toss, roar, shake off.
        pub refused: [bool; 4],
    }
}

border! {
    /// Horns only reach a cart ahead. Behind us its chains have to go: hands
    /// strike them off, and haste tears them.
    pub struct CartHud {
        pub ahead: bool,
        /// People at work on the chains.
        pub cutters: u32,
        /// The beast hurries and tears at them.
        pub tears: bool,
        /// How far the weakest chain is from breaking, permille, 0 without one.
        pub holds: i32,
        /// Ticks of haste that tear them all.
        pub tears_in: u32,
    }
}

border! {
    pub struct WyrmHud {
        /// Permille.
        pub strength: i32,
        /// A toss ordered now counters the strike: ticks left in which that is so.
        pub toss_now: Option<u32>,
        /// A stomp ordered now hits it beneath the feet: ticks left.
        pub stomp_now: Option<u32>,
        /// It digs towards the feet, but is not there yet: ticks until it is time.
        pub stomp_soon: Option<u32>,
    }
}

border! {
    pub struct Cause {
        pub cause: MoodCause,
        /// Permille of mood this adds or takes.
        pub weight: i32,
    }
}

border! {
    pub struct WishHud {
        pub wish: Wish,
        pub left: u32,
        pub total: u32,
        /// How much of it has been granted already, permille. Only a rest and a
        /// stroll take their time.
        pub granted: u32,
    }
}

border! {
    pub struct LoadHud {
        pub weight: i32,
        /// Weight the beast carries gladly. Beyond it its mood suffers, and the
        /// alert comes.
        pub comfort: i32,
        /// -1000 all weight at the tail, +1000 all weight at the neck.
        pub lean: i32,
        /// How much the town sways because of weight up on decks, permille.
        pub sway: i32,
        /// Part of its usual load that the beast cannot carry now because it is
        /// weak, permille.
        pub weakness: i32,
        /// How much faster it tires than with a moderate load, permille.
        pub tires: i32,
    }
}

border! {
    pub struct StoresHud {
        pub amounts: Goods,
        /// Smoothed change per minute at normal speed, in tenths.
        pub trend: Goods,
        pub used: i32,
        pub capacity: i32,
        pub reserve: u16,
        /// Ticks the people can live on the food there is if nothing is added.
        pub food_lasts: u32,
        /// The part of its weight that each piece presses with on average, permille: less
        /// in a Storehouse than by the fire.
        pub presses: i32,
    }
}

border! {
    pub struct PeopleHud {
        pub count: u32,
        pub beds: u32,
        /// Travellers can be called: a bed is free, or will be, and which one is ready next.
        pub room: bool,
        pub bed: Option<BedToCome>,
        pub next_bed: NextBed,
        pub idle: u32,
        pub on_ground: u32,
        pub spirit: i32,
        pub hungry: u32,
        /// Those with nothing in the stomach at all.
        pub starving: u32,
        /// Ticks for which whoever has been in the water for longest can still swim.
        pub swims: Option<u32>,
        /// Who sits in the basket of a Heron, and is not counted above.
        pub taken: Vec<Person>,
        pub jobs: Vec<JobHud>,
    }
}

border! {
    /// The Gray Fever aboard, from the first cough until the last one who has it is
    /// well. For a while somebody who has caught it does not know it: then `ill` may be
    /// 0, and it is not over.
    pub struct FeverHud {
        /// Everybody who coughs. Of them: who lies in bed or by the fire, who lies in a
        /// bed apart from the healthy, and who lies there with nobody to look after them.
        pub ill: u32,
        pub lie: u32,
        pub apart: u32,
        pub alone: u32,
        /// So many more have caught it and will begin to cough within a minute.
        pub more: u32,
        /// Ticks until the first of them dies, and until somebody goes alone.
        pub dies_in: Option<u32>,
        pub leaves_in: Option<u32>,
        /// There is a bed apart for all who cough. If not, where the yellow rag helps most
        /// and costs least. `None` as well if no house is left for it.
        pub room: bool,
        pub house: Option<u32>,
    }
}

border! {
    pub struct JobHud {
        pub job: Job,
        pub filled: u32,
        pub slots: u32,
        /// So many without a task could do it. Whoever is in bloom is no keeper.
        pub free: u32,
    }
}

border! {
    /// The card of an encounter.
    pub struct EncounterHud {
        pub kind: Encounter,
        pub state: WaysideState,
        /// Units ahead of the beast's centre, negative behind it.
        pub ahead: i32,
        /// `Open`: ticks left to decide at this speed, `None` while the beast
        /// stands, and permille of the way that is left.
        pub left: Option<u32>,
        pub window: i32,
        /// `Waiting`: ticks until we are close enough to be asked, at the steady
        /// pace. `Busy`: ticks until the beast stands there, 0 once it does, and
        /// ticks it still has to stand.
        pub arrives: u32,
        pub busy: u32,
        pub choice: Option<u8>,
        pub ending: Option<Ending>,
        /// The one of our dead it is about, if it is about one.
        pub dead: Option<Named>,
        /// The last one is what happens when nobody decides.
        pub choices: Vec<ChoiceHud>,
    }
}

border! {
    /// One answer: its price, and what its good end brings for certain. What
    /// is not told here shows later.
    pub struct ChoiceHud {
        pub cost: Goods,
        /// Who would have to go, or whose name it would cost.
        pub life: Option<Person>,
        /// Chance of a good end, permille. `None` if nothing is left to luck.
        pub odds: Option<i32>,
        /// Ticks the beast stands for it, while the frost comes closer.
        pub stand: u32,
        /// Who comes at us for it. With `odds` only at the bad end.
        pub foes: Vec<FoeCount>,
        /// Why it is not possible now.
        pub blocked: Option<Reject>,
        pub goods: Goods,
        /// Fewest and most people who come along. One less: somebody will not stay
        /// with us after that.
        pub people: (i32, i32),
        /// Permille.
        pub spirit: i32,
        pub mood: i32,
        pub health: i32,
        pub stamina: i32,
        pub red: i32,
        /// Ticks the frost falls back, or comes closer if negative. The time the
        /// beast stands comes on top.
        pub frost: i32,
        pub gifts: Vec<GiftHud>,
        /// What only the bad end brings.
        pub risks: Vec<GiftHud>,
        /// Pieces of `goods` for which the stores have no room.
        pub wasted: i32,
        /// What it would do to the beast as weak as it is now, `None` if it can
        /// afford the price.
        pub peril: Option<Peril>,
    }
}

kinds! {
    /// It lies down worn out, at once or after a few steps, or it dies.
    Peril { Collapse, Death }
}

border! {
    pub struct GiftHud {
        pub gift: Gift,
        /// How long it lasts, how long it takes, or the time it saves; 0 if none
        /// of that makes sense.
        pub ticks: u32,
        /// How many of us it is about, 0 if nobody counts them.
        pub count: u32,
    }
}

border! {
    /// What earlier decisions have left us.
    pub struct LegacyHud {
        /// How often the blades of the guards have been made better, 0..=3.
        pub blades: u8,
        /// The smith's forge is aboard: ticks until it is hot, 0 once it is.
        pub forge: Option<u32>,
        /// Alive and with us: wounds of people and beast heal twice as well.
        pub surgeon: Option<Person>,
        /// Ticks the Marrow Clan still keeps its word.
        pub truce: u32,
        /// Distant giants will answer in the next attack.
        pub echo: bool,
        /// The next fork is known as if a scout had seen it.
        pub foresight: bool,
        /// Permille of its life, while it walks along.
        pub calf: Option<i32>,
    }
}

border! {
    pub struct FrostHud {
        /// Units between the frost and the beast's tail, 0 when it is there.
        pub distance: i32,
        /// Ticks it would need to reach the tail if the beast stood still.
        pub lead: u32,
        /// 1 while it gains on us, -1 while it falls back, 0 if neither.
        pub trend: i32,
        /// How much of winter is in the air, permille: it begins with the warning.
        pub winter: i32,
    }
}

border! {
    pub struct LandHud {
        pub gauge: Gauge,
        /// Permille, and from where on it is too much. While `awake`: below which it
        /// is over again.
        pub value: i32,
        pub limit: i32,
        /// It was too much. `Stir`: they are up and look for us.
        pub awake: bool,
        /// Permille it changes in a second, if everybody goes on like this.
        pub trend: i32,
        /// Ticks until it is at the limit then, `None` if it never gets there.
        pub ticks: Option<u32>,
        /// Strongest reasons first, at most three.
        pub causes: Vec<LandReason>,
        /// Nothing is left to be afraid of until the next border.
        pub over: bool,
        /// Everybody holds their breath: the beast stands, and all hold on.
        pub still: bool,
        /// Why it does not get any worse for now, whatever the value is.
        pub lull: Option<Lull>,
        /// Who walks in his sleep on the road ahead or beside us.
        pub walker: Option<WalkerHud>,
        /// The last watchman, from the moment he is in sight until we are past him.
        pub ringer: Option<RingerHud>,
        /// The next shade ahead that we are not in yet.
        pub shade: Option<ShadeHud>,
        /// Ticks until we are out of the shade we are in, reckoned like
        /// [`ShadeHud::ticks`]. `None` out in the sun.
        pub out: Option<u32>,
        /// Once no shade lies ahead any more: when the dunes end, and how hot it is
        /// by then.
        pub border: Option<ShadeHud>,
        /// Ticks until it is cool, while the beast stands and it gets any cooler.
        pub cools: Option<u32>,
        /// Ticks until it is light enough to turn the Dry to dust, 0 by day. `None` if
        /// that is as far away as the gate.
        pub light: Option<u32>,
        /// Ticks the beast can still stand beside those who lie here until they get up.
        /// `None` while it walks, or where nobody lies.
        pub stirs: Option<u32>,
        /// So many of the Dry are up tonight or still on their way. 0 by day.
        pub tonight: u32,
        /// `Bloom`: what grows on our roofs.
        pub caps: Option<CapsHud>,
        /// `Bloom`: the edge of the wood, as soon as it is worth a thought.
        pub edge: Option<EdgeHud>,
        /// `Draft`: the deep we are in, or else the next one.
        pub deep: Option<DeepHud>,
    }
}

border! {
    /// A deep of the Shallow Sea, reckoned for the moment we get there and with all that
    /// is on the beast now.
    pub struct DeepHud {
        /// Ticks until then, at the pace the beast keeps or at the steady one while it
        /// stands. 0 once we are in it.
        pub ticks: u32,
        /// Once we are: ticks until we are out again, `None` while the beast stands.
        pub out: Option<u32>,
        /// So much it lets pass dry, permille of the comfortable load, and so much we are
        /// too heavy for that.
        pub holds: i32,
        pub over: i32,
        /// What its waves will take, how many buildings will be the worse for it, and which
        /// one they will tear off.
        pub takes: Goods,
        pub hurt: u32,
        pub tears: Option<u32>,
        /// And what they will cost the beast, permille of its health.
        pub chokes: i32,
        /// Waves still to come if we do not stop in there, and ticks until the next one,
        /// `None` before we are in it and after the last one.
        pub waves: u32,
        pub next: Option<u32>,
        /// Ticks we would have to wait before it, until the ebb lets us pass dry.
        pub waits: u32,
    }
}

border! {
    pub struct CapsHud {
        /// Roofs on which something can grow, and caps on them: all, those that are ripe,
        /// and of these the ones that are red.
        pub roofs: u32,
        pub growing: u32,
        pub ripe: u32,
        pub red: u32,
        /// Where the next one bursts that nobody lets grow and nobody is about to cut, and
        /// in how many ticks.
        pub next: Option<u32>,
        pub bursts_in: Option<u32>,
    }
}

border! {
    /// The edge of the wood. There it calls all who are in bloom.
    pub struct EdgeHud {
        /// Ticks until it does, 0 while it does.
        pub calls_in: u32,
        /// Ticks until we are out of the wood, `None` while the beast stands.
        pub out_in: Option<u32>,
        /// Ticks until the first one tears away. `None` if we are out before that.
        pub tears_in: Option<u32>,
        /// So many of those in bloom have somebody's arm around them, and so many have not.
        pub held: u32,
        pub loose: u32,
    }
}

border! {
    /// The ribs ahead, or the end of the dunes.
    pub struct ShadeHud {
        /// Units from the beast's centre to where the shade begins.
        pub ahead: i32,
        /// Ticks until we are there, and how hot it has got by then, permille: at the
        /// pace the beast keeps, or at the steady one while it stands. If it gets too hot
        /// before that, the time it has to lie there counts.
        pub ticks: u32,
        pub value: i32,
        /// How many of the Dry lie there, `None` as long as nobody can tell.
        pub sleepers: Option<u32>,
        /// Ticks the beast has to rest right here first, because its strength does not last
        /// until then at the steady pace. 0: it does.
        pub rest: u32,
    }
}

border! {
    /// One of the Hushed who walks in his sleep. Nobody has to do anything but let
    /// him pass: he goes back to bed.
    pub struct WalkerHud {
        /// Units ahead of the beast's centre, negative behind it.
        pub ahead: i32,
        /// Our steps are loud enough to wake him once we are beside him. Not if we
        /// walk softly or stand.
        pub wakes: bool,
    }
}

border! {
    pub struct RingerHud {
        /// Units ahead of the beast's centre, negative behind it.
        pub ahead: i32,
        /// `Active`: he is awake and rings, or is about to.
        pub state: MarkState,
        /// Ticks until the next stroke while he is awake.
        pub rings: Option<u32>,
        /// Before the gate he listens instead.
        pub asleep: bool,
        /// He does not hear us below this, permille.
        pub limit: i32,
        /// Close enough to hear the horn. It relieves him, awake or asleep, and then
        /// nobody else wakes from it.
        pub hears_horn: bool,
    }
}

border! {
    pub struct LandReason {
        pub cause: LandCause,
        /// How many of them there are: sites, houses, gatherers. 1 where there is
        /// nothing to count.
        pub count: u32,
        /// Permille this adds or takes in a second.
        pub change: i32,
    }
}

border! {
    pub struct RouteHud {
        /// Counting from 0.
        pub leg: u32,
        pub legs: u32,
        pub biome: Biome,
        /// What the beast finds to eat while it rests here, permille of the best
        /// grass there is. 0: nothing.
        pub grass: i32,
        /// Units.
        pub leg_left: i32,
        pub leg_length: i32,
        pub journey_left: i32,
        /// Time for that at the steady pace on flat ground.
        pub journey_ticks: u32,
        pub journey_length: i32,
        /// How far ahead sites are visible, units from the beast's centre.
        pub sight: i32,
        pub sites: Vec<SiteHud>,
        /// Those in sight, and the last ones behind us.
        pub marks: Vec<MarkHud>,
        pub fork: Option<ForkHud>,
    }
}

border! {
    pub struct MarkHud {
        pub kind: MarkKind,
        /// Units ahead of the beast's centre, negative behind it.
        pub ahead: i32,
        pub state: MarkState,
        /// Units from one end to the other, 0 for what has none.
        pub width: i32,
        /// As in [`ShadeHud::sleepers`].
        pub sleepers: Option<u32>,
        /// Of a deep: as in [`DeepHud`].
        pub holds: Option<i32>,
        pub over: Option<i32>,
    }
}

border! {
    /// Day and night, and the weather.
    pub struct SkyHud {
        pub part: DayPart,
        /// Ticks until the next part of the day. 0 if this one stays, or if it lasts
        /// until the gate is near: the last night is as long as our way through it.
        pub left: u32,
        /// How dark it is, permille.
        pub night: i32,
        /// Nights in a row that the beast has walked through. Each makes every step
        /// harder, until it stands long enough in one of them.
        pub sleepless: u32,
        /// Ticks it still has to lie tonight to have slept, 0 once it has, by day and in
        /// the last night.
        pub sleeps: u32,
        /// -1000 the greatest cold, 1000 the greatest heat, without the frost.
        pub warmth: i32,
        /// From the moment it can be seen on the road ahead until it has passed.
        pub weather: Option<WeatherHud>,
        /// All that is not as usual now because of the sky.
        pub effects: Vec<SkyEffect>,
        /// Ticks the beast still has to stand until everybody sits down by the
        /// fire, `None` as long as it is not the time for it.
        pub circle: Option<u32>,
    }
}

border! {
    /// What is told by the fire: of one of our dead, or of something we have
    /// decided on the way.
    #[serde(tag = "of", rename_all = "snake_case")]
    pub enum FireTale {
        Dead { name: String, loss: Loss },
        Choice { ending: Ending },
        /// Neither has happened yet.
        Road,
    }
}

border! {
    /// A stretch of weather on the road. It comes towards us.
    pub struct WeatherHud {
        pub kind: Weather,
        /// How strongly it is felt here and now, permille, 0 while it is still ahead and
        /// where a roar has torn it open.
        pub power: i32,
        /// Units until its edge, 0 in the middle of it, and from there to its end.
        pub ahead: i32,
        pub length: i32,
        /// Ticks until it is here and until it is behind us, if the beast goes on as
        /// it does now.
        pub begins: u32,
        pub ends: u32,
        /// Ticks until the next gust, `None` if no other one comes, or none as long as
        /// something else asks for us.
        pub gust: Option<u32>,
        /// Ticks for which a roar still keeps the fog open, 0 if it is closed.
        pub torn: u32,
    }
}

border! {
    pub struct SkyEffect {
        pub what: SkyPower,
        /// More or less than usual, permille.
        pub amount: i32,
    }
}

border! {
    pub struct SiteHud {
        pub id: u32,
        pub kind: SiteKind,
        /// The land it belongs to: what gives wood looks different in each.
        pub biome: Biome,
        /// Units ahead of the beast's centre, negative behind it.
        pub ahead: i32,
        pub amount: i32,
        pub marked: bool,
        pub chance: Chance,
        pub crew: u32,
        /// So many of the travellers cough.
        pub ill: u32,
        /// It shimmers: there is nothing. What does not is always there.
        pub mirage: bool,
        /// Who lies in the sand next to it and gets up if somebody gathers there.
        /// `None`: nobody can tell yet.
        pub wakes: Option<u32>,
        /// Chance that somebody who gathers there comes back in bloom, permille.
        pub spores: i32,
        /// A single thing in the water, and no place of its own.
        pub drifts: bool,
    }
}

border! {
    pub struct ForkHud {
        /// Units until the beast's muzzle reaches the signpost and the choice is
        /// final, and how long that takes at the steady pace.
        pub ahead: i32,
        pub ticks: u32,
        /// The part of the day in which we get there at that pace.
        pub part: DayPart,
        pub choice: Option<u8>,
        pub options: Vec<ForkOption>,
        /// Where the beast would go by itself.
        pub beast_prefers: u8,
    }
}

border! {
    pub struct ForkOption {
        pub biome: Biome,
        /// Units.
        pub length: i32,
        /// Time it takes at the steady pace.
        pub ticks: u32,
        /// Extra strain for the beast, permille.
        pub steep: i32,
        /// Grass for the beast, see [`RouteHud::grass`].
        pub grass: i32,
        /// What such a land is known for, best first.
        pub known: Vec<Good>,
        /// What can be seen of this road without a lookout, and not of the other
        /// one as well.
        pub signs: Vec<RoadSign>,
        /// Richness 0..=3 per good; `None` until a lookout sees that far.
        pub yields: Option<Goods>,
        pub travellers: Option<bool>,
        /// What is special about that land, reckoned with our town. `None`: nothing.
        pub catch: Option<Catch>,
    }
}

border! {
    pub struct Catch {
        pub gauge: Gauge,
        /// `Stir`: what makes noise all the time. A drum, building sites and houses
        /// on decks. `Heat`: how hot it would get if we never stopped, permille, and it
        /// may be more than everything.
        pub amount: i32,
        /// The same one by one, with what each would add.
        pub causes: Vec<LandReason>,
        /// How often we would have to stand still until they have forgotten us, or
        /// until we have cooled down in the shade, and how many ticks that takes in all.
        pub stops: u32,
        pub ticks: u32,
        /// `Heat`: ticks the beast would have to rest before that, right where it is, because
        /// its strength does not last until the other side. 0: it does.
        pub rest: u32,
        /// Ticks the frost falls back for it.
        pub gain: u32,
        /// `Bloom`: `amount` counts our roofs, and so many of us have nothing else to do but
        /// to keep them clean.
        pub hands: u32,
        /// We get through at the steady pace without a halt.
        pub suits: bool,
    }
}

border! {
    pub struct Alert {
        pub code: AlertCode,
        /// 1 worth knowing, 2 act soon, 3 act now.
        pub level: u8,
        /// Building, site or resident this is about.
        pub subject: Option<u32>,
        /// Everybody it is about, the worst off first. Empty if it is not about people.
        pub people: Vec<u32>,
        /// The same for buildings.
        pub buildings: Vec<u32>,
        /// Goods we lack to put an end to it, zero where there is enough.
        pub missing: Goods,
    }
}

kinds! {
    AlertCode {
        BeastHungry, BeastTired, BeastHurt, BeastAngry, Leaning, Overloaded,
        FoodLow,
        /// The stores hold no food at all.
        NoFood,
        /// They should eat soon.
        PeopleHungry,
        /// They have nothing in the stomach and will die of it.
        Starving,
        NoBeds, StoresFull, FrostNear, FallingBehind,
        ForkSoon, NoBuilders, Hounds, Demand, Attack, Fire, Chained, Wounded, Unburied,
        /// No rope hangs down, so nobody can climb down or up. `missing` is what
        /// a new one still needs.
        NoLift,
        /// Posts at which nobody works, though somebody should, and nobody is left
        /// who would be sent there.
        Idle,
        /// Those who sleep in the Fallen City are about to wake.
        Stirring,
        /// Somebody is ill, see [`FeverHud`].
        Ill,
        /// People drop in the heat, and soon the beast does.
        Heat,
        /// The strength of the beast ends before a shade does in which somebody lies.
        Trapped,
        /// A cap on one of our roofs is about to burst.
        Caps,
        /// Those in bloom hear the edge of the wood call them, or will do so soon.
        Edge,
        /// We are too heavy for the next deep, or its waves come over us.
        Deep,
        /// Somebody is in the water and will not hold out for long.
        Swims,
    }
}

border! {
    pub struct Outcome {
        pub kind: OutcomeKind,
        /// What it failed by, `None` after an arrival.
        pub cause: Option<Downfall>,
        pub ticks: u32,
        /// Sum of the tally.
        pub score: i32,
        /// What gave how many points, most first. Every journey gets some.
        pub tally: Vec<Points>,
        /// 0..=3 leaves for this journey alone, 0 for a lost one.
        pub leaves: u8,
        /// Points this journey would have needed more for one leaf more, 0 with
        /// all three or after a lost journey.
        #[serde(default)]
        pub next_leaf: i32,
        pub people: u32,
        /// How red the beast was in the end, 0..=3.
        pub stage: u8,
        pub record: Record,
    }
}

border! {
    pub struct Points {
        pub merit: Merit,
        /// How many of them there were, permille for `Beast`, weight for `Goods`,
        /// ticks for `Lead`, journeys for `Earlier`.
        pub count: i32,
        pub points: i32,
    }
}

border! {
    /// What happened on the way, for the end screen and for bot reports.
    #[derive(Default)]
    pub struct Record {
        pub gathered: Goods,
        pub eaten_by_beast: i32,
        pub eaten_by_people: i32,
        pub built: u32,
        pub buildings_lost: u32,
        pub joined: u32,
        pub people_lost: u32,
        pub most_people: u32,
        pub shakes: u32,
        pub shakes_averted: u32,
        pub wishes_granted: u32,
        pub distance: i32,
        pub rested_ticks: u32,
        /// How the encounters of the journey ended, in order, and how many of them
        /// did not just pass by.
        pub tales: Vec<Ending>,
        pub decided: u32,
        /// What became of the calves we fed, in order. Missing while one is with us.
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        pub calves: Vec<Aftermath>,
        /// The lands behind us, in order.
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        pub passed: Vec<Passage>,
        /// Names from the book of another town that we carry along.
        #[serde(default)]
        pub carried: u32,
        /// The Red Way: how often each deed was done, and whom it cost.
        pub bled: u32,
        pub goaded: u32,
        pub offered: u32,
        pub devoured: u32,
        pub torn: u32,
        pub hounds_crushed: u32,
        /// Highest red, permille.
        pub reddest: i32,
        pub raids: u32,
        pub foes_slain: u32,
        /// Wyrms among them.
        pub wyrms: u32,
        pub buried: u32,
        /// The Book of Names: everybody who travelled along, in the order they came.
        pub book: Vec<Named>,
    }
}

border! {
    pub struct Passage {
        pub biome: Biome,
        /// Its number has never been at the limit, as far as that was up to us.
        pub clean: bool,
    }
}

border! {
    pub struct Named {
        pub id: u32,
        pub name: String,
        pub look: u8,
        /// The last work they had.
        pub trade: Option<Job>,
        /// Leg on which they joined, counting from 0.
        pub joined: u32,
        /// Pieces of goods they have brought home, and buildings they helped to
        /// put up.
        pub brought: u32,
        pub built: u32,
        /// How they were lost, `None` for those still alive.
        pub fate: Option<Loss>,
        /// Leg on which that happened.
        pub leg: u32,
        /// The name is not ours any more: the water seller has it.
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        pub sold: bool,
        /// Which of our dead they have gone to.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        pub to: Option<u32>,
    }
}

// -------------------------------------------------- details on request

border! {
    /// Fixed facts about buildings and goods, fetched once.
    pub struct Catalog {
        pub ticks_per_second: u32,
        pub columns: u8,
        /// Units per column.
        pub column_width: i32,
        pub levels: u8,
        pub goods_weight: Goods,
        pub buildings: Vec<BuildingSpec>,
        /// Only for kinds that can be improved: all values of the better grade, but
        /// as `cost` what comes on top of the first one.
        pub improved: Vec<BuildingSpec>,
        pub bonds: Vec<BondSpec>,
        /// In the order of [`FoeKind::ALL`].
        pub counters: Vec<Counter>,
        pub deeds: DeedFacts,
        /// Food a minute: ten people, and the beast at the steady pace.
        pub appetite: (i32, i32),
        pub beast_names: Vec<String>,
        /// What the field guide tells, in the order of [`SiteKind::ALL`], [`Biome::ALL`]
        /// and [`FoeKind::ALL`].
        pub sites: Vec<SiteFacts>,
        pub lands: Vec<LandFacts>,
        pub foes: Vec<FoeFacts>,
        pub gist: Gist,
    }
}

border! {
    /// What lies by the road.
    pub struct SiteFacts {
        pub kind: SiteKind,
        /// `None`: people.
        pub good: Option<Good>,
        /// Fewest and most pieces, or people, and what one pair of hands carries.
        pub amount: (i32, i32),
        pub hand: i32,
    }
}

border! {
    /// What a land is like. Of two numbers the first is the least, the second the most.
    pub struct LandFacts {
        pub biome: Biome,
        /// The first stretch on which it may lie, counting from 1.
        pub from: u32,
        /// At the steady pace.
        pub ticks: (u32, u32),
        /// Strength every step costs on top, permille.
        pub steep: (i32, i32),
        /// How much there is of each good, 0 to 3.
        pub yields: [(i32, i32); 4],
        /// What a resting beast finds to eat, permille.
        pub grass: i32,
        /// Chance that travelers camp there, permille.
        pub travellers: i32,
        pub weathers: Vec<Weather>,
        pub foes: Vec<FoeKind>,
    }
}

border! {
    pub struct FoeFacts {
        pub kind: FoeKind,
        pub health: i32,
        /// The first stretch on which it may come, counting from 1.
        pub from: u32,
        pub lands: Vec<Biome>,
        /// Leaves something behind when it dies.
        pub loot: bool,
    }
}

border! {
    /// The numbers worth knowing by heart.
    pub struct Gist {
        pub stretches: u32,
        /// Food a minute from one Moss Garden with both gardeners.
        pub garden: i32,
        /// Food for one meal, and for a cooked one.
        pub meal: (i32, i32),
        /// Food the beast gets at once.
        pub portion: i32,
        /// Wood for the first fire on the road, and ticks the Frost falls back for it.
        pub burn: (i32, u32),
        /// Food for blood, and the health it costs, permille.
        pub blood: (i32, i32),
        /// Part of the back that one Pitch Kettle covers, permille.
        pub pitch: i32,
        /// Ticks until the beast can strike again: stomp, toss, roar, shake off.
        pub blows: [u32; 4],
        /// For a stretch, somebody alive, a building, and a beast in perfect shape.
        pub points: [i32; 4],
        /// For the second and the third leaf.
        pub leaves: [i32; 2],
    }
}

border! {
    /// What the deeds at the altar bring and cost. Health and pace in permille.
    pub struct DeedFacts {
        pub goad_ticks: u32,
        /// Of the chosen pace.
        pub goad_speed: i32,
        /// How long nothing angers the beast after a life was given for calm.
        pub calm_ticks: u32,
        /// Health and satiety a life brings the beast.
        pub flesh: i32,
        /// How long the Red Colossus waits for a life before it takes one.
        pub demand_ticks: u32,
        /// Wood every further fire on the road costs more on the same journey.
        pub burn_more: i32,
    }
}

border! {
    pub struct BuildingSpec {
        pub kind: BuildingKind,
        /// Columns.
        pub width: u8,
        pub cost: Goods,
        pub weight: i32,
        pub beds: u32,
        pub storage: i32,
        pub job: Option<Job>,
        pub slots: u8,
        pub build_ticks: u32,
        /// Can only stand on the back itself.
        pub ground_only: bool,
        /// Only one per town.
        pub unique: bool,
    }
}

border! {
    /// Which kinds help which others that stand beside them.
    pub struct BondSpec {
        pub bond: Bond,
        pub helpers: Vec<BuildingKind>,
        pub helped: Vec<BuildingKind>,
    }
}

border! {
    /// What of ours is made for a foe: it goes for that one first, or meets it where it climbs.
    pub struct Counter {
        pub foe: FoeKind,
        pub by: Vec<BuildingKind>,
    }
}

border! {
    /// One building and another beside it, one of which helps the other.
    pub struct BondInfo {
        pub bond: Bond,
        pub with: u32,
        /// Both are in good shape, and somebody is at the post of the helper.
        pub works: bool,
    }
}

border! {
    /// Answer to "where could this go, and what would it do to the balance?"
    pub struct Placement {
        pub kind: BuildingKind,
        /// What it costs right now. Nothing if it is only moved.
        pub cost: Goods,
        pub missing: Goods,
        pub lean_now: i32,
        pub load_now: i32,
        /// Where climbers like to come up, both ends of each stretch of the back,
        /// units from the beast's centre.
        pub weak_spots: Vec<(i32, i32)>,
        /// Every column on every level, level 0 first.
        pub spots: Vec<Spot>,
    }
}

border! {
    pub struct Spot {
        /// Leftmost column of the footprint, 0 is at the tail.
        pub col: u8,
        pub level: u8,
        pub blocked: Option<Reject>,
        /// Lean once the building stands there, permille.
        pub lean: i32,
        /// Load once it stands, permille of the comfortable load.
        pub load: i32,
        /// How much faster the beast tires then, see [`LoadHud::tires`].
        pub tires: i32,
        /// What it would protect from there: both ends, units from the beast's
        /// centre. Only for posts that fight.
        pub reach: Option<(i32, i32)>,
        /// What it would have from those beside it there, or they from it.
        pub bonds: Vec<BondInfo>,
    }
}

border! {
    /// Answer to "what would it take to improve this, and what would it do?"
    pub struct Improvement {
        /// See [`Catalog::improved`]. Its `cost` is what it takes right now.
        pub spec: BuildingSpec,
        pub missing: Goods,
        /// Once this has been paid for, as in [`Spot`].
        pub lean: i32,
        pub load: i32,
        pub tires: i32,
        /// Until it is done, if whoever has time now sets to work. `None`: nobody has.
        pub ticks: Option<u32>,
        /// Wood that is left then, beyond what the next fire on the road takes.
        /// Negative: so much is missing for that.
        pub spare_wood: i32,
        /// Why it is not possible now. Missing goods are not told here.
        pub blocked: Option<Reject>,
    }
}

border! {
    pub struct BuildingInfo {
        pub id: u32,
        pub kind: BuildingKind,
        /// 1 once it has been improved, not before that is done.
        pub grade: u8,
        /// There is a better grade of it, and nobody has begun with that.
        pub improvable: bool,
        pub improving: bool,
        /// Whose name it bears since it was improved.
        pub name: Option<String>,
        pub col: u8,
        pub level: u8,
        /// Own weight plus the goods stored in it.
        pub weight: i32,
        pub hp: i32,
        /// Permille, 1000 when finished.
        pub progress: i32,
        pub workers: Vec<Person>,
        /// Who builds or mends it, or is on the way there.
        pub builders: Vec<Person>,
        /// There is work for more of them.
        pub wants_hands: bool,
        pub slots: u8,
        pub sleepers: Vec<Person>,
        pub stored: Goods,
        /// Goods returned by taking it down.
        pub refund: Goods,
        pub removable: bool,
        pub trouble: Option<Trouble>,
        /// What it protects, see [`Spot::reach`].
        pub reach: Option<(i32, i32)>,
        /// With those beside it.
        pub bonds: Vec<BondInfo>,
        /// `None` where the yellow rag cannot hang.
        pub rag: Option<RagInfo>,
        /// Who lies ill or wounded in a bed here that is apart from the healthy.
        pub patients: Vec<Person>,
        /// What grows on the roof. `None` beyond the Sporewood and where there is no roof.
        pub cap: Option<CapInfo>,
    }
}

kinds! {
    /// How far the cap on a roof has come. Only a `Ripe` one is a meal, and a `Red` one
    /// is about to burst.
    CapStage { None, Sprout, Ripe, Red }
}

border! {
    pub struct CapInfo {
        pub stage: CapStage,
        /// Ticks until it is ripe, and until it bursts.
        pub ripe_in: u32,
        pub bursts_in: u32,
        /// So much food it is once it is ripe.
        pub food: i32,
        /// Nobody cuts anything here. `None` where nobody lives.
        pub grows: Option<bool>,
        /// Who is on the way to cut it, or does so.
        pub hand: Option<Person>,
        /// Who will certainly be in bloom once it bursts.
        pub blooms: Vec<Person>,
    }
}

border! {
    /// What the yellow rag does on a house.
    pub struct RagInfo {
        pub on: bool,
        pub beds: u32,
        /// So many of the healthy live there and lose their bed, and so many of the sick
        /// move in at once.
        pub leave: u32,
        pub come: u32,
        /// Who sits before the door. Without them nobody gets well in there.
        pub watcher: Option<Person>,
        /// Why it cannot be hung or taken down now.
        pub blocked: Option<Reject>,
    }
}

kinds! {
    /// Why a building does not do its work.
    /// `Afraid`: the keepers do not dare to go near the Red Colossus. `Ill`: all who
    /// work there lie ill. `Barren`: nothing grows in the heat, nor in flying sand.
    Trouble {
        Unfinished, Damaged, NoWorkers, NoFood, NoHerbs, StoresFull, TooCold, Barren, Bracing, Afraid, Ill, Worn, Hushed,
    }
}

border! {
    pub struct Person {
        pub id: u32,
        pub name: String,
    }
}

border! {
    pub struct ResidentInfo {
        pub id: u32,
        pub name: String,
        pub look: u8,
        pub job: Option<Job>,
        pub building: Option<u32>,
        pub home: Option<u32>,
        /// Full is good, permille.
        pub fed: i32,
        pub rest: i32,
        pub spirit: i32,
        pub doing: Doing,
        pub place: Place,
        /// Could be sent to the altar right now.
        pub offerable: bool,
        pub thought: Thought,
        pub carrying: Option<(Good, i32)>,
        /// Permille: limps below 600, lies down below 300.
        pub health: i32,
        /// Who is closest to them.
        pub friend: Option<Person>,
        /// The encounter they came to us from.
        pub origin: Option<Encounter>,
        /// The last of our dead they have carried down to the road.
        pub bore: Option<String>,
        pub ill: Option<IllInfo>,
        /// Has had the fever and cannot catch it again so soon.
        pub immune: bool,
        /// In bloom.
        pub bloom: Option<BloomInfo>,
    }
}

kinds! {
    /// `Road`: whoever gathers there breathes it. `Host`: one of them had an arm around
    /// them. `Table`, `Nurse`: by the wayside.
    BloomSource { Cap, Road, Host, Table, Nurse }
}

border! {
    pub struct BloomInfo {
        pub source: BloomSource,
        /// Ticks until it falls off and they feel all they did not feel. `None` as long
        /// as we are in the wood.
        pub falls_in: Option<u32>,
        /// Who has an arm around them.
        pub held_by: Option<String>,
    }
}

border! {
    pub struct IllInfo {
        pub ailment: Ailment,
        /// Permille. From 200 on others can catch it, from 600 on one lies down, and at
        /// 1000 it takes life.
        pub severity: i32,
        pub from: Option<String>,
        pub care: Care,
        pub lies: bool,
        /// Ticks as things are now: until they are well, until they have to lie down,
        /// until it is at its height, until they are dead, and until they go alone.
        pub well_in: Option<u32>,
        pub lies_in: Option<u32>,
        pub height_in: Option<u32>,
        pub dies_in: Option<u32>,
        pub leaves_in: Option<u32>,
        /// So many herbs would cure them.
        pub herbs: u32,
    }
}

border! {
    pub struct SiteInfo {
        pub id: u32,
        pub kind: SiteKind,
        pub biome: Biome,
        pub good: Option<Good>,
        pub amount: i32,
        pub max: i32,
        pub crew: Vec<Person>,
        pub ahead: i32,
        pub marked: bool,
        pub chance: Chance,
        /// Ticks until it is within reach, and until it is not anymore, at the
        /// chosen pace. `None` if that is over, not yet so, or never.
        pub comes_in: Option<u32>,
        pub leaves_in: Option<u32>,
        /// Gatherers who would climb down for it now, or free beds for travellers.
        pub hands: u32,
        /// What the gatherers do while none of them is free for it.
        pub absent: Vec<Absent>,
        /// The next bed for travellers that is being built, while there are more
        /// of them than free ones.
        pub bed: Option<BedToCome>,
        /// Why nobody would climb down or up for it.
        pub hindrance: Option<Hindrance>,
        /// So many of the travellers cough.
        pub ill: u32,
        /// See [`SiteHud::mirage`] and what follows it there.
        pub mirage: bool,
        pub wakes: Option<u32>,
        pub spores: i32,
        pub drifts: bool,
    }
}

border! {
    pub struct Absent {
        pub person: Person,
        pub why: Absence,
    }
}

border! {
    pub struct BedToCome {
        pub kind: BuildingKind,
        /// 1 if it is one that is being improved.
        pub grade: u8,
        /// Until it is ready if its builders go on like this. `None` while nobody
        /// is at it.
        pub ticks: Option<u32>,
    }
}

kinds! {
    /// What makes room for one more bed: a `Tent` fits somewhere. None does, but there
    /// is a tent or a house that can be `Improve`d, a `Deck` would fit, or a `House`
    /// where a tent stands now. `Nothing`: something else has to go first.
    NextBed { Tent, Improve, Deck, House, Nothing }
}

kinds! {
    /// What a gatherer does instead of setting out. `Brings`: is on the way home
    /// with a load. `Away`: gone for another site, or on the way back from it.
    Absence { Brings, Away, Sleeps, Eats, Hurt, Busy, Ill }
}

kinds! {
    /// What the beast holds against us. The first five: a wish nobody granted.
    /// `Ordered`: we made it shake itself. `Losses`: people it carried are gone.
    Grudge { NoRest, NoTreat, NoScratch, NoStroll, NoHorn, Wounds, Ordered, Calf, Losses }
}

kinds! {
    /// What has made the beast angry. `Blows` and `Hooks` come from enemies, all
    /// others are the worst [`MoodCause`] from the time its mood was that low.
    Offence { Blows, Hooks, Hunger, Weariness, Lean, Load, Haste, Cold, Pain, Memory, Cruelty, Weather }
}

kinds! {
    /// Whether somebody can climb down to a site and catch up with the beast
    /// again. `Coming`: not close enough yet. `Late`: not at this pace anymore,
    /// but still if the beast stops.
    Chance { Coming, Now, Late, Gone }
}

kinds! {
    /// Why nothing comes of a site by the road.
    /// `NoGatherers`: nobody works at a lift. `NoHands`: none of those who do is
    /// free, see `SiteInfo::absent`. `NoBeds`: none is free and none is being built.
    /// `TooFast`: nobody could catch up with the beast at this pace.
    /// `Plenty`: the stores are nearly full, and more than half of it is this.
    /// `Rag`: nobody climbs up to a town where the yellow rag hangs.
    /// `Heat`, `Frost`: nobody climbs down into it any more.
    Hindrance { NoLift, NoGatherers, NoHands, StoresFull, Plenty, NoBeds, Feared, Danger, TooFast, Rag, Heat, Deep, Frost }
}

border! {
    /// Options for a new game.
    pub struct NewGame {
        /// Any text; the same text gives the same world.
        pub seed: String,
        pub beast_name: String,
        /// Encounters this player has already met on other journeys: those they do
        /// not know yet come first.
        #[serde(default)]
        pub known: Vec<Encounter>,
    }
}

border! {
    /// Answer to a command.
    pub struct Answer {
        pub ok: bool,
        pub reject: Option<Reject>,
    }
}
