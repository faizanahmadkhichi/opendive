//! The two things opendive needs from a computer: a picture of the screen, and a pointer and
//! keyboard to use. Each operating system gives them in `opendive-platform`; tests use
//! [`crate::fakes`].

use thiserror::Error;

use crate::command::Button;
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
}

pub trait Screen {
    fn displays(&self) -> Result<Vec<Display>, DesktopError>;

    /// A picture of one display as it is now.
    fn capture(&self, display: &Display) -> Result<Frame, DesktopError>;
}

/// The mouse and keyboard. Places are in the units of [`Display`].
pub trait Input {
    fn move_to(&mut self, at: Point) -> Result<(), DesktopError>;

    /// Press and release a button where the pointer is.
    fn click(&mut self, button: Button) -> Result<(), DesktopError>;

    /// Turn the wheel by notches: a positive `dy` scrolls down, a positive `dx` right.
    fn scroll(&mut self, dx: i32, dy: i32) -> Result<(), DesktopError>;

    fn type_text(&mut self, text: &str) -> Result<(), DesktopError>;
}
