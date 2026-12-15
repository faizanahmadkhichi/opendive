//! Places on a frame and on the screen, and how one becomes the other.
//!
//! A model points at pixels of the picture it was shown (a frame), which is usually smaller than
//! the display. The pointer moves in the display's own units.

use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub struct Point {
    pub x: i32,
    pub y: i32,
}

impl Point {
    pub const fn new(x: i32, y: i32) -> Self {
        Self { x, y }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Size {
    pub width: u32,
    pub height: u32,
}

impl Size {
    pub const fn new(width: u32, height: u32) -> Self {
        Self { width, height }
    }
}

/// One monitor, measured in the units the pointer moves in.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Display {
    pub id: u32,
    /// Its top-left corner on the desktop. Negative for a monitor left of or above the main one.
    pub origin: Point,
    pub size: Size,
    pub primary: bool,
}

/// A place on a display as fractions of its width and height, so the overlay can draw it
/// whatever the display's scale.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Spot {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Error)]
#[error("({}, {}) is outside the {}×{} picture of the screen.", .at.x, .at.y, .frame.width, .frame.height)]
pub struct OutsideFrame {
    pub at: Point,
    pub frame: Size,
}

/// Which frame a model was shown, and the display it is a picture of.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FrameMap {
    pub frame: Size,
    pub display: Display,
}

impl FrameMap {
    /// Where a pixel of the frame is on the screen: the middle of the patch of screen it covers.
    pub fn to_screen(&self, at: Point) -> Result<Point, OutsideFrame> {
        self.check(at)?;
        Ok(Point::new(
            self.display.origin.x + stretch(at.x, self.frame.width, self.display.size.width),
            self.display.origin.y + stretch(at.y, self.frame.height, self.display.size.height),
        ))
    }

    pub fn spot(&self, at: Point) -> Result<Spot, OutsideFrame> {
        self.check(at)?;
        Ok(Spot {
            x: (f64::from(at.x) + 0.5) / f64::from(self.frame.width),
            y: (f64::from(at.y) + 0.5) / f64::from(self.frame.height),
        })
    }

    fn check(&self, at: Point) -> Result<(), OutsideFrame> {
        let inside = |value: i32, limit: u32| value >= 0 && i64::from(value) < i64::from(limit);
        if inside(at.x, self.frame.width) && inside(at.y, self.frame.height) {
            Ok(())
        } else {
            Err(OutsideFrame { at, frame: self.frame })
        }
    }
}

/// The middle of pixel `value` of `from`, on a line `to` long. Whole numbers only, so a frame the
/// size of its display maps every pixel to itself.
fn stretch(value: i32, from: u32, to: u32) -> i32 {
    let middle = (2 * i64::from(value) + 1) * i64::from(to) / (2 * i64::from(from));
    i32::try_from(middle).unwrap_or(i32::MAX)
}
