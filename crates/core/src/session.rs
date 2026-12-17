//! One screen and one pointer, used together: look at the screen, then act on what was seen.

use crate::command::Command;
use crate::desktop::{DesktopError, Input, Screen};
use crate::error::Error;
use crate::executor::{Executor, Mode, Step};
use crate::frame::Frame;
use crate::gate::Danger;
use crate::geometry::{FrameMap, Point};

/// The widest picture of one display that is looked at. With several displays the picture
/// is that much wider for each of them, so none of them is pictured smaller for the others
/// being there. Commands point at its pixels.
pub const FRAME_WIDTH: u32 = 1280;

pub struct Session<S, I> {
    screen: S,
    executor: Executor<I>,
    /// The last frame looked at: the one a command's places are on.
    map: Option<FrameMap>,
}

impl<S: Screen, I: Input> Session<S, I> {
    pub fn new(screen: S, executor: Executor<I>) -> Self {
        Self {
            screen,
            executor,
            map: None,
        }
    }

    pub fn mode(&self) -> Mode {
        self.executor.mode()
    }

    pub fn set_mode(&mut self, mode: Mode) {
        self.executor.set_mode(mode);
    }

    /// A picture of the whole desktop, every display in its place, at most `max_width` wide
    /// for each display there is. Commands that follow point at places on this picture, on
    /// whichever display they fall.
    pub fn look(&mut self, max_width: u32) -> Result<Frame, Error> {
        let displays = self.screen.displays()?;
        if displays.is_empty() {
            return Err(DesktopError::NoDisplay.into());
        }
        let mut frames = Vec::with_capacity(displays.len());
        for display in &displays {
            // In the display's own units, so displays pictured at different densities
            // still line up in one picture.
            frames.push(self.screen.capture(display)?.resized_to(display.size));
        }
        let wide = max_width.saturating_mul(u32::try_from(displays.len()).unwrap_or(u32::MAX));
        let frame = Frame::stitched(frames)?.fit_width(wide);
        self.map = Some(FrameMap {
            frame: frame.size(),
            display: frame.display(),
        });
        self.executor.forget_controls();
        Ok(frame)
    }

    /// The controls of the window in front, one a line, with their places on the last picture.
    /// Commands that follow can name them by number. Empty when they cannot be read.
    pub fn list_controls(&mut self) -> String {
        match &self.map {
            Some(map) => self.executor.list_controls(map),
            None => String::new(),
        }
    }

    /// Where the pointer is now, in the display's units.
    pub fn pointer(&mut self) -> Result<Point, Error> {
        self.executor.pointer()
    }

    /// Whether the person is holding a key down now.
    pub fn typing(&mut self) -> Result<bool, Error> {
        self.executor.typing()
    }

    /// Where a command line would act, without acting.
    pub fn plan(&self, line: &str) -> Result<Step, Error> {
        let command: Command = line.parse()?;
        self.executor.plan(&command, self.map.as_ref())
    }

    /// What is risky about a command line as things are now, or nothing when the person need not be
    /// asked. Never anything in dry-run, which touches nothing.
    pub fn weigh(&mut self, line: &str) -> Result<Option<Danger>, Error> {
        let command: Command = line.parse()?;
        self.executor.weigh(&command, self.map.as_ref())
    }

    /// Gives the keyboard back to the window it was in before the person answered in opendive's. Whether
    /// opendive no longer has it.
    pub fn give_back(&mut self) -> bool {
        self.executor.give_back()
    }

    /// Carries a command line out, or in dry-run only says where it would act.
    pub fn act(&mut self, line: &str) -> Result<Step, Error> {
        let command: Command = line.parse()?;
        self.executor.run(&command, self.map.as_ref())
    }
}
