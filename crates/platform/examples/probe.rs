//! Tries the real screen and mouse by hand.
//!
//! ```sh
//! cargo run -p opendive-platform --example probe -- displays
//! cargo run -p opendive-platform --example probe -- shot screen.png [max width]
//! cargo run -p opendive-platform --example probe -- act "move 640 360"      # dry-run
//! cargo run -p opendive-platform --example probe -- drive "click 640 360"   # really clicks
//! ```
//!
//! `act` and `drive` point at places on a 1280-wide picture of the main display.

use std::process::ExitCode;
use std::time::Instant;

use opendive_core::{Executor, Mode, Screen, Session};
use opendive_platform::{SystemInput, SystemScreen};

/// The width of the picture `act` and `drive` point at.
const FRAME_WIDTH: u32 = 1280;

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    match run(&args) {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("{message}");
            ExitCode::FAILURE
        }
    }
}

fn run(args: &[&str]) -> Result<(), String> {
    let mut session = Session::new(SystemScreen, Executor::new(SystemInput));
    match args {
        ["displays"] => {
            for display in SystemScreen.displays().map_err(|error| error.to_string())? {
                println!("{display:?}");
            }
        }
        ["shot", path, rest @ ..] => {
            let max_width = rest
                .first()
                .map_or(Ok(u32::MAX), |width| width.parse())
                .map_err(|_| "The width must be a number.")?;
            let started = Instant::now();
            let frame = session.look(max_width).map_err(|error| error.to_string())?;
            let took = started.elapsed();
            std::fs::write(path, frame.png().map_err(|error| error.to_string())?).map_err(|error| error.to_string())?;
            let size = frame.size();
            println!("{}×{} in {} ms, saved to {path}", size.width, size.height, took.as_millis());
        }
        [mode @ ("act" | "drive"), line] => {
            session.set_mode(if *mode == "drive" { Mode::Drive } else { Mode::DryRun });
            session.look(FRAME_WIDTH).map_err(|error| error.to_string())?;
            let step = session.act(line).map_err(|error| error.to_string())?;
            println!("{step:?}");
        }
        _ => return Err("Use: probe displays | shot FILE [MAX WIDTH] | act \"COMMAND\" | drive \"COMMAND\"".into()),
    }
    Ok(())
}
