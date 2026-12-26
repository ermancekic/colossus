//! The Fallen City. Those who live there have been asleep for three hundred
//! years, and every noise of ours wakes them a little. Nobody attacks us here of
//! their own accord: we decide when it begins, and it ends when we are quiet.

use crate::Sim;
use crate::api::{
    BeastMotion, Catch, Doing, Event, FoeAct, FoeCount, FoeKind, Gauge, Good, Job, LandCause, LandHud, LandReason,
    Loss, Lull, MarkKind, MarkState, Pace, Place, RingerHud, WalkerHud,
};
use crate::foes::{Aim, Foe};
use crate::people::{Act, Resident};
use crate::raids::Raid;
use crate::route::{Landmark, Leg};
use crate::tuning::*;
use serde::{Deserialize, Serialize};
use std::cmp::Reverse;

/// Reasons shown at once.
const CAUSES_SHOWN: usize = 3;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Ruins {
    /// How much they have heard of us, 0..=[`FULL`].
    pub stir: i32,
    /// They are up: from the moment it was too loud until they have lost us.
    pub awake: bool,
    /// Some of them have got up because of us on this leg.
    pub woken: bool,
    /// We have been warned since it was quiet the last time.
    warned: bool,
    /// Danger of this leg that still lies in its beds.
    pub beds: i32,
    /// Nobody is left to wake.
    pub empty: bool,
    /// Ticks until the next ones come out of their doors, and until somebody walks in
    /// his sleep again.
    wait: u32,
    stroll: u32,
    /// Ticks the child from behind the curtain still sleeps.
    pub child: Option<u32>,
}

/// A noise of this land in words: `loud` is what `count` of them make together.
fn reason(cause: LandCause, loud: i32) -> LandReason {
    let each = match cause {
        LandCause::Building => STIR_BUILDS,
        LandCause::Creaking => STIR_CREAKS,
        LandCause::Breaking => STIR_BREAKS,
        _ => loud,
    };
    LandReason { cause, count: (loud / each).cast_unsigned(), change: loud / 100 }
}

fn sleeper(foe: &Foe) -> bool {
    foe.kind == FoeKind::Hushed && foe.hp > 0
}

fn nearest(doors: &[i32], x: i32) -> Option<i32> {
    doors.iter().copied().min_by_key(|door| (door - x).abs())
}

impl Foe {
    /// Out of bed or out of a dream, and up the leg that is next to them, but side by
    /// side.
    fn look_for_us(&mut self, beast_x: i32) {
        self.face(beast_x);
        self.begin(FoeAct::Rise);
        let near = (self.x - beast_x).clamp(CLIMBS.0 * 1_000, CLIMBS.1 * 1_000);
        self.post = near - near.signum() * (self.id % 4).cast_signed() * 2 * HUSHED_APART;
        self.aim = Aim::Reach;
    }
}

impl Good {
    /// Has to be broken out of the ground or out of a roof.
    pub(crate) fn is_loud(self) -> bool {
        matches!(self, Good::Wood | Good::Stone)
    }
}

impl Sim {
    /// Somebody here can hear us.
    pub(crate) fn listens(&self) -> bool {
        self.route.leg.biome.spec().gauge == Some(Gauge::Stir) && !self.lands.ruins.empty
    }

    /// Something loud has happened. Where nobody listens it does no harm.
    pub(crate) fn noise(&mut self, loud: i32) {
        // Before the wyrm they hold their breath themselves.
        if !self.listens() || self.war.blocked() {
            return;
        }
        let ruins = &mut self.lands.ruins;
        ruins.stir = (ruins.stir + loud).min(FULL);
        if loud >= NOISE_ROAR {
            // This gets the next ones out of bed at once.
            ruins.wait = 0;
        }
        if loud >= NOISE_TOSS && !ruins.awake {
            self.wake_walkers();
        }
    }

    /// Nobody picks up a hammer without being told to while somebody listens.
    pub(crate) fn lets_repairs_rest(&self) -> bool {
        self.lands.ruins.stir >= STIR_CREEPS
    }

    /// Everybody has reason to hold on while somebody is about to hear us.
    pub(crate) fn is_overheard(&self) -> bool {
        self.listens() && self.lands.ruins.stir >= STIR_LOSES
    }

    pub(super) fn enter_ruins(&mut self) {
        self.lose_us();
        let child = self.lands.ruins.child;
        self.lands.ruins = Ruins { child, ..Ruins::default() };
        if self.listens() {
            let bells = self.route.marks.iter().filter(|mark| mark.x >= self.route.leg.start).count() as i32;
            let danger = self.drawn(self.danger_here()) - bells * FoeKind::Ringer.spec().price;
            // One group at least, however small the town.
            self.lands.ruins.beds = danger.max(HUSHED_GROUP.0 * FoeKind::Hushed.spec().price);
        }
    }

    pub(super) fn phase_ruins(&mut self) {
        self.mind_child();
        if self.listens() {
            // Before the noise of the last tick dies away.
            self.rise_and_rest();
        }
        if !self.listens() {
            return;
        }
        if !self.war.blocked() {
            let steady: i32 = self.noises(self.beast.speed == 0).iter().sum();
            // They hold still until we have answered, or they would all be up at the
            // moment we turn away from the card.
            let steady = if self.tales.asks() { steady.min(0) } else { steady };
            self.lands.ruins.stir = (self.lands.ruins.stir + steady).clamp(0, FULL);
        }
        let ruins = &mut self.lands.ruins;
        if ruins.stir >= STIR_WARNS && !ruins.warned {
            ruins.warned = true;
            self.events.push(Event::LandWarns { gauge: Gauge::Stir });
        } else if ruins.stir < STIR_CREEPS {
            ruins.warned = false;
        }
        self.set_up_ringer();
        self.send_walker();
    }

    /// Noise per tick for each `LandCause`, in their order. Blows and the bell are
    /// missing: they sound stroke by stroke, see [`Sim::forecast`]. `stands`: with a
    /// beast that does not move.
    fn noises(&self, stands: bool) -> [i32; LandCause::ALL.len()] {
        let beast = &self.beast;
        let count = |loud: &dyn Fn(&Resident) -> bool| self.people.iter().filter(|person| loud(person)).count() as i32;
        std::array::from_fn(|index| match LandCause::ALL[index] {
            LandCause::Pace if stands && beast.bracing => STIR_BREATH,
            LandCause::Pace if stands => STIR_PACE[0],
            // Whoever rolls to a halt still walks.
            LandCause::Pace => STIR_PACE[beast.pace.index().max(1)],
            LandCause::Drum if self.town.drums() => STIR_DRUM,
            LandCause::Drum => 0,
            LandCause::Building => {
                let hammers = |site: u32| count(&|p| p.builds() == Some(site) && p.doing == Doing::Build) > 0;
                self.town.buildings.iter().filter(|site| hammers(site.id)).count() as i32 * STIR_BUILDS
            }
            LandCause::Creaking if stands => 0,
            LandCause::Creaking => self.houses_on_decks() * STIR_CREAKS,
            LandCause::Breaking => count(&|person| self.breaks(person)) * STIR_BREAKS,
            LandCause::Growling if self.stage() >= 2 || self.red.goaded > 0 => STIR_GROWLS,
            LandCause::Growling | LandCause::Fighting | LandCause::Ringing => 0,
        })
    }

    /// Stands or will do so in a moment.
    fn halts(&self) -> bool {
        self.beast.speed == 0 || self.wanted_pace() == Pace::Rest || self.beast.motion != BeastMotion::Walking
    }

    /// The same as soon as the beast does what it was told, with every stroke spread
    /// over the time until the next one.
    fn forecast(&self) -> [i32; LandCause::ALL.len()] {
        let mut noises = self.noises(self.halts());
        let fighters = self.people.iter().filter(|person| person.on_back() && person.doing == Doing::Fight).count();
        noises[LandCause::Fighting.index()] = fighters as i32 * NOISE_BLOW / BLOW_EVERY;
        if self.war.foes.iter().any(|foe| foe.act == FoeAct::Ring) {
            noises[LandCause::Ringing.index()] = NOISE_BELL / RINGER_RINGS.cast_signed();
        }
        noises
    }

    fn houses_on_decks(&self) -> i32 {
        self.town.buildings.iter().filter(|building| building.level > 0).count() as i32
    }

    /// At work on wood or stone down there. Berries and herbs make no noise.
    fn breaks(&self, person: &Resident) -> bool {
        let Act::Gather { site, .. } = person.act else { return false };
        let good = self.route.site(site).and_then(|site| site.kind.spec().good);
        person.doing == Doing::Gather && good.is_some_and(Good::is_loud)
    }

    // ------------------------------------------------------ up and to bed

    /// Why nobody gets up for now, however loud it is.
    fn lull(&self) -> Option<Lull> {
        let (x, leg) = (self.beast.x, self.route.leg);
        match () {
            // Announced or here: one danger after the other.
            () if self.war.blocked() || self.war.coming.is_some() => Some(Lull::Wyrm),
            () if self.tales.asks() => Some(Lull::Answer),
            () if leg.end() - x < HUSHED_LAST => Some(Lull::Border),
            () if x - leg.start < LAND_PEACE => Some(Lull::Edge),
            () => None,
        }
    }

    /// More of them will come if it goes on like this.
    pub(crate) fn city_rises(&self) -> bool {
        let ruins = &self.lands.ruins;
        let sleeps = ruins.beds >= FoeKind::Hushed.spec().price;
        ruins.awake && ruins.stir > STIR_CALLS && sleeps && self.lull().is_none()
    }

    fn rise_and_rest(&mut self) {
        let free = !self.in_danger() && self.lull().is_none();
        let gate = self.before_the_gate();
        let ruins = &mut self.lands.ruins;
        ruins.wait = ruins.wait.saturating_sub(1);
        let first = !ruins.awake && ruins.stir == FULL && free;
        if first {
            (ruins.awake, ruins.wait) = (true, 0);
            self.wake_walkers();
        } else if ruins.awake && ruins.stir < STIR_LOSES {
            self.lose_us();
        }
        if self.city_rises() && self.lands.ruins.wait == 0 {
            // Before the gate the Ringer calls them. The first ones are not our fault,
            // nor is anybody who comes while nobody breathes.
            self.lands.ruins.woken |= !(gate && (first || self.holds_breath()));
            self.wake_group();
        }
        let spent = self.lands.ruins.beds < FoeKind::Hushed.spec().price;
        if spent && !self.war.foes.iter().any(sleeper) {
            self.empty_city();
            self.events.push(Event::CityEmpty { finds: 0 });
        }
    }

    /// They get up, open their doors and come down to the road.
    fn wake_group(&mut self) {
        let price = FoeKind::Hushed.spec().price;
        let count = self.rng.range(HUSHED_GROUP).min(self.lands.ruins.beds / price);
        self.lands.ruins.beds -= count * price;
        self.lands.ruins.wait = HUSHED_NEXT;
        let count = count.cast_unsigned();
        self.events.push(Event::HushedWake { count });
        self.call_foes(&[FoeCount { kind: FoeKind::Hushed, count }], true);
        let world = self.beast.x;
        let doors: Vec<i32> = self.doors().filter(|door| HUSHED_DOORS.contains(&(door - world).abs())).collect();
        let (behind, ahead): (Vec<i32>, Vec<i32>) = doors.iter().partition(|door| **door < world);
        let mut taken = Vec::new();
        for (foe, place) in self.war.foes.iter_mut().rev().take(count as usize).zip(HUSHED_FROM) {
            let place = world + place;
            foe.x = nearest(if place < world { &behind } else { &ahead }, place).unwrap_or(place);
            while taken.contains(&foe.x) {
                foe.x += HUSHED_APART;
            }
            taken.push(foe.x);
            foe.look_for_us(world);
        }
        if let Some(raid) = &mut self.war.raid {
            // The others are in no hurry to give up either.
            raid.age = 0;
        }
    }

    /// So many are back in their beds. Whoever has not been slain can be woken again.
    pub(crate) fn go_to_bed_again(&mut self, count: i32) {
        if self.listens() {
            self.lands.ruins.beds += count * FoeKind::Hushed.spec().price;
        }
    }

    /// It is quiet enough: down again and back to bed.
    fn lose_us(&mut self) {
        if !std::mem::take(&mut self.lands.ruins.awake) {
            return;
        }
        self.events.push(Event::HushedLoseUs);
        for foe in self.war.foes.iter_mut().filter(|foe| sleeper(foe) && !matches!(foe.aim, Aim::Fall { .. })) {
            foe.aim = if foe.place == Place::Ground { Aim::Flee } else { Aim::Retreat };
        }
    }

    /// World positions of the doors along the street.
    fn doors(&self) -> impl Iterator<Item = i32> {
        self.street().into_iter().filter_map(|front| front.door())
    }

    /// Back into the nearest house. Where there is none they lie down on the road.
    pub(crate) fn lie_down_again(&self, foe: &mut Foe) {
        if foe.act == FoeAct::Lie {
            return;
        }
        let doors: Vec<i32> = self.doors().collect();
        let there = nearest(&doors, foe.x).is_none_or(|door| foe.step_to(door, HUSHED_WALK));
        foe.set(if there { FoeAct::Lie } else { FoeAct::Walk });
    }

    pub(crate) fn empty_city(&mut self) {
        let ruins = &mut self.lands.ruins;
        // Slain or called out by the bell: either way they do not sleep on.
        (ruins.empty, ruins.awake, ruins.woken, ruins.stir, ruins.beds) = (true, false, true, 0, 0);
    }

    /// Nobody breathes: we stand still and hold on while they listen for us.
    pub(crate) fn holds_breath(&self) -> bool {
        self.lands.ruins.awake && self.beast.speed == 0 && self.beast.bracing
    }

    // ------------------------------------------------- those who sleepwalk

    /// Now and then, once it is a bit loud, somebody comes out of a door ahead of us
    /// without waking. It is a small question between the great ones, so he waits
    /// until nothing else asks for anything.
    fn send_walker(&mut self) {
        let ruins = &mut self.lands.ruins;
        ruins.stroll = ruins.stroll.saturating_sub(1);
        let price = FoeKind::Hushed.spec().price;
        if ruins.stroll > 0 || ruins.stir < STIR_CREEPS || ruins.awake || ruins.beds < price {
            return;
        }
        let rings = self.war.foes.iter().any(|foe| foe.kind == FoeKind::Ringer && foe.hostile());
        if rings || self.in_danger() || self.lull().is_some() {
            return;
        }
        let world = self.beast.x;
        let ahead: Vec<i32> = self.doors().filter(|door| WALKER_DOORS.contains(&(door - world))).collect();
        let Some(door) = nearest(&ahead, world + WALKER_DOOR) else { return };
        let (id, look) = (self.war.next_id(), self.rng.below(2) as u8);
        let mut foe = Foe::new(id, FoeKind::Hushed, look, door, door - WALKER_WAY);
        (foe.dir, foe.aim, foe.act) = (-1, Aim::Dream, FoeAct::Rise);
        self.war.foes.push(foe);
        self.lands.ruins.beds -= price;
        self.lands.ruins.stroll = self.rng.range(WALKER_EVERY).cast_unsigned();
        self.events.push(Event::SleepwalkerComes);
    }

    /// Steps that are heard. Whoever has just been told to walk softly does.
    fn steps_are_loud(&self) -> bool {
        let steady = self.beast.pace.index() >= Pace::Steady.index();
        self.beast.speed > 0 && (steady || self.red.goaded > 0)
    }

    /// Towards us along the road, and back to the nearest door. He wakes if there are
    /// loud steps beside him for a moment, or somebody who breaks wood or stone.
    fn sleepwalk(&mut self, foe: &mut Foe) {
        if foe.act == FoeAct::Lie {
            return;
        }
        let feet = self.beast.x + HIND_FEET - WALKER_HEARS..=self.beast.x + FORE_FEET + WALKER_HEARS;
        let breaks = |person: &Resident| self.breaks(person) && (person.x - foe.x).abs() < HUSHED_HEARS;
        let loud = self.steps_are_loud() && feet.contains(&foe.x) || self.people.iter().any(breaks);
        foe.deeds = if loud && !self.tales.asks() { foe.deeds + 1 } else { 0 };
        if foe.deeds >= WALKER_HEEDS {
            self.wake_walker(foe);
            return;
        }
        foe.set(FoeAct::Sleepwalk);
        if foe.step_to(foe.post, WALKER_PACE) {
            let doors: Vec<i32> = self.doors().collect();
            match nearest(&doors, foe.x).filter(|door| *door != foe.x) {
                Some(door) => foe.post = door,
                None => foe.set(FoeAct::Lie),
            }
        }
    }

    /// He looks for whoever has woken him. The others still lie there, but if it
    /// stays so loud they come after him.
    fn wake_walker(&mut self, foe: &mut Foe) {
        foe.look_for_us(self.beast.x);
        let ruins = &mut self.lands.ruins;
        (ruins.awake, ruins.woken, ruins.wait) = (true, true, HUSHED_NEXT);
        self.war.raid.get_or_insert_with(Raid::default).age = 0;
        self.events.push(Event::SleepwalkerWakes);
        self.events.push(Event::RaidBegins { foes: vec![FoeCount { kind: FoeKind::Hushed, count: 1 }], ahead: true });
        self.noise(NOISE_WALKER);
        if self.lands.ruins.stir == FULL {
            self.lands.ruins.wait = 0;
        }
    }

    /// Something has woken them besides our steps.
    fn wake_walkers(&mut self) {
        let dreams = |foe: &Foe| foe.aim == Aim::Dream && foe.act != FoeAct::Lie;
        while let Some(index) = self.war.foes.iter().position(dreams) {
            let mut foe = self.war.foes[index];
            self.wake_walker(&mut foe);
            self.war.foes[index] = foe;
        }
    }

    // -------------------------------------------------------- the Hushed

    pub(crate) fn hushed(&mut self, foe: &mut Foe) {
        match foe.aim {
            _ if foe.act == FoeAct::Rise && foe.age < HUSHED_RISES => {}
            Aim::Dream => self.sleepwalk(foe),
            Aim::Climb => {
                foe.set(FoeAct::Climb);
                foe.h = (foe.h + HUSHED_CLIMBS).min(1_000);
                if foe.h == 1_000 {
                    (foe.place, foe.h, foe.aim) = (Place::Back, 0, Aim::Kill);
                }
            }
            Aim::Kill => self.listen(foe),
            Aim::Retreat => self.climb_down(foe),
            _ => {
                if let Some(victim) = self.loudest(foe) {
                    self.attack(foe, &victim);
                    return;
                }
                foe.set(FoeAct::Walk);
                if foe.step_to(self.beast.x + foe.post, HUSHED_WALK) {
                    (foe.place, foe.x, foe.h, foe.aim) = (Place::Rope, foe.post, 0, Aim::Climb);
                }
            }
        }
    }

    /// Among the houses they go for whoever is loud. If nobody is, they stand
    /// between us, and nobody should come too close.
    fn listen(&mut self, foe: &mut Foe) {
        if let Some(victim) = self.loudest(foe) {
            self.attack(foe, &victim);
            return;
        }
        foe.set(FoeAct::Listen);
        let close = |person: &&Resident| {
            person.stands_outside() && person.level == foe.level && (person.x - foe.x).abs() < HUSHED_GRASP
        };
        let near = self.people.iter().find(close).map(|person| person.id);
        if let Some(id) = near.filter(|_| foe.age % 10 == 9)
            && self.rng.chance(HUSHED_TOUCHES)
        {
            self.hurt(id, HUSHED_BLOW.0, Loss::Slain, None);
        }
    }

    /// Whom they hear best from there, on the road as well as among the houses.
    pub(crate) fn loudest(&self, foe: &Foe) -> Option<Resident> {
        let below = foe.place == Place::Ground;
        let loud = |person: &Resident| match person.doing {
            Doing::Fight => 3,
            Doing::Build => 2,
            Doing::Gather if self.breaks(person) => 2,
            Doing::Work if self.job_of(person) == Some(Job::Drummer) => 1,
            _ => 0,
        };
        let away = |person: &Resident| (person.x - foe.x).abs();
        let there = |person: &Resident| if below { person.place == Place::Ground } else { person.stands_outside() };
        let heard = |person: &&Resident| {
            there(person) && person.gone.is_none() && loud(person) > 0 && away(person) < HUSHED_HEARS
        };
        self.people.iter().filter(heard).min_by_key(|p| (Reverse(loud(p)), away(p), p.id)).copied()
    }

    // -------------------------------------------------------- the Ringer

    /// He stands at his place before we get there, asleep.
    fn set_up_ringer(&mut self) {
        let waits = |mark: &&Landmark| mark.kind == MarkKind::Bell && mark.state == MarkState::Idle;
        let Some(x) = self.route.marks.iter().find(waits).map(|mark| mark.x) else { return };
        let there = self.war.foes.iter().any(|foe| foe.kind == FoeKind::Ringer);
        if there || x - self.beast.x > RINGER_SEEN {
            return;
        }
        let id = self.war.next_id();
        self.war.foes.push(Foe { dir: -1, aim: Aim::Feast, ..Foe::new(id, FoeKind::Ringer, 0, x, 0) });
    }

    fn set_bell(&mut self, x: i32, state: MarkState) {
        for mark in self.route.marks.iter_mut().filter(|mark| mark.kind == MarkKind::Bell && mark.x == x) {
            mark.state = state;
        }
    }

    /// Asleep, relieved, behind us or with nobody left to call he wants nothing:
    /// [`Aim::Feast`]. Otherwise he rings. He never strikes.
    pub(crate) fn ringer(&mut self, foe: &mut Foe) {
        foe.face(self.beast.x);
        let ahead = foe.x - self.beast.x;
        match foe.act {
            FoeAct::Sit => {}
            FoeAct::Sleep => {
                let heard = self.lands.ruins.stir >= STIR_CREEPS || self.before_the_gate();
                if heard && self.listens() && (0..RINGER_HEARS).contains(&ahead) {
                    self.wake_ringer(foe);
                }
            }
            _ if ahead < -RINGER_PAST || self.lands.ruins.empty => {
                foe.aim = Aim::Feast;
                foe.begin(FoeAct::Sit);
                self.set_bell(foe.x, MarkState::Over);
            }
            FoeAct::Wake if foe.age < RINGER_WAKES => {}
            FoeAct::Hurt if foe.age < RINGER_REELS => {}
            FoeAct::Ring if foe.age < RINGER_RINGS => {
                if foe.age == RINGER_SOUNDS {
                    self.noise(NOISE_BELL);
                }
            }
            // Somebody has hit him in his sleep.
            _ if foe.aim == Aim::Feast => self.wake_ringer(foe),
            _ => foe.begin(FoeAct::Ring),
        }
    }

    fn wake_ringer(&mut self, foe: &mut Foe) {
        foe.aim = Aim::Reach;
        foe.begin(FoeAct::Wake);
        self.set_bell(foe.x, MarkState::Active);
        self.events.push(Event::RingerWakes);
        if self.before_the_gate() {
            // The last attack: he calls all of them out.
            self.noise(FULL);
        }
    }

    /// On the last leg he does not sleep, and he does not stand there alone.
    fn before_the_gate(&self) -> bool {
        self.route.index % LEGS == LEGS - 1
    }

    /// From so much noise on he hears us.
    fn watchful(&self) -> i32 {
        if self.before_the_gate() { RINGER_LISTENS } else { STIR_CREEPS }
    }

    /// Awake and close enough to hear a horn.
    fn on_watch(&self, foe: &Foe) -> bool {
        foe.kind == FoeKind::Ringer && foe.hostile() && (foe.x - self.beast.x).abs() < RINGER_HEARS
    }

    pub(crate) fn ringer_on_watch(&self) -> bool {
        self.war.foes.iter().any(|foe| self.on_watch(foe))
    }

    /// The old sign: somebody else has the watch.
    pub(crate) fn relieve_ringer(&mut self) {
        let Some(index) = self.war.foes.iter().position(|foe| self.on_watch(foe)) else { return };
        let ringer = &mut self.war.foes[index];
        ringer.aim = Aim::Feast;
        ringer.begin(FoeAct::Sit);
        let x = ringer.x;
        self.set_bell(x, MarkState::Over);
        self.events.push(Event::RingerAnswered);
    }

    /// He was only on duty. Returns what is left of his bell.
    pub(crate) fn mourn_ringer(&mut self, foe: &Foe) -> (Good, i32) {
        self.set_bell(foe.x, MarkState::Over);
        self.grieve(RINGER_MOURNED);
        (Good::Stone, RINGER_BELL)
    }

    // ----------------------------------------------- behind the curtain

    fn mind_child(&mut self) {
        let Some(left) = self.lands.ruins.child else { return };
        self.lands.ruins.child = left.checked_sub(1);
        if left == 0 {
            self.celebrate(CHILD_CHEERS, 40);
            self.events.push(Event::ChildAwake);
        }
    }

    // ------------------------------------------------------------- views

    pub(super) fn stir_hud(&self) -> LandHud {
        let Ruins { stir, awake, empty: over, .. } = self.lands.ruins;
        let limit = if awake { STIR_LOSES } else { FULL };
        let lull = self.lull().filter(|_| !over);
        let noises = self.forecast();
        let sum: i32 = match lull {
            _ if over || self.war.blocked() => 0,
            Some(Lull::Answer) => noises.iter().sum::<i32>().min(0),
            _ => noises.iter().sum(),
        };
        // It rolls to a halt first, and is as loud as before until then.
        let rolls = if self.halts() { self.beast.speed / ACCELERATION } else { 0 };
        let then = stir + rolls * self.noises(false).iter().sum::<i32>();
        // Up while it is quiet enough, down once they are awake. Nobody gets up in a
        // lull, whatever the number says.
        let leads = sum != 0 && awake == (sum < 0) && (awake || matches!(lull, None | Some(Lull::Edge)));
        let reasons = LandCause::ALL.iter().zip(noises).filter(|(_, noise)| *noise != 0);
        let mut causes: Vec<LandReason> = reasons.map(|(cause, noise)| reason(*cause, noise)).collect();
        causes.sort_by_key(|reason| -reason.change.abs());
        causes.truncate(CAUSES_SHOWN);
        LandHud {
            gauge: Gauge::Stir,
            value: self.stir_shown(),
            limit: limit / 1_000,
            awake,
            trend: sum / 100,
            ticks: leads.then(|| (rolls + ((limit - then) / sum).max(0)).cast_unsigned()),
            causes: if over { Vec::new() } else { causes },
            over,
            still: self.holds_breath(),
            lull,
            walker: self.walker_hud(),
            ringer: self.ringer_hud(),
        }
    }

    /// Permille. As long as nobody is up it is not everything yet.
    pub(crate) fn stir_shown(&self) -> i32 {
        (self.lands.ruins.stir / 1_000).min(if self.lands.ruins.awake { 1_000 } else { 999 })
    }

    fn walker_hud(&self) -> Option<WalkerHud> {
        let walks = |foe: &&Foe| foe.aim == Aim::Dream && foe.act != FoeAct::Lie && foe.x >= self.beast.x + TAIL;
        let walker = self.war.foes.iter().find(walks)?;
        Some(WalkerHud { ahead: (walker.x - self.beast.x) / 1_000, wakes: self.steps_are_loud() })
    }

    fn ringer_hud(&self) -> Option<RingerHud> {
        let mark = self.route.marks.iter().find(|mark| mark.kind == MarkKind::Bell)?;
        let ahead = mark.x - self.beast.x;
        (-RINGER_PAST..=RINGER_GREETS).contains(&ahead).then(|| RingerHud {
            ahead: ahead / 1_000,
            state: mark.state,
            asleep: !self.before_the_gate(),
            limit: self.watchful() / 1_000,
            hears_horn: ahead.abs() < RINGER_HEARS,
        })
    }

    /// Reckoned with the steady pace along the whole leg, and with stops that begin
    /// in good time.
    pub(super) fn stir_catch(&self, leg: &Leg) -> Catch {
        let done = |done: bool| self.town.buildings.iter().filter(move |building| building.done() == done);
        let noises = [
            (LandCause::Drum, i32::from(self.town.drums()) * STIR_DRUM),
            (LandCause::Building, done(false).count() as i32 * STIR_BUILDS),
            (LandCause::Creaking, done(true).filter(|house| house.level > 0).count() as i32 * STIR_CREAKS),
        ];
        let loud = noises.into_iter().filter(|(_, noise)| *noise > 0);
        let causes: Vec<LandReason> = loud.map(|(cause, noise)| reason(cause, noise)).collect();
        let amount = causes.iter().map(|reason| reason.count.cast_signed()).sum();
        let steady = STIR_PACE[Pace::Steady.index()] + noises.iter().map(|(_, noise)| noise).sum::<i32>();
        // On the last units nobody gets up any more.
        let walks = leg.ticks().cast_signed() - HUSHED_LAST / leg.climbs(PACE_SPEED[Pace::Steady.index()]);
        let stops = ((steady * walks - FULL).max(0) + STOP_TAKES - 1) / STOP_TAKES;
        let each = STOP_TAKES / -STIR_BREATH + PACE_SPEED[Pace::Steady.index()] / ACCELERATION;
        let (stops, ticks) = (stops.cast_unsigned(), (stops * each).cast_unsigned());
        Catch { gauge: Gauge::Stir, amount, causes, stops, ticks, suits: stops == 0 }
    }

    /// How close they are to waking, as a worry: 0, 2 or 3.
    pub(crate) fn stir_worry(&self) -> u8 {
        match self.lands.ruins.stir {
            _ if self.lands.ruins.awake => 3,
            STIR_URGES.. => 3,
            STIR_WARNS.. => 2,
            _ => 0,
        }
    }
}
