//! Day and night, and the weather on the road.

use super::*;
use crate::sky::Front;
use std::collections::BTreeSet;

fn journey(seed: u32) -> Sim {
    Sim::new(&NewGame { seed: format!("sky {seed}"), beast_name: String::new(), known: vec![] })
}

/// One tick in which nothing else is the matter: no needs, no foes, no frost.
fn stroll(sim: &mut Sim) -> Vec<Event> {
    (sim.beast.satiety, sim.beast.stamina, sim.beast.health, sim.beast.anger) = (FULL, FULL, FULL, 0);
    sim.stores.amounts = [30, 10, 60, 4];
    sim.route.frost_x = sim.beast.x - 3_000_000;
    (sim.war.raid, sim.war.coming, sim.hounds.pause) = (None, None, u32::MAX);
    sim.war.plans.clear();
    run(sim, 1)
}

#[test]
fn a_journey_begins_in_the_morning_and_every_part_of_the_day_is_told() {
    let mut sim = journey(0);
    let sky = sim.hud().sky;
    assert_eq!((sky.part, sky.left, sky.night), (DayPart::Morning, DAY[0], 0));
    let mut turns = Vec::new();
    for tick in 1..=DAY_TICKS {
        for event in stroll(&mut sim) {
            if let Event::DayTurns { part } = event {
                assert_eq!((sim.hud().sky.part, sim.hud().sky.left), (part, DAY[part.index()]));
                turns.push((tick, part));
            }
        }
    }
    let [morning, day, evening, _] = DAY;
    let expected = [
        (morning, DayPart::Day),
        (morning + day, DayPart::Evening),
        (morning + day + evening, DayPart::Night),
        (DAY_TICKS, DayPart::Morning),
    ];
    assert_eq!(turns, expected);
}

#[test]
fn whatever_the_hour_the_gate_is_reached_in_the_light() {
    for (hour, pace) in (0..11).flat_map(|hour| [Pace::Slow, Pace::Fast].map(|pace| (hour * 300, pace))) {
        let mut sim = journey(hour);
        sim.route.legs = 1;
        sim.route.options.clear();
        sim.sky.time = hour;
        sim.apply(&Command::SetPace { pace }).unwrap();
        while sim.outcome.is_none() {
            stroll(&mut sim);
        }
        let sky = sim.hud().sky;
        assert_eq!((sky.part, sky.left, sky.night), (DayPart::Day, 0, 0), "set out at {hour}, {pace:?}");
    }
}

#[test]
fn weather_comes_with_a_warning_and_only_where_there_is_room_for_it() {
    let (mut kinds, mut legs) = (BTreeSet::new(), 0);
    for seed in 0..40 {
        let mut sim = journey(seed);
        let mut before = 0;
        // Which weather it is, when it was said to be here, and whether it is.
        let mut now: Option<(Weather, u32, bool)> = None;
        while sim.outcome.is_none() {
            sim.route.choice = Some((seed % 2) as u8).filter(|_| !sim.route.options.is_empty());
            for event in stroll(&mut sim) {
                match event {
                    Event::WeatherSighted { kind, ticks } => {
                        let front = sim.sky.front.unwrap();
                        let (leg, number) = sim.route.leg_at(front.from).unwrap();
                        assert!(now.is_none() && number > before, "one after the other, one on each leg");
                        assert!(number + 1 < sim.route.legs && number != sim.war.wyrm_leg, "on leg {number}");
                        assert!(leg.biome.spec().weathers.iter().any(|(fits, _)| *fits == kind));
                        assert!(front.to <= leg.end() && ticks >= 250, "{front:?} in {ticks}");
                        (now, before) = (Some((kind, sim.tick + ticks, false)), number);
                        kinds.insert(kind);
                    }
                    Event::WeatherBegins { kind } => {
                        let (told, when, _) = now.unwrap();
                        // It was told on the leg before, which may be steeper.
                        assert!(told == kind && sim.tick.abs_diff(when) < 60, "at {} instead of {when}", sim.tick);
                        now = Some((kind, when, true));
                    }
                    Event::WeatherEnds { kind } => {
                        assert!(now.take().is_some_and(|(told, _, here)| told == kind && here));
                        assert!(sim.weather().is_none());
                    }
                    _ => {}
                }
            }
        }
        // A town that dies out on the way ends the journey in the middle of it.
        let arrived = sim.outcome.as_ref().is_some_and(|outcome| outcome.kind.arrived());
        assert!(now.is_none() || !arrived, "it is over before the last leg");
        legs += before.min(1);
    }
    assert_eq!(kinds.into_iter().collect::<Vec<Weather>>(), [Weather::Rain, Weather::Storm, Weather::Fog]);
    assert!(legs > 35, "only {legs} of 40 journeys had any");
}

#[test]
fn the_clouds_over_a_way_keep_their_word() {
    let (mut kept, mut gave_way) = (0, 0);
    for seed in 0..150 {
        let mut sim = journey(seed);
        for leg in 0..LEGS - 1 {
            let option = (seed + leg) % 2;
            sim.beast.x = sim.route.leg.end() - FORK_LOCK - 1_000;
            sim.route.choice = Some(option as u8);
            let clouds = sim.clouds_over(option as usize);
            stroll(&mut sim);
            stroll(&mut sim);
            let front = sim.sky.front.take();
            assert!(clouds || front.is_none(), "nothing gathers out of a clear sky");
            kept += u32::from(front.is_some());
            if clouds && front.is_none() {
                assert!(sim.tales.wayside.is_some(), "only a tale may leave no room for it");
                gave_way += 1;
            }
            sim.beast.x = sim.route.leg.end() - 1_000;
            stroll(&mut sim);
            assert_eq!(sim.route.index, leg + 1);
        }
    }
    assert!(kept > 300 && gave_way * 20 < kept, "{kept} came, {gave_way} did not");
}

#[test]
fn whoever_waits_lets_the_weather_pass_and_the_frost_eats_it_up() {
    let passes_in = |pace: Pace| {
        let mut sim = journey(1);
        let x = sim.beast.x;
        sim.sky.front = Some(Front::new(Weather::Storm, x + 400_000, x + 400_000 + FRONT_LENGTH));
        sim.apply(&Command::SetPace { pace }).unwrap();
        let mut strongest = 0;
        let ticks = (1..4_000).find(|_| {
            let over = stroll(&mut sim).contains(&Event::WeatherEnds { kind: Weather::Storm });
            strongest = strongest.max(sim.hud().sky.weather.map_or(0, |weather| weather.power));
            over
        });
        assert_eq!(strongest, 1_000);
        ticks.unwrap()
    };
    let [resting, hurrying] = [Pace::Rest, Pace::Fast].map(passes_in);
    assert!(resting > 1_700 && hurrying < 450, "{resting} and {hurrying} ticks");

    let mut sim = journey(1);
    let x = sim.beast.x;
    sim.sky.front = Some(Front::new(Weather::Rain, x - FRONT_LENGTH / 2, x + FRONT_LENGTH / 2));
    stroll(&mut sim);
    assert_eq!((sim.weather_power(), sim.wind()), (1_000, WIND[Weather::Rain.index()]));
    sim.route.frost_x = sim.beast.x + TAIL;
    assert_eq!((sim.weather_power(), sim.wind()), (0, 0));
}
