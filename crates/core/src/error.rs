//! Everything that can stop a command, each with a message a person can act on.

use thiserror::Error;

use crate::command::ParseError;
use crate::desktop::DesktopError;
use crate::geometry::OutsideFrame;
use crate::launch::OpenError;
use crate::model::ModelError;

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum Error {
    #[error(transparent)]
    Parse(#[from] ParseError),
    #[error(transparent)]
    OutsideFrame(#[from] OutsideFrame),
    #[error("Look at the screen first: this command points at a place on it.")]
    NoFrame,
    #[error("#{0} is not in the list of controls. Use a number from the list, or a place on the picture.")]
    NotListed(u32),
    /// Nothing was done: the control may no longer be what the model meant.
    #[error("the {0} is not as it was listed: it is gone, covered or disabled, or has moved or changed. Look at the screen again.")]
    Stale(String),
    /// The person said yes, but not to what is there now.
    #[error("the screen changed while the person was asked, so it was left. Look at the screen again.")]
    Changed,
    #[error(transparent)]
    Open(#[from] OpenError),
    #[error(transparent)]
    Desktop(#[from] DesktopError),
    #[error(transparent)]
    Model(#[from] ModelError),
}
