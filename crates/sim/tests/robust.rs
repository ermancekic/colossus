//! The game must repeat itself exactly and survive any player.

mod pilot;

use colossus_sim::api::*;
use colossus_sim::frame::*;
use colossus_sim::{LoadError, SAVE_VERSION, Sim};
use pilot::{Pilot, new_game};

/// Tiny generator for the test player.
struct Dice(u32);

impl Dice {
    fn roll(&mut self, sides: u32) -> u32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        self.0 % sides
    }

    fn pick<T: Copy>(&mut self, all: &[T]) -> T {
        all[self.roll(all.len() as u32) as usize]
    }

    /// Any command, sensible or not.
    fn command(&mut self) -> Command {
        match self.roll(30) {
            0 | 1 => Command::SetPace { pace: self.pick(Pace::ALL) },
            2..=4 => Command::MarkSite { site: self.roll(40), on: self.roll(5) > 0 },
            5 => Command::Recall,
            6 => Command::ChooseRoute { option: self.roll(3) as u8 },
            7..=10 => Command::Build {
                kind: self.pick(BuildingKind::ALL),
                col: self.roll(22) as u8,
                level: self.roll(3) as u8,
            },
            11 => Command::Move { building: self.roll(20), col: self.roll(22) as u8, level: self.roll(3) as u8 },
            12 if self.roll(3) == 0 => Command::Demolish { building: self.roll(20) },
            13 => Command::SetWorkers { building: self.roll(20), count: self.roll(5) as u8 },
            14 => Command::Feed,
            15 => Command::Pet,
            16 => Command::Brace { on: self.roll(2) == 0 },
            17 => Command::SetReserve { food: self.roll(200) as u16 },
            18 if self.roll(4) == 0 => Command::Discard { good: self.pick(Good::ALL), amount: self.roll(90) as u16 },
            19 => Command::Bleed,
            20 => Command::Goad,
            21 => Command::Offer {
                resident: if self.roll(2) == 0 { None } else { Some(self.roll(30)) },
                boon: self.pick(Boon::ALL),
            },
            22 => Command::Stomp,
            23 => Command::Toss,
            24 => Command::Roar,
            25 if self.roll(3) == 0 => Command::ShakeOff,
            26 => Command::Arms { on: self.roll(3) > 0 },
            27 if self.roll(3) == 0 => Command::Isolate { building: self.roll(20), on: self.roll(4) > 0 },
            27 => Command::Improve { building: self.roll(20) },
            28 | 29 => Command::Decide { choice: self.roll(5) as u8 },
            _ => Command::TravelOn,
        }
    }
}

fn check(sim: &Sim) {
    let hud = sim.hud();
    let goods = &hud.stores;
    assert!(goods.amounts.iter().all(|amount| *amount >= 0), "{goods:?}");
    assert!(goods.used <= goods.capacity, "{goods:?}");
    for value in [hud.beast.satiety, hud.beast.stamina, hud.beast.health, hud.beast.mood, hud.beast.anger] {
        assert!((0..=1_000).contains(&value));
    }

    let buildings: Vec<BuildingInfo> = sim.building_ids().map(|id| sim.building(id).unwrap()).collect();
    for building in &buildings {
        assert!(building.workers.len() <= usize::from(building.slots), "{building:?}");
        assert!((1..=1_000).contains(&building.hp) && (0..=1_000).contains(&building.progress), "{building:?}");
        if building.level == 1 {
            assert!(buildings.iter().any(|deck| deck.kind == BuildingKind::Deck), "{building:?} floats");
        }
        assert_eq!(building.name.is_some(), building.grade > 0, "{building:?}");
        assert!(!building.improving || building.progress < 1_000, "{building:?}");
    }

    let frame = sim.frame();
    let head = |slot: Head| frame[slot as usize];
    assert_eq!(head(Head::Len) as usize, frame.len());
    let mut end = Head::STRIDE;
    for (at, len, stride) in TABLES {
        assert_eq!(head(at) as usize, end, "tables follow each other");
        end += head(len) as usize * stride;
    }
    assert_eq!(end, frame.len());
    check_red(sim, &hud);
    assert_eq!(head(Head::BuildingsLen) as usize, buildings.len());

    let mut ids = Vec::new();
    for person in rows(frame, Head::ResidentsAt, Head::ResidentsLen, ResidentSlot::STRIDE) {
        let slot = |slot: ResidentSlot| person[slot as usize];
        ids.push(slot(ResidentSlot::Id));
        let (x, h) = (slot(ResidentSlot::X), slot(ResidentSlot::H));
        match Place::ALL[slot(ResidentSlot::Place) as usize] {
            Place::Ground => assert!((x - head(Head::BeastX)).abs() <= 1_300_000, "lost at {x}"),
            Place::Air => assert!(h > 0),
            place => {
                assert!(x.abs() <= 165_000, "{place:?} at {x}");
                assert!((0..=1_000).contains(&h));
            }
        }
        assert!([-1, 1].contains(&slot(ResidentSlot::Dir)));
        assert!((1..=1_000).contains(&slot(ResidentSlot::Health)), "nobody lives without life");
        // Whoever works does so at the building, not from the bed.
        let resident = sim.resident(slot(ResidentSlot::Id) as u32);
        let post = resident.filter(|r| r.doing == Doing::Work).and_then(|r| sim.building(r.building?));
        if let Some(post) = post {
            let left = i32::from(post.col) * 16_000 - 160_000;
            assert!((left..=left + 64_000).contains(&x), "works at {post:?} from {x}");
        }
    }
    unique(ids);
    check_war(sim, &hud);
}

fn unique(mut ids: Vec<i32>) {
    let all = ids.len();
    ids.sort_unstable();
    ids.dedup();
    assert_eq!(ids.len(), all, "ids are unique");
}

/// Offset, count and stride of every table, in the order of the frame.
const TABLES: [(Head, Head, usize); 12] = [
    (Head::ResidentsAt, Head::ResidentsLen, ResidentSlot::STRIDE),
    (Head::SitesAt, Head::SitesLen, SiteSlot::STRIDE),
    (Head::BuildingsAt, Head::BuildingsLen, BuildingSlot::STRIDE),
    (Head::FoesAt, Head::FoesLen, FoeSlot::STRIDE),
    (Head::ShotsAt, Head::ShotsLen, ShotSlot::STRIDE),
    (Head::ChainsAt, Head::ChainsLen, ChainSlot::STRIDE),
    (Head::BodiesAt, Head::BodiesLen, BodySlot::STRIDE),
    (Head::CairnsAt, Head::CairnsLen, CairnSlot::STRIDE),
    (Head::WaysideAt, Head::WaysideLen, WaysideSlot::STRIDE),
    (Head::CompanionsAt, Head::CompanionsLen, CompanionSlot::STRIDE),
    (Head::FrontsAt, Head::FrontsLen, FrontSlot::STRIDE),
    (Head::MarksAt, Head::MarksLen, MarkSlot::STRIDE),
];

fn rows(frame: &[i32], at: Head, len: Head, stride: usize) -> std::slice::Chunks<'_, i32> {
    let start = frame[at as usize] as usize;
    frame[start..start + frame[len as usize] as usize * stride].chunks(stride)
}

/// Whatever is on the beast is within its bounds, everything else in sight.
fn check_place(place: i32, x: i32, h: i32, beast_x: i32, what: &str) {
    match Place::ALL[place as usize] {
        Place::Ground => assert!((x - beast_x).abs() <= 1_300_000 && h == 0, "{what} lost at {x}"),
        Place::Air => assert!((x - beast_x).abs() <= 1_300_000 && h >= 0, "{what} lost in the air at {x}, {h}"),
        Place::Inside => panic!("{what} inside"),
        _ => assert!(x.abs() <= 165_000 && (0..=1_000).contains(&h), "{what} at {x}, {h}"),
    }
}

fn check_war(sim: &Sim, hud: &Hud) {
    let frame = sim.frame();
    let beast_x = frame[Head::BeastX as usize];
    let foes: Vec<&[i32]> = rows(frame, Head::FoesAt, Head::FoesLen, FoeSlot::STRIDE).collect();
    for foe in &foes {
        let slot = |slot: FoeSlot| foe[slot as usize];
        let kind = FoeKind::ALL[slot(FoeSlot::Kind) as usize];
        assert!(FoeAct::ALL.get(slot(FoeSlot::Act) as usize).is_some());
        assert!((1..=1_000).contains(&slot(FoeSlot::Hp)) && [-1, 1].contains(&slot(FoeSlot::Dir)), "{foe:?}");
        check_place(slot(FoeSlot::Place), slot(FoeSlot::X), slot(FoeSlot::H), beast_x, &format!("{kind:?}"));
    }
    unique(foes.iter().map(|foe| foe[0]).collect());

    for shot in rows(frame, Head::ShotsAt, Head::ShotsLen, ShotSlot::STRIDE) {
        assert!((shot[ShotSlot::X as usize] - beast_x).abs() <= 1_300_000, "{shot:?}");
    }
    for chain in rows(frame, Head::ChainsAt, Head::ChainsLen, ChainSlot::STRIDE) {
        let cart = foes.iter().find(|foe| foe[0] == chain[ChainSlot::Cart as usize]);
        let cart = cart.expect("a chain needs a cart");
        assert_eq!(cart[FoeSlot::Kind as usize], FoeKind::Cart as i32);
        assert!(chain[ChainSlot::X as usize].abs() <= 200_000 && chain[ChainSlot::Holds as usize] >= 0, "{chain:?}");
    }
    let bodies: Vec<&[i32]> = rows(frame, Head::BodiesAt, Head::BodiesLen, BodySlot::STRIDE).collect();
    for body in &bodies {
        let slot = |slot: BodySlot| body[slot as usize];
        assert_eq!(slot(BodySlot::Person) == 0, slot(BodySlot::Foe) > 0, "{body:?}");
        assert!(sim.resident(slot(BodySlot::Person) as u32).is_none(), "the living are not among the dead");
        check_place(slot(BodySlot::Place), slot(BodySlot::X), slot(BodySlot::H), beast_x, "a body");
    }
    unique(bodies.iter().map(|body| body[0]).collect());

    let here: u32 = hud.war.here.iter().map(|foes| foes.count).sum();
    assert_eq!(hud.war.aboard + hud.war.climbing + hud.war.on_ground + hud.war.far, here);
    assert!((here - hud.war.far) as usize <= foes.len(), "whoever is close can be seen");
    assert_eq!(hud.war.wyrm.is_some(), frame[Head::Wyrm as usize] > 0);
}

/// What must always hold on the Red Way.
fn check_red(sim: &Sim, hud: &Hud) {
    let head = |slot: Head| sim.frame()[slot as usize];
    let (red, stage) = (hud.beast.red, usize::from(hud.beast.stage));
    assert!((0..=1_000).contains(&red) && stage <= 3);
    let begins = [0, 195, 500, 800, 1_001];
    assert!(red >= begins[stage] - 60 && red < begins[stage + 1], "red {red} in stage {stage}");
    assert_eq!((head(Head::Red), head(Head::Stage)), (red, stage as i32));
    assert_eq!(head(Head::Wounds) & head(Head::Scars), 0, "a wound is open or closed");
    assert!(head(Head::Wounds) < 64 && head(Head::Scars) < 64);
    assert_eq!(head(Head::Wounds).count_ones(), u32::from(hud.beast.wounds));
    assert!(hud.beast.demand.is_none() || stage == 3);
    let altars = sim.building_ids().filter(|id| sim.building(*id).unwrap().kind == BuildingKind::Altar).count();
    assert!(altars <= 1);
    if let Some(offering) = &hud.deeds.offering {
        assert!(sim.resident(offering.resident).is_some(), "{offering:?}");
    }
}

/// Where somebody is, seen from the beast, in milli-units.
struct Spot {
    /// Which table, and the number in it.
    id: (usize, i32),
    x: i32,
    /// On the ground or in the air, where `x` + beast is what moves.
    below: bool,
    height: i32,
    /// Holds on, so should not move at all.
    still: bool,
    /// Longest way in one tick.
    stride: i32,
}

fn positions(sim: &Sim) -> Vec<Spot> {
    let frame = sim.frame();
    let beast_x = frame[Head::BeastX as usize];
    let spot = |id, place: i32, x: i32, h: i32, still, stride| {
        let place = Place::ALL[place as usize];
        let below = matches!(place, Place::Ground | Place::Air);
        let (x, height) = match place {
            Place::Ground => (x - beast_x, 0),
            Place::Air => (x - beast_x, h),
            Place::Rope => (x, h * 160),
            Place::Back => (x, 160_000),
            Place::Ladder => (x, 160_000 + h * 50),
            Place::Deck => (x, 210_000),
            // On either level, so nothing to compare.
            Place::Inside => (x, -1),
        };
        Spot { id, x, below, height, still, stride }
    };
    let people = rows(frame, Head::ResidentsAt, Head::ResidentsLen, ResidentSlot::STRIDE).map(|row| {
        let slot = |slot: ResidentSlot| row[slot as usize];
        let still = slot(ResidentSlot::Doing) == Doing::HoldOn as i32;
        spot((0, row[0]), slot(ResidentSlot::Place), slot(ResidentSlot::X), slot(ResidentSlot::H), still, 8_000)
    });
    let foes = rows(frame, Head::FoesAt, Head::FoesLen, FoeSlot::STRIDE).map(|row| {
        let slot = |slot: FoeSlot| row[slot as usize];
        // Crows and what flies off the horns are faster than anybody on foot.
        let stride = if slot(FoeSlot::Place) == Place::Air as i32 { 16_000 } else { 13_500 };
        spot((1, row[0]), slot(FoeSlot::Place), slot(FoeSlot::X), slot(FoeSlot::H), false, stride)
    });
    let bodies = rows(frame, Head::BodiesAt, Head::BodiesLen, BodySlot::STRIDE).map(|row| {
        let slot = |slot: BodySlot| row[slot as usize];
        spot((2, row[0]), slot(BodySlot::Place), slot(BodySlot::X), slot(BodySlot::H), false, 16_000)
    });
    people.chain(foes).chain(bodies).collect()
}

/// A different player for every seed.
fn pilot(seed: u32) -> Pilot {
    match seed % 4 {
        0 => Pilot::sensible(),
        1 => Pilot::careless(),
        2 => Pilot::red(),
        _ => Pilot::greedy(),
    }
}

#[test]
fn nobody_ever_jumps() {
    for seed in 0..12 {
        let mut sim = new_game(seed);
        let mut dice = Dice(seed + 41);
        let mut pilot = pilot(seed);
        let mut before = positions(&sim);
        let mut beast = sim.frame()[Head::BeastX as usize];
        for _ in 0..12_000 {
            pilot.play(&mut sim);
            if dice.roll(100) == 0 {
                let _ = sim.apply(&dice.command());
            }
            sim.step();
            // Whoever a wave has got hold of is in the water at once, below all the foam.
            let washed: Vec<String> = sim
                .take_events()
                .into_iter()
                .filter_map(|event| if let Event::Wave { names, .. } = event { Some(names) } else { None })
                .flatten()
                .collect();
            let now = positions(&sim);
            let walked = sim.frame()[Head::BeastX as usize] - beast;
            beast += walked;
            for Spot { id, x, below, height, still, stride } in &now {
                let Some(old) = before.iter().find(|old| old.id == *id) else { continue };
                if id.0 == 0 && sim.resident(id.1.cast_unsigned()).is_some_and(|person| washed.contains(&person.name)) {
                    continue;
                }
                // Who stays on the ground moves over the ground, the others over the beast.
                let way = (x - old.x + if *below && old.below { walked } else { 0 }).abs();
                assert!(way <= if *still { 0 } else { *stride }, "{id:?} jumps by {way} at tick {}", sim.tick());
                let climbed = (height - old.height).abs();
                let inside = *height < 0 || old.height < 0;
                // As fast as somebody who was thrown off the deck, just above the ground.
                assert!(inside || climbed <= 28_500, "{id:?} jumps up or down by {climbed} at tick {}", sim.tick());
            }
            before = now;
        }
    }
}

#[test]
fn survives_random_players() {
    let mut accepted = 0;
    let (mut offered, mut devoured, mut bitten, mut crushed, mut woken) = (0, 0, 0, 0, 0);
    for seed in 0..90 {
        let mut sim = new_game(seed);
        let mut dice = Dice(seed * 7_919 + 3);
        // Some get help, so that the wild player also sees a grown town.
        let mut pilot = pilot(seed / 5);
        // Others go wild only when an altar may stand, or the beast has turned red.
        let quiet = if seed % 5 > 2 { 14_000 } else { 0 };
        for tick in 0..quiet + 9_000 {
            if seed % 5 > 0 {
                pilot.play(&mut sim);
            }
            if tick >= quiet && dice.roll(12) == 0 {
                let before = sim.hash();
                match sim.apply(&dice.command()) {
                    Ok(()) => accepted += 1,
                    Err(_) => assert_eq!(sim.hash(), before, "a refused command changes nothing"),
                }
            }
            sim.step();
            if tick % 20 == 0 {
                check(&sim);
                let events = sim.take_events();
                bitten += events.iter().filter(|event| matches!(event, Event::Bitten { .. })).count() as u32;
                woken += events.iter().filter(|event| matches!(event, Event::HushedWake { .. })).count() as u32;
            }
        }
        check(&sim);
        let game = sim.record();
        offered += game.offered;
        devoured += game.devoured;
        crushed += game.hounds_crushed;
    }
    assert!(accepted > 5_000, "only {accepted} commands were valid");
    println!(
        "{accepted} commands, {offered} offered, {devoured} devoured, {bitten} bitten, {crushed} hounds crushed, {woken} woken"
    );
    // Bites come too seldom to count on them here. They have tests of their own.
    assert!([offered, devoured, crushed, woken].iter().all(|count| *count > 0), "not everything has happened");
}

/// Travels on and on, and tells how often the goal was reached.
fn arrivals(seed: u32) -> u32 {
    let mut sim = new_game(seed);
    let mut pilot = Pilot::sensible();
    let mut arrivals = 0;
    while arrivals < 3 && sim.tick() < 100_000 {
        pilot.play(&mut sim);
        sim.step();
        if sim.tick() % 50 == 0 {
            check(&sim);
            sim.take_events();
        }
        match sim.outcome().map(|end| end.kind) {
            Some(OutcomeKind::Arrived) => {
                arrivals += 1;
                sim.apply(&Command::TravelOn).unwrap();
            }
            Some(_) => break,
            None => {}
        }
    }
    println!("{arrivals} arrivals in {} minutes", sim.tick() / 600);
    arrivals
}

#[test]
fn one_journey_can_follow_the_other() {
    assert!((1..=8).any(|seed| arrivals(seed) > 0));
}

#[test]
fn same_seed_and_commands_give_the_same_game() {
    let play = || {
        let mut sim = new_game(5);
        let mut dice = Dice(77);
        let mut pilot = Pilot::red();
        let mut hashes = Vec::new();
        for tick in 0..9_000 {
            pilot.play(&mut sim);
            if dice.roll(30) == 0 {
                let _ = sim.apply(&dice.command());
            }
            sim.step();
            if tick % 100 == 0 {
                hashes.push(sim.hash());
            }
        }
        hashes
    };
    assert_eq!(play(), play());
    assert_ne!(new_game(1).hash(), new_game(2).hash());
}

#[test]
fn saving_in_the_middle_changes_nothing() {
    for seed in 0..6 {
        let mut sim = new_game(seed);
        let mut pilot = pilot(seed);
        for _ in 0..3_000 + seed * 911 {
            pilot.play(&mut sim);
            sim.step();
        }
        sim.take_events();
        let mut copy = Sim::load(&sim.save()).expect("a fresh save can be read");
        assert_eq!(copy.hash(), sim.hash());
        assert_eq!(copy.frame(), sim.frame());
        let mut dice = [Dice(seed + 3), Dice(seed + 3)];
        for _ in 0..4_000 {
            for (sim, dice) in [&mut sim, &mut copy].into_iter().zip(&mut dice) {
                if dice.roll(20) == 0 {
                    let _ = sim.apply(&dice.command());
                }
                sim.step();
            }
            assert_eq!(copy.take_events(), sim.take_events());
        }
        assert_eq!(copy.hash(), sim.hash());
        assert_eq!(copy.save(), sim.save());
    }
}

#[test]
fn foreign_newer_and_damaged_files_are_refused() {
    let save = new_game(1).save();
    let unreadable = |text: &str| matches!(Sim::load(text), Err(LoadError::Unreadable(_)));
    assert!(unreadable(""));
    assert!(unreadable("{}"));
    assert!(unreadable("[1, 2]"));
    assert!(unreadable(r#"{"format":"other-game","version":1,"state":{}}"#));
    assert!(unreadable(&save[..save.len() / 2]));
    assert!(unreadable(&save.replace("\"satiety\":820000", "\"satiety\":999999")));
    let now = format!("\"version\":{SAVE_VERSION}");
    assert!(unreadable(&save.replace(&now, "\"version\":0")));
    let newer = SAVE_VERSION + 1;
    let newer = (save.replace(&now, &format!("\"version\":{newer}")), newer);
    assert_eq!(Sim::load(&newer.0).err(), Some(LoadError::TooNew(newer.1)));
}
