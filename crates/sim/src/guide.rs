//! What the field guide tells of the world: what lies by the road, what each land
//! gives, and who waits where. Nothing in here is a rule, all of it is read off the
//! tables the rules go by, so the guide cannot tell anything else than what happens.

use crate::api::{Biome, FoeFacts, FoeKind, Gist, LandFacts, MarkKind, SiteFacts, SiteKind};
use crate::beast::share;
use crate::tuning::*;

/// Who waits at a landmark.
const fn dweller(mark: MarkKind) -> Option<FoeKind> {
    match mark {
        MarkKind::Bell => Some(FoeKind::Ringer),
        MarkKind::Ribs => Some(FoeKind::Dry),
        _ => None,
    }
}

/// The first stretch on which this land may lie, counting from 1.
fn first_stretch(land: Biome) -> u32 {
    if land == FIRST_LAND {
        1
    } else if land.spec().early {
        2
    } else {
        3
    }
}

/// Everybody who may come upon us in a land, and from which stretch on.
fn who_waits(land: Biome) -> Vec<(FoeKind, u32)> {
    let LandSpec { raiders, marks, hounds, water, .. } = land.spec();
    let earliest = first_stretch(land).max(2);
    let roams = raiders.roaming > 0;
    let (fighter, shooter, shots) = raiders.band;
    let mut found = vec![(fighter, earliest)];
    if shots > 0 {
        found.push((shooter, earliest.max(SHOOTERS_FROM + 1)));
    }
    if roams {
        found.extend(raiders.leaders.iter().map(|(kind, _, leg)| (*kind, earliest.max(leg + 1))));
        found.extend(raiders.gate.map(|kind| (kind, LEGS)));
    }
    if *hounds {
        found.push((FoeKind::Hound, first_stretch(land)));
    }
    let dwellers = marks.iter().filter_map(|(mark, _, leg)| Some((dweller(*mark)?, earliest.max(leg + 1))));
    found.extend(dwellers);
    if !water {
        found.push((FoeKind::Wyrm, WYRM_LEGS.0.cast_unsigned() + 1));
    }
    found
}

pub(crate) fn sites() -> Vec<SiteFacts> {
    let facts = |kind: &SiteKind| {
        let SiteSpec { good, amount, hand, .. } = *kind.spec();
        SiteFacts { kind: *kind, good, amount, hand }
    };
    SiteKind::ALL.iter().map(facts).collect()
}

pub(crate) fn lands() -> Vec<LandFacts> {
    let facts = |land: &Biome| {
        let LandSpec { length, steep, richness, grass, travellers, weathers, .. } = land.spec();
        let foes = who_waits(*land);
        let ticks = |length: i32, steep: i32| {
            let speed = share(PACE_SPEED[crate::api::Pace::Steady.index()], 1_000 - steep * STEEP_SPEED_SHARE / 1_000);
            (length * 1_000 / speed).cast_unsigned()
        };
        LandFacts {
            biome: *land,
            from: first_stretch(*land),
            ticks: (ticks(length.0, steep.0), ticks(length.1, steep.1)),
            steep: *steep,
            yields: *richness,
            grass: *grass,
            travellers: *travellers,
            weathers: weathers.iter().map(|(weather, _)| *weather).collect(),
            foes: FoeKind::ALL.iter().copied().filter(|kind| foes.iter().any(|(foe, _)| foe == kind)).collect(),
        }
    };
    Biome::ALL.iter().map(facts).collect()
}

pub(crate) fn foes() -> Vec<FoeFacts> {
    let there: Vec<(Biome, Vec<(FoeKind, u32)>)> = Biome::ALL.iter().map(|land| (*land, who_waits(*land))).collect();
    let facts = |kind: &FoeKind| {
        let seen = there.iter().flat_map(|(land, foes)| foes.iter().map(move |(foe, from)| (*land, *foe, *from)));
        let mine: Vec<(Biome, u32)> =
            seen.filter(|(_, foe, _)| foe == kind).map(|(land, _, from)| (land, from)).collect();
        let FoeSpec { hp, loot, .. } = kind.spec();
        FoeFacts {
            kind: *kind,
            health: *hp,
            from: mine.iter().map(|(_, from)| *from).min().unwrap_or(1),
            lands: Biome::ALL.iter().copied().filter(|land| mine.iter().any(|(there, _)| there == land)).collect(),
            loot: loot.0 > 0,
        }
    };
    FoeKind::ALL.iter().map(facts).collect()
}

/// The numbers worth knowing by heart.
pub(crate) fn gist() -> Gist {
    Gist {
        stretches: LEGS,
        garden: GARDEN_HARVEST * GARDEN_GROWS * 2 * 600 / FULL,
        meal: (MEAL, MEAL_COOKED),
        portion: FEED_PORTION,
        burn: (BURN_WOOD, BURN_GAIN),
        blood: (BLEED_FOOD, BLEED_HURTS / 1_000),
        pitch: 2 * KETTLE_REACH / (i32::from(COLUMNS) * COLUMN / 1_000),
        blows: [STOMP_WAIT, TOSS_WAIT, ROAR_WAIT, SHAKE_OFF_WAIT],
        points: [SCORE_STRETCH, SCORE_PERSON, SCORE_BUILDING, SCORE_BEAST],
        leaves: LEAVES,
    }
}
