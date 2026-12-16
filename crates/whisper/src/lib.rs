//! Writes down what was said, on this computer: for whoever has no key for a model that does it
//! over the network.
//!
//! [`Whisper`] is the model at work, read from one file. The file is not part of the app:
//! [`download`] gets it once, for those who want it.

pub mod download;
mod file;
mod language;
mod whisper;

use thiserror::Error;

pub use whisper::Whisper;

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum WhisperError {
    #[error("The voice download did not finish: {0}")]
    Download(String),
    #[error("The voice file could not be read: {0}")]
    File(String),
    #[error("What was said could not be written down: {0}")]
    Failed(String),
}
