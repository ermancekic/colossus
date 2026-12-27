//! What each weather does while it is over us, and what helps.

use super::sky::{journey, run_strolling, stroll, until};
use super::*;
use crate::route::FrostStage;
use crate::sky::Front;

/// In the middle of a weather that stays for a while.
fn under(kind: Weather, seed: u32) -> Sim {
    let mut sim = journey(seed);
    cover(&mut sim, kind);
    stroll(&mut sim);
    assert_eq!(sim.weather_power(), 1_000);
    sim
}

fn cover(sim: &mut Sim, kind: Weather) {
    let x = sim.beast.x;
    sim.sky.front = Some(Front::new(kind, x - FRONT_LENGTH, x + FRONT_LENGTH));
}

/// A house on a deck at the tail, one beside it on the back, and nobody who mends them.
fn high_town(sim: &mut Sim) -> (u32, u32) {
    put(sim, BuildingKind::Deck, 0, 0);
    let (high, low) = (put(sim, BuildingKind::House, 0, 1), put(sim, BuildingKind::House, 16, 0));
    sim.stores.amounts[Good::Wood.index()] = 0;
    (high, low)
}

/// The next gust, while the only one who could mend anything sleeps.
fn next_gust(sim: &mut Sim) {
    sim.people.truncate(1);
    (sim.people[0].rest, sim.people[0].act) = (0, Act::Sleep { at: None, x: 0 });
    cover(sim, Weather::Storm);
    until(sim, is_gust);
}

fn condition(sim: &Sim, building: u32) -> i32 {
    sim.building(building).unwrap().hp
}

fn is_gust(event: &Event) -> bool {
    matches!(event, Event::Gust { .. })
}

// ----------------------------------------------------------------- rain

#[test]
fn rain_puts_out_every_fire_and_says_so() {
    let burns = |kind: Weather| {
        let mut sim = under(kind, 20);
        let store = put(&mut sim, BuildingKind::Store, 14, 0);
        sim.town.get_mut(store).unwrap().fire = TORCH_FIRE;
        // Nobody beats it out.
        sim.people.truncate(1);
        sim.people[0].act = Act::Sleep { at: None, x: 0 };
        let mut events = Vec::new();
        for _ in 0..200 {
            sim.stores.amounts = [80, 0, 50, 0];
            sim.people[0].rest = 0;
            events.extend(run(&mut sim, 1));
        }
        let out = events.contains(&Event::FireOut { id: store, kind: BuildingKind::Store, name: None });
        (out, sim.town.get(store).is_some_and(|store| store.fire > TORCH_FIRE))
    };
    assert_eq!(burns(Weather::Rain), (true, false));
    assert_eq!(burns(Weather::Fog), (false, true));
}

#[test]
fn a_fire_on_the_road_in_the_rain_keeps_its_smaller_promise() {
    for (kind, expected) in [(Weather::Rain, BURN_GAIN / 2), (Weather::Fog, BURN_GAIN)] {
        let mut sim = under(kind, 21);
        sim.stores.amounts[Good::Wood.index()] = 60;
        sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
        run(&mut sim, 60);
        let gain = sim.hud().deeds.burn.gain;
        assert_eq!(gain, expected);
        let distance = sim.route.frost_distance(sim.beast.x);
        sim.apply(&Command::BurnRoad { building: None }).unwrap();
        let events = run(&mut sim, FROST_SHIES.cast_unsigned());
        assert!(events.contains(&Event::FrostShies { ticks: gain, blood: false }));
        let back = sim.route.frost_distance(sim.beast.x) - distance;
        // It has crept on again since it stopped shying back.
        let on = (FROST_SHIES - FROST_SHIES * gain.cast_signed() / BURN_GAIN.cast_signed()) * sim.route.frost_speed();
        let promised = gain.cast_signed() * sim.route.frost_speed() - on;
        assert!((back - promised).abs() < 4 * sim.route.frost_speed(), "{back} instead of {promised}");
    }
}

#[test]
fn rain_waters_the_beds_and_washes_our_trail_away() {
    let grown = |kind: Weather| {
        let mut sim = under(kind, 22);
        newcomers(&mut sim, 4);
        let garden = put(&mut sim, BuildingKind::Garden, 14, 0);
        sim.apply(&Command::SetWorkers { building: garden, count: 1 }).unwrap();
        for person in &mut sim.people {
            (person.fed, person.rest) = (FULL, FULL);
        }
        run_strolling(&mut sim, 200);
        sim.town.get(garden).unwrap().growth
    };
    let (rain, fog, sand) = (grown(Weather::Rain), grown(Weather::Fog), grown(Weather::Sandstorm));
    assert!((rain - fog * 3 / 2).abs() < fog / 20 && sand == 0, "{rain}, {fog}, {sand}");

    let mut sim = under(Weather::Rain, 22);
    sim.open_wound();
    run(&mut sim, 2);
    assert_eq!(sim.red.trail, 0);
}

#[test]
fn nobody_who_sets_out_in_time_is_left_behind_in_the_rain() {
    // The rain begins a little later every time: before they set out, while they hang
    // on the rope, while they gather and on the way back.
    let (mut home, mut late) = (0, 0);
    for step in 0..60 {
        let mut sim = journey(23);
        newcomers(&mut sim, 4);
        run_strolling(&mut sim, 20);
        let site = only_site(&mut sim, SiteKind::Grove, 330);
        let x = sim.beast.x + step * 20_000 - 200_000;
        sim.sky.front = Some(Front::new(Weather::Rain, x, x + FRONT_LENGTH));
        for person in &mut sim.people {
            (person.fed, person.rest) = (FULL, FULL);
        }
        if sim.site(site).unwrap().chance != Chance::Now {
            continue;
        }
        sim.apply(&Command::MarkSite { site, on: true }).unwrap();
        let events: Vec<Event> = (0..400).flat_map(|_| stroll(&mut sim)).collect();
        let lost = |event: &Event| matches!(event, Event::PersonLost { .. });
        assert!(!events.iter().any(lost), "rain at {x}: {events:?}");
        assert!(sim.people.iter().all(Resident::on_back), "rain at {x}");
        home += u32::from(events.iter().any(|event| matches!(event, Event::Delivered { .. })));
        late += u32::from(events.iter().any(|event| matches!(event, Event::FallingBehind { .. })));
    }
    assert!(home > 50 && late == 0, "{home} trips, {late} of them nearly too late");
}

// ---------------------------------------------------------------- storm

#[test]
fn a_gust_takes_hold_of_what_stands_on_decks_and_breaks_nothing() {
    let mut sim = under(Weather::Storm, 24);
    let (high, low) = high_town(&mut sim);
    assert!(sim.hud().sky.weather.unwrap().gust.is_some());
    next_gust(&mut sim);
    assert!(condition(&sim, high) < 970 && condition(&sim, low) == 1_000);
    (0..12).for_each(|_| next_gust(&mut sim));
    assert_eq!(condition(&sim, high), GUST_LEAVES);
    assert!(sim.town.get(high).is_some_and(|house| house.usable()));

    // And if it is worse off already it is spared.
    sim.town.get_mut(high).unwrap().hp = 200_000;
    next_gust(&mut sim);
    assert_eq!(condition(&sim, high), 200);
}

/// Condition one gust costs a house on a deck, permille.
fn one_gust(leg: u32, held: bool) -> i32 {
    let mut sim = under(Weather::Storm, 25);
    (sim.route.index, sim.war.planned_for) = (leg, leg);
    let (high, _) = high_town(&mut sim);
    while sim.hud().sky.weather.unwrap().gust.unwrap() > 1 {
        stroll(&mut sim);
    }
    if held {
        sim.apply(&Command::Brace { on: true }).unwrap();
    }
    let events = stroll(&mut sim);
    let gust = events.iter().find(|event| is_gust(event)).unwrap();
    assert!(matches!(gust, Event::Gust { hurt: 1, held: told, .. } if *told == held), "{gust:?}");
    1_000 - condition(&sim, high)
}

#[test]
fn holding_on_helps_and_every_storm_is_worse_than_the_last() {
    let (early, late) = (one_gust(1, false), one_gust(6, false));
    assert!(early > 60 && late > early * 3 / 2, "{early} and {late}");
    let held = one_gust(6, true);
    assert!((held - late * GUST_BRACED / 1_000).abs() <= 2, "{held} of {late}");
}

#[test]
fn whoever_holds_on_may_do_so_for_a_whole_storm() {
    let mut sim = journey(26);
    let x = sim.beast.x;
    sim.sky.front = Some(Front::new(Weather::Storm, x, x + FRONT_LENGTH));
    sim.apply(&Command::SetPace { pace: Pace::Slow }).unwrap();
    run_strolling(&mut sim, 5);
    sim.apply(&Command::Brace { on: true }).unwrap();
    let mut ticks = 0;
    while sim.storms() {
        assert!(sim.beast.bracing, "lets go after {ticks} ticks");
        stroll(&mut sim);
        ticks += 1;
    }
    assert!(ticks > BRACE_TICKS * 2);
    run_strolling(&mut sim, BRACE_RELAXES + 1);
    assert!(!sim.beast.bracing, "nothing is left to hold on for");
}

#[test]
fn whoever_is_famished_eats_even_while_all_hold_on() {
    let mut sim = under(Weather::Storm, 26);
    run_strolling(&mut sim, 20);
    sim.apply(&Command::Brace { on: true }).unwrap();
    for (person, fed) in sim.people.iter_mut().zip([EAT_FIRST - 1, FULL]) {
        (person.fed, person.rest, person.act) = (fed, FULL, Act::Stand { left: 500 });
    }
    run_strolling(&mut sim, 170);
    assert!(sim.beast.bracing && sim.people[0].fed > EAT_FIRST, "{:?}", sim.people[0]);
    assert_eq!(sim.people[1].doing, Doing::HoldOn);
}

#[test]
fn the_wind_holds_its_breath_while_something_else_asks_for_us() {
    let mut sim = under(Weather::Storm, 27);
    until(&mut sim, is_gust);
    run_strolling(&mut sim, GUST_EVERY - 5);
    assert_eq!(sim.hud().sky.weather.unwrap().gust, Some(5));
    // Everything else about an attack would only be in the way here.
    sim.war.raid = Some(crate::raids::Raid::default());
    let shouts = |sim: &mut Sim| {
        sim.war.raid = Some(crate::raids::Raid { size: 1, ..Default::default() });
        sim.war.wave = Some(crate::raids::Coming { left: 99, ..Default::default() });
        run(sim, 1)
    };
    for _ in 0..200 {
        cover(&mut sim, Weather::Storm);
        let events = shouts(&mut sim);
        assert!(!events.iter().any(is_gust));
    }
    assert_eq!(sim.hud().sky.weather.unwrap().gust, None);
    (sim.war.raid, sim.war.wave) = (None, None);
    let left = sim.hud().sky.weather.unwrap().gust.unwrap();
    assert!(left >= GUST_WARNS, "there is time to hold on again: {left}");
    assert_eq!(until(&mut sim, is_gust), left);
}

#[test]
fn the_end_of_a_storm_tells_what_mending_will_take() {
    let mut sim = under(Weather::Storm, 28);
    let (high, _) = high_town(&mut sim);
    (sim.route.index, sim.war.planned_for) = (5, 5);
    (0..4).for_each(|_| next_gust(&mut sim));
    sim.sky.front.as_mut().unwrap().to = sim.beast.x;
    let events = stroll(&mut sim);
    let end = events.into_iter().find_map(|event| match event {
        Event::WeatherEnds { kind: Weather::Storm, hurt, wood } => Some((hurt, wood)),
        _ => None,
    });
    let (hurt, wood) = end.unwrap();
    assert!(hurt == 1 && wood > 1);
    sim.stores.amounts[Good::Wood.index()] = 40;
    while condition(&sim, high) < 1_000 {
        sim.work_on(high, 0, 1_000);
    }
    assert_eq!(40 - sim.stores.get(Good::Wood), wood);

    // The next one begins at nothing.
    cover(&mut sim, Weather::Storm);
    stroll(&mut sim);
    sim.sky.front.as_mut().unwrap().to = sim.beast.x;
    assert!(stroll(&mut sim).contains(&Event::WeatherEnds { kind: Weather::Storm, hurt: 0, wood: 0 }));
}

#[test]
fn braced_decks_break_the_gusts_and_nobody_is_blown_over_their_rails() {
    let blow = |braced: bool| {
        let (mut harm, mut thrown) = (0, 0);
        for seed in 0..60 {
            let mut sim = under(Weather::Storm, seed);
            let (high, _) = high_town(&mut sim);
            for deck in sim.town.buildings.iter_mut().filter(|building| building.kind == BuildingKind::Deck) {
                deck.grade = braced.into();
            }
            while sim.hud().sky.weather.unwrap().gust.unwrap() > 1 {
                stroll(&mut sim);
            }
            let x = sim.town.get(high).unwrap().center();
            for person in &mut sim.people {
                (person.place, person.level, person.x, person.act) = (Place::Deck, 1, x, Act::Stand { left: 100 });
            }
            let before = condition(&sim, high);
            for event in stroll(&mut sim) {
                thrown += if let Event::Gust { thrown, .. } = event { thrown } else { 0 };
            }
            harm += before - condition(&sim, high);
        }
        (harm, thrown)
    };
    let (loose, braced) = (blow(false), blow(true));
    assert!(loose.1 > 8 && braced.1 == 0, "{loose:?} and {braced:?}");
    // They sway less, too.
    assert!((450..=610).contains(&(braced.0 * 1_000 / loose.0)), "{loose:?} and {braced:?}");
}

#[test]
fn whoever_does_not_hold_on_may_be_blown_off_a_rope() {
    let thrown = |held: bool| {
        let mut sum = 0;
        for seed in 0..60 {
            let mut sim = under(Weather::Storm, seed);
            while sim.hud().sky.weather.unwrap().gust.unwrap() > 1 {
                stroll(&mut sim);
            }
            let (lift, _) = sim.town.ropes().next().unwrap();
            for person in &mut sim.people {
                (person.place, person.h, person.act) = (Place::Rope, 500, Act::Ascend { lift });
            }
            sim.beast.bracing = held;
            let events = stroll(&mut sim);
            let gust = events
                .iter()
                .find_map(|event| if let Event::Gust { thrown, .. } = event { Some(*thrown) } else { None });
            assert_eq!(gust.unwrap() as usize, sim.people.iter().filter(|p| p.fallen == Some(Loss::Fell)).count());
            sum += gust.unwrap();
        }
        sum
    };
    let loose = thrown(false);
    assert!((8..45).contains(&loose) && thrown(true) == 0, "{loose} of 360");
}

// ------------------------------------------------------------------ fog

#[test]
fn nobody_new_finds_us_in_the_fog_or_the_storm() {
    for (kind, peace) in [(Weather::Fog, true), (Weather::Storm, true), (Weather::Rain, false)] {
        let mut sim = under(kind, 29);
        (sim.route.index, sim.war.planned_for, sim.war.quiet) = (2, 2, PEACE);
        sim.route.frost = FrostStage::Far;
        assert_eq!(!sim.at_peace(), peace, "{kind:?}");
    }
}

#[test]
fn a_roar_tears_the_fog_open_for_a_while() {
    let mut sim = under(Weather::Fog, 30);
    let (dull, usual) = (sim.sight(), journey(30).sight());
    assert_eq!((dull, sim.climate().of(SkyPower::Pace, 1_000)), (READY_AHEAD, 850));
    sim.apply(&Command::Roar).unwrap();
    until(&mut sim, |event| matches!(event, Event::Roared { .. }));
    let torn = sim.hud().sky.weather.unwrap().torn;
    assert_eq!((torn, sim.sight(), sim.weather_power()), (FOG_TORN, usual, 0));
    run_strolling(&mut sim, torn - FOG_CLOSES.cast_unsigned());
    assert_eq!(sim.sight(), usual);
    run_strolling(&mut sim, FOG_CLOSES.cast_unsigned());
    assert_eq!((sim.sight(), sim.weather_power()), (dull, 1_000), "just as long as it was said");

    let mut sim = under(Weather::Rain, 30);
    sim.apply(&Command::Roar).unwrap();
    run_strolling(&mut sim, 20);
    assert_eq!(sim.weather_power(), 1_000, "rain does not care");
}

// ----------------------------------------------------------------- sand

#[test]
fn sand_wears_down_whoever_is_out_on_the_ground() {
    let mut sim = under(Weather::Sandstorm, 31);
    let below = |sim: &mut Sim| {
        let x = sim.beast.x;
        (sim.people[0].place, sim.people[0].x, sim.people[0].act) = (Place::Ground, x, Act::Dazed { left: 9 });
    };
    for _ in 0..100 {
        below(&mut sim);
        stroll(&mut sim);
    }
    let life = sim.people[0].life;
    assert!((920_000..945_000).contains(&life), "{life} after ten seconds");
    assert_eq!(sim.people[1].life, FULL);
    sim.people[0].life = SAND_LEAVES + 5_000;
    for _ in 0..100 {
        below(&mut sim);
        cover(&mut sim, Weather::Sandstorm);
        stroll(&mut sim);
    }
    assert!(!sim.people[0].lies(), "nobody dies of it");
}

// ------------------------------------------------------------ all of it

#[test]
fn the_beast_minds_bad_weather_and_says_so() {
    let cause = |kind: Weather| under(kind, 32).mood_causes()[MoodCause::Weather.index()];
    let felt: Vec<i32> = Weather::ALL.iter().map(|kind| cause(*kind)).collect();
    assert_eq!(felt, MOOD_WEATHER);
    let mut sim = under(Weather::Storm, 32);
    (sim.beast.mood, sim.beast.anger) = (0, RESTLESS_AT);
    (sim.beast.satiety, sim.beast.stamina) = (FULL, FULL);
    run(&mut sim, 1);
    assert_eq!(sim.hud().beast.offence, Some(Offence::Weather));
}

#[test]
fn with_and_without_weather_the_world_is_the_same() {
    let world = |clear: bool, seed: u32| {
        let mut sim = journey(seed);
        let mut road = Vec::new();
        while sim.outcome.is_none() {
            sim.route.choice = (!sim.route.options.is_empty()).then_some((seed % 2) as u8);
            for event in stroll(&mut sim) {
                if let Event::ForkTaken { .. } = event {
                    let leg = sim.route.next.unwrap();
                    // A mirage is gone at night, and that may come earlier.
                    let there = sim.route.sites.iter().filter(|site| site.x > leg.start && !site.mirage);
                    let sites: Vec<(SiteKind, i32, i32)> = there.map(|site| (site.kind, site.x, site.max)).collect();
                    road.push((leg.biome, leg.start, leg.length, leg.yields, sites));
                }
            }
            if clear {
                sim.sky.front = None;
            }
        }
        road
    };
    let mut compared = 0;
    for seed in 0..20 {
        // Where the people do not come through, it ends earlier.
        for (clear, weather) in world(true, seed).iter().zip(&world(false, seed)) {
            assert_eq!(clear, weather, "world {seed}");
            compared += 1;
        }
    }
    assert!(compared > 50, "only {compared} legs");
}
