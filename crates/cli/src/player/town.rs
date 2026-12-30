//! Gathering, building and who works where.

use super::habits::{Altar, Gathering, Spots};
use super::{Player, View};
use colossus_sim::Sim;
use colossus_sim::api::{AlertCode, BuildingInfo, BuildingKind, Command, Good, Hud, SiteKind, Spot};

/// Whoever knows how to burn the road keeps the wood for it from this lead on, in
/// parts of the one at which they do it.
const KEEPS_WOOD: u32 = 2;
/// So many ticks the frost has to be behind before anybody thinks of improving.
const NO_TIME_TO_IMPROVE: u32 = 900;
/// Better houses weigh little more: up to so much more load than new ones, permille.
const STRETCH: i32 = 60;
/// Lean in permille from which on a balancing player moves a building.
const CROOKED: i32 = 230;
/// Food for so many meals of everybody, and for the beast on top of that. Whoever gathers more only stands still for it.
const LARDER: (i32, i32) = (10, 40);
/// A good neighbour is worth so much lean, permille.
const NEIGHBOUR: i32 = 80;

impl Player {
    pub(super) fn mark_sites(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (hud, town) = (view.hud, &self.habits.town);
        let greedy = town.gathers == Gathering::Everything;
        // First of all, everybody has to eat.
        let timber = town.gathers == Gathering::Timber;
        let fed = view.stock(Good::Food) > if timber { 1 } else { 2 } * view.people();
        let free_beds = hud.people.beds.cast_signed() - view.people();
        // Whoever has blown the horn sends nobody down again before it is over.
        let hunted = town.recalls && view.hunted();
        for site in hud.route.sites.iter().filter(|site| site.ahead > -60 && site.amount > 0) {
            let builds = timber && matches!(site.kind, SiteKind::Grove | SiteKind::Rock);
            let short = |good| greedy || builds || view.stock(good) < enough(hud, good);
            let wanted = match site.kind {
                SiteKind::Travellers => (fed || greedy) && free_beds > 0 && self.welcomes(view) && self.dares(site),
                SiteKind::Berries => short(Good::Food),
                SiteKind::Grove => (fed || greedy || view.stock(Good::Wood) < 10) && short(Good::Wood),
                SiteKind::Rock => (fed || greedy) && short(Good::Stone),
                SiteKind::Herbs => (fed || greedy) && short(Good::Herbs),
            } && !(hunted && site.ahead < 600)
                && !site.mirage;
            if wanted && !site.marked || !wanted && site.marked && site.crew == 0 && !greedy {
                todo.push(Command::MarkSite { site: site.id, on: wanted });
            }
        }
    }

    /// More mouths only as long as there is something for them to do.
    fn welcomes(&self, view: &View) -> bool {
        let idle = if self.habits.town.gathers == Gathering::Needed { 4 } else { 6 };
        view.hud.people.idle <= idle || view.stock(Good::Food) > 8 * view.people()
    }

    /// Fills open posts as long as somebody is left to build, and takes somebody
    /// from their post when nobody is.
    pub(super) fn staff(&mut self, view: &View, todo: &mut Vec<Command>) {
        let hud = view.hud;
        if hud.alerts.iter().any(|alert| alert.code == AlertCode::NoBuilders) {
            let easy = [
                BuildingKind::Drum,
                BuildingKind::Lookout,
                BuildingKind::Lodge,
                BuildingKind::Garden,
                BuildingKind::Kitchen,
                BuildingKind::Ballista,
                BuildingKind::Nest,
                BuildingKind::Lift,
            ];
            let spare = easy.iter().find_map(|kind| {
                view.town().iter().find(|building| building.kind == *kind && !building.workers.is_empty())
            });
            if let Some(building) = spare {
                let count = building.workers.len() as u8 - 1;
                todo.push(Command::SetWorkers { building: building.id, count });
            }
            return;
        }
        if hud.people.idle >= 2 && hud.people.jobs.iter().any(|job| job.filled < job.slots) {
            let open = |b: &&BuildingInfo| b.progress == 1_000 && b.workers.len() < usize::from(b.slots);
            let mut posts = view.town().iter().filter(open);
            let open = posts.find(|post| !(self.muted && post.kind == BuildingKind::Drum));
            if let Some(building) = open {
                let count = building.workers.len() as u8 + 1;
                todo.push(Command::SetWorkers { building: building.id, count });
            }
        }
    }

    pub(super) fn build(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (hud, habits) = (view.hud, self.habits);
        let busy = view.town().iter().filter(|building| building.progress < 1_000).count();
        let burning = hud.war.fires > 0 || view.boarders() > 0;
        if busy > usize::from(hud.people.idle > 3) || burning {
            return;
        }
        let number = |kind| view.town().iter().filter(|building| building.kind == kind).count();
        let kept = if hud.frost.lead < self.habits.burns_below * KEEPS_WOOD { hud.deeds.burn.wood } else { 0 };
        // Stone for the altar may be long in coming, so its place stays free.
        let altar_waits = habits.altar != Altar::Never && number(BuildingKind::Altar) == 0;
        let altar_width = Sim::catalog().buildings[BuildingKind::Altar.index()].width;
        let altar = altar_waits.then(|| free_columns(&view.sim.placement(BuildingKind::Altar, None).spots));
        // Whoever may join needs a bed first, and that is not put up while they stand below.
        let camps = hud.route.sites.iter().filter(|site| site.kind == SiteKind::Travellers && site.ahead > 0);
        let guests = camps.map(|site| site.amount.cast_unsigned()).max().unwrap_or(0).max(1);
        let crowded = hud.people.beds < hud.people.count + guests && self.welcomes(view);
        // Tents are quickly put up, but they take the room from everything else.
        let homes = [(BuildingKind::House, 9), (BuildingKind::Tent, 5)];
        let first = homes.iter().filter(|_| crowded);
        for (kind, _) in first.chain(habits.town.plan).filter(|(kind, count)| number(*kind) < *count) {
            let placement = view.sim.placement(*kind, None);
            let spec = &Sim::catalog().buildings[kind.index()];
            let [wood, others @ ..] = placement.missing;
            // Stone and herbs may not turn up for a long time, so those are passed over.
            if others != [0; 3] {
                continue;
            }
            let leaves_room = |spot: &Spot| {
                let beside = |col: &u8| col + altar_width <= spot.col || spot.col + spec.width <= *col;
                spot.level > 0
                    || *kind == BuildingKind::Altar
                    || altar.as_ref().is_none_or(|cols| cols.iter().any(beside))
            };
            let free = |spot: &&Spot| spot.blocked.is_none() && spot.load < habits.town.heaviest && leaves_room(spot);
            let spots: Vec<&Spot> = placement.spots.iter().filter(free).collect();
            let Some(spot) = self.pick_spot(&spots) else {
                // Up there is still room for most of them, once a deck carries it.
                let grounded = matches!(kind, BuildingKind::Lift | BuildingKind::Altar);
                if !grounded && self.raise_deck(view, todo) {
                    return;
                }
                continue;
            };
            // Saves up wood for the most important one.
            if wood == 0 && view.stock(Good::Wood) >= placement.cost[Good::Wood.index()] + kept {
                todo.push(Command::Build { kind: *kind, col: spot.col, level: spot.level });
            }
            return;
        }
        self.improve(view, crowded, kept > 0, todo);
    }

    /// Nothing new can be built: what wood is left makes the houses better that stand
    /// there. Not while the frost is near, when hands and wood are needed elsewhere.
    /// `keeps`: the wood for the next fire on the road.
    fn improve(&self, view: &View, crowded: bool, keeps: bool, todo: &mut Vec<Command>) {
        let (hud, habits) = (view.hud, &self.habits);
        if hud.frost.lead < NO_TIME_TO_IMPROVE {
            return;
        }
        let affords = |building: &&BuildingInfo| {
            let plan = view.sim.improvement(building.id);
            plan.is_some_and(|plan| {
                let ready = plan.blocked.is_none() && plan.missing == [0; 4] && plan.ticks.is_some();
                ready && (plan.spare_wood >= 0 || !keeps) && plan.load < habits.town.heaviest + STRETCH
            })
        };
        let next = habits.town.improves.iter().find_map(|kind| {
            let pays = |building: &&BuildingInfo| match kind {
                // More beds only for whoever would sleep in them, and more gatherers
                // only out of idle hands.
                BuildingKind::House | BuildingKind::Tent => crowded,
                BuildingKind::Lift => hud.people.idle >= 2,
                BuildingKind::Deck => carried(view.town(), building) >= 2,
                _ => true,
            };
            view.town().iter().filter(|building| building.kind == *kind).filter(pays).find(affords)
        });
        todo.extend(next.map(|building| Command::Improve { building: building.id }));
    }

    /// True if a deck is on its way or worth saving for.
    fn raise_deck(&mut self, view: &View, todo: &mut Vec<Command>) -> bool {
        let placement = view.sim.placement(BuildingKind::Deck, None);
        let free = |spot: &&Spot| spot.blocked.is_none() && spot.load < self.habits.town.heaviest;
        let spots: Vec<&Spot> = placement.spots.iter().filter(free).collect();
        let Some(spot) = self.pick_spot(&spots) else { return false };
        if placement.missing == [0; 4] {
            todo.push(Command::Build { kind: BuildingKind::Deck, col: spot.col, level: spot.level });
        }
        true
    }

    fn pick_spot<'a>(&mut self, spots: &[&'a Spot]) -> Option<&'a Spot> {
        let looks = self.random.chance(self.habits.town.neighbours);
        let bonds = |spot: &Spot| if looks { spot.bonds.len() as i32 } else { 0 };
        match self.habits.town.spots {
            Spots::Balanced => spots.iter().copied().min_by_key(|spot| {
                let lean = spot.lean.abs();
                ((lean - NEIGHBOUR * bonds(spot)) / 20, spot.level, lean)
            }),
            Spots::Anywhere => {
                let most = spots.iter().map(|spot| bonds(spot)).max()?;
                let best: Vec<&Spot> = spots.iter().copied().filter(|spot| bonds(spot) == most).collect();
                self.random.pick(&best).copied()
            }
            Spots::InARow => spots.iter().copied().min_by_key(|spot| (spot.level, spot.col)),
        }
    }

    /// Straightens the load and throws away what nobody needs.
    pub(super) fn tidy_up(&mut self, view: &View, todo: &mut Vec<Command>) {
        let (hud, town) = (view.hud, &self.habits.town);
        // More than what makes them think of food only, or the keepers eat them into that.
        let reserve = (4 * view.people()).cast_unsigned() as u16;
        if town.gathers == Gathering::Needed && hud.stores.reserve.abs_diff(reserve) > 5 {
            todo.push(Command::SetReserve { food: reserve });
        }
        let heavy = hud.load.weight * 1_000 / hud.load.comfort > town.lightens;
        let full = town.gathers == Gathering::Needed && hud.stores.used * 10 > hud.stores.capacity * 9;
        if heavy || full {
            let surplus = |good: &&Good| view.stock(**good) - enough(hud, **good);
            if let Some(good) = Good::ALL.iter().max_by_key(surplus).filter(|good| surplus(good) > 0) {
                todo.push(Command::Discard { good: *good, amount: surplus(&good).cast_unsigned() as u16 });
            }
        }
        let calm = !view.danger() && view.town().iter().all(|building| building.progress == 1_000);
        if town.spots == Spots::Balanced && hud.load.lean.abs() > CROOKED && calm {
            todo.extend(straighten(view));
        }
    }
}

/// How many houses stand on this deck.
pub fn carried(town: &[BuildingInfo], deck: &BuildingInfo) -> usize {
    let width = |kind: BuildingKind| Sim::catalog().buildings[kind.index()].width;
    let above = |house: &&BuildingInfo| {
        house.level > 0 && house.col < deck.col + width(deck.kind) && deck.col < house.col + width(house.kind)
    };
    town.iter().filter(above).count()
}

/// Columns on the back itself where this may stand.
fn free_columns(spots: &[Spot]) -> Vec<u8> {
    spots.iter().filter(|spot| spot.level == 0 && spot.blocked.is_none()).map(|spot| spot.col).collect()
}

/// What the stores should hold of each good at most.
fn enough(hud: &Hud, good: Good) -> i32 {
    match good {
        Good::Wood => (hud.stores.capacity / 4).min(60),
        Good::Stone => 28,
        Good::Food => (LARDER.0 * hud.people.count.cast_signed() + LARDER.1).min(hud.stores.capacity),
        Good::Herbs => 14,
    }
}

/// The move of one building that helps the balance most, as far as it leaves no good neighbour.
fn straighten(view: &View) -> Option<Command> {
    let now = view.hud.load.lean.abs();
    let movable = view
        .town()
        .iter()
        .filter(|building| !matches!(building.kind, BuildingKind::Hearth | BuildingKind::Deck | BuildingKind::Lift));
    let best = movable
        .flat_map(|building| {
            let spots = view.sim.placement(building.kind, Some(building.id)).spots;
            let had = building.bonds.len() as i32;
            spots.into_iter().filter(|spot| spot.blocked.is_none()).map(move |spot| {
                let lost = had - spot.bonds.len() as i32;
                (spot.lean.abs() + NEIGHBOUR * lost, building.id, spot)
            })
        })
        .min_by_key(|(lean, id, spot)| (*lean, *id, spot.col, spot.level))?;
    let (lean, building, spot) = best;
    (lean + 120 < now).then_some(Command::Move { building, col: spot.col, level: spot.level })
}
