//! Everything that can stop a command, each with a message a person can act on.

use thiserror::Error;

use crate::command::ParseError;
use crate::desktop::DesktopError;
use crate::geometry::OutsideFrame;
use crate::model::ModelError;

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum Error {
    #[error(transparent)]
    Parse(#[from] ParseError),
    #[error(transparent)]
    OutsideFrame(#[from] OutsideFrame),
    #[error("Look at the screen first: this command points at a place on it.")]
    NoFrame,
    #[error(transparent)]
    Desktop(#[from] DesktopError),
    #[error(transparent)]
    Model(#[from] ModelError),
}
