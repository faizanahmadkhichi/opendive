//! What opendive does with a screen and a pointer.
//!
//! Nothing here calls the operating system. The screen and the mouse are the [`Screen`] and
//! [`Input`] traits: `opendive-platform` has the real ones, and [`fakes`] has stand-ins for tests.

pub mod command;
pub mod desktop;
pub mod error;
pub mod executor;
pub mod fakes;
pub mod frame;
pub mod geometry;
pub mod session;

pub use command::{Button, Command, ParseError};
pub use desktop::{DesktopError, Input, Screen};
pub use error::Error;
pub use executor::{Executor, Mode, Step};
pub use frame::Frame;
pub use geometry::{Display, FrameMap, OutsideFrame, Point, Size, Spot};
pub use session::Session;
