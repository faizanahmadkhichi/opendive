//! What can be told of the window in front on macOS, where its controls are not read yet.

use std::process::{Command, Stdio};

use opendive_core::{Control, Controls, Front, Point, Target};

use crate::front::InFront;

/// It holds nothing here. The braces let it be made with `default()`, as on Windows.
#[derive(Debug, Default)]
pub struct SystemControls {}

impl Controls for SystemControls {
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
        InFront::find()?.told()
    }

    fn give_back(&mut self) -> bool {
        let Some(front) = InFront::find() else {
            return false;
        };
        if !front.own_has_keyboard {
            return true;
        }
        if let Ok(app) = front.window.app_name() {
            // It only comes to the front: a program that is already running is not started again.
            let _ = Command::new("/usr/bin/open")
                .args(["-a", &app])
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status();
        }
        InFront::find().is_some_and(|front| !front.own_has_keyboard)
    }
}
