//! The real screen, mouse, keyboard and microphone of the computer opendive runs on.
//!
//! This crate only translates: `opendive-core` decides what to do. Nothing here is tested by the
//! test suite, because a test must never move a real mouse or open a real microphone;
//! `examples/probe.rs` tries it by hand.

mod input;
mod microphone;
mod screen;

pub use input::SystemInput;
pub use microphone::Listening;
pub use screen::SystemScreen;
