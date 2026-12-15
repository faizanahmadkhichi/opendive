//! The real screen, mouse and keyboard of the computer opendive runs on.
//!
//! This crate only translates: `opendive-core` decides what to do. Nothing here is tested by the
//! test suite, because a test must never move a real mouse; `examples/probe.rs` tries it by hand.

mod input;
mod screen;

pub use input::SystemInput;
pub use screen::SystemScreen;
