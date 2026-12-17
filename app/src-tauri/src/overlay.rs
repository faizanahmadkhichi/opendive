//! The overlay: a see-through window over the whole desktop, every display, where opendive
//! draws its own pointer
//! and says what it is doing. Clicks pass through it, and it is left out of pictures of the
//! screen, so a model never sees it.

use tauri::{AppHandle, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};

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

    // The whole desktop, so a place drawn as a fraction of the picture of every display
    // lands where it should on whichever display it falls.
    let monitors = app.available_monitors()?;
    if let (Some(left), Some(top), Some(right), Some(bottom)) = (
        monitors.iter().map(|monitor| monitor.position().x).min(),
        monitors.iter().map(|monitor| monitor.position().y).min(),
        monitors
            .iter()
            .map(|monitor| monitor.position().x + monitor.size().width as i32)
            .max(),
        monitors
            .iter()
            .map(|monitor| monitor.position().y + monitor.size().height as i32)
            .max(),
    ) {
        window.set_position(PhysicalPosition::new(left, top))?;
        window.set_size(PhysicalSize::new((right - left) as u32, (bottom - top) as u32))?;
    }
    window.set_ignore_cursor_events(true)?;
    window.show()
}
