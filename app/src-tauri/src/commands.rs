//! What the panel can ask for. Each command is a few lines around a [`Session`]: the work, and
//! its tests, are in `opendive-core`. `app/src/lib/tauri.ts` is the other end.

use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Instant;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use opendive_core::{Display, Executor, Mode, Session, Size, Step};
use opendive_platform::{SystemInput, SystemScreen};
use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use crate::overlay;

/// The widest picture of the screen that is looked at. Commands point at its pixels.
const FRAME_WIDTH: u32 = 1280;

/// How finely the panel's copy of the picture is kept, from 1 to 100.
const PREVIEW_QUALITY: u8 = 72;

/// The event the overlay listens for: one [`Step`].
const STEP: &str = "step";

type Desktop = Session<SystemScreen, SystemInput>;

/// The one session of the app: this computer's screen, mouse and keyboard.
pub struct Desk(Mutex<Desktop>);

impl Default for Desk {
    fn default() -> Self {
        Self(Mutex::new(Session::new(SystemScreen, Executor::new(SystemInput))))
    }
}

impl Desk {
    fn session(&self) -> MutexGuard<'_, Desktop> {
        // A command that panicked left nothing half-done in the session, so it is still good.
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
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

#[tauri::command]
pub fn mode(desk: State<'_, Desk>) -> Mode {
    desk.session().mode()
}

#[tauri::command]
pub fn set_mode(desk: State<'_, Desk>, mode: Mode) {
    desk.session().set_mode(mode);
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

#[tauri::command(async)]
pub fn act(app: AppHandle, desk: State<'_, Desk>, line: String) -> Result<Step, String> {
    let mut session = desk.session();
    // The overlay shows where the pointer is going before anything moves.
    let plan = session.plan(&line).map_err(|error| error.to_string())?;
    show(&app, &plan);
    let step = session.act(&line).map_err(|error| error.to_string())?;
    if step.performed {
        show(&app, &step);
    }
    Ok(step)
}

fn show(app: &AppHandle, step: &Step) {
    // A step is carried out whether or not the overlay could draw it.
    let _ = app.emit_to(overlay::LABEL, STEP, step);
}
