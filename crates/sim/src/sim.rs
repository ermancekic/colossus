//! Stand-in with made-up but plausible data, so that the frontend has
//! something to show. Replaced by the real simulation.

use crate::api::*;
use crate::frame::*;
use serde::{Deserialize, Serialize};

pub const SAVE_FORMAT: &str = "colossus-save";
pub const SAVE_VERSION: u32 = 1;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LoadError {
    /// Not a Colossus save, or damaged.
    Unreadable(String),
    /// Written by a newer version of the game.
    TooNew(u32),
}

impl std::fmt::Display for LoadError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            LoadError::Unreadable(why) => write!(f, "unreadable: {why}"),
            LoadError::TooNew(version) => write!(f, "too_new: {version}"),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Sim {
    tick: u32,
    beast_x: i32,
    pace: Pace,
    name: String,
    #[serde(skip)]
    events: Vec<Event>,
    #[serde(skip)]
    frame: Vec<i32>,
}

const DEMO_CITY: [(BuildingKind, i32, i32, i32); 9] = [
    (BuildingKind::Hearth, 9, 0, 1000),
    (BuildingKind::Tent, 6, 0, 1000),
    (BuildingKind::House, 2, 0, 1000),
    (BuildingKind::Lift, 13, 0, 1000),
    (BuildingKind::Store, 16, 0, 1000),
    (BuildingKind::Deck, 5, 0, 1000),
    (BuildingKind::Lookout, 5, 1, 1000),
    (BuildingKind::Tent, 7, 1, 400),
    (BuildingKind::Tent, 0, 0, 1000),
];

impl Sim {
    pub fn new(options: &NewGame) -> Self {
        let mut sim = Sim {
            tick: 0,
            beast_x: 0,
            pace: Pace::Steady,
            name: options.beast_name.clone(),
            events: Vec::new(),
            frame: Vec::new(),
        };
        sim.write_frame();
        sim
    }

    /// Applies a command between two ticks.
    pub fn apply(&mut self, command: &Command) -> Result<(), Reject> {
        match command {
            Command::SetPace { pace } if *pace != self.pace => {
                self.pace = *pace;
                self.events.push(Event::PaceChanged { pace: *pace });
                Ok(())
            }
            _ => Err(Reject::NoEffect),
        }
    }

    /// Advances one tick of 100 ms.
    pub fn step(&mut self) {
        self.tick += 1;
        self.beast_x += self.speed();
        self.write_frame();
    }

    pub fn tick(&self) -> u32 {
        self.tick
    }

    pub fn outcome(&self) -> Option<&Outcome> {
        None
    }

    pub fn take_events(&mut self) -> Vec<Event> {
        std::mem::take(&mut self.events)
    }

    /// See [`crate::frame`].
    pub fn frame(&self) -> &[i32] {
        &self.frame
    }

    pub fn catalog() -> Catalog {
        let spec = |kind, width, cost, weight, beds, storage, job, slots, ground_only| BuildingSpec {
            kind,
            width,
            cost,
            weight,
            beds,
            storage,
            job,
            slots,
            build_ticks: 120,
            ground_only,
        };
        Catalog {
            ticks_per_second: crate::TICKS_PER_SECOND,
            columns: 20,
            column_width: 16,
            levels: 2,
            goods_weight: [2, 5, 1, 1],
            buildings: vec![
                spec(BuildingKind::Hearth, 3, [0; 4], 60, 0, 140, None, 0, true),
                spec(BuildingKind::Tent, 2, [10, 0, 0, 0], 20, 2, 0, None, 0, false),
                spec(BuildingKind::House, 3, [18, 14, 0, 0], 80, 5, 0, None, 0, false),
                spec(BuildingKind::Store, 3, [16, 4, 0, 0], 35, 0, 120, None, 0, false),
                spec(BuildingKind::Lift, 2, [14, 0, 0, 0], 25, 0, 0, Some(Job::Gatherer), 3, true),
                spec(BuildingKind::Garden, 4, [14, 0, 0, 2], 60, 0, 0, Some(Job::Gardener), 2, false),
                spec(BuildingKind::Kitchen, 3, [14, 10, 0, 0], 50, 0, 0, Some(Job::Cook), 1, false),
                spec(BuildingKind::Lodge, 3, [16, 6, 0, 4], 40, 0, 0, Some(Job::Keeper), 2, false),
                spec(BuildingKind::Drum, 2, [12, 2, 0, 0], 30, 0, 0, Some(Job::Drummer), 1, false),
                spec(BuildingKind::Lookout, 2, [10, 0, 0, 0], 15, 0, 0, Some(Job::Scout), 1, false),
                spec(BuildingKind::Deck, 4, [16, 0, 0, 0], 25, 0, 0, None, 0, true),
            ],
            beast_names: ["Zottel", "Borke", "Alma", "Grummel", "Farn"].map(String::from).to_vec(),
        }
    }

    pub fn hud(&self) -> Hud {
        let wave = |period: u32| ((self.tick % period) * 1000 / period).cast_signed();
        Hud {
            tick: self.tick,
            outcome: None,
            beast: BeastHud {
                name: self.name.clone(),
                satiety: 1000 - wave(3000),
                stamina: 700,
                health: 900,
                mood: 620,
                anger: 0,
                pace: self.pace,
                motion: if self.pace == Pace::Rest { BeastMotion::Resting } else { BeastMotion::Walking },
                motion_left: 0,
                causes: vec![
                    Cause { cause: MoodCause::Balance, weight: -90 },
                    Cause { cause: MoodCause::Fed, weight: 60 },
                ],
                wish: Some(WishHud { wish: Wish::Scratch, left: 300 - self.tick % 300, total: 300 }),
                feed_wait: 0,
                pet_wait: 0,
                bracing: false,
            },
            load: LoadHud { weight: 512, comfort: 1000, lean: wave(600) / 2 - 250, sway: 120 },
            stores: StoresHud {
                amounts: [42, 8, 57, 6],
                trend: [120, 0, -35, 0],
                used: 113,
                capacity: 260,
                reserve: 20,
            },
            people: PeopleHud {
                count: 9,
                beds: 10,
                idle: 3,
                on_ground: 2,
                spirit: 640,
                hungry: 0,
                jobs: vec![
                    JobHud { job: Job::Gatherer, filled: 3, slots: 3 },
                    JobHud { job: Job::Scout, filled: 1, slots: 1 },
                ],
            },
            frost: FrostHud { distance: 2100, gaining: -120, cold: 0 },
            route: RouteHud {
                leg: 0,
                legs: 8,
                biome: Biome::Meadow,
                leg_left: 4000 - self.beast_x / 1000 % 4000,
                leg_length: 4000,
                journey_left: 28000,
                journey_length: 30000,
                sight: 900,
                sites: (0..4)
                    .map(|n| {
                        let x = (self.beast_x / 300_000 + n) * 300;
                        SiteHud {
                            id: (x / 300).cast_unsigned() + 1,
                            kind: SiteKind::ALL[(x / 300 % 5).cast_unsigned() as usize],
                            ahead: x - self.beast_x / 1000,
                            amount: 24,
                            marked: n == 1,
                            in_reach: n < 2,
                            crew: 0,
                        }
                    })
                    .collect(),
                fork: Some(ForkHud {
                    ahead: 1200,
                    choice: None,
                    options: vec![
                        ForkOption {
                            biome: Biome::Meadow,
                            length: 4100,
                            steep: 0,
                            yields: Some([2, 0, 3, 1]),
                            travellers: Some(true),
                        },
                        ForkOption { biome: Biome::Highland, length: 2900, steep: 400, yields: None, travellers: None },
                    ],
                    beast_prefers: 0,
                }),
            },
            alerts: vec![Alert { code: AlertCode::NoBeds, level: 1, subject: None }],
        }
    }

    pub fn building(&self, id: u32) -> Option<BuildingInfo> {
        let (kind, col, level, progress) = *DEMO_CITY.get(id.checked_sub(1)? as usize)?;
        Some(BuildingInfo {
            id,
            kind,
            col: col as u8,
            level: level as u8,
            weight: 40,
            hp: 900,
            progress,
            workers: vec![],
            slots: 0,
            sleepers: vec![],
            stored: [0; 4],
            refund: [5, 0, 0, 0],
            removable: kind != BuildingKind::Hearth,
            trouble: None,
        })
    }

    pub fn resident(&self, id: u32) -> Option<ResidentInfo> {
        (1..=9).contains(&id).then(|| ResidentInfo {
            id,
            name: ["Mila", "Jorn", "Tove", "Emil", "Runa", "Arne", "Lotte", "Bosse", "Frida"][id as usize - 1].into(),
            look: (id % 3) as u8,
            job: Some(Job::Gatherer),
            building: Some(4),
            home: Some(2),
            fed: 800,
            rest: 600,
            spirit: 700,
            doing: Doing::Walk,
            thought: Thought::None,
            carrying: Some((Good::Wood, 4)),
        })
    }

    pub fn site(&self, id: u32) -> Option<SiteInfo> {
        Some(SiteInfo {
            id,
            kind: SiteKind::ALL[(id.checked_sub(1)? % 5) as usize],
            good: Some(Good::Wood),
            amount: 24,
            max: 30,
            crew: vec![],
            ahead: (id.cast_signed() - 1) * 300 - self.beast_x / 1000,
            marked: false,
            in_reach: true,
            leaves_in: Some(240),
        })
    }

    pub fn placement(&self, kind: BuildingKind, _moving: Option<u32>) -> Placement {
        let spots = (0..2u8)
            .flat_map(|level| (0..20u8).map(move |col| (col, level)))
            .map(|(col, level)| Spot {
                col,
                level,
                blocked: (col > 16 || level > 0).then_some(Reject::OutOfBounds),
                lean: (i32::from(col) - 9) * 30,
                load: 550,
            })
            .collect();
        Placement { kind, missing: [0; 4], lean_now: 40, load_now: 512, spots }
    }

    pub fn save(&self) -> String {
        serde_json::json!({
            "format": SAVE_FORMAT,
            "version": SAVE_VERSION,
            "beastName": self.name,
            "tick": self.tick,
            "hash": format!("{:016x}", self.hash()),
            "state": self,
        })
        .to_string()
    }

    pub fn load(text: &str) -> Result<Self, LoadError> {
        let value: serde_json::Value = serde_json::from_str(text).map_err(|e| LoadError::Unreadable(e.to_string()))?;
        let mut sim: Sim =
            serde_json::from_value(value["state"].clone()).map_err(|e| LoadError::Unreadable(e.to_string()))?;
        sim.write_frame();
        Ok(sim)
    }

    /// FNV-1a over the saved state.
    pub fn hash(&self) -> u64 {
        let text = serde_json::to_vec(self).unwrap_or_default();
        text.iter()
            .fold(0xcbf2_9ce4_8422_2325, |hash, byte| (hash ^ u64::from(*byte)).wrapping_mul(0x0000_0100_0000_01b3))
    }

    fn speed(&self) -> i32 {
        [0, 1200, 2000, 3200][self.pace.index()]
    }

    fn write_frame(&mut self) {
        let tick = self.tick.cast_signed();
        let mut head = [0; Head::STRIDE];
        let mut tables = Vec::new();
        let hud = self.hud();

        head[Head::ResidentsAt as usize] = Head::STRIDE as i32;
        head[Head::ResidentsLen as usize] = 9;
        for n in 0..9 {
            let phase = (tick * 13 + n * 400) % 5600;
            let (offset, dir) = if phase < 2800 { (phase, 1) } else { (5600 - phase, -1) };
            let place = if n < 7 { Place::Back } else { Place::Ground };
            let x = (offset - 1400) * 100 + if n < 7 { 0 } else { self.beast_x };
            let carry = if n % 4 == 1 { 1 + n % 4 } else { 0 };
            tables.extend([n + 1, place as i32, x, 0, Doing::Walk as i32, dir, carry, n % 3, n % 7, i32::from(n == 3)]);
        }
        head[Head::SitesAt as usize] = head[Head::ResidentsAt as usize] + 9 * ResidentSlot::STRIDE as i32;
        let first = self.beast_x / 300_000 - 2;
        for n in first..first + 7 {
            tables.extend([n + 1, n.rem_euclid(5), n * 300_000, 24, 30, i32::from(n % 3 == 1) | 2, n.rem_euclid(2), 0]);
        }
        head[Head::SitesLen as usize] = 7;
        head[Head::BuildingsAt as usize] = head[Head::SitesAt as usize] + 7 * SiteSlot::STRIDE as i32;
        for (n, (kind, col, level, progress)) in DEMO_CITY.iter().enumerate() {
            let flags = if *progress < 1000 { 2 } else { 1 | 8 };
            tables.extend([n as i32 + 1, *kind as i32, *col, *level, 900, *progress, flags, tick % 1000, 0]);
        }
        head[Head::BuildingsLen as usize] = DEMO_CITY.len() as i32;

        head[Head::Version as usize] = FRAME_VERSION;
        head[Head::Tick as usize] = tick;
        head[Head::Len as usize] = (head.len() + tables.len()) as i32;
        head[Head::BeastX as usize] = self.beast_x;
        head[Head::Speed as usize] = self.speed();
        head[Head::Pace as usize] = self.pace as i32;
        head[Head::Motion as usize] = hud.beast.motion as i32;
        head[Head::Satiety as usize] = hud.beast.satiety;
        head[Head::Stamina as usize] = hud.beast.stamina;
        head[Head::Health as usize] = hud.beast.health;
        head[Head::Mood as usize] = hud.beast.mood;
        head[Head::Lean as usize] = hud.load.lean;
        head[Head::Load as usize] = hud.load.weight;
        head[Head::Sway as usize] = hud.load.sway;
        head[Head::Wish as usize] = 3;
        head[Head::FrostX as usize] = self.beast_x - 2_100_000;
        head[Head::LegEnd as usize] = 4_000_000;
        head[Head::PrevBiome as usize] = -1;
        head[Head::NextBiome as usize] = 1;
        head[Head::GoalX as usize] = 30_000_000;

        self.frame.clear();
        self.frame.extend_from_slice(&head);
        self.frame.append(&mut tables);
    }
}
