//! The Gray Fever: where it comes from, how it goes from one to the next, and what
//! helps. The numbers are in `tuning/illness.rs`.
//!
//! It is a value of its own, not a wound: whoever has it does not bleed. Only at
//! its height does it take life. Nobody gets well alone: somebody has to sit
//! there, or there are herbs, or a bed apart from the healthy. For the first minute
//! nobody can tell who has caught it, not even they themselves.

use crate::Sim;
use crate::api::*;
use crate::beast::share;
use crate::graves::Cairn;
use crate::guests::{Errand, Guest};
use crate::names;
use crate::people::{Act, Resident};
use crate::town::Building;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Illness {
    pub ailment: Ailment,
    /// 0..=[`FULL`].
    pub severity: i32,
    /// Has begun to cough.
    pub known: bool,
    /// Whom they have it from, as a number for [`names::person`].
    pub from: Option<u32>,
    pub source: FeverSource,
    /// Ticks for which it does not rise, thanks to a herb.
    pub eased: u32,
    /// How far it has burnt itself out in a bed apart, 0..=[`FULL`].
    pub burnt: i32,
    /// Ticks until they go down the rope alone, since they have folded their blanket.
    pub folded: Option<u32>,
}

/// Somebody who has gone alone, and where we come upon them again.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
struct Gone {
    id: u32,
    name: u32,
    look: u8,
    x: i32,
    lives: bool,
    /// Stands there already, or what is left of them.
    there: bool,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Plague {
    /// Somebody is ill, and whether we know of it.
    pub going: bool,
    known: bool,
    /// Legs on which it broke out last, and on which somebody at a camp coughed.
    last: Option<u32>,
    camp: Option<u32>,
    gone: Vec<Gone>,
}

impl Resident {
    pub fn severity(&self) -> i32 {
        self.ill.map_or(0, |ill| ill.severity)
    }

    /// Everybody can see and hear that they are ill.
    pub fn coughs(&self) -> bool {
        self.ill.is_some_and(|ill| ill.known)
    }

    /// Lies ill, in bed or by the fire.
    pub fn lies_ill(&self) -> bool {
        self.ill.is_some() && self.doing == Doing::Down && matches!(self.act, Act::Recover { .. })
    }

    /// The building they lie in or are on the way to lie in.
    fn lies_at(&self) -> Option<u32> {
        if let Act::Recover { at, .. } = self.act { at } else { None }
    }

    fn nurses(&self) -> Option<u32> {
        match self.act {
            Act::Tend { who, .. } if self.doing == Doing::Tend => Some(who),
            Act::Watch { who, .. } if self.doing == Doing::Watch => Some(who),
            _ => None,
        }
    }

    fn fevered(&self) -> bool {
        self.gone.is_none() && self.ill.is_some()
    }
}

impl Building {
    /// The yellow rag can hang here.
    pub fn takes_rag(&self) -> bool {
        matches!(self.kind, BuildingKind::Tent | BuildingKind::House)
    }

    /// Beds of an Infirmary, for the sick and the wounded.
    fn ward(&self) -> usize {
        if self.kind == BuildingKind::Lodge && self.improved() { WARD_BEDS } else { 0 }
    }

    /// Beds in which the sick lie apart from the healthy.
    fn beds_apart(&self) -> usize {
        if self.rag { self.spec().beds as usize } else { self.ward() }
    }
}

impl Sim {
    pub(crate) fn phase_illness(&mut self) {
        self.run_fevers();
        if self.tick.is_multiple_of(crate::TICKS_PER_SECOND) {
            self.breathe_same_air();
            self.move_apart();
            self.sit_by_beds();
            self.fold_blankets();
        }
        self.meet_again();
        self.see_the_end();
    }

    /// Everybody who has it, also those of whom nobody knows it yet.
    pub(crate) fn sick(&self) -> impl Iterator<Item = &Resident> {
        self.people.iter().filter(|person| person.fevered())
    }

    /// Those of whom everybody knows it.
    pub(crate) fn coughing(&self) -> impl Iterator<Item = &Resident> {
        self.sick().filter(|person| person.coughs())
    }

    // ---------------------------------------------------------- falling ill

    /// No time for anything new: there is fighting, or the beast or somebody who
    /// should not hear us holds everybody's breath.
    fn fever_waits(&self) -> bool {
        let upset = matches!(self.beast.motion, BeastMotion::Bristling | BeastMotion::Shaking);
        upset || self.war.alarm() || self.war.raid.is_some() || self.holds_breath() || self.lands.ruins.awake
    }

    /// An outbreak would be the only one, and would not come in the middle of
    /// something else.
    pub(crate) fn fever_may_begin(&self) -> bool {
        let border = self.route.leg.end() - self.beast.x;
        !self.plague.going && border > FEVER_BEFORE_BORDER && !self.fever_waits()
    }

    fn may_break_out(&self) -> bool {
        let leg = self.route.index;
        leg >= FEVER_LEG && self.plague.last.is_none_or(|last| leg >= last + FEVER_PAUSE) && self.fever_may_begin()
    }

    fn may_catch(&self, person: &Resident) -> bool {
        let well = person.ill.is_none() && !person.blooms() && person.gone.is_none() && person.on_back();
        well && person.immune <= self.route.index && self.tales.legacy.sister != Some(person.id)
    }

    pub(crate) fn fall_ill(&mut self, id: u32, severity: i32, from: Option<u32>, source: FeverSource) {
        let Some(person) = self.people.iter_mut().find(|person| person.id == id) else { return };
        let known = severity >= COUGHS_FROM;
        let ill = Illness { ailment: Ailment::Fever, severity, known, from, source, eased: 0, burnt: 0, folded: None };
        person.ill = Some(ill);
        let person = *person;
        if !self.plague.going {
            (self.plague.going, self.plague.last) = (true, Some(self.route.index));
        }
        if person.coughs() {
            self.tell_of(&person, &ill);
        }
    }

    /// Now everybody knows who has it, and from whom.
    fn tell_of(&mut self, person: &Resident, ill: &Illness) {
        self.plague.known = true;
        self.events.push(Event::FellIll {
            resident: person.id,
            name: person.name(),
            ailment: ill.ailment,
            from: ill.from.map(names::person),
            source: ill.source,
            x: person.x,
        });
    }

    /// Some of us, whoever it hits, but nobody who cannot catch it. Returns who.
    pub(crate) fn fall_ill_at_random(&mut self, count: usize, severity: i32, source: FeverSource) -> Vec<String> {
        let mut ids: Vec<u32> = self.people.iter().filter(|person| self.may_catch(person)).map(|p| p.id).collect();
        let mut names = Vec::new();
        for _ in 0..count.min(ids.len()) {
            let id = ids.swap_remove(self.rng.below(ids.len() as u32) as usize);
            names.extend(self.person(id).map(|person| person.name()));
            self.fall_ill(id, severity, None, source);
        }
        names
    }

    /// Somebody of ours has lain there unburied for too long.
    pub(crate) fn breathe_air_of_the_dead(&mut self, x: i32, level: u8) {
        if !self.may_break_out() {
            return;
        }
        let far = |person: &Resident| (person.x - x).abs();
        let near =
            |person: &&Resident| self.may_catch(person) && person.level == level && far(person) < AIR_OF_THE_DEAD;
        let nearest = self.people.iter().filter(near).min_by_key(|person| (far(person), person.id));
        if let Some(id) = nearest.map(|person| person.id) {
            self.fall_ill(id, FEVER_BEGINS, None, FeverSource::Dead);
        }
    }

    /// Whether one of the travellers at a new camp coughs. That is certain from the
    /// beginning and costs no chance of anything else.
    pub(crate) fn camp_coughs(&mut self, site: u32, x: i32) -> bool {
        let Some((_, leg)) = self.route.leg_at(x) else { return false };
        let due = leg >= FEVER_LEG && self.plague.camp.is_none_or(|last| leg >= last + FEVER_PAUSE);
        if !due || !self.route.luck_of_camp(site).chance(CAMP_COUGHS) {
            return false;
        }
        self.plague.camp = Some(leg);
        true
    }

    /// Everybody who breathes the same air as somebody ill may catch it.
    fn breathe_same_air(&mut self) {
        if !self.plague.going || self.fever_waits() {
            return;
        }
        for index in 0..self.people.len() {
            let Some((chance, from)) = self.air_around(&self.people[index]) else { continue };
            if self.rng.chance(chance) {
                self.fall_ill(self.people[index].id, FEVER_BEGINS, Some(from), FeverSource::Person);
            }
        }
    }

    /// Chance of somebody healthy to catch it now, permille a second, and most
    /// likely from whom.
    fn air_around(&self, person: &Resident) -> Option<(i32, u32)> {
        if !self.may_catch(person) {
            return None;
        }
        let open = |person: &Resident| matches!(person.place, Place::Back | Place::Deck);
        let chance = |other: &Resident| {
            if !other.on_back() || self.lies_apart(other).is_some() {
                return None;
            }
            let near = (other.x - person.x).abs() < SAME_AIR && other.level == person.level;
            let roof = person.inside().is_some() && person.inside() == other.inside();
            if person.nurses() == Some(other.id) {
                Some((NURSE_CATCHES, other.name))
            } else {
                (roof || near && open(person) && open(other)).then_some((CATCHES, other.name))
            }
        };
        let near: Vec<(i32, u32)> = self.sick().filter_map(chance).collect();
        let (_, from) = *near.iter().max_by_key(|(chance, _)| *chance)?;
        Some((near.iter().map(|(chance, _)| chance).sum(), from))
    }

    // ------------------------------------------------------------ its course

    fn run_fevers(&mut self) {
        for index in 0..self.people.len() {
            let person = self.people[index];
            // In bloom it stands still.
            let Some(mut ill) = person.ill.filter(|_| person.gone.is_none() && !person.blooms()) else { continue };
            ill.severity = (ill.severity + self.changes(&person, &ill)).clamp(0, FULL);
            ill.burnt += self.burns_out(&person, &ill);
            ill.eased = ill.eased.saturating_sub(1);
            let begins = !ill.known && ill.severity >= COUGHS_FROM;
            ill.known |= begins;
            let kills = ill.severity == FULL && self.changes(&person, &ill) > 0;
            let person = &mut self.people[index];
            person.ill = Some(ill);
            if ill.severity == 0 || ill.burnt >= FULL {
                self.get_well(index);
            } else if kills {
                person.life = (person.life - FEVER_KILLS).max(0);
                person.gone = (person.life == 0).then_some(Loss::Fever);
            } else if begins {
                let person = *person;
                self.tell_of(&person, &ill);
            }
        }
    }

    /// How much nearer it comes in a tick to the moment at which it has burnt itself out.
    fn burns_out(&self, person: &Resident, ill: &Illness) -> i32 {
        let spec = &AILMENTS[ill.ailment.index()];
        let step = |ticks: i32| share(FULL / ticks + 1, self.sister_heals());
        match self.care_of(person) {
            Care::Rag => step(spec.rag),
            Care::Ward => step(spec.ward),
            _ => 0,
        }
    }

    /// What the fever gains in a tick, or loses.
    fn changes(&self, person: &Resident, ill: &Illness) -> i32 {
        let spec = &AILMENTS[ill.ailment.index()];
        let step = match self.care_of(person) {
            Care::Ward => 0,
            Care::Rag => spec.alone,
            Care::Friend => -spec.watched,
            Care::Nobody | Care::Herbs if person.lies_ill() => spec.alone,
            Care::Nobody | Care::Herbs if !ill.known => spec.hides,
            Care::Nobody | Care::Herbs => spec.walks,
        };
        if ill.eased > 0 { step.min(0) } else { step }
    }

    /// Who looks after somebody ill right now.
    fn care_of(&self, person: &Resident) -> Care {
        let house = self.lies_apart(person).filter(|_| person.lies_ill());
        match house {
            Some(house) if house.rag && self.watcher(house.id).is_some_and(|other| other.nurses().is_some()) => {
                Care::Rag
            }
            Some(house) if !house.rag && house.active > 0 => Care::Ward,
            _ if person.lies_ill() && self.people.iter().any(|other| other.nurses() == Some(person.id)) => Care::Friend,
            _ if person.ill.is_some_and(|ill| ill.eased > 0) => Care::Herbs,
            _ => Care::Nobody,
        }
    }

    fn sister_heals(&self) -> i32 {
        if self.sister().is_some() { SISTER_HEALS } else { 1_000 }
    }

    /// The sister from the Lazar House, as long as she is with us.
    pub(crate) fn sister(&self) -> Option<&Resident> {
        self.tales.legacy.sister.and_then(|id| self.person(id))
    }

    /// What a herb does against a fever.
    pub(crate) fn ease(&mut self, id: u32) {
        let healing = self.healing();
        let Some(index) = self.people.iter().position(|person| person.id == id) else { return };
        let Some(ill) = &mut self.people[index].ill else { return };
        let spec = &AILMENTS[ill.ailment.index()];
        (ill.severity, ill.eased) = (ill.severity - share(spec.herb, healing), HERB_EASES);
        if ill.severity < spec.gone_below {
            self.get_well(index);
        }
    }

    pub(crate) fn get_well(&mut self, index: usize) {
        let leg = self.route.index;
        let person = &mut self.people[index];
        (person.ill, person.immune) = (None, leg + IMMUNE_LEGS);
        if matches!(person.act, Act::Recover { .. }) && person.life >= RECOVERED {
            person.act = Act::Stand { left: 0 };
        }
        let (resident, name) = (person.id, person.name());
        // Nobody healthy lives under the yellow rag.
        if person.home.and_then(|home| self.town.get(home)).is_some_and(|home| home.rag) {
            self.people[index].home = None;
        }
        let left = self.coughing().count() as u32;
        self.events.push(Event::Cured { resident, name, left });
    }

    /// The last of them is well, dead or gone.
    fn see_the_end(&mut self) {
        if !self.plague.going || self.sick().next().is_some() {
            return;
        }
        let known = std::mem::take(&mut self.plague.known);
        self.plague.going = false;
        let rags = self.town.buildings.iter().filter(|house| house.rag).count() as u32;
        for house in &mut self.town.buildings {
            house.rag = false;
        }
        if known {
            self.events.push(Event::FeverOver { rags });
        }
    }

    // ------------------------------------------------------- a bed apart

    /// The building in which somebody lies, or is on the way to lie in, if that is
    /// apart from the healthy.
    pub(crate) fn lies_apart(&self, person: &Resident) -> Option<&Building> {
        self.town.get(person.lies_at()?).filter(|house| house.beds_apart() > 0)
    }

    /// A free bed for somebody ill apart from the healthy, or for somebody wounded in
    /// an Infirmary: the one they have, or else the nearest.
    pub(crate) fn bed_apart(&self, person: &Resident) -> Option<&Building> {
        let there = |house: &Building| {
            self.people.iter().filter(|other| other.id != person.id && other.lies_at() == Some(house.id)).count()
        };
        let beds = |house: &Building| if person.coughs() { house.beds_apart() } else { house.ward() };
        let open = |house: &&Building| house.usable() && house.fire == 0 && there(house) < beds(house);
        let far = |house: &&Building| {
            let way = (house.center() - person.x).abs() + i32::from(house.level.abs_diff(person.level)) * 60_000;
            (person.lies_at() != Some(house.id), way, house.id)
        };
        self.town.buildings.iter().filter(open).min_by_key(far)
    }

    /// Whoever coughs goes to a bed apart as soon as one is free, the worst first.
    fn move_apart(&mut self) {
        if !self.plague.going || self.war.alarm() {
            return;
        }
        let comes = |person: &Resident| {
            let act = &person.act;
            let may = act.leisure()
                || matches!(act, Act::Work { .. } | Act::Build { .. } | Act::Sleep { .. } | Act::Recover { .. });
            let fed = person.fed >= EAT_BELOW || self.stores.get(Good::Food) == 0;
            may && fed
                && !person.blooms()
                && person.on_back()
                && person.carry.is_none()
                && self.lies_apart(person).is_none()
        };
        let mut sick: Vec<(i32, u32)> = self.coughing().filter(|p| comes(p)).map(|p| (-p.severity(), p.id)).collect();
        sick.sort_unstable();
        for (_, id) in sick {
            let Some(index) = self.people.iter().position(|person| person.id == id) else { continue };
            let Some((at, x)) = self.bed_apart(&self.people[index]).map(|house| (house.id, house.center())) else {
                return;
            };
            self.people[index].act = Act::Recover { at: Some(at), x };
        }
    }

    /// Hangs the yellow rag on a house, or takes it down. Under it lie only the sick.
    pub(crate) fn isolate(&mut self, id: u32, on: bool) -> Result<(), Reject> {
        self.may_isolate(id, on)?;
        let Some(house) = self.town.get_mut(id) else { return Err(Reject::UnknownId) };
        house.rag = on;
        let (kind, name) = (house.kind, house.title());
        for person in &mut self.people {
            let leaves = !person.coughs() || !on;
            if leaves && person.inside() == Some(id) {
                person.place = if person.level > 0 { Place::Deck } else { Place::Back };
                person.act = Act::Stand { left: 0 };
            }
            if !person.coughs() && person.home == Some(id) {
                person.home = None;
            }
        }
        self.events.push(Event::RagHung { id, kind, name, on });
        self.move_apart();
        Ok(())
    }

    fn may_isolate(&self, id: u32, on: bool) -> Result<(), Reject> {
        let house = self.town.get(id).ok_or(Reject::UnknownId)?;
        if !house.takes_rag() || house.rag == on {
            Err(Reject::NoEffect)
        } else if on && !self.plague.known {
            Err(Reject::NobodyIll)
        } else if on && !house.usable() {
            Err(Reject::NotReady)
        } else {
            Ok(())
        }
    }

    pub(crate) fn rag_info(&self, house: &Building) -> Option<RagInfo> {
        let healthy = |person: &&Resident| person.home == Some(house.id) && !person.coughs();
        let comes = self.coughing().filter(|person| self.lies_apart(person).is_none()).count();
        house.takes_rag().then(|| RagInfo {
            on: house.rag,
            beds: house.spec().beds,
            leave: self.people.iter().filter(healthy).count() as u32,
            come: comes.min(house.spec().beds as usize) as u32,
            watcher: self.watcher(house.id).map(|person| Person { id: person.id, name: person.name() }),
            blocked: self.may_isolate(house.id, !house.rag).err(),
        })
    }

    /// The house in which the yellow rag costs least and helps most: as many of the
    /// sick as possible get a bed, and as few of the healthy as possible lose one.
    fn best_for_rag(&self) -> Option<&Building> {
        let need = self.beds_short();
        let cost = |house: &&Building| {
            let lives = |ill: bool| {
                let there = |person: &&Resident| person.home == Some(house.id) && person.coughs() == ill;
                self.people.iter().filter(there).count() as i32
            };
            let without = (need - house.spec().beds as i32).max(0);
            (without * 2 + lives(false), -lives(true), house.id)
        };
        let open = |house: &&Building| self.may_isolate(house.id, true).is_ok();
        self.town.buildings.iter().filter(open).min_by_key(cost).filter(|_| need > 0)
    }

    /// So many more cough than there are beds apart. Those that are free already wait
    /// for whoever is still on their feet.
    fn beds_short(&self) -> i32 {
        let apart = |house: &&Building| house.usable() && house.fire == 0;
        let beds: usize = self.town.buildings.iter().filter(apart).map(Building::beds_apart).sum();
        self.coughing().count() as i32 - beds as i32
    }

    // -------------------------------------------------------------- friends

    /// Who sits before the door under the yellow rag, or is on the way there.
    pub(crate) fn watcher(&self, house: u32) -> Option<&Resident> {
        let there = |id: u32| self.person(id).is_some_and(|sick| sick.lies_at() == Some(house));
        self.people.iter().find(|other| matches!(other.act, Act::Watch { who, .. } if there(who)))
    }

    /// Whoever is closest to somebody who lies there ill sits down beside them. Before
    /// a door with the yellow rag somebody has to sit in any case.
    fn sit_by_beds(&mut self) {
        if !self.plague.going || self.fever_waits() {
            return;
        }
        let sat_by = |id: u32| self.people.iter().any(|other| matches!(other.act, Act::Watch { who, .. } if who == id));
        let beds: Vec<Resident> = self.sick().filter(|p| p.lies_ill() && !sat_by(p.id)).copied().collect();
        for sick in beds {
            let house = sick.lies_at().and_then(|id| self.town.get(id));
            let rag = house.is_some_and(|house| house.rag);
            if house.is_some_and(|house| house.ward() > 0 || house.rag && self.watcher(house.id).is_some()) {
                continue;
            }
            let close = |other: &Resident| other.friend == Some(sick.id) || sick.friend == Some(other.id);
            let works = |other: &Resident| matches!(other.act, Act::Work { .. });
            let free = |other: &Resident| {
                // At the worst even work has to wait.
                let drops = (rag || sick.severity() >= FOLDS_FROM)
                    && works(other)
                    && self.job_of(other).is_some_and(|job| !job.fights() && job != Job::Keeper);
                let fit = other.rest > NAP_BELOW && other.fed > EAT_BELOW && other.life >= LIMPS_BELOW;
                let well = if rag { !other.coughs() } else { !self.needs_bed(other) };
                (other.minds() || drops && !other.blooms()) && fit && well && other.on_back()
            };
            // Friends first, then those at leisure, and best of all whoever has had it.
            let rank = |other: &Resident| {
                let immune = other.immune > self.route.index;
                (!close(other), works(other), !immune, (other.x - sick.x).abs(), other.id)
            };
            let watcher = (self.people.iter().enumerate())
                .filter(|(_, other)| other.id != sick.id && (rag || close(other)) && free(other))
                .min_by_key(|(_, other)| rank(other))
                .map(|(index, _)| index);
            let Some(index) = watcher else { continue };
            let door = house.map_or(9_000, |house| house.width() / 2 - 2_000);
            let side = if self.people[index].x < sick.x { -door } else { door };
            let x = (sick.x + side).clamp(-BACK_END, BACK_END);
            self.people[index].act = Act::Watch { who: sick.id, x, level: sick.level, left: WATCH_TICKS };
        }
    }

    pub(crate) fn watch(&mut self, person: &mut Resident, who: u32, x: i32, level: u8, left: i32) {
        let bed = self.person(who).filter(|sick| sick.lies_ill() && sick.level == level).map(|sick| sick.x);
        let near = bed.filter(|bed| (bed - x).abs() < BESIDE_BED);
        let Some(bed) = near.filter(|_| left > 0 && !self.war.alarm() && person.rest > SLEEP_BELOW) else {
            person.act = Act::Stand { left: 5 };
            return;
        };
        if self.go(person, x, level, WALK) {
            person.face(bed);
            person.doing = Doing::Watch;
            person.act = Act::Watch { who, x, level, left: left - 1 };
        }
    }

    // ------------------------------------------------------- those who go alone

    /// Whoever lies there without hope and without anybody goes, so that nobody else
    /// catches it. One sees it coming, and there is time to keep them.
    fn fold_blankets(&mut self) {
        let step = crate::TICKS_PER_SECOND;
        let still = self.fever_waits();
        for index in 0..self.people.len() {
            let person = self.people[index];
            let Some(mut ill) = person.ill.filter(|_| person.gone.is_none()) else { continue };
            let left_alone = person.lies_ill() && self.care_of(&person) == Care::Nobody;
            let (resident, name) = (person.id, person.name());
            match ill.folded {
                None if left_alone && !still && self.gives_up_on_us(&person, &ill) => {
                    ill.folded = Some(FOLDED_TICKS);
                    self.events.push(Event::BlanketFolded { resident, name, stays: false });
                }
                Some(0) => continue,
                Some(_) if !left_alone => {
                    ill.folded = None;
                    self.events.push(Event::BlanketFolded { resident, name, stays: true });
                }
                Some(left) if !still => {
                    ill.folded = Some(left.saturating_sub(step));
                    if left <= step {
                        self.people[index].act = Act::Leave;
                    }
                }
                _ => continue,
            }
            self.people[index].ill = Some(ill);
        }
    }

    fn gives_up_on_us(&self, person: &Resident, ill: &Illness) -> bool {
        let first = self.sick().all(|other| other.ill.is_none_or(|ill| ill.folded.is_none()));
        let road = self.route.journey_left(self.beast.x) > MEETS_AGAIN + MEETS_BEFORE_GOAL;
        let hopeless = ill.severity >= FOLDS_FROM && person.spirit < FOLDS_BELOW;
        hopeless && first && road && self.town.ropes().next().is_some() && self.people.len() > 2
    }

    /// Whoever has gone alone: a leg and a half later we know what became of them.
    pub(crate) fn remember_gone(&mut self, person: &Resident) {
        let lives = self.rng.chance(LIVES_ALONE);
        let x = self.beast.x + MEETS_AGAIN;
        let (id, name, look) = (person.id, person.name, person.look);
        self.plague.gone.push(Gone { id, name, look, x, lives, there: false });
    }

    fn meet_again(&mut self) {
        let world = self.beast.x;
        for index in 0..self.plague.gone.len() {
            let gone = self.plague.gone[index];
            if gone.there || gone.x > world + SITE_FORGOTTEN {
                continue;
            }
            self.plague.gone[index].there = true;
            if gone.lives {
                let waits = Guest::new(gone.id, gone.name, gone.look, 0, gone.x);
                self.guests.push(Guest { dir: -1, doing: Doing::Wave, errand: Errand::Wait, ..waits });
            } else {
                let id = self.war.next_id();
                self.war.cairns.push(Cairn { id, x: gone.x, look: CAIRN_WITH_BLANKET });
            }
        }
        while let Some(index) = self.plague.gone.iter().position(|gone| gone.x <= world + REACH_AHEAD) {
            let gone = self.plague.gone.remove(index);
            let name = names::person(gone.name);
            self.events.push(Event::MetAgain { resident: gone.id, name, lives: gone.lives });
        }
    }

    // --------------------------------------------------------- the Lazar House

    /// So many cough and could climb down to the sister now.
    pub(crate) fn may_be_left(&self) -> i32 {
        self.coughing().filter(|person| person.on_back()).count() as i32
    }

    /// All who cough climb down to the sister and stay with her.
    pub(crate) fn leave_the_sick(&mut self) -> Vec<String> {
        let ids: Vec<u32> = self.coughing().filter(|person| person.on_back()).map(|person| person.id).collect();
        for person in self.people.iter_mut().filter(|person| ids.contains(&person.id)) {
            person.act = Act::Leave;
        }
        let names = self.people.iter().filter(|person| ids.contains(&person.id)).map(Resident::name).collect();
        self.tales.legacy.lazar = ids;
        names
    }

    /// Somebody can be left there, and enough of us stay healthy.
    pub(crate) fn may_leave_the_sick(&self) -> Result<(), Reject> {
        let coughs = self.may_be_left();
        if coughs == 0 {
            Err(Reject::NobodyIll)
        } else if (self.people.len() as i32) < coughs + 2 {
            Err(Reject::NobodyToOffer)
        } else {
            Ok(())
        }
    }

    /// Every second one of those who stayed with the sister came over the pass in
    /// spring, and so did whoever went alone and lived.
    pub(crate) fn wait_for_spring(&mut self) {
        let lives: Vec<u32> = self.plague.gone.iter().filter(|gone| gone.lives).map(|gone| gone.id).collect();
        let mut nursed = 0;
        for entry in &mut self.record.book {
            nursed += u32::from(entry.fate == Some(Loss::Nursed));
            let comes = match entry.fate {
                Some(Loss::Nursed) => nursed % 2 == 1,
                Some(Loss::WentAlone) => lives.contains(&entry.id),
                _ => false,
            };
            if comes {
                entry.fate = Some(Loss::CameInSpring);
            }
        }
    }

    // -------------------------------------------------------------- what is told

    pub(crate) fn coughs_now(&self, id: u32) -> bool {
        (self.tick + id * 37) % COUGH_EVERY < COUGH_LASTS
    }

    /// Within a minute everybody will know of them.
    fn coughs_soon(&self, person: &Resident) -> bool {
        let minute = 60 * crate::TICKS_PER_SECOND.cast_signed();
        let rises = person.ill.map_or(0, |ill| self.changes(person, &ill));
        !person.coughs() && person.severity() + rises * minute >= COUGHS_FROM
    }

    pub(crate) fn fever_hud(&self) -> Option<FeverHud> {
        if !self.plague.known {
            return None;
        }
        let count = |test: &dyn Fn(&Resident) -> bool| self.coughing().filter(|person| test(person)).count() as u32;
        Some(FeverHud {
            ill: count(&|_| true),
            lie: count(&|person| matches!(person.act, Act::Recover { .. } | Act::Down { .. })),
            apart: count(&|person| self.lies_apart(person).is_some()),
            alone: count(&|person| person.lies_ill() && self.care_of(person) == Care::Nobody),
            more: self.sick().filter(|person| self.coughs_soon(person)).count() as u32,
            dies_in: self.sick().filter_map(|person| self.dies_in(person)).min(),
            leaves_in: self.sick().filter_map(|person| person.ill?.folded).min(),
            room: self.beds_short() <= 0,
            house: self.best_for_rag().map(|house| house.id),
        })
    }

    /// Ticks until the fever has taken all life, at its height and as things are.
    fn dies_in(&self, person: &Resident) -> Option<u32> {
        let ill = person.ill.filter(|ill| ill.severity == FULL && self.changes(person, ill) > 0)?;
        let left = person.life / FEVER_KILLS;
        let burns = self.burns_out(person, &ill);
        let too_late = burns == 0 || (FULL - ill.burnt) / burns > left;
        too_late.then_some(left.cast_unsigned())
    }

    pub(crate) fn ill_info(&self, person: &Resident) -> Option<IllInfo> {
        let ill = person.ill.filter(|_| person.coughs())?;
        let step = self.changes(person, &ill);
        let until = |goal: i32| ((goal - ill.severity) / step.max(1)).cast_unsigned();
        let rising = step > 0 && ill.severity < FULL;
        let spec = &AILMENTS[ill.ailment.index()];
        let herb = share(spec.herb, self.healing());
        Some(IllInfo {
            ailment: ill.ailment,
            severity: (ill.severity / 1_000).max(1),
            from: ill.from.map(names::person),
            care: self.care_of(person),
            lies: person.lies_ill(),
            well_in: match self.burns_out(person, &ill) {
                0 => (step < 0).then(|| (ill.severity / -step).cast_unsigned()),
                burns => Some(((FULL - ill.burnt) / burns).cast_unsigned()),
            },
            lies_in: (rising && !person.lies_ill() && ill.severity < LIES_FROM).then(|| until(LIES_FROM)),
            height_in: rising.then(|| until(FULL)),
            dies_in: self.dies_in(person),
            leaves_in: ill.folded,
            herbs: ((ill.severity - spec.gone_below).max(0) / herb).cast_unsigned() + 1,
        })
    }

    /// Everybody who lies in a bed apart in this building.
    pub(crate) fn lie_apart_in(&self, id: u32) -> impl Iterator<Item = &Resident> {
        self.people.iter().filter(move |person| person.lies_at() == Some(id) && self.lies_apart(person).is_some())
    }
}
