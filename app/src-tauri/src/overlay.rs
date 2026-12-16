//! The overlay: a see-through window over the main display, where opendive draws its own pointer
//! and says what it is doing. Clicks pass through it, and it is left out of pictures of the
//! screen, so a model never sees it.

use tauri::{AppHandle, WebviewUrl, WebviewWindowBuilder};

/// The overlay window's label. It is also in `capabilities/overlay.json`.
pub const LABEL: &str = "overlay";

/// Set to `1` to let the overlay show in screenshots and recordings, to make a picture of it.
const SHOW_IN_CAPTURES: &str = "OPENDIVE_OVERLAY_IN_CAPTURES";

pub fn open(app: &AppHandle) -> tauri::Result<()> {
    let hidden_from_captures = std::env::var(SHOW_IN_CAPTURES).is_ok_and(|value| value == "1").eq(&false);
    let window = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("overlay.html".into()))
        .title("opendive overlay")
        .transparent(true)
        .decorations(false)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        // When the window in front goes away the system picks another for the keyboard. Never this one.
        .focusable(false)
        .content_protected(hidden_from_captures)
        // Shown once it is in place, so it never flashes as a small window.
        .visible(false)
        .build()?;

    if let Some(monitor) = app.primary_monitor()? {
        window.set_position(*monitor.position())?;
        window.set_size(*monitor.size())?;
    }
    window.set_ignore_cursor_events(true)?;
    window.show()
}
