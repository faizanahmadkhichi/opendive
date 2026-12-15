//! Turns a command into mouse and keyboard input, or only shows where it would act.

use std::time::Duration;

use serde::{Deserialize, Serialize};

use crate::command::Command;
use crate::desktop::Input;
use crate::error::Error;
use crate::geometry::{FrameMap, Point, Spot};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Mode {
    /// Works out where each command would act and touches nothing.
    #[default]
    DryRun,
    /// Uses the real mouse and keyboard.
    Drive,
}

/// One command, where it acts, and whether it was carried out.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Step {
    /// The command as one line.
    pub line: String,
    pub command: Command,
    /// Where it acts on the screen, in the display's units.
    pub at: Option<Point>,
    /// The same place for the overlay.
    pub spot: Option<Spot>,
    /// False in dry-run: nothing was moved, clicked or typed.
    pub performed: bool,
}

/// The longest one `wait` holds things up, whatever the command asks for.
pub const MAX_WAIT: Duration = Duration::from_secs(10);

pub struct Executor<I> {
    input: I,
    mode: Mode,
    pause: Box<dyn FnMut(Duration) + Send>,
}

impl<I: Input> Executor<I> {
    /// Starts in dry-run.
    pub fn new(input: I) -> Self {
        Self {
            input,
            mode: Mode::default(),
            pause: Box::new(std::thread::sleep),
        }
    }

    /// Replaces how `wait` passes the time. Tests record the wait instead of sleeping.
    pub fn with_pause(mut self, pause: impl FnMut(Duration) + Send + 'static) -> Self {
        self.pause = Box::new(pause);
        self
    }

    pub fn mode(&self) -> Mode {
        self.mode
    }

    pub fn set_mode(&mut self, mode: Mode) {
        self.mode = mode;
    }

    /// Where the pointer is now, in the display's units.
    pub fn pointer(&mut self) -> Result<Point, Error> {
        Ok(self.input.pointer()?)
    }

    /// Where a command would act, without acting. `map` is the frame the command's place is on.
    pub fn plan(&self, command: &Command, map: Option<&FrameMap>) -> Result<Step, Error> {
        let (at, spot) = match command.at() {
            Some(place) => {
                let map = map.ok_or(Error::NoFrame)?;
                (Some(map.to_screen(place)?), Some(map.spot(place)?))
            }
            None => (None, None),
        };
        // Both ends of a drag are on the picture before anything moves.
        drag_end(command, map)?;
        Ok(Step {
            line: command.to_string(),
            command: command.clone(),
            at,
            spot,
            performed: false,
        })
    }

    /// Carries a command out in drive mode. In dry-run this is [`Executor::plan`].
    pub fn run(&mut self, command: &Command, map: Option<&FrameMap>) -> Result<Step, Error> {
        let mut step = self.plan(command, map)?;
        if self.mode == Mode::DryRun {
            return Ok(step);
        }
        if let Some(at) = step.at {
            self.input.move_to(at)?;
        }
        match command {
            Command::Move { .. } | Command::Ask { .. } | Command::Done { .. } => {}
            Command::Click { button, count, .. } => {
                for _ in 0..*count {
                    self.input.click(*button)?;
                }
            }
            Command::Drag { .. } => {
                if let (Some(from), Some(to)) = (step.at, drag_end(command, map)?) {
                    self.input.drag(from, to)?;
                }
            }
            Command::Scroll { dx, dy, .. } => self.input.scroll(*dx, *dy)?,
            Command::Type { text } => self.input.type_text(text)?,
            Command::Key { keys } => self.input.press(keys)?,
            Command::Wait { ms } => (self.pause)(Duration::from_millis(*ms).min(MAX_WAIT)),
        }
        step.performed = true;
        Ok(step)
    }
}

/// Where a drag ends on the screen. Nothing for a command that is not a drag.
fn drag_end(command: &Command, map: Option<&FrameMap>) -> Result<Option<Point>, Error> {
    match command {
        Command::Drag { to, .. } => Ok(Some(map.ok_or(Error::NoFrame)?.to_screen(*to)?)),
        _ => Ok(None),
    }
}
