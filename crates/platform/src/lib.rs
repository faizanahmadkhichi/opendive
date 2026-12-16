//! The real screen, mouse, keyboard and microphone of the computer opendive runs on.
//!
//! This crate only translates: `opendive-core` decides what to do. Nothing here is tested by the
//! test suite, because a test must never move a real mouse or open a real microphone;
//! `examples/probe.rs` tries it by hand.

#[cfg(windows)]
mod controls;
mod input;
mod launcher;
mod microphone;
mod screen;

#[cfg(windows)]
pub use controls::SystemControls;
pub use input::SystemInput;
pub use launcher::SystemLauncher;
pub use microphone::Listening;
pub use screen::SystemScreen;

/// The controls of the window in front are read on Windows only, so far.
#[cfg(not(windows))]
pub type SystemControls = opendive_core::controls::NoControls;
