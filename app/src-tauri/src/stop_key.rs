//! Esc, anywhere on the computer, stops the goal being worked on.
//!
//! The key is held only while a goal is worked on. The rest of the time Esc belongs to whatever
//! program is in front.

use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Wry};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Shortcut, ShortcutState};

use crate::commands;

/// The part of the app that hears the key. Add it once, when the app is built.
pub fn plugin() -> TauriPlugin<Wry> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, _key, event| {
            if event.state() == ShortcutState::Pressed {
                commands::ask_to_stop(app);
            }
        })
        .build()
}

fn key() -> Shortcut {
    Shortcut::new(None, Code::Escape)
}

/// Esc, held for as long as this lives, and given back when it is dropped, however the goal ends.
pub struct Held {
    app: AppHandle,
    held: bool,
}

impl Held {
    /// Takes the key. Another program may already hold it: then the run goes on without it, and
    /// [`Held::works`] says so.
    pub fn take(app: &AppHandle) -> Self {
        Self {
            app: app.clone(),
            held: app.global_shortcut().register(key()).is_ok(),
        }
    }

    /// Whether pressing Esc will stop the run.
    pub fn works(&self) -> bool {
        self.held
    }
}

impl Drop for Held {
    fn drop(&mut self) {
        if self.held {
            // If it cannot be given back now, it is when the app closes.
            let _ = self.app.global_shortcut().unregister(key());
        }
    }
}
