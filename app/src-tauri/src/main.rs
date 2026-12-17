//! The opendive desktop app: two windows and the commands they call.
//!
//! Nothing is decided here. `opendive-core` decides what a command does, `opendive-platform`
//! does it to the real computer, and this crate only joins them to the windows.

// A release build on Windows has no console window behind it.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod log;
mod overlay;
mod panel;
mod stop_key;
mod summon;
mod tray;

use tauri::plugin::TauriPlugin;
use tauri::{Manager, WindowEvent, Wry};
use tauri_plugin_global_shortcut::ShortcutState;

/// The window a person works in. Its label is also in `tauri.conf.json`,
/// `tauri.macos.conf.json`, which repeats the window with the frame of macOS, and `capabilities/`.
const PANEL: &str = "panel";

fn main() {
    // With no setup saved in the app, the keys of the model come from a `.env` file, here or in
    // a folder above. None is fine: they may already be in the environment, and a goal says so
    // when they are missing.
    let _ = dotenvy::dotenv();

    tauri::Builder::default()
        .plugin(shortcuts())
        .plugin(tauri_plugin_opener::init())
        .manage(commands::Desk::default())
        .manage(panel::Place::default())
        .invoke_handler(tauri::generate_handler![
            commands::mode,
            commands::set_mode,
            commands::model,
            commands::codex_state,
            commands::ollama_state,
            commands::settings,
            commands::save_settings,
            commands::forget_settings,
            commands::shortcut,
            commands::set_shortcut,
            commands::spent,
            commands::update,
            commands::get_update,
            commands::look,
            commands::send,
            commands::steer,
            commands::approve,
            commands::stop,
            commands::listen,
            commands::get_voice,
            commands::cancel_voice,
            commands::stop_listening,
            commands::open_logs
        ])
        .setup(|app| {
            commands::start_log(app.handle());
            overlay::open(app.handle())?;
            summon::start(app.handle());
            // The app is as good without its icon: the panel and the shortcut are still there.
            let _ = tray::open(app.handle());
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != PANEL {
                return;
            }
            match event {
                // Closing the panel ends the app, and with it whatever it was doing. The overlay
                // cannot be closed by hand: it goes when the panel does.
                WindowEvent::Destroyed => window.app_handle().exit(0),
                WindowEvent::Focused(false) => panel::left(window.app_handle()),
                _ => {}
            }
        })
        .build(tauri::generate_context!())
        .expect("opendive could not start")
        .run(|_app, _event| {
            // The icon in the Dock brings a hidden panel back.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = _event {
                panel::show(_app);
            }
        });
}

/// The keys heard anywhere on the computer: Esc while a goal is worked on, and the shortcut that
/// shows the panel.
fn shortcuts() -> TauriPlugin<Wry> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, pressed, event| {
            if event.state() != ShortcutState::Pressed {
                return;
            }
            if *pressed == stop_key::key() {
                commands::ask_to_stop(app);
            } else {
                panel::toggle(app);
            }
        })
        .build()
}
