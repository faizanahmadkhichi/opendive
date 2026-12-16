//! The controls of the window in front, as the system names them: buttons, fields, links. A model
//! is given them as a numbered list and can act on one by its number, with no guess at a pixel.

use std::fmt::{self, Write};

use crate::gate::{Front, Target};
use crate::geometry::{Bounds, Display, FrameMap, Point};

/// The most controls in one list. A page can have thousands, and a model reads every line.
pub const MAX_CONTROLS: usize = 150;

/// The longest name that is kept, in characters.
const MAX_NAME: usize = 80;

/// How far an edge of a control may be from where it was listed, in the display's units, and the
/// control still be taken as not moved.
const SLACK: u32 = 2;

/// One control. What is in it, such as the text of a field, is never read: only what it is called.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Control {
    /// What a command calls it: 12 is `#12`.
    pub number: u32,
    /// What it is, in a word: `button`, `field`.
    pub role: &'static str,
    /// What it is called, on one line. Empty when the program gives it no name.
    pub name: String,
    /// Where it is on the desktop, in the display's units.
    pub bounds: Bounds,
    pub enabled: bool,
}

impl Control {
    /// `name` is put on one line and cut when it is long: it comes from another program.
    pub fn new(number: u32, role: &'static str, name: &str, bounds: Bounds, enabled: bool) -> Self {
        let name = name.replace(char::is_control, " ");
        let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
        Self {
            number,
            role,
            name: name.chars().take(MAX_NAME).collect(),
            bounds,
            enabled,
        }
    }

    /// Whether `now`, the same control read again, can be acted on as it was listed.
    pub(crate) fn still(&self, now: &Self) -> bool {
        now.enabled && now.role == self.role && now.name == self.name && now.bounds.is_near(self.bounds, SLACK)
    }
}

/// `button "Save"`, or only `button` for one with no name.
impl fmt::Display for Control {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.role)?;
        if !self.name.is_empty() {
            write!(f, " \"{}\"", self.name.replace('"', "'"))?;
        }
        Ok(())
    }
}

/// Reads the controls of the window in front. Not being able to is no failure: the list is then
/// empty, and commands point at pixels.
pub trait Controls {
    /// The controls that can be seen, each with a number of its own, in the window's own order.
    fn list(&mut self) -> Vec<Control>;

    /// One control of the last list as it is now. Nothing when it is gone, or when something else
    /// is in front of it.
    fn again(&mut self, number: u32) -> Option<Control>;

    /// What is at a place of the desktop, in the display's units.
    fn under(&mut self, at: Point) -> Option<Target>;

    /// What has the keyboard, unless it is opendive itself.
    fn focused(&mut self) -> Option<Target>;

    /// The window the person works in: opendive's own is never it.
    fn front(&mut self) -> Option<Front>;

    /// Gives the keyboard back to that window when opendive has it, because the person answered there.
    /// Whether opendive no longer has it.
    fn give_back(&mut self) -> bool;
}

/// No controls at all.
#[derive(Debug, Clone, Copy, Default)]
pub struct NoControls;

impl Controls for NoControls {
    fn list(&mut self) -> Vec<Control> {
        Vec::new()
    }

    fn again(&mut self, _: u32) -> Option<Control> {
        None
    }

    fn under(&mut self, _: Point) -> Option<Target> {
        None
    }

    fn focused(&mut self) -> Option<Target> {
        None
    }

    fn front(&mut self) -> Option<Front> {
        None
    }

    fn give_back(&mut self) -> bool {
        true
    }
}

/// The controls worth telling a model about: those on the pictured display and, when there are too
/// many, first those that can be used and have a name. They stay in the order they came in.
pub(crate) fn pick(mut found: Vec<Control>, display: &Display) -> Vec<Control> {
    found.retain(|control| display.bounds().contains(control.bounds.middle()));
    if found.len() > MAX_CONTROLS {
        found.sort_by_key(|control| (!control.enabled, control.name.is_empty()));
        found.truncate(MAX_CONTROLS);
        found.sort_by_key(|control| control.number);
    }
    found
}

/// One control a line: `#12 button "Save" 640 360`. The place is its middle on the picture, so it
/// can be told from another of the same name.
pub(crate) fn table(controls: &[Control], map: &FrameMap) -> String {
    let mut text = String::new();
    for control in controls {
        let at = map.to_frame(control.bounds.middle());
        let disabled = if control.enabled { "" } else { " (disabled)" };
        // Writing to a String cannot fail.
        let _ = writeln!(text, "#{} {control} {} {}{disabled}", control.number, at.x, at.y);
    }
    text
}
