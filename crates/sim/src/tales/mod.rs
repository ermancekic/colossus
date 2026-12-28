//! Encounters by the wayside: when they come, how a decision is made and what
//! it brings at once.
//!
//! `errand.rs` sends hands down for it, `legacy.rs` holds what stays for later,
//! `calf.rs` the one that walks along, `view.rs` what the interface sees. The
//! answers and their numbers are a table in `tuning/tales.rs`.

mod calf;
mod dunes;
mod errand;
mod legacy;
mod sea;
#[cfg(test)]
mod tests;
mod view;
#[cfg(test)]
mod weigh;
mod wood;

use crate::Sim;
use crate::api::{
    Downfall, Encounter, Ending, Event, FoeCount, FoeKind, Gift, GiftHud, Good, Goods, Loss, Luck, Pace, Place, Reject,
    WaysideState,
};
use crate::beast::share;
use crate::people::Resident;
use crate::route::Leg;
use crate::tuning::*;
pub use dunes::Grave;
pub use legacy::Legacy;
use serde::{Deserialize, Serialize};

/// The thing by the wayside that is ahead, asks, or has just been passed.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Wayside {
    pub kind: Encounter,
    /// World position.
    pub x: i32,
    pub state: WaysideState,
    /// Ticks in this state.
    pub age: u32,
    /// Has been announced.
    seen: bool,
    pub choice: Option<u8>,
    /// What has been paid for it.
    #[serde(default)]
    pub paid: Goods,
    /// Ticks the beast still has to stand for the answer.
    pub left: u32,
    pub ending: Option<Ending>,
    /// Whose name it is about, by id: one of our dead, or somebody who is still alive.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub about: Option<u32>,
    /// Who goes there for it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    goes: Option<u32>,
}

impl Wayside {
    fn set(&mut self, state: WaysideState) {
        (self.state, self.age) = (state, 0);
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Tales {
    /// World position from which on the next encounter may stand.
    next: i32,
    /// What this journey has had, and what the player knows from earlier ones.
    met: Vec<Encounter>,
    known: Vec<Encounter>,
    pub wayside: Option<Wayside>,
    pub legacy: Legacy,
}

impl Choice {
    /// Whoever comes with axes does not wait until the work is done.
    fn fights_at_once(&self) -> bool {
        let fights = match self.threat {
            Threat::Nobody | Threat::Hounds(_) => false,
            Threat::Band(kind, _) => kind.spec().role != Role::Flock,
            Threat::Clan(..) => true,
        };
        self.bad.is_none() && fights
    }
}

impl Tales {
    pub fn new(next: i32, known: &[Encounter]) -> Self {
        Tales { next, met: Vec::new(), known: known.to_vec(), wayside: None, legacy: Legacy::default() }
    }

    /// A new journey may tell every tale again, but not before those that have
    /// not been told yet.
    pub fn travel_on(&mut self) {
        self.met.retain(|kind| !self.known.contains(kind));
        self.known.append(&mut self.met);
    }

    /// Nothing close by waits for a decision, and the last one has had a moment
    /// to sink in.
    pub fn lets_fight(&self, beast_x: i32) -> bool {
        self.wayside.is_none_or(|wayside| match wayside.state {
            WaysideState::Over => wayside.age >= echoes(wayside.x),
            _ => wayside.x - beast_x >= TALE_QUIET,
        })
    }

    /// Something waits for our answer or is being done about it.
    pub fn asks(&self) -> bool {
        self.wayside.is_some_and(|wayside| matches!(wayside.state, WaysideState::Open | WaysideState::Busy))
    }

    /// We wait beside the ship, which throws a shadow of its own.
    pub fn waits_by_ship(&self) -> bool {
        let waits = |wayside: Wayside| wayside.state == WaysideState::Busy && wayside.choice == Some(1);
        self.wayside.is_some_and(|wayside| wayside.kind == Encounter::TheShip && waits(wayside))
    }

    /// Where the beast stands still because an answer takes time.
    pub fn holds(&self, beast_x: i32) -> bool {
        self.wayside
            .is_some_and(|wayside| wayside.state == WaysideState::Busy && wayside.x - beast_x <= halt(wayside.kind))
    }
}

/// Ticks for an answer to sink in, different from place to place.
fn echoes(x: i32) -> u32 {
    TALE_ECHOES + (x / 1_000).unsigned_abs() % TALE_ECHOES_MORE
}

/// How far before it the beast stops.
fn halt(kind: Encounter) -> i32 {
    match kind {
        Encounter::LaidTable => TALE_HALT_TABLE,
        _ if WIDE.contains(&kind) => TALE_HALT_WIDE,
        _ => TALE_HALT,
    }
}

fn several<const N: usize>(gifts: [Gift; N]) -> Vec<GiftHud> {
    gifts.map(|gift| GiftHud { gift, ticks: 0, count: 0 }).to_vec()
}

/// What an end brings that its numbers cannot say.
pub(crate) fn gifts(ending: Ending) -> Vec<GiftHud> {
    if ending == Ending::SledAsked {
        return several([Gift::Foresight, Gift::FewerFoes]);
    }
    match ending {
        Ending::TableSat => return several([Gift::Feast, Gift::Bloom]),
        Ending::BedsTreated => return several([Gift::Healed, Gift::Bloom]),
        Ending::CapsDreamt => {
            let dream = GiftHud { gift: Gift::Dream, ticks: DREAM_TICKS, count: 0 };
            return [several([Gift::BeastFed]), vec![dream]].concat();
        }
        _ => {}
    }
    let gift = match ending {
        Ending::TollPaid => (Gift::Truce, TOLL_TRUCE),
        Ending::TollLife => (Gift::Truce, LIFE_TRUCE),
        Ending::SurgeonJoined => (Gift::Healer, 0),
        Ending::SpearsTaken | Ending::SpearsRise | Ending::DesertersSlain | Ending::SmithPaid => (Gift::Blades, 0),
        Ending::SmithJoined => (Gift::Forge, FORGE_TICKS),
        Ending::StagFollowed => (Gift::ShorterWay, (STAG_SAVES / PACE_SPEED[Pace::Steady.index()]).cast_unsigned()),
        Ending::DesertersFed => (Gift::FewerFoes, 0),
        Ending::CalfFed => (Gift::Calf, 0),
        Ending::DreamShared => (Gift::Foresight, 0),
        Ending::HornBlown => (Gift::GiantsHelp, 0),
        Ending::BookFinished => (Gift::Names, 0),
        Ending::BellRung => (Gift::Quiet, 0),
        Ending::VoicesCried | Ending::BookStripped | Ending::BellCut => (Gift::Noise, 0),
        Ending::LazarSister => (Gift::Nurse, 0),
        Ending::LazarLeft => (Gift::Relief, 0),
        Ending::SellerPaid => (Gift::Cool, 0),
        Ending::CapsEaten => (Gift::BeastFed, 0),
        Ending::SunkGiven => (Gift::Tide, 0),
        Ending::ChairTaken => (Gift::Chair, 0),
        Ending::GreatRose => (Gift::Swell, 0),
        _ => return Vec::new(),
    };
    vec![GiftHud { gift: gift.0, ticks: gift.1, count: 0 }]
}

/// Whoever went there for it stays there.
fn costs_one(ending: Ending) -> bool {
    matches!(ending, Ending::WellRopeTorn | Ending::DuneStayed | Ending::RingClosed | Ending::SunkKept)
}

impl Sim {
    /// The same, without what makes no difference where nobody listens any more.
    pub(crate) fn gifts_at(&self, ending: Ending, x: i32) -> Vec<GiftHud> {
        let mut gifts: Vec<GiftHud> = gifts(ending).into_iter().map(|gift| self.count_gift(ending, gift)).collect();
        gifts.retain(|gift| !matches!(gift.gift, Gift::Quiet | Gift::Noise) || self.is_heard_at(x));
        gifts
    }
}

/// What a decision has brought, for the event.
#[derive(Default)]
struct Spoils {
    goods: Goods,
    joined: Vec<String>,
    lost: Vec<String>,
}

impl Sim {
    pub(crate) fn phase_tales(&mut self) {
        self.place_wayside();
        self.pass_by();
        self.phase_legacy();
        self.phase_calf();
        self.pull_sled();
    }

    // ------------------------------------------------------- appearing

    fn place_wayside(&mut self) {
        if self.tales.wayside.is_some() {
            return;
        }
        let at = self.tales.next.max(self.beast.x + TALE_CLOSEST);
        if at > self.beast.x + TALE_AHEAD {
            return;
        }
        // Behind the next fork the world is not known yet.
        let Some((leg, number)) = self.route.leg_at(at) else { return };
        // Two of them asking at once would be one too many.
        let Some(x) = self.route.room_for_tale(at, self.beast.x + TALE_CLOSEST) else {
            self.tales.next = at + TALE_STEP;
            return;
        };
        if self.route.journey_left(self.beast.x) < x - self.beast.x + TALE_GOAL {
            return;
        }
        // At the edge of the wood nobody has a hand or a thought to spare.
        if self.is_by_the_edge(x) {
            self.tales.next = at + TALE_STEP;
            return;
        }
        let mut kinds: Vec<(Encounter, i32)> = Encounter::ALL
            .iter()
            .filter(|kind| self.may_come(**kind, &leg, number, x))
            .map(|kind| (*kind, OMENS[kind.index()].weight))
            .collect();
        let fresh = |(kind, _): &(Encounter, i32)| !self.tales.known.contains(kind);
        if kinds.iter().any(fresh) {
            kinds.retain(fresh);
        }
        let total: i32 = kinds.iter().map(|(_, weight)| weight).sum();
        if total == 0 {
            self.tales.next = at + TALE_STEP;
            return;
        }
        let mut roll = self.rng.range((0, total - 1));
        let chosen = kinds.into_iter().find(|(_, weight)| {
            roll -= weight;
            roll < 0
        });
        if let Some((kind, _)) = chosen {
            self.raise(kind, x);
            self.tales.next = x + self.rng.range(TALE_GAP);
        }
    }

    fn may_come(&self, kind: Encounter, leg: &Leg, number: u32, x: i32) -> bool {
        let omen = &OMENS[kind.index()];
        !self.tales.met.contains(&kind)
            && number >= omen.leg
            && omen.lands.contains(&leg.biome)
            && (omen.red.0..=omen.red.1).contains(&self.stage())
            && match kind {
                // Its shortcut needs road that nobody has seen yet.
                Encounter::Stag => leg.end() - x >= STAG_ROOM,
                Encounter::Calf => self.tales.legacy.calf.is_none(),
                // It calls those who are gone already.
                Encounter::BellRope => self.is_heard_at(x),
                Encounter::LazarHouse => self.coughing().next().is_some(),
                // Only those whom we have buried ourselves.
                Encounter::SomebodyWeKnow => self.about(kind).is_some(),
                // What the sea gives back for it helps in the next deep.
                Encounter::EverythingTheyHad => self.wades_behind(x, leg.end()),
                _ => true,
            }
            && self.can_answer(kind)
    }

    /// Whether anything can be done about it but to walk on. A card without a
    /// choice is none.
    fn can_answer(&self, kind: Encounter) -> bool {
        let answers = choices(kind);
        answers[..answers.len() - 1].iter().any(|answer| self.may_choose(answer).is_ok())
    }

    /// Nobody is left to come when it rings, and we have not seen it yet: something
    /// else may stand there.
    pub(crate) fn withdraw_bell(&mut self) {
        let vain = |wayside: &mut Wayside| wayside.kind == Encounter::BellRope && !wayside.seen;
        if self.tales.wayside.take_if(vain).is_some() {
            self.tales.met.retain(|met| *met != Encounter::BellRope);
            self.tales.next = self.beast.x;
        }
    }

    pub(crate) fn raise(&mut self, kind: Encounter, x: i32) {
        // Nobody has seen it yet, and nothing shimmers behind whoever waits there.
        self.route.sites.retain(|site| !site.mirage || (site.x - x).abs() >= WIDE_TALE_TAKES);
        self.tales.met.push(kind);
        let about = self.about(kind);
        self.tales.wayside = Some(Wayside {
            kind,
            x,
            state: WaysideState::Waiting,
            age: 0,
            seen: false,
            choice: None,
            paid: [0; 4],
            left: 0,
            ending: None,
            about,
            goes: None,
        });
    }

    fn pass_by(&mut self) {
        let seen = self.seen();
        // Between two waves nobody has a hand or a thought to spare.
        let danger = self.in_danger() || self.in_deep();
        let asks = self.tales.wayside.is_some_and(|wayside| self.can_answer(wayside.kind));
        let Some(wayside) = &mut self.tales.wayside else { return };
        wayside.age += 1;
        let ahead = wayside.x - self.beast.x;
        let kind = wayside.kind;
        if !wayside.seen && wayside.x <= seen {
            wayside.seen = true;
            self.events.push(Event::EncounterAhead { kind });
        }
        match wayside.state {
            WaysideState::Waiting if ahead < -TALE_CLOSES => {
                // There was fighting all the way past it, or nothing we could have
                // done, so it does not count.
                wayside.set(WaysideState::Over);
                self.tales.met.retain(|met| *met != kind);
                self.events.push(Event::EncounterMissed { kind, fought: asks });
            }
            WaysideState::Waiting if ahead <= TALE_OPENS && !danger && asks => {
                wayside.set(WaysideState::Open);
                self.events.push(Event::EncounterOpens { kind });
            }
            WaysideState::Open if ahead < -TALE_CLOSES => {
                let last = choices(kind).len() as u8 - 1;
                self.settle(last, true);
            }
            WaysideState::Busy if self.beast.speed == 0 => {
                // Nobody stays with somebody they have not got to yet.
                let hangs = |person: &Resident| Some(person.id) == wayside.goes && person.place == Place::Rope;
                let waits = wayside.left == 1 && self.people.iter().any(hangs);
                wayside.left = wayside.left.saturating_sub(u32::from(!waits));
                if wayside.left == 0 {
                    let choice = wayside.choice.unwrap_or_default();
                    self.settle(choice, false);
                }
            }
            WaysideState::Over if ahead < -SITE_FORGOTTEN => self.tales.wayside = None,
            _ => {}
        }
    }

    // -------------------------------------------------------- deciding

    pub(crate) fn decide(&mut self, choice: u8) -> Result<(), Reject> {
        let wayside = self.tales.wayside.ok_or(Reject::NothingAsked)?;
        let answers = choices(wayside.kind);
        let answer = answers.get(usize::from(choice)).ok_or(Reject::UnknownId)?;
        match wayside.state {
            WaysideState::Open => {}
            // Whoever walks on now calls it off. What was paid is gone.
            WaysideState::Busy if usize::from(choice) + 1 == answers.len() => {
                self.settle(choice, false);
                return Ok(());
            }
            _ => return Err(Reject::NothingAsked),
        }
        self.may_choose(answer)?;
        let price = self.price(answer);
        self.stores.pay(price);
        let goes = self.friend_of(&wayside).filter(|_| answer.whom == Whom::Friend);
        if let Some(wayside) = &mut self.tales.wayside {
            (wayside.paid, wayside.goes) = (price, goes);
        }
        if answer.stand == 0 {
            self.settle(choice, false);
            return Ok(());
        }
        if answer.fights_at_once() {
            self.bring_on(answer.threat);
        }
        if let Some(wayside) = &mut self.tales.wayside {
            wayside.set(WaysideState::Busy);
            (wayside.choice, wayside.left) = (Some(choice), answer.stand);
        }
        if answer.hands > 0 || goes.is_some() {
            // Nobody who holds on can go anywhere.
            self.beast.bracing = false;
        }
        self.send_hands(answer.hands);
        if let Some(friend) = goes {
            self.send_down(friend);
        }
        self.events.push(Event::EncounterBegins { kind: wayside.kind, choice, ticks: answer.stand });
        Ok(())
    }

    /// What an answer costs. The clan has eyes in its head: its toll grows with
    /// the stores.
    pub(crate) fn price(&self, answer: &Choice) -> Goods {
        let mut price = answer.cost;
        if answer.good.0 == Ending::TollPaid {
            let food = Good::Food.index();
            price[food] = price[food].max(share(self.stores.amounts[food], TOLL_SHARE) / 5 * 5);
        }
        price
    }

    /// Whether an answer is possible now, and if not, why.
    fn may_choose(&self, answer: &Choice) -> Result<(), Reject> {
        let missing = self.stores.missing(self.price(answer));
        if missing != [0; 4] {
            return Err(Reject::NotEnough { missing });
        }
        if answer.whom != Whom::Nobody && self.weakest().is_none() {
            return Err(Reject::NobodyToOffer);
        }
        if answer.bed && self.free_beds() == 0 {
            return Err(Reject::NoBeds);
        }
        let climbs = matches!(answer.whom, Whom::Weakest | Whom::Friend);
        if (answer.hands > 0 || climbs) && self.town.ropes().next().is_none() {
            return Err(Reject::NoLift);
        }
        // Everybody may sit down at a table, also whoever is too hungry to work.
        let works = answer.hands > 0 && answer.good.0 != Ending::TableSat;
        if works && self.errand_hands().next().is_none() {
            return Err(Reject::NoHands);
        }
        match answer.good.0 {
            Ending::SurgeonCut if self.beast.health >= SURGEON_BELOW => Err(Reject::NothingToHeal),
            Ending::ShrineFed if self.beast.health < SHRINE_ABOVE => Err(Reject::TooWeak),
            Ending::StagFollowed if self.beast.stamina < STAG_ABOVE => Err(Reject::TooTired),
            Ending::StagFollowed if !self.route.can_shorten(self.beast.x, STAG_SAVES) => Err(Reject::NoShortcut),
            Ending::LazarLeft => self.may_leave_the_sick(),
            Ending::BedsTreated => self.may_be_nursed(),
            _ => Ok(()),
        }
    }

    /// The answer takes effect.
    fn settle(&mut self, choice: u8, by_itself: bool) {
        let Some(wayside) = self.tales.wayside else { return };
        let answer = &choices(wayside.kind)[usize::from(choice)];
        let lucky = answer.odds >= 1_000 || self.rng.chance(self.odds(answer));
        let (ending, deal) = answer.bad.filter(|_| !lucky).unwrap_or(answer.good);
        if let Some(wayside) = &mut self.tales.wayside {
            wayside.set(WaysideState::Over);
            (wayside.choice, wayside.left, wayside.ending) = (Some(choice), 0, Some(ending));
        }
        let lead = self.route.lead(self.beast.x).cast_signed();
        let (gifts, whom) = (self.gifts_at(ending, wayside.x), self.names_in(&wayside));
        let mut spoils = self.make_good(wayside.kind, &deal, wayside.x);
        let frost = self.route.lead(self.beast.x).cast_signed() - lead;
        for (goods, cost) in spoils.goods.iter_mut().zip(wayside.paid) {
            *goods -= cost;
        }
        self.unfold(ending, lucky, &wayside, &mut spoils);
        let fought = answer.fights_at_once() && answer.stand > 0;
        if (answer.bad.is_none() || !lucky) && !fought {
            self.bring_on(answer.threat);
        }
        self.record.tales.push(ending);
        self.record.decided += u32::from(!by_itself);
        self.events.push(Event::EncounterEnds {
            kind: wayside.kind,
            choice,
            ending,
            by_itself,
            goods: spoils.goods,
            joined: spoils.joined,
            lost: spoils.lost,
            whom,
            luck: match answer.bad {
                _ if answer.odds >= 1_000 => None,
                None => Some(Luck::Open),
                Some(_) if lucky => Some(Luck::CameOff),
                Some(_) => Some(Luck::Failed),
            },
            spirit: deal.spirit,
            mood: deal.mood,
            health: deal.health,
            stamina: deal.stamina,
            red: deal.red,
            frost,
            gifts,
        });
    }

    /// Chance of the good end, permille.
    pub(crate) fn odds(&self, answer: &Choice) -> i32 {
        match answer.good.0 {
            // They stay true to a town that is worth it.
            Ending::DesertersJoined => {
                (answer.odds + (self.spirit() - SPIRIT_BASE) * DESERTERS_SWAYED / 1_000).clamp(100, 950)
            }
            _ => answer.odds,
        }
    }

    /// What the table says about an end.
    fn make_good(&mut self, kind: Encounter, deal: &Deal, x: i32) -> Spoils {
        let capacity = self.town.capacity();
        let before = self.stores.amounts;
        self.stores.refund(deal.goods, capacity);
        let goods = std::array::from_fn(|good| self.stores.amounts[good] - before[good]);
        if goods != deal.goods {
            self.report_full_stores();
        }
        if deal.spirit > 0 {
            // Comfort first takes away from the grief there is.
            self.grief = (self.grief - deal.spirit * 1_000).max(0);
            self.celebrate(deal.spirit, 40);
        } else if deal.spirit < 0 {
            self.grieve(-deal.spirit);
        }
        if deal.mood != 0 {
            self.beast.remember(deal.mood);
        }
        if deal.health < 0 {
            self.hurt_beast(-deal.health * 1_000, Downfall::Wounds);
        } else {
            self.beast.health = (self.beast.health + deal.health * 1_000).min(FULL);
        }
        self.beast.stamina = (self.beast.stamina + deal.stamina * 1_000).clamp(0, FULL);
        if deal.red > 0 {
            self.red.since_deed = 0;
        }
        if deal.red != 0 {
            self.redden(deal.red * 1_000);
        }
        match deal.frost {
            0 => {}
            back if back > 0 => self.route.drive_frost_back(back * 1_000),
            closer => self.route.call_frost(-closer * 1_000, self.beast.x),
        }
        if deal.noise > 0 {
            self.noise(deal.noise * 1_000);
        }
        let mut spoils = Spoils { goods, ..Spoils::default() };
        if kind == Encounter::WrongDirection && deal.people.1 > 0 {
            spoils.joined = vec![self.seat_on_sled()];
        } else if deal.people.1 > 0 {
            let count = self.rng.range(deal.people);
            spoils.joined = self.newcomers(kind, x, count);
        } else if deal.people.0 < 0 {
            spoils.lost.extend(self.send_away());
        }
        spoils
    }

    /// What a table cannot say.
    fn unfold(&mut self, ending: Ending, lucky: bool, wayside: &Wayside, spoils: &mut Spoils) {
        let newest = self.next_person - 1;
        match ending {
            Ending::HangedFreed if !lucky => self.tales.legacy.spy = Some(newest),
            Ending::TollPaid => self.keep_peace(TOLL_TRUCE),
            Ending::TollLife => {
                self.keep_peace(LIFE_TRUCE);
                spoils.lost.extend(self.give_away());
            }
            Ending::PlagueTaken if !lucky => self.tales.legacy.fever = Some(FEVER_AFTER),
            Ending::WellRopeTorn => spoils.lost.extend(self.lose_rescuer()),
            Ending::SurgeonCut | Ending::ShrineFed => {
                self.open_wound();
            }
            Ending::SurgeonJoined => self.tales.legacy.surgeon = Some(newest),
            Ending::StagHunted => self.war.mercy = -STAG_OMEN,
            Ending::StagFollowed => self.shorten_leg(STAG_SAVES),
            Ending::DesertersJoined => {
                let count = spoils.joined.len() as u32;
                self.tales.legacy.deserters = (newest + 1 - count..=newest).collect();
                self.tales.legacy.traitors = !lucky;
            }
            Ending::DesertersFed => self.war.mercy = DESERTERS_TIP,
            Ending::CalfFed => self.adopt_calf(wayside.x),
            Ending::SpearsTaken | Ending::SpearsRise | Ending::DesertersSlain | Ending::SmithPaid => self.sharpen(),
            Ending::SmithJoined => self.tales.legacy.forge = Some(FORGE_TICKS),
            Ending::DreamShared => self.tales.legacy.foresight = true,
            Ending::HornBlown => self.tales.legacy.echo = true,
            Ending::VoicesCried => self.wake_two_houses(),
            Ending::VoicesHushed => self.lands.ruins.child = Some(CHILD_SLEEPS),
            Ending::BookFinished => self.record.carried += NAMES_CARRIED,
            Ending::BellRung => self.empty_city(),
            Ending::LazarLeft => spoils.lost.extend(self.leave_the_sick()),
            Ending::LazarSister => self.tales.legacy.sister = Some(newest),
            Ending::DuneFetched => self.let_go_of_grief(wayside.goes),
            Ending::DuneStayed => spoils.lost.extend(self.stay_behind(wayside.goes, wayside.about)),
            Ending::DuneHeld => self.hold_back(self.friend_of(wayside)),
            Ending::SellerPaid => {
                self.sell_name(wayside.about);
                self.cool_down();
            }
            Ending::SledAsked => {
                self.tales.legacy.foresight = true;
                self.war.mercy = SLED_TELLS;
            }
            Ending::TableSat | Ending::TableTaken | Ending::TablePassed => {
                // There was one chair too many.
                self.lands.fungal.ida = true;
                if ending == Ending::TableSat {
                    self.sit_at_table();
                }
            }
            Ending::BedsTreated => self.nurse_all(),
            Ending::RingClosed => spoils.lost.extend(self.keeps_one(Loss::Stayed)),
            Ending::SunkKept => spoils.lost.extend(self.keeps_one(Loss::Drowned)),
            Ending::SunkGiven => self.give_to_sea(),
            Ending::ChairTaken => self.tales.legacy.chair = Some(newest),
            Ending::LightFed => self.tales.legacy.light = true,
            Ending::LightTaken => self.put_out_light(),
            Ending::GreatRose => self.great_rises(),
            Ending::CapsEaten | Ending::CapsDreamt => self.feed_beast_on_caps(ending == Ending::CapsDreamt),
            _ => {}
        }
    }

    /// The clan leaves us alone. Word gets around, and people come down to the road.
    fn keep_peace(&mut self, ticks: u32) {
        self.tales.legacy.truce = ticks;
        self.route.add_camp(self.beast.x + PEACE_CAMP);
        self.pitch_camps();
    }

    /// Who that would be on this leg.
    fn attackers(&self, threat: Threat) -> Vec<FoeCount> {
        let usual = self.drawn(DANGER[(self.route.index % LEGS) as usize].max(DANGER[1]));
        let price = |kind: FoeKind| kind.spec().price;
        let number = |danger: i32, kind: FoeKind| (danger / price(kind)).cast_unsigned();
        let foes = match threat {
            Threat::Nobody => vec![],
            Threat::Hounds(count) => vec![(FoeKind::Hound, count)],
            Threat::Band(kind, part) => {
                let most = match kind.spec() {
                    FoeSpec { single: true, .. } => 1,
                    FoeSpec { role: Role::Flock, .. } => FLOCK_MOST,
                    _ => BAND_MOST,
                };
                vec![(kind, number(share(usual, part), kind).clamp(1, most.cast_unsigned()))]
            }
            Threat::Clan(part, shoots) => {
                let danger = share(usual, part);
                let archers = number(share(danger, shoots), FoeKind::Archer);
                let rest = danger - archers.cast_signed() * price(FoeKind::Archer);
                vec![(FoeKind::Reaver, number(rest, FoeKind::Reaver).max(2)), (FoeKind::Archer, archers)]
            }
        };
        let some = foes.into_iter().filter(|(_, count)| *count > 0);
        some.map(|(kind, count)| FoeCount { kind, count }).collect()
    }

    /// They come at once, and from ahead.
    fn bring_on(&mut self, threat: Threat) {
        match threat {
            Threat::Nobody => {}
            Threat::Hounds(count) => self.call_pack(count),
            Threat::Band(FoeKind::Dry, _) => {
                let x = self.tales.wayside.map_or(self.beast.x, |wayside| wayside.x);
                self.rise_beside(x, self.attackers(threat).iter().map(|foes| foes.count).sum());
            }
            _ => self.call_foes(&self.attackers(threat), true),
        }
    }

    /// The path of the white stag: the rest of the leg gets shorter.
    fn shorten_leg(&mut self, way: i32) {
        let gone = self.route.shorten(way);
        self.guests.retain(|guest| !gone.contains(&guest.site));
    }
}
