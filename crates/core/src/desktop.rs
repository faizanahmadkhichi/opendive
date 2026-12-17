//! The two things opendive needs from a computer: a picture of the screen, and a pointer and
//! keyboard to use. Each operating system gives them in `opendive-platform`; tests use
//! [`crate::fakes`].

use thiserror::Error;

use crate::command::{Button, Key};
use crate::frame::Frame;
use crate::geometry::{Display, Point};

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum DesktopError {
    #[error("No display was found.")]
    NoDisplay,
    #[error("The screen could not be captured: {0}")]
    Capture(String),
    #[error("The mouse or keyboard could not be used: {0}")]
    Input(String),
    #[error("No microphone was found.")]
    NoMicrophone,
    #[error("The microphone could not be used: {0}")]
    Microphone(String),
}

pub trait Screen {
    fn displays(&self) -> Result<Vec<Display>, DesktopError>;

    /// A picture of one display as it is now.
    fn capture(&self, display: &Display) -> Result<Frame, DesktopError>;
}

/// The mouse and keyboard. Places are in the units of [`Display`].
pub trait Input {
    fn move_to(&mut self, at: Point) -> Result<(), DesktopError>;

    /// Where the pointer is now.
    fn pointer(&mut self) -> Result<Point, DesktopError>;

    /// Whether a key is held down now. The run's own keys are let go as soon as they are
    /// pressed, so a key still down between commands is the person's: they are typing, and
    /// the run waits, as it does for the mouse. Where the system cannot say, this is false.
    fn typing(&mut self) -> Result<bool, DesktopError> {
        Ok(false)
    }

    /// Press and release a button where the pointer is.
    fn click(&mut self, button: Button) -> Result<(), DesktopError>;

    /// Hold the left button down at `from`, where the pointer already is, move to `to`, and let
    /// go. The button comes up again even when the move fails.
    fn drag(&mut self, from: Point, to: Point) -> Result<(), DesktopError>;

    /// Turn the wheel by notches: a positive `dy` scrolls down, a positive `dx` right.
    fn scroll(&mut self, dx: i32, dy: i32) -> Result<(), DesktopError>;

    fn type_text(&mut self, text: &str) -> Result<(), DesktopError>;

    /// Press keys together, as a shortcut is pressed: they go down in order and come up in
    /// reverse. Every key that went down comes up again, even when a later one fails.
    fn press(&mut self, keys: &[Key]) -> Result<(), DesktopError>;
}
