//! The controls of the window in front, with UI Automation, which is how Windows tells a screen
//! reader what is on the screen.
//!
//! Only what a control is, what it is called and where it is are asked for. The text in a field
//! never is, so neither is a password.

use std::sync::mpsc::{Receiver, Sender, channel};
use std::thread;
use std::time::Duration;

use opendive_core::{Bounds, Control, Controls};
use uiautomation::core::{UICacheRequest, UICondition};
use uiautomation::types::{ControlType, Handle, Point, TreeScope, UIProperty};
use uiautomation::variants::Variant;
use uiautomation::{Result, UIAutomation, UIElement};
use xcap::Window;

/// The longest a turn waits for the list. A program answers for its own window, so a slow or hung
/// one could hold it up for as long as it likes.
const LIST_LIMIT: Duration = Duration::from_millis(1500);

/// The longest a command waits to have one control read again.
const AGAIN_LIMIT: Duration = Duration::from_millis(500);

/// The kinds of control that are listed, and the word a model is told for each.
const ROLES: [(ControlType, &str); 17] = [
    (ControlType::Button, "button"),
    (ControlType::SplitButton, "button"),
    (ControlType::CheckBox, "checkbox"),
    (ControlType::RadioButton, "radio"),
    (ControlType::ComboBox, "combobox"),
    (ControlType::Edit, "field"),
    (ControlType::Document, "document"),
    (ControlType::Hyperlink, "link"),
    (ControlType::MenuItem, "menuitem"),
    (ControlType::TabItem, "tab"),
    (ControlType::ListItem, "listitem"),
    (ControlType::TreeItem, "treeitem"),
    (ControlType::DataItem, "row"),
    (ControlType::HeaderItem, "header"),
    (ControlType::Slider, "slider"),
    (ControlType::Spinner, "spinner"),
    (ControlType::Calendar, "calendar"),
];

/// Reads the controls of this computer's window in front.
///
/// The reading is done on a thread of its own. When a program does not answer in time that thread
/// is left behind, to end by itself once it does, and the next reading starts another.
#[derive(Debug, Default)]
pub struct SystemControls {
    reader: Option<Sender<Request>>,
}

/// What the reading thread is asked, and where its answer goes.
#[derive(Debug)]
enum Request {
    List(Sender<Vec<Control>>),
    Again(u32, Sender<Option<Control>>),
}

impl Controls for SystemControls {
    fn list(&mut self) -> Vec<Control> {
        self.ask(LIST_LIMIT, Request::List).unwrap_or_default()
    }

    fn again(&mut self, number: u32) -> Option<Control> {
        self.ask(AGAIN_LIMIT, |answer| Request::Again(number, answer)).flatten()
    }
}

impl SystemControls {
    /// The answer, or nothing when there is none in time.
    fn ask<T>(&mut self, limit: Duration, request: impl FnOnce(Sender<T>) -> Request) -> Option<T> {
        let (answer, answered) = channel();
        let reader = self.reader.get_or_insert_with(|| {
            let (reader, requests) = channel();
            thread::spawn(move || read(&requests));
            reader
        });
        // A send that fails drops `answer`, so the wait below ends at once.
        let _ = reader.send(request(answer));
        let read = answered.recv_timeout(limit).ok();
        if read.is_none() {
            self.reader = None;
        }
        read
    }
}

/// Answers requests until nobody can make any. An answer nobody waits for any more is dropped.
fn read(requests: &Receiver<Request>) {
    let Ok(mut reader) = Reader::new() else {
        return;
    };
    for request in requests {
        match request {
            Request::List(answer) => drop(answer.send(reader.list())),
            Request::Again(number, answer) => drop(answer.send(reader.again(number))),
        }
    }
}

struct Reader {
    automation: UIAutomation,
    /// Which controls are listed.
    wanted: UICondition,
    /// What is asked about each, all in one call to the program: a call for each would be slow.
    asked: UICacheRequest,
    /// The controls last listed. Control 1 is the first.
    listed: Vec<UIElement>,
}

impl Reader {
    fn new() -> Result<Self> {
        let automation = UIAutomation::new()?;
        let mut wanted = automation.create_false_condition()?;
        for (kind, _) in ROLES {
            let kind = automation.create_property_condition(UIProperty::ControlType, Variant::from(kind as i32), None)?;
            wanted = automation.create_or_condition(wanted, kind)?;
        }
        let seen = automation.create_property_condition(UIProperty::IsOffscreen, Variant::from(false), None)?;
        let wanted = automation.create_and_condition(seen, wanted)?;
        let asked = automation.create_cache_request()?;
        for property in [
            UIProperty::ControlType,
            UIProperty::Name,
            UIProperty::BoundingRectangle,
            UIProperty::IsEnabled,
            UIProperty::IsOffscreen,
            UIProperty::ProcessId,
        ] {
            asked.add_property(property)?;
        }
        Ok(Self {
            automation,
            wanted,
            asked,
            listed: Vec::new(),
        })
    }

    fn list(&mut self) -> Vec<Control> {
        self.listed.clear();
        let Some(front) = Front::find() else {
            return Vec::new();
        };
        // A window of a program run as administrator cannot be read, and gives an error or nothing.
        self.listed = self
            .automation
            .element_from_handle(front.window)
            .and_then(|window| window.find_all_build_cache(TreeScope::Descendants, &self.wanted, &self.asked))
            .unwrap_or_default();
        (1..)
            .zip(&self.listed)
            .filter_map(|(number, element)| control(number, element).ok().flatten())
            .filter(|control| !front.covered.iter().any(|panel| panel.contains(control.bounds.middle())))
            .collect()
    }

    fn again(&self, number: u32) -> Option<Control> {
        let listed = self.listed.get(usize::try_from(number).ok()?.checked_sub(1)?)?;
        let element = listed.build_updated_cache(&self.asked).ok()?;
        let control = control(number, &element).ok()??;
        let middle = control.bounds.middle();
        // Another program's window may have come in front of it.
        let hit = self
            .automation
            .element_from_point_build_cache(Point::new(middle.x, middle.y), &self.asked)
            .ok()?;
        (hit.get_cached_process_id().ok()? == element.get_cached_process_id().ok()?).then_some(control)
    }
}

/// What was read about an element. Nothing for one that cannot be seen.
fn control(number: u32, element: &UIElement) -> Result<Option<Control>> {
    let kind = element.get_cached_control_type()?;
    let Some((_, role)) = ROLES.into_iter().find(|(listed, _)| *listed == kind) else {
        return Ok(None);
    };
    let place = element.get_cached_bounding_rectangle()?;
    let (Ok(width @ 1..), Ok(height @ 1..)) = (u32::try_from(place.get_width()), u32::try_from(place.get_height())) else {
        return Ok(None);
    };
    if element.is_cached_offscreen()? {
        return Ok(None);
    }
    let bounds = Bounds::new(place.get_left(), place.get_top(), width, height);
    // Some programs leave the name out, and the place is still worth knowing.
    let name = element.get_cached_name().unwrap_or_default();
    Ok(Some(Control::new(number, role, &name, bounds, element.is_cached_enabled()?)))
}

/// The window the person works in.
struct Front {
    window: Handle,
    /// Where opendive's own panel is in front of it.
    covered: Vec<Bounds>,
}

impl Front {
    /// The window that has the keyboard. When that is opendive's own, because the goal was just
    /// written there, it is the first one behind it.
    fn find() -> Option<Self> {
        // From front to back.
        let windows = Window::all().ok()?;
        let active = windows.iter().position(|window| window.is_focused().unwrap_or(false))?;
        let own = |window: &&Window| window.pid().is_ok_and(|pid| pid == std::process::id());
        let front = active
            + windows[active..]
                .iter()
                .position(|window| !own(&window) && !window.is_minimized().unwrap_or(true))?;
        let covered = windows[..front].iter().filter(own).filter_map(panel).collect();
        // Windows keeps the number of a window in 32 bits, with its sign.
        let window = Handle::from(windows[front].id().ok()?.cast_signed() as isize);
        Some(Self { window, covered })
    }
}

/// Where an own window is, unless it is the overlay: that covers the whole display and lets every
/// click through.
fn panel(window: &Window) -> Option<Bounds> {
    let display = window.current_monitor().ok()?;
    let (width, height) = (window.width().ok()?, window.height().ok()?);
    let is_overlay = width >= display.width().ok()? && height >= display.height().ok()?;
    (!is_overlay).then_some(Bounds::new(window.x().ok()?, window.y().ok()?, width, height))
}
