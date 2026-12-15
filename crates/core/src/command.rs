//! The commands a model writes, one per line: `click 640 360`, `type "hello"`.
//!
//! Places are pixels of the frame the model was shown.

use std::fmt;
use std::str::FromStr;

use serde::{Deserialize, Serialize};
use thiserror::Error;

use crate::geometry::Point;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Button {
    #[default]
    Left,
    Right,
    Middle,
}

impl Button {
    fn named(word: &str) -> Option<Self> {
        match word {
            "left" => Some(Self::Left),
            "right" => Some(Self::Right),
            "middle" => Some(Self::Middle),
            _ => None,
        }
    }

    fn name(self) -> &'static str {
        match self {
            Self::Left => "left",
            Self::Right => "right",
            Self::Middle => "middle",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Command {
    Move {
        at: Point,
    },
    Click {
        at: Point,
        button: Button,
        count: u8,
    },
    /// `dx` and `dy` are wheel notches: a positive `dy` scrolls down, a positive `dx` right.
    Scroll {
        at: Point,
        dx: i32,
        dy: i32,
    },
    Type {
        text: String,
    },
    Wait {
        ms: u64,
    },
    Done {
        summary: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum ParseError {
    #[error("Write a command, such as: click 640 360")]
    Empty,
    #[error("\"{0}\" is not a command. Use move, click, double, scroll, type, wait or done.")]
    Unknown(String),
    #[error("Write it as: {0}")]
    Usage(&'static str),
}

const MOVE: &str = "move X Y";
const CLICK: &str = "click X Y [left|right|middle] [xN]";
const DOUBLE: &str = "double X Y";
const SCROLL: &str = "scroll X Y DX DY";
const TYPE: &str = "type \"text\"";
const WAIT: &str = "wait MS";
const DONE: &str = "done \"summary\"";

/// Every command as it is written, in the order a model is told about them.
pub const USAGES: [&str; 7] = [MOVE, CLICK, DOUBLE, SCROLL, TYPE, WAIT, DONE];

/// What a line written by a person is.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Written {
    Command(Command),
    /// A command with a part missing or wrong, such as `click 640`. It is not a goal: it is
    /// answered with how to write it, and never sent to a model.
    Mistyped(ParseError),
    /// Plain words for a model to work on, such as `click the Save button`.
    Goal,
}

impl Written {
    pub fn read(line: &str) -> Self {
        match line.parse() {
            Ok(command) => Self::Command(command),
            Err(error @ ParseError::Usage(_)) if only_numbers_follow(line) => Self::Mistyped(error),
            Err(ParseError::Empty) => Self::Mistyped(ParseError::Empty),
            Err(_) => Self::Goal,
        }
    }
}

/// Whether everything after the first word is a number or a click option, as in a command, with
/// no plain word, as in a sentence.
fn only_numbers_follow(line: &str) -> bool {
    line.split_whitespace().skip(1).all(|word| {
        // `x9` is a count too, though more clicks than one command makes.
        let count = word.strip_prefix('x').is_some_and(|times| times.parse::<u32>().is_ok());
        count || word.parse::<i64>().is_ok() || Button::named(word).is_some()
    })
}

/// The most clicks one command makes.
const MAX_CLICKS: u8 = 3;

impl Command {
    /// The place on the frame this command points at, if it points at one.
    pub fn at(&self) -> Option<Point> {
        match self {
            Self::Move { at } | Self::Click { at, .. } | Self::Scroll { at, .. } => Some(*at),
            Self::Type { .. } | Self::Wait { .. } | Self::Done { .. } => None,
        }
    }
}

impl FromStr for Command {
    type Err = ParseError;

    fn from_str(line: &str) -> Result<Self, ParseError> {
        let line = line.trim();
        let (word, rest) = line.split_once(char::is_whitespace).unwrap_or((line, ""));
        let rest = rest.trim();
        let words: Vec<&str> = rest.split_whitespace().collect();
        match word {
            "" => Err(ParseError::Empty),
            "move" => match words[..] {
                [x, y] => Ok(Self::Move { at: place(x, y, MOVE)? }),
                _ => Err(ParseError::Usage(MOVE)),
            },
            "click" => click(&words),
            "double" => match words[..] {
                [x, y] => Ok(Self::Click {
                    at: place(x, y, DOUBLE)?,
                    button: Button::Left,
                    count: 2,
                }),
                _ => Err(ParseError::Usage(DOUBLE)),
            },
            "scroll" => match words[..] {
                [x, y, dx, dy] => Ok(Self::Scroll {
                    at: place(x, y, SCROLL)?,
                    dx: dx.parse().map_err(|_| ParseError::Usage(SCROLL))?,
                    dy: dy.parse().map_err(|_| ParseError::Usage(SCROLL))?,
                }),
                _ => Err(ParseError::Usage(SCROLL)),
            },
            "type" => Ok(Self::Type { text: quoted(rest, TYPE)? }),
            "wait" => match words[..] {
                [ms] => Ok(Self::Wait {
                    ms: ms.parse().map_err(|_| ParseError::Usage(WAIT))?,
                }),
                _ => Err(ParseError::Usage(WAIT)),
            },
            "done" => Ok(Self::Done {
                summary: quoted(rest, DONE)?,
            }),
            other => Err(ParseError::Unknown(other.to_owned())),
        }
    }
}

fn click(words: &[&str]) -> Result<Command, ParseError> {
    let [x, y, options @ ..] = words else {
        return Err(ParseError::Usage(CLICK));
    };
    let at = place(x, y, CLICK)?;
    let mut button = None;
    let mut count = None;
    for option in options {
        if let Some(named) = Button::named(option).filter(|_| button.is_none()) {
            button = Some(named);
        } else if let Some(times) = times(option).filter(|_| count.is_none()) {
            count = Some(times);
        } else {
            return Err(ParseError::Usage(CLICK));
        }
    }
    Ok(Command::Click {
        at,
        button: button.unwrap_or_default(),
        count: count.unwrap_or(1),
    })
}

/// `x2` is two clicks.
fn times(word: &str) -> Option<u8> {
    let count: u8 = word.strip_prefix('x')?.parse().ok()?;
    (1..=MAX_CLICKS).contains(&count).then_some(count)
}

fn place(x: &str, y: &str, usage: &'static str) -> Result<Point, ParseError> {
    let pixel = |word: &str| word.parse::<u32>().ok().and_then(|value| i32::try_from(value).ok());
    match (pixel(x), pixel(y)) {
        (Some(x), Some(y)) => Ok(Point::new(x, y)),
        _ => Err(ParseError::Usage(usage)),
    }
}

/// The text between one pair of double quotes, with `\"`, `\\`, `\n` and `\t` read as written.
fn quoted(rest: &str, usage: &'static str) -> Result<String, ParseError> {
    let mut chars = rest.strip_prefix('"').ok_or(ParseError::Usage(usage))?.chars();
    let mut text = String::new();
    loop {
        match chars.next() {
            // The closing quote, which must end the line.
            Some('"') if chars.as_str().is_empty() => return Ok(text),
            Some('\\') => text.push(match chars.next() {
                Some('n') => '\n',
                Some('t') => '\t',
                Some(escaped @ ('"' | '\\')) => escaped,
                _ => return Err(ParseError::Usage(usage)),
            }),
            Some('"') | None => return Err(ParseError::Usage(usage)),
            Some(other) => text.push(other),
        }
    }
}

fn quote(text: &str) -> String {
    let mut quoted = String::from('"');
    for ch in text.chars() {
        match ch {
            '"' => quoted.push_str("\\\""),
            '\\' => quoted.push_str("\\\\"),
            '\n' => quoted.push_str("\\n"),
            '\t' => quoted.push_str("\\t"),
            other => quoted.push(other),
        }
    }
    quoted.push('"');
    quoted
}

/// The command as one line that parses back to itself.
impl fmt::Display for Command {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Move { at } => write!(f, "move {} {}", at.x, at.y),
            Self::Click { at, button, count } => {
                write!(f, "click {} {}", at.x, at.y)?;
                if *button != Button::Left {
                    write!(f, " {}", button.name())?;
                }
                if *count != 1 {
                    write!(f, " x{count}")?;
                }
                Ok(())
            }
            Self::Scroll { at, dx, dy } => write!(f, "scroll {} {} {dx} {dy}", at.x, at.y),
            Self::Type { text } => write!(f, "type {}", quote(text)),
            Self::Wait { ms } => write!(f, "wait {ms}"),
            Self::Done { summary } => write!(f, "done {}", quote(summary)),
        }
    }
}
