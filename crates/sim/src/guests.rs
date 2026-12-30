//! People who do not belong to the town: travellers camping by the road, and
//! those who left. They become residents at the top of the rope.

use crate::Sim;
use crate::api::{BedToCome, Doing, Encounter, Event, FeverSource, Loss, Place, SiteKind};
use crate::names;
use crate::people::{Act, Resident};
use crate::route::Site;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Errand {
    /// Waits at the camp.
    Camp {
        left: i32,
    },
    /// Runs for the rope.
    Board,
    Climb {
        lift: u32,
    },
    /// Walks away for good.
    Depart,
    /// Went alone when they were ill, is well again and waits for us by the road.
    Wait,
    /// Walks to a door by the wayside and stays there.
    Enter {
        door: i32,
    },
    /// Goes back a little between the stems, turns around and waves.
    Stay {
        at: i32,
    },
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Guest {
    pub id: u32,
    pub name: u32,
    pub look: u8,
    /// 0 for people who have left the town, and for those from an encounter.
    pub site: u32,
    pub origin: Option<Encounter>,
    pub place: Place,
    /// World position on the ground, relative to the beast on the rope.
    pub x: i32,
    pub h: i32,
    pub dir: i32,
    pub doing: Doing,
    pub errand: Errand,
    /// The hounds have pulled them down once. The second bite kills.
    #[serde(default)]
    pub bitten: bool,
    /// Ticks until a hound can bite again.
    #[serde(default)]
    pub spared: u32,
    #[serde(default)]
    pub ill: bool,
    /// Life the sand has taken on the way to the rope.
    #[serde(default)]
    pub worn: i32,
    /// Stays in the Sporewood and is happy.
    #[serde(default)]
    pub blooms: bool,
}

impl Guest {
    /// Somebody on the ground, well and with nothing to do yet.
    pub fn new(id: u32, name: u32, look: u8, site: u32, x: i32) -> Self {
        Guest {
            id,
            name,
            look,
            site,
            origin: None,
            place: Place::Ground,
            x,
            h: 0,
            dir: 1,
            doing: Doing::Idle,
            errand: Errand::Camp { left: 0 },
            bitten: false,
            spared: 0,
            ill: false,
            worn: 0,
            blooms: false,
        }
    }

    pub fn world(&self, beast_x: i32) -> i32 {
        if self.place == Place::Rope { self.x + beast_x } else { self.x }
    }

    /// Within reach of teeth.
    pub fn exposed(&self) -> bool {
        self.site != 0 && self.place == Place::Ground && self.spared == 0
    }

    /// On the way up and in need of a bed.
    pub fn coming(&self) -> bool {
        matches!(self.errand, Errand::Board | Errand::Climb { .. })
    }
}

/// Where the travellers of one camp wait, from the middle of the camp, and whoever has
/// followed our drum there.
const CAMP_SPOTS: [i32; 3] = [-15_000, 9_000, 26_000];
const DRUM_SPOT: i32 = 42_000;

impl Sim {
    pub(crate) fn new_person(&mut self) -> (u32, u32, u8) {
        let id = self.next_person;
        self.next_person += 1;
        (id, self.names.nth(id), self.rng.below(3) as u8)
    }

    /// Gives every new camp its travellers.
    pub(crate) fn pitch_camps(&mut self) {
        let camps: Vec<(u32, i32, i32)> = self
            .route
            .sites
            .iter()
            .filter(|site| site.kind == SiteKind::Travellers && self.guests.iter().all(|guest| guest.site != site.id))
            .map(|site| (site.id, site.x, site.amount))
            .collect();
        for (site, x, count) in camps {
            // Whoever coughs sits apart from the others.
            let coughs = count > 1 && self.camp_coughs(site, x);
            for (turn, spot) in CAMP_SPOTS.iter().take(count as usize).enumerate() {
                let (id, name, look) = self.new_person();
                let ill = coughs && turn as i32 == count - 1;
                let spot = if ill { COUGHS_ASIDE } else { *spot };
                let dir = if spot < 0 { 1 } else { -1 };
                self.guests.push(Guest { dir, ill, doing: Doing::Sit, ..Guest::new(id, name, look, site, x + spot) });
            }
        }
    }

    /// One more has heard our drum and sits down at the next camp, before we can see it.
    fn drum_calls(&mut self) {
        let heard = self.beast.x + DRUM_HEARD.0..self.beast.x + DRUM_HEARD.1;
        let listens = |site: &&mut Site| {
            site.kind == SiteKind::Travellers && site.amount > 0 && !site.heard && heard.contains(&site.x)
        };
        if !self.town.drums() {
            return;
        }
        let Some(site) = self.route.sites.iter_mut().find(listens) else { return };
        (site.heard, site.amount, site.max) = (true, site.amount + 1, site.max + 1);
        let (id, x) = (site.id, site.x + DRUM_SPOT);
        let (person, name, look) = self.new_person();
        self.guests.push(Guest { dir: -1, doing: Doing::Sit, ..Guest::new(person, name, look, id, x) });
    }

    /// Somebody who has given up walks off, somebody ill perhaps to the Lazar House.
    pub(crate) fn see_off(&mut self, person: &Resident, why: Loss) {
        let door = self.tales.wayside.filter(|_| why == Loss::Nursed).map(|wayside| wayside.x);
        let errand = match door {
            Some(door) => Errand::Enter { door },
            None if why == Loss::Stayed => Errand::Stay { at: person.x - STAYS_BACK },
            None => Errand::Depart,
        };
        let gone = Guest::new(person.id, person.name, person.look, 0, person.x);
        let blooms = why == Loss::Stayed;
        self.guests.push(Guest { dir: -1, doing: Doing::Walk, errand, ill: person.coughs(), blooms, ..gone });
    }

    /// So many travellers at a camp cough.
    pub(crate) fn coughing_at(&self, site: u32) -> u32 {
        self.guests.iter().filter(|guest| guest.site == site && guest.ill).count() as u32
    }

    /// Everybody who needs a bed, those on the way up included.
    fn sleepers(&self) -> u32 {
        let coming = self.guests.iter().filter(|guest| guest.coming()).count();
        (self.people.len() + coming + usize::from(self.tales.legacy.sled.is_some())) as u32
    }

    pub(crate) fn free_beds(&self) -> u32 {
        self.town.beds().saturating_sub(self.sleepers())
    }

    /// The next building that brings a free bed, once it is ready.
    pub(crate) fn bed_to_come(&self) -> Option<BedToCome> {
        let mut coming: Vec<(u32, u32, BedToCome)> = (self.town.buildings.iter())
            .map(|building| (building, building.spec().beds))
            .filter(|(building, beds)| *beds > 0 && !building.done())
            .map(|(building, beds)| {
                let ticks = self.ready_in(building);
                (ticks.unwrap_or(u32::MAX), beds, BedToCome { kind: building.kind, grade: building.grade, ticks })
            })
            .collect();
        coming.sort_by_key(|(when, ..)| *when);
        let mut beds = self.town.beds();
        let taken = self.sleepers().max(beds);
        coming.into_iter().find_map(|(_, more, bed)| {
            beds += more;
            (beds > taken).then_some(bed)
        })
    }

    /// Travellers can be called: a bed is free, or will be.
    pub(crate) fn has_room(&self) -> bool {
        self.free_beds() > 0 || self.bed_to_come().is_some()
    }

    pub(crate) fn phase_guests(&mut self) {
        self.drum_calls();
        let near = self.beast.x - SITE_FORGOTTEN..self.beast.x + SITE_FORGOTTEN;
        for index in 0..self.guests.len() {
            let mut guest = self.guests[index];
            if guest.place == Place::Ground && !near.contains(&guest.x) {
                continue;
            }
            guest.spared = guest.spared.saturating_sub(1);
            match guest.errand {
                Errand::Camp { .. } if guest.bitten && self.hound_near(guest.x, HOUND_FEAR * 3) => {
                    guest.doing = Doing::Down;
                }
                Errand::Camp { left } => self.camp(&mut guest, left),
                Errand::Board => self.board(&mut guest),
                Errand::Climb { lift } => self.climb_aboard(&mut guest, lift),
                Errand::Depart => {
                    guest.x -= STROLL;
                    guest.dir = -1;
                    guest.doing = Doing::Walk;
                }
                Errand::Stay { at } => {
                    let there = guest.x <= at;
                    guest.x = (guest.x - STROLL).max(at.min(guest.x));
                    (guest.dir, guest.doing) = if there { (1, Doing::Wave) } else { (-1, Doing::Walk) };
                }
                Errand::Wait => {
                    guest.doing = Doing::Wave;
                    if self.rope_comes(guest.x) {
                        guest.errand = Errand::Board;
                    }
                }
                Errand::Enter { door } => {
                    guest.dir = if guest.x < door { 1 } else { -1 };
                    guest.x += (door - guest.x).clamp(-STROLL, STROLL);
                    guest.doing = Doing::Walk;
                }
            }
            self.guests[index] = guest;
        }
        let forgotten = self.beast.x - SITE_FORGOTTEN;
        let beast_x = self.beast.x;
        let inside = |guest: &Guest| matches!(guest.errand, Errand::Enter { door } if door == guest.x);
        self.guests.retain(|guest| guest.site != 0 || guest.world(beast_x) > forgotten && !inside(guest));
        self.welcome();
    }

    /// People set off when the rope is about to pass, so that nobody has to run
    /// far. While the beast stands it does not come any closer.
    fn rope_comes(&self, x: i32) -> bool {
        let speed = self.expected_speed();
        let start = if speed == 0 { REACH_AHEAD } else { TRAVELLERS_START };
        self.town.ropes().any(|(lift, rope)| {
            let ahead = x - self.beast.x - rope;
            ahead < start && self.within_reach(ahead, speed, 0, self.town.tackle(lift))
        })
    }

    fn camp(&mut self, guest: &mut Guest, left: i32) {
        let away = self.beast.x - guest.x;
        let Some(site) = self.route.site(guest.site) else { return };
        let marked = site.marked;
        let may = self.free_beds() > 0 && !self.feared() && !self.town.is_under_rag();
        if marked && may && self.rope_comes(guest.x) {
            guest.errand = Errand::Board;
            if let Some(site) = self.route.site_mut(guest.site) {
                site.amount -= 1;
            }
            return;
        }
        guest.errand = Errand::Camp { left: left - 1 };
        if left > 0 {
            return;
        }
        // The sight of the beast gets everybody up and waving. Before the red
        // one they kneel and hope that it walks on.
        let (doing, time) = if away.abs() < 400_000 && self.feared() {
            (Doing::Kneel, 40)
        } else if away.abs() < 330_000 {
            let doing = if marked || self.rng.chance(550) { Doing::Wave } else { Doing::Idle };
            (doing, self.rng.range((15, 35)))
        } else {
            let doing = if self.rng.chance(700) { Doing::Sit } else { Doing::Idle };
            (doing, self.rng.range((60, 150)))
        };
        if away != 0 && away.abs() < 330_000 {
            guest.dir = away.signum();
        }
        guest.doing = doing;
        guest.errand = Errand::Camp { left: time };
    }

    fn board(&mut self, guest: &mut Guest) {
        let best = self.best_rope(guest.x, RUN);
        let Some((lift, gap, _)) = best.filter(|(_, _, time)| *time < 200) else {
            if guest.site == 0 {
                // They have nothing left behind them, so they never stop running.
                (guest.x, guest.dir) = (guest.x + RUN, 1);
                return;
            }
            // Too fast for them: they stop and look after the beast.
            guest.errand = Errand::Camp { left: 0 };
            guest.doing = Doing::Idle;
            if let Some(site) = self.route.site_mut(guest.site) {
                site.amount += 1;
            }
            return;
        };
        guest.dir = if gap >= 0 { 1 } else { -1 };
        guest.doing = Doing::Run;
        if gap.abs() > RUN {
            guest.x += RUN * guest.dir;
            return;
        }
        guest.x += gap;
        guest.dir = 1;
        if self.grab_rope(lift) {
            self.keep_rope_down(lift);
            guest.x -= self.beast.x;
            (guest.place, guest.h, guest.doing) = (Place::Rope, 0, Doing::Climb);
            guest.errand = Errand::Climb { lift };
        }
    }

    fn climb_aboard(&mut self, guest: &mut Guest, lift: u32) {
        if self.town.rope(lift).is_none() {
            // The lift is gone; they drop back to the road.
            guest.h -= ROPE_DOWN * 2;
            guest.doing = Doing::Fall;
            if guest.h <= 0 {
                (guest.place, guest.h) = (Place::Ground, 0);
                guest.x += self.beast.x;
                guest.errand = Errand::Board;
            }
            return;
        }
        self.keep_rope_down(lift);
        guest.h = (guest.h + self.on_rope(self.town.tackle(lift).up)).min(1_000);
    }

    /// Those who have reached the back are residents from now on.
    fn welcome(&mut self) {
        while let Some(index) = self.guests.iter().position(|g| g.place == Place::Rope && g.h >= 1_000) {
            let guest = self.guests.remove(index);
            let mut person = Resident::new(guest.id, guest.name, guest.look, guest.x);
            person.happy = 60;
            person.fed = 600_000;
            person.life = if guest.bitten { FULL - HOUND_BITE } else { FULL } - guest.worn;
            person.origin = guest.origin;
            person.act = Act::Cheer { left: 25 };
            if !self.enroll(person) {
                // Has been one of us before.
                self.record.people_lost = self.record.people_lost.saturating_sub(1);
                if let Some(person) = self.people.last_mut() {
                    person.immune = self.route.index + IMMUNE_LEGS;
                }
            } else {
                self.record.joined += 1;
                self.is_called_ida();
            }
            if guest.ill {
                self.fall_ill(guest.id, FEVER_ABOARD, None, FeverSource::Camp);
            }
            let more = self.guests.iter().any(|other| other.site == guest.site && other.coming());
            if let Some(site) = self.route.site_mut(guest.site) {
                site.boarded.push(guest.id);
                if !more {
                    let boarded = std::mem::take(&mut site.boarded);
                    let names = boarded
                        .iter()
                        .filter_map(|id| self.people.iter().find(|person| person.id == *id))
                        .map(Resident::name)
                        .collect();
                    self.events.push(Event::Joined { names });
                    self.celebrate(50, 30);
                }
            } else {
                let name = self.person(guest.id).map_or_else(|| names::person(guest.name), Resident::name);
                self.events.push(Event::Joined { names: vec![name] });
            }
        }
        // A camp whose travellers have all come along is done with.
        for site in self.route.sites.iter_mut().filter(|s| s.kind == SiteKind::Travellers && s.marked && s.amount == 0)
        {
            if self.guests.iter().all(|guest| guest.site != site.id) {
                site.marked = false;
            }
        }
    }
}
