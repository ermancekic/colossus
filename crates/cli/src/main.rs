//! Plays games without graphics.

mod bots;
mod fickle;
mod fixture;
mod player;
mod random;
mod trace;
mod visit;

use colossus_sim::Sim;
use std::env;
use std::error::Error;
use std::str::FromStr;

const USAGE: &str = "usage: colossus <command>
  bots [--games <n>] [--out <file>]   plays many games in every style and writes the report
  list <style> [games]                one line per game of one style
  watch <style> <world>               the diary of one of these games
  stop <style> <world> <tick>         a save of one of these games at that moment
  visit <land> [--at <what>] [--seed <n>]
                                     a save shortly before something happens there: begin, middle,
                                     fork, raid, tale, evening, night, morning, rain, storm, fog,
                                     cough, fever, in the meadows also outbreak, blanket,
                                     again, lazar, in the ruins also stir, walker, awake,
                                     ringer, gate, in the desert sun, shade, mounds, awake,
                                     mirage, dune, seller, sled, ship, gate, in the wood
                                     sprout, red, bloom, hosts, embrace, edge, after, table,
                                     beds, ring, caps, gate, at sea mark, deep, wave, overboard,
                                     heron, hooked, old, flotsam, town, chair, light, great, gate;
                                     n is the first world to look in
  worth <styles | buildings | improvements | partings | plans | answers | lands | manners | dunes
        | woods | tides | nursing> [games]
                                     what single parts of the game are worth; for buildings also
                                     <games> <kind>, for example 300 Garden
  evolve [generations] [seed]         breeds building plans and tells what the best have in common
  fixture <name>                      a save for tests, see tests/fixtures
  renew <file>                        the same save, written by the game of today
  trace [--short]                     games to be repeated by the wasm package";

fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<String> = env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    match args[..] {
        ["trace"] => print(&trace::full().ok_or("nobody ever arrives")?)?,
        ["trace", "--short"] => print(&trace::short())?,
        ["fixture", name] => println!("{}", fixture::make(name)?.save()),
        ["renew", file] => println!("{}", Sim::load(&std::fs::read_to_string(file)?)?.save()),
        ["bots", ref options @ ..] => {
            let (mut games, mut out) = (100, None);
            for option in options.chunks(2) {
                match option {
                    ["--games", number] => games = number.parse()?,
                    ["--out", file] => out = Some(*file),
                    _ => return Err(USAGE.into()),
                }
            }
            bots::report(games, out)?;
        }
        ["list", style, ref games @ ..] => bots::list(style, number(games, 20)?)?,
        ["worth", "styles", ref games @ ..] => bots::worth::styles(number(games, 100)?)?,
        ["worth", "buildings", games, kind] => bots::worth::buildings(games.parse()?, Some(kind))?,
        ["worth", "buildings", ref games @ ..] => bots::worth::buildings(number(games, 100)?, None)?,
        ["worth", "improvements", ref games @ ..] => bots::parting::improvements(number(games, 100)?)?,
        ["worth", "partings", ref games @ ..] => bots::parting::partings(number(games, 100)?)?,
        ["worth", "plans", ref games @ ..] => bots::plans::plans(number(games, 400)?)?,
        ["evolve", generations, seed] => bots::plans::evolve(generations.parse()?, seed.parse()?)?,
        ["evolve", ref generations @ ..] => bots::plans::evolve(number(generations, 8)?, 1)?,
        ["worth", "answers", ref games @ ..] => bots::worth::answers(number(games, 100)?)?,
        ["worth", "lands", ref games @ ..] => bots::worth::lands(number(games, 600)?)?,
        ["worth", "manners", ref games @ ..] => bots::worth::manners(number(games, 300)?)?,
        ["worth", "nursing", ref games @ ..] => bots::worth::nursing(number(games, 300)?)?,
        ["worth", "dunes", ref games @ ..] => bots::worth::dunes(number(games, 100)?)?,
        ["worth", "woods", ref games @ ..] => bots::worth::woods(number(games, 100)?)?,
        ["worth", "tides", ref games @ ..] => bots::worth::tides(number(games, 100)?)?,
        ["stop", style, world, tick] => println!("{}", bots::stop(style, world.parse()?, tick.parse()?)?.save()),
        ["visit", land, ref options @ ..] => {
            let (mut at, mut world) = ("begin", 0);
            for option in options.chunks(2) {
                match option {
                    ["--at", occasion] => at = *occasion,
                    ["--seed", number] => world = number.parse()?,
                    _ => return Err(USAGE.into()),
                }
            }
            let (sim, place) = visit::find(land, at, world)?;
            eprintln!("{place}");
            println!("{}", sim.save());
        }
        ["watch", style, world] => bots::watch(style, world.parse()?)?,
        _ => return Err(USAGE.into()),
    }
    Ok(())
}

fn number<T: FromStr>(args: &[&str], usual: T) -> Result<T, T::Err> {
    args.first().map_or(Ok(usual), |number| number.parse())
}

fn print(value: &impl serde::Serialize) -> Result<(), Box<dyn Error>> {
    serde_json::to_writer(std::io::stdout().lock(), value)?;
    Ok(())
}
