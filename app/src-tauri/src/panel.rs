//! Shows the panel and hides it again, for the shortcut and the tray icon. A hidden panel keeps
//! its place, and everything in it goes on.
//!
//! None of this starts, stops or pauses a goal. While one is worked on the panel comes to the
//! front without taking the keyboard: what the goal types must go where it was going.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

use crate::{PANEL, commands};

/// The event that tells the panel what to open with: [`BOX`] or [`SETTINGS`].
const OPEN: &str = "open";
/// The cursor goes in the command box.
const BOX: &str = "box";
const SETTINGS: &str = "settings";

/// Pressing the tray icon takes the keyboard from the panel first, and on Windows the icon may be
/// behind an arrow that is pressed before it. A panel that had the keyboard this short a time ago
/// still counts as the window in front.
const JUST_LEFT: Duration = Duration::from_secs(3);

#[derive(Default)]
pub struct Place {
    /// The panel was brought to the front without the keyboard, and not hidden since.
    raised: AtomicBool,
    /// When the panel last lost the keyboard.
    left: Mutex<Option<Instant>>,
}

#[derive(Debug, PartialEq, Eq)]
enum Next {
    Hide,
    /// To the front, with the keyboard.
    Focus,
    /// To the front, without it.
    Raise,
}

fn next(focused: bool, raised: bool, working: bool) -> Next {
    match (focused, raised, working) {
        (true, _, _) | (_, true, true) => Next::Hide,
        (_, _, true) => Next::Raise,
        (_, _, false) => Next::Focus,
    }
}

/// The shortcut was pressed: hides the panel when it is the window in front, or else shows it.
pub fn toggle(app: &AppHandle) {
    switch(app, false);
}

/// The tray icon was pressed, which does the same.
pub fn toggle_from_tray(app: &AppHandle) {
    let left = *app.state::<Place>().left.lock().unwrap_or_else(PoisonError::into_inner);
    switch(app, left.is_some_and(|left| left.elapsed() < JUST_LEFT));
}

fn switch(app: &AppHandle, just_left: bool) {
    let Some(panel) = app.get_webview_window(PANEL) else { return };
    let shown = shown(&panel);
    let focused = shown && (just_left || panel.is_focused().unwrap_or(false));
    let raised = shown && app.state::<Place>().raised.load(Ordering::Relaxed);
    match next(focused, raised, commands::working(app)) {
        Next::Hide => {
            app.state::<Place>().raised.store(false, Ordering::Relaxed);
            let _ = panel.hide();
        }
        Next::Focus | Next::Raise => show(app),
    }
}

/// Brings the panel to the front, with the cursor in the command box unless a goal is worked on.
pub fn show(app: &AppHandle) {
    let Some(panel) = app.get_webview_window(PANEL) else { return };
    if commands::working(app) {
        return raise(app);
    }
    // A window that cannot be shown leaves nothing better to do here than go on.
    let _ = panel.show();
    let _ = panel.unminimize();
    let _ = panel.set_focus();
    let _ = app.emit_to(PANEL, OPEN, BOX);
}

/// Brings the panel to the front with its settings open.
pub fn show_settings(app: &AppHandle) {
    show(app);
    let _ = app.emit_to(PANEL, OPEN, SETTINGS);
}

/// Shows the panel if it is hidden, without taking the keyboard.
pub fn unhide(app: &AppHandle) {
    if let Some(panel) = app.get_webview_window(PANEL)
        && !panel.is_visible().unwrap_or(true)
    {
        raise(app);
    }
}

/// The panel lost the keyboard.
pub fn left(app: &AppHandle) {
    *app.state::<Place>().left.lock().unwrap_or_else(PoisonError::into_inner) = Some(Instant::now());
}

/// Brings the panel in front of every window, without taking the keyboard.
pub fn raise(app: &AppHandle) {
    let Some(panel) = app.get_webview_window(PANEL) else { return };
    app.state::<Place>().raised.store(true, Ordering::Relaxed);
    // A window that cannot have the keyboard does not take it by being shown.
    let _ = panel.set_focusable(false);
    let _ = panel.show();
    let _ = panel.unminimize();
    // Above every window for a moment is in front of them all afterwards.
    let _ = panel.set_always_on_top(true);
    let _ = panel.set_always_on_top(false);
    let _ = panel.set_focusable(true);
}

fn shown(panel: &WebviewWindow) -> bool {
    panel.is_visible().unwrap_or(false) && !panel.is_minimized().unwrap_or(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_window_in_front_is_hidden_and_any_other_is_shown() {
        assert_eq!(next(true, false, false), Next::Hide);
        assert_eq!(next(false, false, false), Next::Focus);
        // Raised during a goal that has since ended: it may be behind other windows by now.
        assert_eq!(next(false, true, false), Next::Focus);
    }

    #[test]
    fn while_a_goal_is_worked_on_the_keyboard_is_left_alone() {
        assert_eq!(next(false, false, true), Next::Raise);
        assert_eq!(next(false, true, true), Next::Hide);
        assert_eq!(next(true, false, true), Next::Hide);
    }
}
