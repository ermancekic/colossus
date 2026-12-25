//! Plays games without graphics.

mod bots;
mod fickle;
mod fixture;
mod player;
mod random;
mod trace;

use std::env;
use std::error::Error;

const USAGE: &str = "usage: colossus <command>
  bots [--games <n>] [--out <file>]   plays many games in every style and writes the report
  list <style> [games]                one line per game of one style
  fixture <name>                      a save for tests, see tests/fixtures
  trace [--short]                     games to be repeated by the wasm package";

fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<String> = env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    match args[..] {
        ["trace"] => print(&trace::full().ok_or("nobody ever arrives")?)?,
        ["trace", "--short"] => print(&trace::short())?,
        ["fixture", name] => println!("{}", fixture::make(name)?.save()),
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
        ["list", style] => bots::list(style, 20)?,
        ["list", style, games] => bots::list(style, games.parse()?)?,
        _ => return Err(USAGE.into()),
    }
    Ok(())
}

fn print(value: &impl serde::Serialize) -> Result<(), Box<dyn Error>> {
    serde_json::to_writer(std::io::stdout().lock(), value)?;
    Ok(())
}
