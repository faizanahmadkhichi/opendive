//! Mouse and keyboard input with `enigo`.

use enigo::{Axis, Coordinate, Direction, Enigo, Keyboard, Mouse, Settings};
use opendive_core::{Button, DesktopError, Input, Point};

/// The real mouse and keyboard.
///
/// It holds nothing: each request opens its own connection to the system. That keeps it safe to
/// move between threads on every system, and a connection costs far less than the input it sends.
#[derive(Debug, Clone, Copy, Default)]
pub struct SystemInput;

impl Input for SystemInput {
    fn move_to(&mut self, at: Point) -> Result<(), DesktopError> {
        connect()?.move_mouse(at.x, at.y, Coordinate::Abs).map_err(failed)
    }

    fn click(&mut self, button: Button) -> Result<(), DesktopError> {
        let button = match button {
            Button::Left => enigo::Button::Left,
            Button::Right => enigo::Button::Right,
            Button::Middle => enigo::Button::Middle,
        };
        connect()?.button(button, Direction::Click).map_err(failed)
    }

    fn scroll(&mut self, dx: i32, dy: i32) -> Result<(), DesktopError> {
        let mut enigo = connect()?;
        if dy != 0 {
            enigo.scroll(dy, Axis::Vertical).map_err(failed)?;
        }
        if dx != 0 {
            enigo.scroll(dx, Axis::Horizontal).map_err(failed)?;
        }
        Ok(())
    }

    fn type_text(&mut self, text: &str) -> Result<(), DesktopError> {
        connect()?.text(text).map_err(failed)
    }
}

fn connect() -> Result<Enigo, DesktopError> {
    Enigo::new(&Settings::default()).map_err(failed)
}

fn failed(error: impl std::fmt::Display) -> DesktopError {
    DesktopError::Input(error.to_string())
}
