//! What the panel can ask for. Each command is a few lines around a [`Session`] or an [`Agent`]:
//! the work, and its tests, are in `opendive-core`. `app/src/lib/tauri.ts` is the other end.

use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Instant;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use opendive_core::{Agent, Display, Ending, Event, Executor, FRAME_WIDTH, Mode, Session, Size, Step, Stop, Written};
use opendive_model::{ChatModel, Config};
use opendive_platform::{SystemInput, SystemScreen};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::{PANEL, overlay, stop_key};

/// How finely the panel's copy of the picture is kept, from 1 to 100.
const PREVIEW_QUALITY: u8 = 72;

/// The event the overlay listens for: one [`Step`].
const STEP: &str = "step";

/// The event the panel listens for: one [`Progress`].
const PROGRESS: &str = "progress";

type Desktop = Session<SystemScreen, SystemInput>;

/// The one session of the app: this computer's screen, mouse and keyboard.
pub struct Desk {
    session: Mutex<Desktop>,
    /// Stops the goal being worked on. It is apart from the session, which a run keeps locked.
    stop: Stop,
}

impl Default for Desk {
    fn default() -> Self {
        Self {
            session: Mutex::new(Session::new(SystemScreen, Executor::new(SystemInput))),
            stop: Stop::default(),
        }
    }
}

impl Desk {
    fn session(&self) -> MutexGuard<'_, Desktop> {
        // A command that panicked left nothing half-done in the session, so it is still good.
        self.session.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// A picture of the screen for the panel.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Shot {
    frame: Size,
    display: Display,
    /// The picture as an image URL.
    preview: String,
    took_ms: u64,
}

/// What the panel is told while something it sent is worked on.
#[derive(Clone, Copy, Serialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
enum Progress<'a> {
    /// The screen is being looked at and the model asked. `esc` says whether the Esc key will
    /// stop the run: another program may hold that key.
    Asking {
        turn: usize,
        esc: bool,
    },
    Step {
        step: &'a Step,
    },
    /// A line the model wrote that could not be carried out.
    Problem {
        line: &'a str,
        message: &'a str,
    },
    /// Someone asked the run to stop. It ends before its next command.
    Stopping,
}

#[tauri::command]
pub fn mode(desk: State<'_, Desk>) -> Mode {
    desk.session().mode()
}

#[tauri::command]
pub fn set_mode(desk: State<'_, Desk>, mode: Mode) {
    desk.session().set_mode(mode);
}

/// The model that goals are sent to, or why none is set up.
#[tauri::command]
pub fn model() -> Result<String, String> {
    Config::from_process().map(|config| config.model).map_err(|error| error.to_string())
}

// `async` keeps capturing and encoding off the thread that draws the windows.
#[tauri::command(async)]
pub fn look(desk: State<'_, Desk>) -> Result<Shot, String> {
    let started = Instant::now();
    let frame = desk.session().look(FRAME_WIDTH).map_err(|error| error.to_string())?;
    let took_ms = u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX);
    let jpeg = frame.jpeg(PREVIEW_QUALITY).map_err(|error| error.to_string())?;
    Ok(Shot {
        frame: frame.size(),
        display: frame.display(),
        preview: format!("data:image/jpeg;base64,{}", STANDARD.encode(jpeg)),
        took_ms,
    })
}

/// Takes what was written in the box. A line that is a command is carried out as it is; anything
/// else is a goal, which the model works on until it ends. Steps are sent as they happen; the
/// answer is how a goal ended, or nothing for a single command.
#[tauri::command(async)]
pub fn send(app: AppHandle, desk: State<'_, Desk>, line: String) -> Result<Option<Ending>, String> {
    let line = line.trim();
    let mut session = desk.session();
    match Written::read(line) {
        Written::Command(_) => {
            // The overlay shows where the pointer is going before anything moves.
            let aim = session.plan(line).map_err(|error| error.to_string())?;
            show(&app, &aim);
            let step = session.act(line).map_err(|error| error.to_string())?;
            took(&app, &step);
            return Ok(None);
        }
        // A slip of the hand is answered here: no picture of the screen is sent anywhere for it.
        Written::Mistyped(error) => return Err(error.to_string()),
        Written::Goal => {}
    }

    let config = Config::from_process().map_err(|error| error.to_string())?;
    // Esc stops the run from anywhere, for as long as the run lasts.
    let stop_key = stop_key::Held::take(&app);
    let esc = stop_key.works();
    let mut agent = Agent::new(ChatModel::over_http(config)).with_stop(desk.stop.clone());
    agent
        .run(&mut session, line, |event| match event {
            Event::Asking { turn } => tell(&app, Progress::Asking { turn, esc }),
            Event::Aim(step) => show(&app, step),
            Event::Step(step) => took(&app, step),
            Event::Problem { line, message } => tell(&app, Progress::Problem { line, message }),
        })
        .map(Some)
        .map_err(|error| error.to_string())
}

/// Ends the goal being worked on, before its next command.
#[tauri::command]
pub fn stop(app: AppHandle) {
    ask_to_stop(&app);
}

/// What the Stop button and the Esc key both do.
pub fn ask_to_stop(app: &AppHandle) {
    app.state::<Desk>().stop.ask();
    tell(app, Progress::Stopping);
}

/// A step that was carried out, or in dry-run only shown.
fn took(app: &AppHandle, step: &Step) {
    if step.performed {
        show(app, step);
    }
    tell(app, Progress::Step { step });
}

fn show(app: &AppHandle, step: &Step) {
    // A step is carried out whether or not the overlay could draw it.
    let _ = app.emit_to(overlay::LABEL, STEP, step);
}

fn tell(app: &AppHandle, progress: Progress<'_>) {
    // The same holds for the panel: its list is a record, not a condition.
    let _ = app.emit_to(PANEL, PROGRESS, progress);
}
