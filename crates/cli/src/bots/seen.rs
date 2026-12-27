//! Which parts of the game have been played at all.

use colossus_sim::Sim;
use colossus_sim::api::{BuildingKind, Command, Encounter, EncounterHud, Ending, Event, FoeKind, Loss};
use std::collections::{BTreeMap, BTreeSet};

pub const COMMANDS: [&str; 29] = [
    "SetPace",
    "MarkSite",
    "Recall",
    "ChooseRoute",
    "Build",
    "Move",
    "Demolish",
    "SetWorkers",
    "Feed",
    "Pet",
    "Brace",
    "SetReserve",
    "Discard",
    "TravelOn",
    "Bleed",
    "Goad",
    "Offer",
    "Stomp",
    "Toss",
    "Roar",
    "ShakeOff",
    "Arms",
    "Decide",
    "SendHands",
    "BurnRoad",
    "Improve",
    "Isolate",
    "Trim",
    "LetGrow",
];

/// Place in [`COMMANDS`]. The match makes sure that nobody forgets a new command.
pub fn command_index(command: &Command) -> usize {
    match command {
        Command::SetPace { .. } => 0,
        Command::MarkSite { .. } => 1,
        Command::Recall => 2,
        Command::ChooseRoute { .. } => 3,
        Command::Build { .. } => 4,
        Command::Move { .. } => 5,
        Command::Demolish { .. } => 6,
        Command::SetWorkers { .. } => 7,
        Command::Feed => 8,
        Command::Pet => 9,
        Command::Brace { .. } => 10,
        Command::SetReserve { .. } => 11,
        Command::Discard { .. } => 12,
        Command::TravelOn => 13,
        Command::Bleed => 14,
        Command::Goad => 15,
        Command::Offer { .. } => 16,
        Command::Stomp => 17,
        Command::Toss => 18,
        Command::Roar => 19,
        Command::ShakeOff => 20,
        Command::Arms { .. } => 21,
        Command::Decide { .. } => 22,
        Command::SendHands { .. } => 23,
        Command::BurnRoad { .. } => 24,
        Command::Improve { .. } => 25,
        Command::Isolate { .. } => 26,
        Command::Trim { .. } => 27,
        Command::LetGrow { .. } => 28,
    }
}

#[derive(Clone, Default)]
pub struct Seen {
    commands: BTreeSet<usize>,
    buildings: BTreeSet<BuildingKind>,
    improved: BTreeSet<BuildingKind>,
    foes: BTreeSet<FoeKind>,
    losses: BTreeSet<Loss>,
    encounters: BTreeSet<Encounter>,
    /// Every answer that was on a card, and those somebody has chosen.
    pub offered: BTreeSet<(Encounter, u8)>,
    pub answers: BTreeMap<(Encounter, u8), u32>,
    endings: BTreeSet<Ending>,
}

impl Seen {
    pub fn command(&mut self, command: &Command) {
        self.commands.insert(command_index(command));
    }

    pub fn event(&mut self, event: &Event) {
        match event {
            Event::BuildingDone { kind, .. } => {
                self.buildings.insert(*kind);
            }
            Event::BuildingImproved { kind, .. } => {
                self.improved.insert(*kind);
            }
            Event::RaidBegins { foes, .. } => self.foes.extend(foes.iter().map(|party| party.kind)),
            Event::HoundsComing { .. } => {
                self.foes.insert(FoeKind::Hound);
            }
            Event::RingerWakes => {
                self.foes.insert(FoeKind::Ringer);
            }
            Event::PersonLost { loss, .. } => {
                self.losses.insert(*loss);
            }
            Event::EncounterEnds { kind, choice, ending, by_itself, .. } => {
                self.endings.insert(*ending);
                if !by_itself {
                    *self.answers.entry((*kind, *choice)).or_default() += 1;
                }
            }
            _ => {}
        }
    }

    /// A card has been opened.
    pub fn card(&mut self, card: &EncounterHud) {
        self.encounters.insert(card.kind);
        self.offered.extend((0..card.choices.len() as u8).map(|choice| (card.kind, choice)));
    }

    pub fn add(&mut self, other: &Seen) {
        self.commands.extend(&other.commands);
        self.buildings.extend(&other.buildings);
        self.improved.extend(&other.improved);
        self.foes.extend(&other.foes);
        self.losses.extend(&other.losses);
        self.encounters.extend(&other.encounters);
        self.offered.extend(&other.offered);
        for (answer, times) in &other.answers {
            *self.answers.entry(*answer).or_default() += times;
        }
        self.endings.extend(&other.endings);
    }

    /// For each part of the game: its German name, how much of it there is, and
    /// what nobody has come across.
    pub fn missing(&self) -> [(&'static str, usize, Vec<String>); 8] {
        fn left<T: Ord + std::fmt::Debug>(all: &[T], seen: &BTreeSet<T>) -> Vec<String> {
            all.iter().filter(|one| !seen.contains(one)).map(|one| format!("{one:?}")).collect()
        }
        let commands: Vec<usize> = (0..COMMANDS.len()).collect();
        let commands =
            commands.iter().filter(|index| !self.commands.contains(index)).map(|index| COMMANDS[*index].into());
        // The hearth stands from the start.
        let buildings = &BuildingKind::ALL[1..];
        let grades: Vec<BuildingKind> = Sim::catalog().improved.iter().map(|spec| spec.kind).collect();
        // Whoever comes after us in spring was lost in another way.
        let losses: Vec<Loss> = Loss::ALL.iter().copied().filter(|loss| *loss != Loss::CameInSpring).collect();
        let answers = Vec::from_iter(self.offered.iter().copied());
        let chosen = self.answers.keys().copied().collect();
        [
            ("Befehle", COMMANDS.len(), commands.collect()),
            ("Gebäude", buildings.len(), left(buildings, &self.buildings)),
            ("Ausbaustufen", grades.len(), left(&grades, &self.improved)),
            ("Angreifer", FoeKind::ALL.len(), left(FoeKind::ALL, &self.foes)),
            ("Todesarten", losses.len(), left(&losses, &self.losses)),
            ("Begegnungen", Encounter::ALL.len(), left(Encounter::ALL, &self.encounters)),
            ("Antworten", answers.len(), left(&answers, &chosen)),
            ("Ausgänge", Ending::ALL.len(), left(Ending::ALL, &self.endings)),
        ]
    }
}
