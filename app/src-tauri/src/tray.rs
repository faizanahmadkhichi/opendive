//! The icon in the tray, or in the menu bar on macOS. A press shows or hides the panel, and its
//! menu does the rest when the shortcut is taken or the panel is hidden.

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};

use crate::{commands, panel};

const SHOW: &str = "show";
const STOP: &str = "stop";
const SETTINGS: &str = "settings";
const QUIT: &str = "quit";

/// The choices that depend on whether a goal is worked on.
struct Choices {
    stop: MenuItem<Wry>,
    settings: MenuItem<Wry>,
}

pub fn open(app: &AppHandle) -> tauri::Result<()> {
    let item = |id, text, enabled| MenuItem::with_id(app, id, text, enabled, None::<&str>);
    let stop = item(STOP, "Stop", false)?;
    let settings = item(SETTINGS, "Settings", true)?;
    let menu = Menu::with_items(app, &[&item(SHOW, "Show", true)?, &stop, &settings, &item(QUIT, "Quit", true)?])?;
    let mut tray = TrayIconBuilder::new()
        .tooltip("opendive")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            SHOW => panel::show(app),
            STOP => commands::ask_to_stop(app),
            SETTINGS => panel::show_settings(app),
            QUIT => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                panel::toggle_from_tray(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    app.manage(Choices { stop, settings });
    Ok(())
}

/// A goal started or ended. Only while one is worked on is there something to stop, and only
/// the rest of the time can the settings be changed.
pub fn working(app: &AppHandle, working: bool) {
    if let Some(choices) = app.try_state::<Choices>() {
        let _ = choices.stop.set_enabled(working);
        let _ = choices.settings.set_enabled(!working);
    }
}
