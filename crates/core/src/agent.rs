//! A goal, worked on turn by turn: look at the screen, ask the model for the next commands,
//! carry them out, and look again.

use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use serde::Serialize;

use crate::command::Command;
use crate::desktop::{Input, Screen};
use crate::error::Error;
use crate::executor::{Mode, Step};
use crate::model::{Ask, Model, Turn};
use crate::prompt::{MAX_LINES, command_lines};
use crate::session::{FRAME_WIDTH, Session};

/// The most turns one goal gets before the run gives up.
pub const MAX_TURNS: usize = 25;

/// How long the screen is left to change after a turn's commands, before it is looked at again.
pub const SETTLE: Duration = Duration::from_millis(700);

/// A way to stop a run from somewhere else, such as a button. A clone stops the same run.
#[derive(Debug, Clone, Default)]
pub struct Stop(Arc<AtomicBool>);

impl Stop {
    /// The run ends before its next command.
    pub fn ask(&self) {
        self.0.store(true, Ordering::SeqCst);
    }

    pub fn asked(&self) -> bool {
        self.0.load(Ordering::SeqCst)
    }

    fn clear(&self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

/// What a run tells whoever is watching it, as it happens.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Event<'a> {
    /// The screen is being looked at and the model asked. Turns count from 1.
    Asking { turn: usize },
    /// Where the next command will act, before it does.
    Aim(&'a Step),
    /// A command, carried out or in dry-run only shown.
    Step(&'a Step),
    /// A line that could not be carried out. The model is told, and tries again next turn.
    Problem { line: &'a str, message: &'a str },
}

/// How a run ended.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "reason", rename_all = "kebab-case")]
pub enum Ending {
    /// The model said the goal was reached, or could not be.
    Done { summary: String },
    /// Dry-run: the first turn's commands were shown and nothing was touched.
    Shown,
    /// Someone asked it to stop.
    Stopped,
    /// It used every turn it had without finishing.
    OutOfTurns,
}

pub struct Agent<M> {
    model: M,
    max_turns: usize,
    settle: Duration,
    pause: Box<dyn FnMut(Duration) + Send>,
    stop: Stop,
}

impl<M: Model> Agent<M> {
    pub fn new(model: M) -> Self {
        Self {
            model,
            max_turns: MAX_TURNS,
            settle: SETTLE,
            pause: Box::new(std::thread::sleep),
            stop: Stop::default(),
        }
    }

    pub fn with_max_turns(mut self, max_turns: usize) -> Self {
        self.max_turns = max_turns;
        self
    }

    /// Replaces how the time between turns is passed. Tests record it instead of sleeping.
    pub fn with_pause(mut self, pause: impl FnMut(Duration) + Send + 'static) -> Self {
        self.pause = Box::new(pause);
        self
    }

    /// Stops this agent's runs. Keep a clone where a person can reach it.
    pub fn with_stop(mut self, stop: Stop) -> Self {
        self.stop = stop;
        self
    }

    /// Works on a goal until the model says it is done, someone stops it, or the turns run out.
    /// In dry-run it stops after the first turn, because nothing on the screen will change.
    pub fn run<S: Screen, I: Input>(
        &mut self,
        session: &mut Session<S, I>,
        goal: &str,
        mut on: impl FnMut(Event<'_>),
    ) -> Result<Ending, Error> {
        // A stop asked for during the last run is not meant for this one.
        self.stop.clear();
        let mut past: Vec<Turn> = Vec::new();
        for turn in 1..=self.max_turns {
            on(Event::Asking { turn });
            let picture = session.look(FRAME_WIDTH)?;
            let reply = self.model.next(&Ask {
                goal,
                picture: &picture,
                past: &past,
            })?;

            let mut results = Vec::new();
            for line in command_lines(&reply).take(MAX_LINES) {
                if self.stop.asked() {
                    return Ok(Ending::Stopped);
                }
                // `done` after other commands was written before their effect could be seen.
                // It is passed over: the model looks at the screen again and can say it then.
                if !results.is_empty() && is_done(line) {
                    break;
                }
                match carry_out(session, line, &mut on) {
                    Ok(step) => {
                        if let Command::Done { summary } = step.command {
                            return Ok(Ending::Done { summary });
                        }
                        results.push(format!("{line} (carried out)"));
                    }
                    // The computer itself failed: another turn would fail the same way.
                    Err(error @ Error::Desktop(_)) => return Err(error),
                    Err(error) => {
                        let message = error.to_string();
                        on(Event::Problem { line, message: &message });
                        results.push(format!("{line} (not carried out: {message})"));
                        // The lines after it were written as if this one had worked.
                        break;
                    }
                }
            }
            if self.stop.asked() {
                return Ok(Ending::Stopped);
            }
            if session.mode() == Mode::DryRun {
                return Ok(Ending::Shown);
            }
            if results.is_empty() {
                results.push("(the reply had no command in it)".to_owned());
            }
            past.push(Turn { reply, results });
            (self.pause)(self.settle);
        }
        Ok(Ending::OutOfTurns)
    }
}

fn is_done(line: &str) -> bool {
    matches!(line.parse(), Ok(Command::Done { .. }))
}

fn carry_out<S: Screen, I: Input>(session: &mut Session<S, I>, line: &str, on: &mut impl FnMut(Event<'_>)) -> Result<Step, Error> {
    let aim = session.plan(line)?;
    on(Event::Aim(&aim));
    let step = session.act(line)?;
    on(Event::Step(&step));
    Ok(step)
}
