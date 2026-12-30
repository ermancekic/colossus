//! The attackers and what each of them does until it is dead or gone.
//!
//! Like the people, a foe is taken out as a copy, moved and written back. Its
//! [`Aim`] is what it wants, its `act` what can be seen of it.

use crate::Sim;
use crate::api::{BuildingKind, Event, FoeAct, FoeKind, Good, Loss, Offence, Place, ShotKind};
use crate::beast::share;
use crate::movement::{Footing, Stride};
use crate::people::Resident;
use crate::tuning::*;
use crate::war::Mark;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Aim {
    /// Heads for its place by the beast and does its work from there.
    Reach,
    Climb,
    /// On the back: goes for people, for something to burn, for the stores.
    Kill,
    Burn,
    Rob,
    /// Has enough: back to the rope and down.
    Retreat,
    /// Off and away for good.
    Flee,
    /// Eats what lies there and hurts nobody.
    Feast,
    /// Walks in his sleep, see `lands/ruins.rs`.
    Dream,
    Fall {
        vx: i32,
        vy: i32,
    },
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Foe {
    pub id: u32,
    pub kind: FoeKind,
    pub look: u8,
    /// `Ground` and `Air` are world positions, everything else is seen from
    /// the beast's centre, as with the people.
    pub place: Place,
    pub x: i32,
    pub h: i32,
    pub level: u8,
    /// How far it came in the last tick, seen from the ground. Archers aim ahead.
    pub pace: i32,
    pub dir: i32,
    pub hp: i32,
    pub act: FoeAct,
    /// Ticks since it began to do what it does.
    pub age: u32,
    pub aim: Aim,
    /// Its place by the beast, seen from the centre. For a climber its rope, for
    /// somebody who walks in his sleep where he goes next, in the world.
    pub post: i32,
    /// Ticks until its next blow or shot.
    pub wait: i32,
    /// Ticks it stands frozen with fear.
    pub frozen: u32,
    /// Whom it fights.
    pub rival: Option<u32>,
    pub carry: Option<(Good, i32)>,
    /// Deeds done: visits of a crow, arrows and harpoons shot, fires laid,
    /// boulders thrown, blows at a leg, strikes of the wyrm. Whoever walks in his
    /// sleep counts the ticks in which he has heard us, one of the Dry those in the sun.
    pub deeds: u8,
    /// Has been close enough to be seen.
    #[serde(default)]
    pub close: bool,
    /// Ticks since it was cut off from us or fell behind.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub astray: u32,
    /// Whom one of the Hosts has an arm around.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub whom: Option<u32>,
}

/// Left out of a save, so that those from before the field stay as they are.
#[expect(clippy::trivially_copy_pass_by_ref, reason = "serde asks for it")]
pub(crate) fn is_zero(ticks: &u32) -> bool {
    *ticks == 0
}

impl Foe {
    pub fn new(id: u32, kind: FoeKind, look: u8, x: i32, post: i32) -> Self {
        Foe {
            id,
            kind,
            look,
            place: Place::Ground,
            x,
            h: 0,
            level: 0,
            pace: 0,
            dir: 1,
            hp: kind.spec().hp,
            act: kind.spec().moves,
            age: 0,
            aim: Aim::Reach,
            post,
            wait: 0,
            frozen: 0,
            rival: None,
            carry: None,
            deeds: 0,
            close: false,
            astray: 0,
            whom: None,
        }
    }

    /// Among the houses.
    pub fn aboard(&self) -> bool {
        matches!(self.place, Place::Back | Place::Deck | Place::Ladder)
    }

    /// Has given up or has nothing more to do with us.
    pub fn done(&self) -> bool {
        matches!(self.aim, Aim::Flee | Aim::Feast | Aim::Dream)
    }

    /// Asleep, on the way back to bed or relieved of the watch: neither the town nor
    /// the beast lays a hand on them.
    pub fn spared(&self) -> bool {
        match self.kind {
            FoeKind::Hushed => self.done() || self.aim == Aim::Retreat,
            FoeKind::Ringer => self.done(),
            _ => false,
        }
    }

    /// Alive, and still means harm.
    pub fn hostile(&self) -> bool {
        self.hp > 0 && !self.done()
    }

    pub fn world(&self, beast_x: i32) -> i32 {
        if matches!(self.place, Place::Ground | Place::Air) { self.x } else { self.x + beast_x }
    }

    /// Height over the ground.
    pub fn height(&self) -> i32 {
        match self.place {
            Place::Rope => self.h * (BACK_HEIGHT / 1_000),
            Place::Ladder => BACK_HEIGHT + self.h * (DECK_HEIGHT / 1_000),
            Place::Back | Place::Deck | Place::Inside => BACK_HEIGHT + i32::from(self.level) * DECK_HEIGHT,
            Place::Ground | Place::Air => self.h,
        }
    }

    pub fn set(&mut self, act: FoeAct) {
        if self.act != act {
            (self.act, self.age) = (act, 0);
        }
    }

    /// Begins an act anew, also if it is the same as before.
    pub fn begin(&mut self, act: FoeAct) {
        (self.act, self.age) = (act, 0);
    }

    pub fn face(&mut self, x: i32) {
        if x != self.x {
            self.dir = (x - self.x).signum();
        }
    }

    /// One step along the ground or through the air. True once there.
    pub fn step_to(&mut self, x: i32, speed: i32) -> bool {
        self.face(x);
        self.x += (x - self.x).clamp(-speed, speed);
        self.x == x
    }

    /// Off the back, or flung through the air.
    pub fn throw(&mut self, beast_x: i32, vx: i32, vy: i32) {
        (self.x, self.h) = (self.world(beast_x), self.height());
        (self.place, self.level) = (Place::Air, 0);
        self.aim = Aim::Fall { vx, vy };
        self.set(FoeAct::Fall);
    }
}

/// Swings between -1000 and 1000 with this period, in straight lines.
fn sway(time: u32, period: u32) -> i32 {
    let half = (period / 2).cast_signed();
    let phase = (time % period).cast_signed();
    2_000 * (phase - half).abs() / half - 1_000
}

impl Sim {
    pub(crate) fn phase_foes(&mut self) {
        let mut lost = 0;
        for index in 0..self.war.foes.len() {
            let mut foe = self.war.foes[index];
            if foe.hp <= 0 {
                continue;
            }
            foe.age += 1;
            foe.wait = (foe.wait - 1).max(0);
            let before = foe;
            self.comes_close(&mut foe);
            if let Aim::Fall { vx, vy } = foe.aim {
                self.tumble(&mut foe, vx, vy);
            } else if self.withers(&mut foe) {
                // Nothing of it moves any more.
            } else if foe.frozen > 0 {
                foe.frozen -= 1;
                let stands = if foe.kind.spec().fear == Fear::Covers { FoeAct::Cover } else { FoeAct::Frozen };
                foe.set(if foe.frozen > 0 { stands } else { FoeAct::Run });
            } else if foe.aim == Aim::Flee {
                self.flee(&mut foe);
            } else if self.held_by_fire(&foe) {
                foe.set(FoeAct::Idle);
                foe.face(self.beast.x);
            } else {
                match foe.kind {
                    FoeKind::Reaver => self.reaver(&mut foe),
                    FoeKind::Archer => self.archer(&mut foe),
                    FoeKind::Butcher => self.butcher(&mut foe),
                    FoeKind::Cart => self.cart(&mut foe),
                    FoeKind::Crow => self.crow(&mut foe),
                    FoeKind::Troll => self.troll(&mut foe),
                    FoeKind::Wyrm => self.wyrm(&mut foe),
                    FoeKind::Hushed => self.hushed(&mut foe),
                    FoeKind::Ringer => self.ringer(&mut foe),
                    FoeKind::Dry => self.dry(&mut foe),
                    FoeKind::Host => self.host(&mut foe),
                    FoeKind::Heron | FoeKind::OldHeron => self.heron(&mut foe),
                    // Hounds live in `hounds.rs`.
                    FoeKind::Hound => {}
                }
            }
            let carried = if foe.world(0) == foe.world(1) { 0 } else { self.beast.speed };
            foe.pace = if foe.place == before.place { foe.x - before.x + carried } else { carried };
            if self.gives_us_up(&mut foe) {
                self.turn_back(&mut foe);
                lost += 1;
            }
            self.war.foes[index] = foe;
        }
        if lost > 0 {
            self.events.push(Event::FoesFlee { count: lost, dread: false });
        }
        self.count_the_slain();
        self.let_go();
    }

    /// Has it been cut off by a fire or too far behind for so long that it is not
    /// worth it any more? Whoever has once lost us has to catch up in that time.
    /// Behind a leader who has not fought yet all of them hold out.
    fn gives_us_up(&self, foe: &mut Foe) -> bool {
        if foe.frozen > 0 {
            return false;
        }
        let from = if foe.kind == FoeKind::Dry { DRY_LOSES } else { ASTRAY_FROM };
        let trails = |foe: &Foe| {
            let far = foe.x < self.beast.x - from && (foe.astray > 0 || foe.pace <= self.beast.speed);
            far && self.on_foot(foe.x, FOE_NOTICES).is_none()
        };
        let lost = foe.place == Place::Ground && foe.hostile() && (self.held_by_fire(foe) || trails(foe));
        foe.astray = if lost { foe.astray + 1 } else { 0 };
        foe.astray >= ASTRAY_TICKS && !self.led()
    }

    /// Off home. A scout who has not come any closer has nothing to tell.
    fn turn_back(&mut self, foe: &mut Foe) {
        foe.aim = Aim::Flee;
        if self.is_scout(foe) {
            self.war.scout = None;
            self.events.push(Event::ScoutGone { told: false });
        }
    }

    /// The first sight of the beast. Before a red one a band stands and stares for
    /// a moment.
    fn comes_close(&mut self, foe: &mut Foe) {
        if foe.close || (foe.world(self.beast.x) - self.beast.x).abs() > FOE_NEAR {
            return;
        }
        foe.close = true;
        if self.stage() >= 2 && foe.kind.spec().role == Role::Band {
            foe.frozen = self.rng.range(RED_STARES).cast_unsigned();
        }
    }

    /// Whoever has got away is gone, and so is what they carry.
    fn let_go(&mut self) {
        let world = self.beast.x;
        let mut stolen = 0;
        let scout = self.war.scout;
        let mut told = false;
        let mut sleepers = 0;
        self.war.foes.retain(|foe| {
            let gone = match foe.act {
                FoeAct::Lie => foe.kind == FoeKind::Hushed && foe.age >= HUSHED_RISES,
                FoeAct::Crumble => foe.age >= DRY_CRUMBLES,
                _ => false,
            };
            let away = gone || (foe.world(world) - world).abs() > FOE_GONE || foe.h > CROW_GONE;
            told |= away && Some(foe.id) == scout;
            sleepers += i32::from(away && foe.kind == FoeKind::Hushed);
            stolen += if away { foe.carry.map_or(0, |(_, amount)| amount) } else { 0 };
            !away
        });
        if let Some(raid) = &mut self.war.raid {
            raid.stolen += stolen;
        }
        self.go_to_bed_again(sleepers);
        self.carried_off();
        if told {
            // The others will come in greater number.
            self.war.mercy -= SCOUT_TELLS;
        }
        if scout.is_some_and(|id| self.war.foe(id).is_none()) {
            self.war.scout = None;
            self.events.push(Event::ScoutGone { told });
        }
    }

    pub(crate) fn is_scout(&self, foe: &Foe) -> bool {
        self.war.scout == Some(foe.id)
    }

    fn tumble(&mut self, foe: &mut Foe, vx: i32, vy: i32) {
        foe.x += vx;
        foe.h += vy;
        foe.aim = Aim::Fall { vx, vy: (vy - 1_500).max(FALL_LIMIT) };
        if foe.h <= 0 {
            (foe.h, foe.place) = (0, Place::Ground);
            foe.hp -= FOE_FALLS;
            if foe.kind.spec().gets_up {
                foe.aim = Aim::Reach;
                foe.begin(FoeAct::Hurt);
            } else {
                // Whoever survives that has had enough.
                foe.aim = Aim::Flee;
            }
        }
    }

    fn flee(&mut self, foe: &mut Foe) {
        let moves = foe.kind.spec().moves;
        match foe.kind {
            FoeKind::Wyrm => self.wyrm_leaves(foe),
            _ if moves == FoeAct::Fly => {
                foe.set(FoeAct::Fly);
                foe.dir = -1;
                foe.x -= CROW_SPEED / 2;
                foe.h += CROW_SPEED / 2;
            }
            _ if foe.place != Place::Ground => foe.aim = Aim::Retreat,
            // Nobody has chased them.
            FoeKind::Hushed => self.lie_down_again(foe),
            FoeKind::Dry => self.shuffle_off(foe),
            // In no hurry, back between the stems.
            FoeKind::Host => {
                foe.set(FoeAct::Walk);
                foe.dir = if foe.x > self.beast.x { 1 } else { -1 };
                foe.x += foe.dir * HOST_WALK;
            }
            _ => {
                foe.set(if moves == FoeAct::Roll { moves } else { FoeAct::Flee });
                foe.dir = if foe.x > self.beast.x + MUZZLE { 1 } else { -1 };
                foe.x += foe.dir * FOE_FLEES;
            }
        }
    }

    /// To the leg of the beast where it goes up, and onto it without a hook.
    pub(crate) fn walk_up(&self, foe: &mut Foe) {
        foe.set(FoeAct::Walk);
        if foe.step_to(self.beast.x + foe.post, foe.kind.spec().pace) {
            (foe.place, foe.x, foe.h, foe.aim) = (Place::Rope, foe.post, 0, Aim::Climb);
        }
    }

    /// Up the flank with bare hands, permille per tick. `then`: what it wants up there.
    pub(crate) fn climb_bare(&self, foe: &mut Foe, pace: i32, then: Aim) {
        foe.set(FoeAct::Climb);
        foe.h = (foe.h + self.on_rope(pace)).min(1_000);
        if foe.h == 1_000 {
            (foe.place, foe.h, foe.aim) = (Place::Back, 0, then);
        }
    }

    /// One step on the back. True once there.
    pub(crate) fn prowl(&mut self, foe: &mut Foe, x: i32, level: u8) -> bool {
        let from = Footing { place: foe.place, x: foe.x, h: foe.h, level: foe.level };
        let pace = if self.is_scout(foe) { SCOUT_WALK } else { foe.kind.spec().prowls };
        let (to, stride) = self.stride(from, x, level, pace);
        foe.face(if to.x == foe.x { x } else { to.x });
        (foe.place, foe.x, foe.h, foe.level) = (to.place, to.x, to.h, to.level);
        match stride {
            Stride::There => return true,
            Stride::Climbs => foe.set(FoeAct::Climb),
            Stride::Walks => foe.set(FoeAct::Run),
            Stride::Steps => {}
            Stride::NoWay => foe.aim = Aim::Kill,
        }
        false
    }

    // ---------------------------------------------------------- reaver

    fn reaver(&mut self, foe: &mut Foe) {
        match foe.aim {
            Aim::Climb => {
                foe.set(FoeAct::Climb);
                let climbs = if self.is_scout(foe) { SCOUT_CLIMBS } else { REAVER_CLIMBS };
                foe.h = (foe.h + self.on_rope(climbs)).min(1_000);
                if foe.h == 1_000 {
                    (foe.place, foe.h) = (Place::Back, 0);
                    foe.aim = match self.rng.range((0, 99)) {
                        _ if self.is_scout(foe) => Aim::Rob,
                        0..=44 => Aim::Kill,
                        45..=69 => Aim::Rob,
                        _ => Aim::Burn,
                    };
                }
            }
            _ if foe.act == FoeAct::Cheer && foe.age < CHEER_TICKS => {}
            Aim::Kill => self.hunt_people(foe),
            Aim::Burn => self.lay_fire(foe),
            Aim::Rob => self.rob(foe),
            Aim::Retreat => self.climb_down(foe),
            _ => self.close_in(foe),
        }
    }

    /// Runs to where the hook goes up. Whoever is in the way gets the axe.
    fn close_in(&mut self, foe: &mut Foe) {
        if foe.act == FoeAct::Throw {
            // Runs along below the spot while the hook goes up.
            foe.x += self.beast.speed;
            if foe.age == HOOK_LOOSE {
                self.loose(ShotKind::Hook, foe.x, 12_000, Mark::Flank(foe.x - self.beast.x), foe.id);
            } else if foe.age >= HOOK_LOOSE + HOOK_FLIES {
                foe.x -= self.beast.x;
                (foe.place, foe.h, foe.post) = (Place::Rope, 0, foe.x);
                self.enrage(HOOK_ANGERS, Offence::Hooks);
                foe.aim = Aim::Climb;
            }
            return;
        }
        if let Some(victim) = self.on_foot(foe.x, FOE_NOTICES).filter(|_| !self.is_scout(foe)) {
            self.attack(foe, &victim);
            return;
        }
        foe.set(FoeAct::Run);
        if foe.step_to(self.beast.x + foe.post, REAVER_RUN) {
            foe.begin(FoeAct::Throw);
        }
    }

    /// The nearest of ours on the ground around a spot in the world.
    pub(crate) fn on_foot(&self, x: i32, distance: i32) -> Option<Resident> {
        let near = |person: &&Resident| {
            person.place == Place::Ground && person.gone.is_none() && (person.x - x).abs() < distance
        };
        self.people.iter().filter(near).min_by_key(|person| ((person.x - x).abs(), person.id)).copied()
    }

    fn hunt_people(&mut self, foe: &mut Foe) {
        let within = |person: &&Resident| person.stands_outside() && person.gone.is_none();
        let far = |person: &&Resident| {
            // Whoever fights back comes first.
            let rival = if foe.rival == Some(person.id) { -80_000 } else { 0 };
            (rival + (person.x - foe.x).abs() + i32::from(person.level.abs_diff(foe.level)) * 60_000, person.id)
        };
        match self.people.iter().filter(within).min_by_key(far).copied() {
            Some(victim) => self.attack(foe, &victim),
            // Everybody hides: smoke them out.
            None => foe.aim = if foe.deeds < REAVER_FIRES { Aim::Burn } else { Aim::Retreat },
        }
    }

    pub(crate) fn attack(&mut self, foe: &mut Foe, victim: &Resident) {
        let away = (foe.x - victim.x).abs();
        let close = away <= ARM && (foe.place == Place::Ground || foe.level == victim.level && foe.aboard());
        if !close || foe.place == Place::Ladder {
            if foe.place == Place::Ground {
                foe.set(FoeAct::Run);
                let runs = if foe.kind == FoeKind::Dry { DRY_WALK } else { REAVER_RUN };
                foe.step_to(victim.x + if foe.x < victim.x { -ARM * 2 / 3 } else { ARM * 2 / 3 }, runs);
            } else {
                self.prowl(foe, self.beside(victim.x, foe.x, victim.level), victim.level);
            }
            return;
        }
        foe.face(victim.x);
        foe.set(FoeAct::Fight);
        if foe.wait > 0 {
            return;
        }
        foe.wait = foe.kind.spec().blow_wait;
        if foe.aboard() {
            self.noise(NOISE_BLOW);
        }
        // Down on the road nobody has a wall at their back.
        let open = if foe.place == Place::Ground { ROAD_BLOW } else { 1_000 };
        let blow = share(self.rng.range(foe.kind.spec().blow), open);
        // On the first legs those who live in a land let go of whoever has fainted.
        let gentle = matches!(foe.kind, FoeKind::Hushed | FoeKind::Dry) && self.route.index < UNDEFIED_FROM;
        let blow = if gentle { blow.min(victim.life - HUSHED_LEAVES).max(0) } else { blow };
        if self.hurt(victim.id, blow, Loss::Slain, Some(foe.id)) {
            foe.rival = None;
            foe.begin(FoeAct::Cheer);
            // Blood on the axe is often enough for one day.
            let enough = if self.route.index < UNDEFIED_FROM { REAVER_SATED_EARLY } else { REAVER_SATED };
            if foe.aboard() && self.rng.chance(enough) {
                foe.aim = Aim::Retreat;
            }
        }
    }

    fn lay_fire(&mut self, foe: &mut Foe) {
        if foe.act == FoeAct::Torch {
            if foe.age >= TORCH_TICKS {
                foe.deeds += 1;
                foe.aim = if foe.deeds < REAVER_FIRES { Aim::Burn } else { Aim::Kill };
                foe.set(FoeAct::Run);
            }
            return;
        }
        let burns = |building: &&crate::town::Building| building.fire == 0 && building.kind != BuildingKind::Hearth;
        let near = self.town.buildings.iter().filter(burns).min_by_key(|b| ((b.center() - foe.x).abs(), b.id));
        let Some((id, x)) = near.map(|building| (building.id, building.center())) else {
            foe.aim = Aim::Kill;
            return;
        };
        if (x - foe.x).abs() > TORCH_REACH || foe.place != Place::Back {
            self.prowl(foe, x, 0);
            return;
        }
        foe.face(x);
        foe.begin(FoeAct::Torch);
        self.loose(ShotKind::Torch, foe.x + self.beast.x, BACK_HEIGHT + 12_000, Mark::Building(id), foe.id);
    }

    /// Where goods lie, next to somebody among the houses.
    pub(crate) fn stores_near(&self, foe: &Foe) -> Option<(i32, u8)> {
        let holds = self.town.buildings.iter().filter(|building| building.done() && building.storage() > 0);
        let near = holds.min_by_key(|building| ((building.center() - foe.x).abs(), building.id));
        near.map(|building| (building.center(), building.level))
    }

    fn rob(&mut self, foe: &mut Foe) {
        let stocked = self.stores.used() > 0;
        let Some((x, level)) = self.stores_near(foe).filter(|_| stocked) else {
            foe.aim = if self.is_scout(foe) { Aim::Retreat } else { Aim::Kill };
            return;
        };
        if foe.act == FoeAct::Rob {
            if foe.age >= if self.is_scout(foe) { ROB_TICKS / 2 } else { ROB_TICKS } {
                let good = *Good::ALL.iter().max_by_key(|good| self.stores.get(**good)).unwrap_or(&Good::Food);
                let amount = self.stores.take(good, ROB_LOAD);
                foe.carry = Some((good, amount));
                self.events.push(Event::Robbed { good, amount, x: foe.x });
                foe.aim = Aim::Retreat;
            }
        } else if self.prowl(foe, x, level) {
            foe.begin(FoeAct::Rob);
        }
    }

    pub(crate) fn climb_down(&mut self, foe: &mut Foe) {
        if foe.place != Place::Rope {
            if self.prowl(foe, foe.post, 0) {
                (foe.place, foe.h) = (Place::Rope, 1_000);
            }
            return;
        }
        foe.set(FoeAct::Climb);
        foe.h = (foe.h - self.on_rope(ROPE_DOWN)).max(0);
        if foe.h == 0 {
            foe.x += self.beast.x;
            (foe.place, foe.aim) = (Place::Ground, Aim::Flee);
        }
    }

    // ---------------------------------------------------------- archer

    fn archer(&mut self, foe: &mut Foe) {
        if foe.act == FoeAct::Shoot {
            if foe.age == ARCHER_LOOSE
                && let Some(mark) = foe.rival.filter(|id| self.person(*id).is_some())
            {
                self.loose(ShotKind::Arrow, foe.x, 14_000, Mark::Person(mark), foe.id);
                foe.deeds += 1;
            }
            if foe.age >= ARCHER_LOOSE + 6 {
                if foe.deeds >= ARCHER_ARROWS {
                    foe.aim = Aim::Flee;
                }
                foe.wait = self.rng.range(ARCHER_WAIT);
                foe.set(FoeAct::Run);
            }
            return;
        }
        let place = self.beast.x + foe.post;
        if foe.step_to(place, ARCHER_RUN) && self.beast.speed == 0 {
            foe.set(FoeAct::Idle);
            foe.face(self.beast.x);
        } else {
            foe.set(FoeAct::Run);
        }
        // Whoever cannot keep up cannot aim either.
        if foe.wait == 0 && (foe.x - place).abs() < ARCHER_AIMS {
            foe.rival = self.in_the_open(foe.x);
            if let Some(person) = foe.rival.and_then(|id| self.person(id)) {
                foe.face(person.world(self.beast.x));
                foe.begin(FoeAct::Shoot);
            } else {
                foe.wait = 10;
            }
        }
    }

    /// Somebody an archer on the ground could hit.
    fn in_the_open(&mut self, x: i32) -> Option<u32> {
        let world = self.beast.x;
        let targets: Vec<u32> = self
            .people
            .iter()
            .filter(|person| person.gone.is_none() && (person.stands_outside() || person.place == Place::Ground))
            .filter(|person| !self.is_behind_boards(person))
            .filter(|person| (person.world(world) - x).abs() < ARCHER_REACH)
            .map(|person| person.id)
            .collect();
        (!targets.is_empty()).then(|| targets[self.rng.below(targets.len() as u32) as usize])
    }

    // --------------------------------------------------------- butcher

    fn butcher(&mut self, foe: &mut Foe) {
        let leg = self.beast.x + foe.post;
        if foe.act == FoeAct::Hew || foe.act == FoeAct::Hurt {
            if foe.act == FoeAct::Hew {
                // Strides along beside the leg he hacks into.
                foe.x += self.beast.speed;
            }
            if foe.act == FoeAct::Hew && foe.age == HEW_HITS && (foe.x - leg).abs() < HEW_REACH {
                self.wound_beast(foe.kind, HEW_HURTS, foe.post, 20_000);
                foe.deeds = foe.deeds.saturating_add(1);
            }
            if foe.age >= HEW_TICKS {
                foe.set(FoeAct::Walk);
            }
            return;
        }
        if let Some(victim) = self.on_foot(foe.x, FOE_NOTICES / 2) {
            self.attack(foe, &victim);
            return;
        }
        foe.set(FoeAct::Walk);
        foe.step_to(leg, BUTCHER_WALK);
        if (foe.x - leg).abs() < HEW_REACH / 2 {
            foe.begin(FoeAct::Hew);
        }
    }

    // ------------------------------------------------------------ cart

    fn cart(&mut self, foe: &mut Foe) {
        let place = self.beast.x + foe.post;
        let chains = self.war.chains.iter().filter(|chain| chain.cart == foe.id).count();
        // A chained cart is dragged along.
        let speed = if chains > 0 { CART_ROLL.max(self.beast.speed) } else { CART_ROLL };
        let before = foe.x;
        foe.step_to(place, speed);
        foe.face(self.beast.x);
        if foe.act == FoeAct::Shoot {
            if foe.age == CART_LOOSE {
                let flank = foe.post.signum() * FLANK_END;
                self.loose(ShotKind::Harpoon, foe.x, 34_000, Mark::Flank(flank), foe.id);
                foe.deeds = foe.deeds.saturating_add(1);
            }
            if foe.age >= CART_LOOSE * 2 {
                foe.wait = self.rng.range(CART_WAIT);
                foe.set(FoeAct::Roll);
            }
        } else if foe.wait == 0 && chains < CART_CHAINS && (foe.x - place).abs() < CART_AIMS {
            foe.begin(FoeAct::Shoot);
        } else {
            foe.set(if foe.x == before { FoeAct::Idle } else { FoeAct::Roll });
        }
    }

    // ------------------------------------------------------------ crow

    /// Flies towards a spot seen from the beast. True once there.
    fn fly(&self, foe: &mut Foe, x: i32, h: i32, speed: i32) -> bool {
        // It is carried along with the beast it flies around.
        foe.x += self.beast.speed;
        let there = foe.step_to(self.beast.x + x, speed);
        foe.h += (h - foe.h).clamp(-speed, speed);
        there && foe.h == h
    }

    fn crow(&mut self, foe: &mut Foe) {
        if foe.aim == Aim::Feast {
            self.crow_feasts(foe);
            return;
        }
        let circles = |foe: &Foe| {
            let time = self.tick + foe.id * 37;
            (foe.post + sway(time, 170) * 70, CROW_HEIGHT + sway(time, 90) * 22)
        };
        match foe.act {
            FoeAct::Dive | FoeAct::Peck => {
                let prey = foe.rival.and_then(|id| self.person(id)).filter(|person| person.stands_outside()).copied();
                // Without prey it goes for the food by the fire.
                let (x, h) =
                    prey.map_or((self.hearth_x(), BACK_HEIGHT + 8_000), |person| (person.x, person.height() + 12_000));
                let there = self.fly(foe, x, h, CROW_SPEED);
                if foe.act == FoeAct::Dive {
                    if there {
                        foe.begin(FoeAct::Peck);
                    }
                    return;
                }
                if foe.age == PECK_TICKS / 2 {
                    match prey {
                        Some(person) => {
                            self.hurt(person.id, CROW_PECKS, Loss::Pecked, Some(foe.id));
                        }
                        None => {
                            let amount = self.stores.take(Good::Food, CROW_STEALS);
                            if amount > 0 {
                                self.events.push(Event::Robbed { good: Good::Food, amount, x });
                            }
                        }
                    }
                } else if foe.age >= PECK_TICKS {
                    foe.deeds += 1;
                    foe.wait = self.rng.range(CROW_WAIT);
                    foe.set(FoeAct::Fly);
                    if foe.deeds >= CROW_VISITS {
                        foe.aim = Aim::Flee;
                    }
                }
            }
            _ => {
                let (x, h) = circles(foe);
                foe.set(FoeAct::Fly);
                let far = (foe.x - self.beast.x - x).abs() > 60_000;
                self.fly(foe, x, h, if far { CROW_SPEED } else { CROW_SPEED / 4 });
                if foe.wait == 0 && !far {
                    foe.rival = if self.rng.chance(CROW_THIEF) { None } else { self.in_the_open(foe.x) };
                    foe.begin(FoeAct::Dive);
                }
            }
        }
    }

    fn crow_feasts(&mut self, foe: &mut Foe) {
        let meal = self.war.bodies.iter().find(|body| Some(body.id) == foe.rival && body.lies_on_back());
        let Some((x, h)) = meal.map(|body| (body.x, body.height() + 3_000)) else {
            foe.aim = Aim::Flee;
            return;
        };
        let spot = x + if foe.id.is_multiple_of(2) { -6_000 } else { 7_000 };
        let there = self.fly(foe, spot, h, CROW_SPEED / 2);
        if there {
            foe.face(self.beast.x + x);
        }
        foe.set(if there { FoeAct::Peck } else { FoeAct::Fly });
    }

    // ----------------------------------------------------------- troll

    fn troll(&mut self, foe: &mut Foe) {
        foe.face(self.beast.x);
        let away = foe.x - self.beast.x;
        match foe.act {
            FoeAct::Lift if foe.age >= TROLL_LIFTS => {
                foe.begin(FoeAct::Throw);
                foe.deeds = foe.deeds.saturating_add(1);
                if let Some(id) = self.biggest_target() {
                    self.loose(ShotKind::Boulder, foe.x, 78_000, Mark::Building(id), foe.id);
                }
            }
            FoeAct::Throw if foe.age >= TROLL_LIFTS => {
                foe.wait = self.rng.range(TROLL_WAIT);
                foe.set(FoeAct::Idle);
            }
            FoeAct::Hurt if foe.age >= TROLL_LIFTS => foe.set(FoeAct::Idle),
            FoeAct::Lift | FoeAct::Throw | FoeAct::Hurt => {}
            // Fed and content.
            _ if foe.aim == Aim::Feast => {}
            _ => {
                foe.set(FoeAct::Idle);
                if foe.wait == 0 && (TROLL_REACH.0..TROLL_REACH.1).contains(&away) {
                    foe.begin(FoeAct::Lift);
                }
                if away < TROLL_REACH.0 {
                    foe.aim = Aim::Feast;
                }
            }
        }
    }

    /// Trolls like to hit what stands high and wide.
    fn biggest_target(&mut self) -> Option<u32> {
        let weights: Vec<(u32, i32)> = self
            .town
            .buildings
            .iter()
            .filter(|building| building.kind != BuildingKind::Deck)
            .map(|b| (b.id, i32::from(spec_of(b.kind).width) * (1 + i32::from(b.level))))
            .collect();
        let total: i32 = weights.iter().map(|(_, weight)| weight).sum();
        let mut roll = self.rng.range((0, total - 1));
        weights
            .into_iter()
            .find(|(_, weight)| {
                roll -= weight;
                roll < 0
            })
            .map(|(id, _)| id)
    }

    /// Food thrown at the feet of a troll keeps it busy.
    pub(crate) fn feed_trolls(&mut self, food: i32) {
        let world = self.beast.x;
        let near = |foe: &&mut Foe| {
            foe.kind == FoeKind::Troll && foe.aim != Aim::Feast && (foe.x - world).abs() < TROLL_REACH.1 && foe.hp > 0
        };
        if food >= TROLL_MEAL
            && let Some(troll) = self.war.foes.iter_mut().find(near)
        {
            troll.aim = Aim::Feast;
            troll.begin(FoeAct::Eat);
            self.events.push(Event::TrollFed { x: troll.x - world });
        }
    }
}
