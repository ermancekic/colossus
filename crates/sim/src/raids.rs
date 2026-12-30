//! Who attacks, when and with whom. Every leg has a budget of danger that is
//! spent on foes; every attack is announced, and there is time to breathe
//! between two of them.

use crate::Sim;
use crate::api::{BeastMotion, BuildingKind, Event, FoeAct, FoeCount, FoeKind, Gauge, Job, OutcomeKind, Pace, Place};
use crate::beast::{share, way};
use crate::foes::{Aim, Foe};
use crate::route::{FrostStage, Leg};
use crate::town::Building;
use crate::tuning::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Plan {
    /// World position at which it is announced.
    pub x: i32,
    pub danger: i32,
    pub wyrm: bool,
    /// Only a scout, who steals and runs.
    #[serde(default)]
    pub scout: bool,
}

/// Announced, but not yet at the beast.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Coming {
    pub foes: Vec<FoeCount>,
    pub ahead: bool,
    pub scout: bool,
    /// Ticks until the first of them are there.
    pub left: u32,
    /// The first of them can already be seen on the road.
    pub sighted: bool,
    /// But only as torches: nobody has made out yet who they are.
    pub dark: bool,
    /// World position of whoever among them lives there and does not come at all.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub at: Option<i32>,
}

/// The attack that is going on, and what has come of it so far.
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Raid {
    pub age: u32,
    /// Those whose courage counts: crows have none and know nobody else's.
    pub size: u32,
    pub slain: u32,
    pub killed: u32,
    pub stolen: i32,
    /// They have lost heart.
    pub broken: bool,
    /// The big one who leads them. They stand by him until he has fought, and
    /// lose heart soon after he has fallen.
    pub leader: Option<u32>,
}

/// Belongs to the attack that is going on, but to a group that is not in sight yet.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Late {
    pub kind: FoeKind,
    ahead: bool,
    /// Among all of them, and in the file of the group.
    turn: i32,
    file: i32,
    /// Ticks until the group comes into sight.
    left: u32,
}

/// How few of them may be left before they run, permille, and how few it would be
/// if the beast were not red. `steady`: they stand firm for now, whatever happens.
struct Courage {
    heart: u32,
    usual: u32,
    steady: bool,
}

fn dwells(party: &&FoeCount) -> bool {
    party.kind.spec().dwells
}

fn fights(foe: &Foe) -> bool {
    foe.hp > 0 && !foe.done()
}

/// Has courage of its own to lose.
fn brave(kind: FoeKind) -> bool {
    kind.spec().role != Role::Flock
}

/// How far into a journey this leg is. Only the first one begins in peace.
fn stage_of_danger(number: u32) -> usize {
    let calmest = if number < LEGS { 0 } else { CALMEST_AGAIN };
    (number % LEGS).max(calmest) as usize
}

/// Even in the dark everybody can tell who they are: the earth trembles before the wyrm,
/// nobody else has a lamp as high as a mast, and the Hosts hum.
fn unmistakable(kind: FoeKind) -> bool {
    matches!(kind, FoeKind::Wyrm | FoeKind::Host) || kind.spec().stilts
}

/// Before it the last fight of a journey has to be fought.
#[derive(Clone, Copy)]
struct Gate {
    x: i32,
    /// Closer to it than this nobody is announced any more.
    last_call: i32,
    /// Closer than this they wait for no more than the end of another fight.
    in_time: i32,
}

/// The danger of a leg by its number, whoever it belongs to.
pub fn danger_of(leg: &Leg, number: u32) -> i32 {
    let harder = (number / LEGS).cast_signed() * DANGER_HARDER;
    share(DANGER[stage_of_danger(number)] + harder, leg.danger)
}

impl Sim {
    pub(crate) fn phase_raids(&mut self) {
        if self.war.planned_for != self.route.index {
            self.plan_raids();
        }
        if self.war.raid.is_some() {
            self.send_late();
            self.send_wave();
            self.watch_raid();
        }
        if self.war.coming.is_some() {
            self.approach();
        } else if let Some(raid) = &mut self.war.raid {
            raid.age += 1;
        } else {
            self.await_raid();
        }
        self.war.quiet = if self.in_danger() || self.helpless() { 0 } else { self.war.quiet.saturating_add(1) };
    }

    /// The beast lies worn out or stands in the frost. That is danger enough:
    /// nothing else is announced, and it gets its time to breathe afterwards.
    fn helpless(&self) -> bool {
        self.beast.motion == BeastMotion::Exhausted || self.route.frost == FrostStage::Here
    }

    /// Somebody hostile is here or on the way.
    pub(crate) fn in_danger(&self) -> bool {
        self.war.alarm() || self.hounds.howl.is_some() || self.hounds.hunting().next().is_some()
    }

    /// Fights have a rhythm: time to breathe after each of them, and nothing
    /// new while something by the wayside asks for a decision or has just been
    /// answered. In the last legs the pauses are shorter.
    pub(crate) fn at_peace(&self) -> bool {
        let late = self.route.index % LEGS >= LEGS - 2;
        let quiet = self.war.quiet >= if late { PEACE_LATE } else { PEACE };
        let calm = !self.in_danger() && !self.helpless() && !self.sky_keeps_peace();
        quiet && calm && self.tales.lets_fight(self.beast.x)
    }

    /// What the end of the last stretch means for whoever wants to fight there. In the sea they
    /// have places of their own.
    fn gate_for_fights(&self, wyrm: bool) -> Option<Gate> {
        let land = self.route.leg.biome.spec();
        if land.water || self.route.index % LEGS != LEGS - 1 {
            return None;
        }
        // Before the gate the wood calls. The Hosts want some time with us before that, and
        // nobody fights the wyrm with a friend in each arm.
        let (last_call, in_time) = match (land.gauge, wyrm) {
            (Some(Gauge::Bloom), false) => (HOSTS_NEED, HOSTS_NEED + HOSTS_SLACK),
            (Some(Gauge::Bloom), true) => (GATE_LAST_CALL + EDGE_CALLS, GATE_IN_TIME + EDGE_CALLS),
            _ => (GATE_LAST_CALL, GATE_IN_TIME),
        };
        Some(Gate { x: self.route.land_ends(), last_call, in_time })
    }

    /// Nobody is here or on the way, the beast can stand up to somebody, and nothing asks for an answer.
    fn has_hands_free(&self) -> bool {
        !self.in_danger() && !self.helpless() && !self.tales.asks()
    }

    // -------------------------------------------------------- planning

    /// The danger of the leg we are on, whoever it belongs to.
    pub(crate) fn danger_here(&self) -> i32 {
        danger_of(&self.route.leg, self.route.index)
    }

    fn plan_raids(&mut self) {
        let leg = self.route.leg;
        let index = self.route.index;
        self.war.planned_for = index;
        // Other attacks may fall through, the wyrm only comes later.
        let missed = self.war.plans.iter().any(|plan| plan.wyrm);
        self.war.plans.clear();
        let raiders = &leg.biome.spec().raiders;
        let (stage, danger) = (stage_of_danger(index), share(self.danger_here(), raiders.roaming));
        if stage == 0 {
            return;
        }
        let gauge = leg.biome.spec().gauge;
        // In the wood they need some time with us before it calls.
        let latest =
            if gauge == Some(Gauge::Bloom) { self.route.land_ends() - HOSTS_NEED - HOSTS_SLACK } else { leg.end() };
        let at = |part: i32| latest.min(leg.start + share(leg.length, part));
        let hunts = missed || index == self.war.wyrm_leg;
        // It does not dig where the sea would run in behind it.
        let water = leg.biome.spec().water;
        if hunts && water {
            self.war.wyrm_leg = index + 1;
        }
        let wyrm = hunts && !water;
        let roams = raiders.roam();
        // In both shallows of the sea somebody waits, more of them in the second. In the wood
        // there is only time for one visit.
        let often = gauge != Some(Gauge::Bloom) && (water || self.rng.chance(SECOND_RAID[stage]));
        let twice = roams && !wyrm && often;
        let (one, other) = if water { (SECOND_DANGER, 1_000) } else { (1_000, SECOND_DANGER) };
        // Everybody gets to know a band in the first half of a journey.
        let due = stage >= BAND_BY && !self.war.reavers;
        let first = if twice || wyrm || due { FIRST_RAID } else { ONLY_RAID };
        // Now and then a leg stays quiet, and the wyrm needs nobody beside it. But
        // no journey ends with a stroll: before the gate something big waits.
        let last = stage as u32 == LEGS - 1;
        // A fight before the gate takes all the road that is left, and before it we catch our breath.
        let gate = self.gate_for_fights(wyrm);
        let in_time = |x: i32| gate.map_or(x, |gate| x.min(gate.x - gate.in_time));
        if roams && !wyrm && (twice || last || due || self.rng.chance(RAID_CHANCE[stage])) {
            let place = self.rng.range(first);
            let scout = stage == 1 && self.rng.chance(SCOUT_CHANCE);
            // At sea the shallows between two deeps are the place for it.
            let x = in_time(self.route.behind_deep(last && !twice).unwrap_or(at(place)));
            let danger = if twice { share(danger, one) } else { danger };
            self.war.plans.push(Plan { x, danger, wyrm: false, scout });
        }
        if twice || wyrm {
            let place = self.rng.range(LATE_RAID);
            let x = in_time(self.route.behind_deep(true).unwrap_or(at(place)));
            self.war.plans.push(Plan { x, danger: share(danger, other), wyrm, scout: false });
        }
    }

    fn await_raid(&mut self) {
        let Some(plan) = self.war.plans.first().copied() else { return };
        let gate = self.gate_for_fights(plan.wyrm);
        // Nobody follows us into the valley. Whoever would not get here before never says that they come.
        if gate.is_some_and(|gate| gate.x - self.beast.x < gate.last_call) {
            self.war.plans.clear();
            return;
        }
        let now_or_never = gate.is_some_and(|gate| gate.x - self.beast.x < gate.in_time) && self.has_hands_free();
        if self.beast.x < plan.x || self.tales.legacy.truce > 0 || !(self.at_peace() || now_or_never) {
            return;
        }
        if !plan.wyrm && (self.only_the_dry_walk() || !self.room_to_visit() || !self.room_to_wade()) {
            return;
        }
        self.war.plans.remove(0);
        if plan.wyrm {
            self.announce(vec![FoeCount { kind: FoeKind::Wyrm, count: 1 }], true);
        } else if plan.scout {
            let ahead = self.rng.chance(self.route.leg.biome.spec().raiders.ahead);
            self.announce(vec![FoeCount { kind: FoeKind::Reaver, count: 1 }], ahead);
            if let Some(coming) = &mut self.war.coming {
                coming.scout = true;
            }
        } else if !self.dry_hold_the_gate() {
            let (foes, ahead) = self.muster(plan.danger);
            self.announce(foes, ahead);
        }
    }

    pub(crate) fn announce(&mut self, foes: Vec<FoeCount>, ahead: bool) {
        self.war.packs = 0;
        if foes.iter().any(|party| party.kind == FoeKind::Host) {
            self.friend_among_them();
        }
        let stilts = foes.iter().any(|party| party.kind.spec().stilts);
        let ticks = self.rng.range(if stilts { HERONS_COME } else { RAID_WARNING }).cast_unsigned();
        let ahead = if stilts { self.wet_side(ahead, ticks) } else { ahead };
        let dark = !self.sees_foes() && !foes.iter().any(|party| unmistakable(party.kind));
        let told = if dark { Vec::new() } else { foes.clone() };
        self.events.push(Event::RaidComing { foes: told, ahead, ticks, known: !dark });
        let at = foes.iter().find(dwells).map(|_| self.beast.x + DWELLS_AHEAD);
        self.war.coming = Some(Coming { foes, ahead, left: ticks, at, dark, ..Coming::default() });
    }

    /// Somebody can tell from far away who comes along the road.
    fn sees_foes(&self) -> bool {
        !self.is_dark() || self.town.scout_at_work()
    }

    /// The first of them are so close that their torches show who carries them.
    fn torches_tell(&self) -> bool {
        let away = |foe: &Foe| (foe.world(self.beast.x) - self.beast.x).abs();
        self.war.foes.iter().any(|foe| fights(foe) && away(foe) <= TORCHES_TELL)
    }

    /// A small town is not worth many axes. For a red beast they come whatever
    /// the town is worth, and in greater number: they fear it.
    pub(crate) fn drawn(&self, danger: i32) -> i32 {
        let stage = usize::from(self.stage());
        let prey = way(self.people.len() as i32, PREY.0, PREY.1).max(RED_PREY[stage]);
        share(share(danger, RED_DRAWS[stage]), SMALL_PREY + share(1_000 - SMALL_PREY, prey))
    }

    /// Spends the danger: first on who leads the attack, the rest on company.
    pub(crate) fn muster(&mut self, danger: i32) -> (Vec<FoeCount>, bool) {
        let mercy = std::mem::take(&mut self.war.mercy);
        let raiders = &self.route.leg.biome.spec().raiders;
        let (fighter, shooter, shots) = raiders.band;
        let price = |kind: FoeKind| kind.spec().price;
        let mut left = share(self.drawn(danger), 1_000 - mercy).max(price(fighter));
        let stage = self.route.index % LEGS;
        let last = stage == LEGS - 1;
        let open = |(kind, _, from): &&(FoeKind, i32, u32)| {
            let big = kind.spec().role == Role::Leader;
            stage >= *from && (big || !last) && price(*kind) <= left && self.war.last_lead != Some(*kind)
        };
        // Whoever lives by the road belongs to the land where it will stand.
        let there = self.route.leg_at(self.beast.x + DWELLS_AHEAD).map(|(leg, _)| leg.biome.spec());
        let dwellers = there.iter().flat_map(|land| land.raiders.leaders).filter(|(kind, ..)| kind.spec().dwells);
        let others = raiders.leaders.iter().filter(|(kind, ..)| !kind.spec().dwells);
        let choice: Vec<&(FoeKind, i32, u32)> = others.chain(dwellers).filter(open).collect();
        let total: i32 = choice.iter().map(|(_, weight, _)| weight).sum();
        let mut roll = self.rng.range((0, total.max(1) - 1));
        let lead = choice
            .into_iter()
            .find(|(_, weight, _)| {
                roll -= weight;
                roll < 0
            })
            .map_or(fighter, |(kind, ..)| *kind);
        let lead = raiders.gate.filter(|_| last).unwrap_or(lead);
        self.war.last_lead = Some(lead);

        let mut counts = [0; FoeKind::ALL.len()];
        let mut add = |kind: FoeKind, count: i32, left: &mut i32| {
            counts[kind.index()] += count.cast_unsigned();
            *left -= count * price(kind);
        };
        add(lead, if lead.spec().role == Role::Flock { (4 + left / 4).min(FLOCK_MOST) } else { 1 }, &mut left);
        let mut band = 0;
        while left >= price(fighter).min(price(shooter)) && band < BAND_MOST {
            band += 1;
            let shoots = stage >= SHOOTERS_FROM && self.rng.chance(shots) || left < price(fighter);
            if shoots && stage < SHOOTERS_FROM {
                break;
            }
            add(if shoots { shooter } else { fighter }, 1, &mut left);
        }
        // More than so many would only be in each other's way. What is left buys big ones.
        for kind in raiders.reserve {
            let there = lead == *kind && kind.spec().single;
            if band == BAND_MOST && !there && left >= price(*kind) {
                add(*kind, 1, &mut left);
            }
        }
        // Nobody comes alone to a town that is worth the way.
        let band = BAND[stage as usize] - i32::from(mercy > 0);
        let there: u32 = FoeKind::ALL.iter().filter(|kind| brave(**kind)).map(|kind| counts[kind.index()]).sum();
        let missing = band - there.cast_signed();
        counts[fighter.index()] += missing.max(0).cast_unsigned();
        let parties = FoeKind::ALL.iter().map(|kind| FoeCount { kind: *kind, count: counts[kind.index()] });
        let foes: Vec<FoeCount> = parties.filter(|party| party.count > 0).collect();
        let waits = foes.iter().any(|party| !party.kind.catches_up());
        (foes, waits || self.rng.chance(raiders.ahead))
    }

    // ----------------------------------------------------------- begin

    /// Counts down to the moment they are at the beast. They set out in time and
    /// can be seen on the road before; from then on what counts is how fast they
    /// really come.
    fn approach(&mut self) {
        let Some(mut coming) = self.war.coming.take() else { return };
        if coming.sighted {
            let world = self.beast.x;
            let there = |foe: &Foe| {
                let now = Self::arrives_in(foe.kind, coming.ahead, (foe.world(world) - world).abs());
                now.max(self.arrives_after_fire(foe))
            };
            coming.left = self.war.foes.iter().filter(|foe| fights(foe)).map(there).min().unwrap_or(0);
        } else if self.war.raid.is_none() {
            let arrives = |party: &FoeCount| {
                let stands = coming.at.filter(|_| dwells(&party)).map(|at| at - self.beast.x);
                let distance = stands.unwrap_or(if coming.ahead { FOE_FROM } else { FOE_BEHIND });
                Self::arrives_in(party.kind, coming.ahead, distance)
            };
            let first = coming.foes.iter().map(arrives).min().unwrap_or(0);
            // Whoever hurries is sooner with somebody who stands there.
            let there = coming.foes.iter().find(dwells).map_or(u32::MAX, arrives);
            coming.left = coming.left.saturating_sub(1).min(there);
            coming.sighted = coming.left <= first;
            if coming.sighted {
                let (first, second) = self.in_waves(&coming.foes);
                self.send_out(&first, coming.ahead);
                let dweller = self.war.foes.iter_mut().rfind(|foe| foe.kind.spec().dwells);
                if let Some((dweller, at)) = dweller.zip(coming.at) {
                    dweller.x = at;
                }
                if !second.is_empty() {
                    let left = self.rng.range(WAVE_GAP).cast_unsigned();
                    self.war.wave = Some(Coming { foes: second, ahead: coming.ahead, left, ..Coming::default() });
                }
                self.war.scout = self.war.foes.last().filter(|_| coming.scout).map(|foe| foe.id);
            }
        }
        coming.dark &= !self.sees_foes() && !(coming.sighted && self.torches_tell());
        if coming.sighted && coming.left == 0 {
            self.events.push(Event::RaidBegins { foes: coming.foes, ahead: coming.ahead });
        } else {
            self.war.coming = Some(coming);
        }
    }

    /// Ticks until somebody so far away is at the tail or the head, or at the
    /// place they fight from, if the beast walks at its steady pace. That makes it
    /// a measure of their distance: whoever hurries sees it stand still or grow
    /// slowly, but it never leaps.
    fn arrives_in(kind: FoeKind, ahead: bool, away: i32) -> u32 {
        let FoeSpec { pace, begins, .. } = kind.spec();
        let place = if ahead { begins.0 } else { begins.1 };
        let steady = PACE_SPEED[Pace::Steady.index()];
        // Whoever cannot catch up takes next to forever.
        let nearer = (pace + if ahead { steady } else { -steady }).max(1);
        ((away - place).max(0) / nearer).cast_unsigned()
    }

    /// The same for somebody who has to wait for a fire on the road first, 0 for
    /// everybody else.
    fn arrives_after_fire(&self, foe: &Foe) -> u32 {
        let fire = &self.road_fire;
        if foe.place != Place::Ground || !fire.bars(foe.x) {
            return 0;
        }
        let then = self.beast.x + PACE_SPEED[Pace::Steady.index()] * fire.left.cast_signed();
        fire.left + Self::arrives_in(foe.kind, false, then - self.place_before_fire(foe.id))
    }

    /// These are here at once, without a warning.
    pub(crate) fn call_foes(&mut self, foes: &[FoeCount], ahead: bool) {
        self.events.push(Event::RaidBegins { foes: foes.to_vec(), ahead });
        self.send_out(foes, ahead);
    }

    /// Puts them on the road: the big ones, the crows and the first group at once,
    /// the others in groups after them, so that no single blow meets them all.
    fn send_out(&mut self, foes: &[FoeCount], ahead: bool) {
        let fighters = |kind: FoeKind| kind.spec().role == Role::Band && !kind.spec().shoots;
        self.war.reavers |= foes.iter().any(|party| fighters(party.kind) && party.count > 1);
        let size: u32 = foes.iter().filter(|party| brave(party.kind)).map(|party| party.count).sum();
        self.war.raid.get_or_insert_with(Raid::default).size += size;
        let every = |party: &FoeCount| std::iter::repeat_n(party.kind, party.count as usize);
        let (band, first): (Vec<FoeKind>, Vec<FoeKind>) =
            foes.iter().flat_map(every).partition(|kind| kind.spec().role == Role::Band);
        for (turn, kind) in first.into_iter().enumerate() {
            self.send_in(Late { kind, ahead, turn: turn as i32, file: turn as i32, left: 0 });
        }
        let groups = (band.len() as i32 + GROUP - 1) / GROUP;
        let groups = groups.clamp(1, GROUPS_MOST);
        let mut starts = vec![0];
        for _ in 1..groups {
            let last = starts.last().copied().unwrap_or(0);
            starts.push(last + self.rng.range(if ahead { GROUP_GAP_AHEAD } else { GROUP_GAP }).cast_unsigned());
        }
        for (turn, kind) in band.into_iter().enumerate() {
            let turn = turn as i32;
            let left = starts[(turn % groups) as usize];
            let late = Late { kind, ahead, turn, file: turn / groups, left };
            if left == 0 { self.send_in(late) } else { self.war.late.push(late) }
        }
    }

    /// Near the end of the journey a big attack comes in two waves: with the
    /// first one their leader, the crows and half of the band.
    fn in_waves(&self, foes: &[FoeCount]) -> (Vec<FoeCount>, Vec<FoeCount>) {
        let all: u32 = foes.iter().filter(|party| brave(party.kind)).map(|party| party.count).sum();
        if self.route.index % LEGS < WAVES_FROM || all < WAVES_OF {
            return (foes.to_vec(), Vec::new());
        }
        // Somebody who stands there is there from the beginning.
        let mut leader = foes.iter().find(dwells).is_some();
        let mut split = |party: &FoeCount| match party.kind.spec().role {
            _ if dwells(&party) => party.count,
            Role::Flock => party.count,
            Role::Leader => u32::from(!std::mem::replace(&mut leader, true)),
            Role::Band | Role::Alone => party.count.div_ceil(2),
        };
        let first: Vec<u32> = foes.iter().map(&mut split).collect();
        let party = |(party, count): (&FoeCount, u32)| (count > 0).then_some(FoeCount { kind: party.kind, count });
        let second = foes.iter().zip(&first).map(|(party, count)| party.count - count);
        (
            foes.iter().zip(first.iter().copied()).filter_map(party).collect(),
            foes.iter().zip(second).filter_map(party).collect(),
        )
    }

    /// The second wave comes after its time, or as soon as the first one is
    /// beaten. It brings fresh courage to everybody.
    fn send_wave(&mut self) {
        let Some(mut wave) = self.war.wave.take() else { return };
        let Some(raid) = self.war.raid else { return };
        let (fighters, _) = self.fighters();
        if fighters * 1_000 <= raid.size * LOSE_HEART {
            wave.left = wave.left.min(WAVE_HURRIES);
        }
        wave.left = wave.left.saturating_sub(1);
        if wave.left > 0 {
            self.war.wave = Some(wave);
            return;
        }
        if wave.foes.iter().any(|party| party.kind.spec().stilts) {
            wave.ahead = self.wet_side(wave.ahead, 0);
        }
        let led = raid.leader.is_some_and(|id| self.war.foe(id).is_some());
        let leader = raid.leader.filter(|_| led);
        self.war.raid = Some(Raid { age: 0, size: fighters, leader, ..raid });
        self.events.push(Event::MoreComing { foes: wave.foes.clone(), ahead: wave.ahead });
        self.send_out(&wave.foes, wave.ahead);
    }

    /// The next group comes into sight.
    fn send_late(&mut self) {
        for index in 0..self.war.late.len() {
            self.war.late[index].left -= 1;
            if self.war.late[index].left == 0 {
                self.send_in(self.war.late[index]);
            }
        }
        self.war.late.retain(|late| late.left > 0);
    }

    /// One more for the attack that is going on.
    pub(crate) fn join_raid(&mut self, kind: FoeKind) {
        let Some(raid) = &mut self.war.raid else { return };
        raid.size += 1;
        let turn = raid.size.cast_signed();
        let ahead = self.war.foes.first().is_some_and(|foe| foe.dir < 0);
        self.send_in(Late { kind, ahead, turn, file: turn % GROUP, left: 0 });
    }

    fn send_in(&mut self, Late { kind, ahead, turn, file, .. }: Late) {
        let side = if ahead { 1 } else { -1 };
        // From behind they have to catch up with the beast, so they begin closer.
        let distance = if ahead { FOE_FROM } else { FOE_BEHIND };
        // On stilts everybody needs more room.
        let gap = if kind.spec().stilts { HERON_GAP } else { FOE_GAP };
        let from = self.beast.x + side * (distance + file * gap + self.rng.range((0, 9)) * 1_000);
        let from = if kind.spec().stilts { self.in_the_water(from) } else { from };
        // Nobody steps onto the road out of the flames.
        let from = if self.road_fire.left > 0 && !ahead { from.min(self.road_fire.edge()) } else { from };
        let post = match kind {
            FoeKind::Reaver => self.weak_spot(),
            FoeKind::Archer => side * (if ahead { ARCHER_AHEAD } else { ARCHER_BEHIND } + (turn % 4) * ARCHER_GAP),
            FoeKind::Butcher => FORE_FEET - (turn % 3) * 22_000,
            FoeKind::Cart => {
                if ahead {
                    CART_AHEAD
                } else {
                    -CART_BEHIND
                }
            }
            FoeKind::Wyrm => WYRM_POST,
            FoeKind::Crow => self.rng.range((-90, 90)) * 1_000,
            // One beside the other, up the foreleg.
            FoeKind::Host => CLIMBS.1 * 1_000 - (turn % 5) * HOST_APART,
            FoeKind::Heron | FoeKind::OldHeron => self.heron_post(turn),
            // Where they come up depends on their door or their mound, see `lands/`.
            FoeKind::Hushed | FoeKind::Dry | FoeKind::Hound | FoeKind::Troll | FoeKind::Ringer => 0,
        };
        let id = self.war.next_id();
        let mut foe = Foe::new(id, kind, self.rng.below(2) as u8, from, post);
        foe.dir = -side;
        // On stilts they come one after the other.
        foe.wait = if kind.spec().stilts { turn * HERON_APART } else { 10 + file * 7 };
        match kind.spec().moves {
            FoeAct::Fly => (foe.place, foe.h) = (Place::Air, CROW_HEIGHT + 40_000),
            // Under the earth nobody sees it come.
            FoeAct::Below => foe.x = self.beast.x + post,
            _ => {}
        }
        self.war.foes.push(foe);
        let leads = kind.spec().role == Role::Leader;
        if let Some(raid) = self.war.raid.as_mut().filter(|raid| leads && raid.leader.is_none()) {
            raid.leader = Some(id);
        }
    }

    /// Where a climber comes up: close to the stores, far from spears. Nobody
    /// sees from below where pitch is boiling.
    pub(crate) fn weak_spot(&mut self) -> i32 {
        let mut best = (i32::MIN, 0);
        for _ in 0..5 {
            let x = self.rng.range(CLIMBS) * 1_000;
            let worth = self.rng.range((0, 60)) + self.tempting(x);
            best = best.max((worth, x));
        }
        best.1
    }

    /// How much a spot on the back draws climbers.
    fn tempting(&self, x: i32) -> i32 {
        let near = |building: &&Building| building.done() && (building.center() - x).abs() < TEMPTS;
        let worth = |building: &Building| match building.kind {
            BuildingKind::Hearth => TEMPTING_HEARTH,
            BuildingKind::Store => TEMPTING_STORE,
            BuildingKind::Guardhouse => TEMPTING_GUARDS,
            _ => 0,
        };
        self.town.buildings.iter().filter(near).map(worth).sum()
    }

    /// Where on the back they like to come up, units from the beast's centre.
    pub(crate) fn weak_spots(&self) -> Vec<(i32, i32)> {
        let step = COLUMN / 1_000;
        let mut spots: Vec<(i32, i32)> = Vec::new();
        for col in 0..i32::from(COLUMNS) {
            let left = BACK_LEFT / 1_000 + col * step;
            if self.tempting((left + step / 2) * 1_000) <= 0 {
                continue;
            }
            match spots.last_mut().filter(|(_, right)| *right == left) {
                Some(spot) => spot.1 = left + step,
                None => spots.push((left, left + step)),
            }
        }
        spots
    }

    // ------------------------------------------------------------- end

    /// Who still fights and has courage to lose, and the crows beside them.
    /// Those who have not shown up yet are among them.
    fn fighters(&self) -> (u32, u32) {
        let here = self.war.foes.iter().filter(|foe| fights(foe)).map(|foe| foe.kind);
        let all: Vec<FoeKind> = here.chain(self.war.late.iter().map(|late| late.kind)).collect();
        let brave = all.iter().filter(|kind| brave(**kind)).count();
        (brave as u32, (all.len() - brave) as u32)
    }

    /// The big one who leads them is there and has not shown yet what he can do.
    pub(crate) fn led(&self) -> bool {
        let leader = self.war.raid.and_then(|raid| raid.leader).and_then(|id| self.war.foe(id));
        leader.is_some_and(|foe| fights(foe) && foe.deeds < LEADER_BLOWS)
    }

    fn courage(&self, raid: &Raid) -> Courage {
        let fighters = || self.war.foes.iter().filter(|foe| fights(foe));
        // Nobody loses heart before they have seen us, while others are still on
        // their way, or as long as their leader has not shown what he can do.
        let unseen = !self.war.late.is_empty() || self.war.wave.is_some() || fighters().any(|foe| !foe.close);
        let leader = raid.leader.and_then(|id| fighters().find(|foe| foe.id == id));
        let heart = if raid.leader.is_some() && leader.is_none() { LEADERLESS } else { LOSE_HEART };
        // Where there is not one post for spears or bows there is little to run
        // from. The first attacks of a journey are only a warning.
        let armed = |building: &Building| matches!(spec_of(building.kind).job, Some(Job::Guard | Job::Bowman));
        let defied = self.town.buildings.iter().any(|building| building.done() && armed(building));
        let bold = |heart: u32| {
            if defied || self.route.index < UNDEFIED_FROM { heart } else { heart * UNDEFIED / 1_000 }
        };
        let dread = RED_DREAD * u32::from(self.stage().saturating_sub(1));
        Courage { heart: bold(heart + dread), usual: bold(heart), steady: unseen || self.led() }
    }

    /// A roar does not beat anybody, but it is enough for those who waver.
    pub(crate) fn roar_breaks_them(&mut self) {
        let Some(raid) = self.war.raid.filter(|raid| !raid.broken && raid.size >= 2) else { return };
        let Courage { heart, usual, steady } = self.courage(&raid);
        let left = self.fighters().0 * 1_000;
        if !steady && left <= raid.size * (heart + ROAR_BREAKS) {
            self.break_raid(left > raid.size * (usual + ROAR_BREAKS));
        }
    }

    fn watch_raid(&mut self) {
        let Some(mut raid) = self.war.raid else { return };
        let (fighters, crows) = self.fighters();
        let left = fighters + crows;
        let Courage { heart, usual, steady } = self.courage(&raid);
        let beaten = raid.size >= 2 && fighters * 1_000 <= raid.size * heart && !steady;
        let patience = if steady { RAID_PATIENCE * 2 } else { RAID_PATIENCE };
        // Those who hear us or thirst never have enough of it.
        let bored = raid.age > patience && !self.lands.ruins.awake && !self.dry_are_up();
        if left > 0 && !raid.broken && !self.war.blocked() && (beaten || bored) {
            self.break_raid(!bored && fighters * 1_000 > raid.size * usual);
            return;
        }
        // Climbers on their way down still count: they carry our goods. So do
        // those hit by the last arrows, who are not among the slain yet.
        let climbs = |foe: &Foe| foe.hp > 0 && foe.place != Place::Ground && foe.aim != Aim::Feast;
        let more = self.war.wave.is_some() || self.city_rises();
        if left > 0 || more || self.war.foes.iter().any(|foe| foe.hp <= 0 || climbs(foe)) {
            return;
        }
        // Whoever runs with a sack on the shoulder has got away with it.
        let sacks = self.war.foes.iter().filter(|foe| foe.hp > 0).filter_map(|foe| foe.carry);
        raid.stolen += sacks.map(|(_, amount)| amount).sum::<i32>();
        self.war.raid = None;
        self.war.coming = self.war.coming.take().filter(|coming| !coming.sighted);
        self.war.arms = false;
        self.record.raids += 1;
        self.events.push(Event::RaidEnds { slain: raid.slain, killed: raid.killed, stolen: raid.stolen });
        // Over somebody in a nightgown nobody is proud.
        if raid.killed == 0 && raid.slain > 0 && self.lands.ruins.mourned == 0 {
            self.celebrate(PRIDE, 40);
        }
    }

    /// Something frightens them so much that the attack is over. `dread`: it is
    /// what has become of the beast.
    pub(crate) fn break_raid(&mut self, dread: bool) {
        if let Some(raid) = &mut self.war.raid {
            raid.broken = true;
        }
        self.rout(dread);
    }

    /// All of them give up but those who live there.
    pub(crate) fn rout(&mut self, dread: bool) {
        // Whoever has not even shown up yet turns round as well.
        let mut count = std::mem::take(&mut self.war.late).len() as u32;
        count += self.war.wave.take().map_or(0, |wave| wave.foes.iter().map(|party| party.count).sum());
        let gives_up = |foe: &&mut Foe| fights(foe) && !foe.kind.spec().dwells && !matches!(foe.aim, Aim::Fall { .. });
        for foe in self.war.foes.iter_mut().filter(gives_up) {
            foe.aim = if foe.aboard() || foe.place == Place::Rope { Aim::Retreat } else { Aim::Flee };
            count += 1;
        }
        if count > 0 {
            self.events.push(Event::FoesFlee { count, dread });
        }
    }

    /// We have gone where the clan does not follow. True if somebody had to turn back.
    pub(crate) fn lose_clan(&mut self) -> bool {
        let clan = |kind: FoeKind| kind.spec().role != Role::Alone;
        let announced = self.war.coming.take_if(|coming| coming.foes.iter().any(|party| clan(party.kind)));
        let fights = self.war.raid.is_some_and(|raid| !raid.broken);
        if fights {
            self.break_raid(false);
        }
        fights || announced.is_some()
    }

    /// Nobody attacks beyond the gate of the valley, and a new journey has its own dangers.
    pub(crate) fn end_war(&mut self, kind: OutcomeKind) {
        if kind.arrived() {
            self.rout(false);
            self.end_watch();
            self.war.plans.clear();
            (self.war.coming, self.war.arms) = (None, false);
            for building in &mut self.town.buildings {
                building.fire = 0;
            }
        }
    }

    pub(crate) fn wyrm_waits(&mut self) {
        let first = self.route.legs - LEGS;
        self.war.wyrm_leg = first + self.rng.range(WYRM_LEGS).cast_unsigned();
    }
}
