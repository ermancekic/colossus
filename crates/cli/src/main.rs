//! Plays games without graphics.

mod bots;
mod fickle;
mod fixture;
mod random;
mod steward;
mod trace;

use std::env;
use std::error::Error;

const USAGE: &str = "usage: colossus <trace [--short] | fixture <full-town | shaking> | bots [games] | red [games]>";

fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<String> = env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    match args[..] {
        ["trace"] => print(&trace::full().ok_or("the steward never arrives")?)?,
        ["trace", "--short"] => print(&trace::short())?,
        ["fixture", "full-town"] => println!("{}", fixture::full_town().save()),
        ["fixture", "shaking"] => println!("{}", fixture::shaking().ok_or("the beast stayed calm")?.save()),
        ["bots"] => bots::report(20, false),
        ["bots", games] => bots::report(games.parse()?, false),
        ["red"] => bots::report(20, true),
        ["red", games] => bots::report(games.parse()?, true),
        _ => return Err(USAGE.into()),
    }
    Ok(())
}

fn print(value: &impl serde::Serialize) -> Result<(), Box<dyn Error>> {
    serde_json::to_writer(std::io::stdout().lock(), value)?;
    Ok(())
}
