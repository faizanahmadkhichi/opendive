use std::sync::{Arc, Mutex};
use std::time::Duration;

use opendive_core::executor::MAX_WAIT;
use opendive_core::fakes::{FakeInput, Sent};
use opendive_core::{Button, Command, DesktopError, Display, Error, Executor, FrameMap, Mode, Point, Size};

/// A 960×540 frame of a 1920×1080 display.
const MAP: FrameMap = FrameMap {
    frame: Size::new(960, 540),
    display: Display {
        id: 1,
        origin: Point::new(0, 0),
        size: Size::new(1920, 1080),
        primary: true,
    },
};

fn command(line: &str) -> Command {
    line.parse().unwrap()
}

fn driving(input: &FakeInput) -> Executor<FakeInput> {
    let mut executor = Executor::new(input.clone());
    executor.set_mode(Mode::Drive);
    executor
}

#[test]
fn it_starts_in_dry_run() {
    assert_eq!(Executor::new(FakeInput::new()).mode(), Mode::DryRun);
}

#[test]
fn dry_run_says_where_it_would_act_and_touches_nothing() {
    let input = FakeInput::new();
    let mut executor = Executor::new(input.clone());

    let step = executor.run(&command("click 480 270"), Some(&MAP)).unwrap();

    assert_eq!(step.at, Some(Point::new(961, 541)));
    assert!(!step.performed);
    assert_eq!(step.line, "click 480 270");
    assert_eq!(input.sent(), []);
}

#[test]
fn dry_run_does_not_type_or_wait() {
    let input = FakeInput::new();
    let waited = Arc::new(Mutex::new(Vec::new()));
    let record = waited.clone();
    let mut executor = Executor::new(input.clone()).with_pause(move |time| record.lock().unwrap().push(time));

    executor.run(&command("type \"hello\""), None).unwrap();
    executor.run(&command("wait 500"), None).unwrap();

    assert_eq!(input.sent(), []);
    assert_eq!(*waited.lock().unwrap(), []);
}

#[test]
fn drive_moves_to_the_place_then_clicks() {
    let input = FakeInput::new();

    let step = driving(&input).run(&command("click 480 270"), Some(&MAP)).unwrap();

    assert!(step.performed);
    assert_eq!(input.sent(), [Sent::Move(Point::new(961, 541)), Sent::Click(Button::Left)]);
}

#[test]
fn drive_clicks_as_many_times_as_asked_with_the_button_asked_for() {
    let input = FakeInput::new();

    driving(&input).run(&command("click 0 0 right x3"), Some(&MAP)).unwrap();

    let click = Sent::Click(Button::Right);
    assert_eq!(input.sent(), [Sent::Move(Point::new(1, 1)), click.clone(), click.clone(), click]);
}

#[test]
fn drive_moves_scrolls_and_types() {
    let input = FakeInput::new();
    let mut executor = driving(&input);

    executor.run(&command("move 10 10"), Some(&MAP)).unwrap();
    executor.run(&command("scroll 10 10 0 -3"), Some(&MAP)).unwrap();
    executor.run(&command("type \"hi there\""), Some(&MAP)).unwrap();
    let done = executor.run(&command("done \"Said hi\""), Some(&MAP)).unwrap();

    assert_eq!(
        input.sent(),
        [
            Sent::Move(Point::new(21, 21)),
            Sent::Move(Point::new(21, 21)),
            Sent::Scroll { dx: 0, dy: -3 },
            Sent::Text("hi there".into()),
        ]
    );
    assert!(done.performed);
    assert_eq!(done.at, None);
}

#[test]
fn drive_waits_but_never_longer_than_the_limit() {
    let waited = Arc::new(Mutex::new(Vec::new()));
    let record = waited.clone();
    let mut executor = Executor::new(FakeInput::new()).with_pause(move |time| record.lock().unwrap().push(time));
    executor.set_mode(Mode::Drive);

    executor.run(&command("wait 250"), None).unwrap();
    executor.run(&command("wait 3600000"), None).unwrap();

    assert_eq!(*waited.lock().unwrap(), [Duration::from_millis(250), MAX_WAIT]);
}

#[test]
fn a_command_with_a_place_needs_a_frame_and_one_without_does_not() {
    let input = FakeInput::new();
    let mut executor = driving(&input);

    assert_eq!(executor.run(&command("click 1 2"), None), Err(Error::NoFrame));
    assert_eq!(executor.plan(&command("move 1 2"), None), Err(Error::NoFrame));
    assert!(executor.run(&command("type \"x\""), None).is_ok());
    assert_eq!(
        Error::NoFrame.to_string(),
        "Look at the screen first: this command points at a place on it."
    );
}

#[test]
fn a_place_off_the_frame_sends_nothing() {
    let input = FakeInput::new();

    let error = driving(&input).run(&command("click 960 10"), Some(&MAP)).unwrap_err();

    assert_eq!(error.to_string(), "(960, 10) is outside the 960×540 picture of the screen.");
    assert_eq!(input.sent(), []);
}

#[test]
fn plan_never_acts_even_in_drive() {
    let input = FakeInput::new();

    let step = driving(&input).plan(&command("click 480 270"), Some(&MAP)).unwrap();

    assert!(!step.performed);
    assert_eq!(step.spot.map(|spot| spot.x > 0.5 && spot.x < 0.502), Some(true));
    assert_eq!(input.sent(), []);
}

#[test]
fn input_the_system_refuses_is_an_error() {
    let input = FakeInput::new();
    input.break_it();

    let error = driving(&input).run(&command("click 1 2"), Some(&MAP)).unwrap_err();

    assert_eq!(error, Error::Desktop(DesktopError::Input("the fake is broken".into())));
    assert_eq!(error.to_string(), "The mouse or keyboard could not be used: the fake is broken");
}
