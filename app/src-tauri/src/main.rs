//! The opendive desktop app: two windows and the commands they call.
//!
//! Nothing is decided here. `opendive-core` decides what a command does, `opendive-platform`
//! does it to the real computer, and this crate only joins them to the windows.

// A release build on Windows has no console window behind it.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod overlay;
mod stop_key;

use tauri::{Manager, WindowEvent};

/// The window a person works in. Its label is also in `tauri.conf.json` and `capabilities/`.
const PANEL: &str = "panel";

fn main() {
    // With no setup saved in the app, the keys of the model come from a `.env` file, here or in
    // a folder above. None is fine: they may already be in the environment, and a goal says so
    // when they are missing.
    let _ = dotenvy::dotenv();

    tauri::Builder::default()
        .plugin(stop_key::plugin())
        .plugin(tauri_plugin_opener::init())
        .manage(commands::Desk::default())
        .invoke_handler(tauri::generate_handler![
            commands::mode,
            commands::set_mode,
            commands::model,
            commands::codex_state,
            commands::settings,
            commands::save_settings,
            commands::forget_settings,
            commands::spent,
            commands::update,
            commands::get_update,
            commands::look,
            commands::send,
            commands::steer,
            commands::stop,
            commands::listen,
            commands::get_voice,
            commands::cancel_voice,
            commands::stop_listening
        ])
        .setup(|app| {
            overlay::open(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // The overlay cannot be closed by hand: it goes when the panel does.
            if window.label() == PANEL && matches!(event, WindowEvent::Destroyed) {
                window.app_handle().exit(0);
            }
        })
        .run(tauri::generate_context!())
        .expect("opendive could not start");
}
