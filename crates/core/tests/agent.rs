use std::sync::{Arc, Mutex};
use std::time::Duration;

use opendive_core::agent::SETTLE;
use opendive_core::fakes::{FakeInput, FakeModel, FakeScreen, Sent};
use opendive_core::{Agent, Button, DesktopError, Ending, Error, Event, Executor, Mode, ModelError, Point, Session, Size, Stop};

/// A screen the size of the picture a model is shown, so a pixel of one is a pixel of the other.
fn screen() -> FakeScreen {
    FakeScreen::new(Size::new(1280, 720))
}

fn session(screen: &FakeScreen, input: &FakeInput, mode: Mode) -> Session<FakeScreen, FakeInput> {
    let mut session = Session::new(screen.clone(), Executor::new(input.clone()).with_pause(|_| {}));
    session.set_mode(mode);
    session
}

/// An agent that does not really wait between turns.
fn agent(model: &FakeModel) -> Agent<FakeModel> {
    Agent::new(model.clone()).with_pause(|_| {})
}

/// Runs a goal and keeps each event as one line: "asking 1", "aim click 5 5", "step click 5 5", "problem …".
fn run(agent: &mut Agent<FakeModel>, session: &mut Session<FakeScreen, FakeInput>) -> (Result<Ending, Error>, Vec<String>) {
    let mut events = Vec::new();
    let ending = agent.run(session, "open the settings", |event| events.push(told(event)));
    (ending, events)
}

fn told(event: Event<'_>) -> String {
    match event {
        Event::Asking { turn } => format!("asking {turn}"),
        Event::Aim(step) => format!("aim {}", step.line),
        Event::Step(step) => format!("step {}{}", step.line, if step.performed { "" } else { " (shown)" }),
        Event::Problem { line, message } => format!("problem {line}: {message}"),
    }
}

#[test]
fn in_dry_run_the_first_turn_is_shown_and_nothing_is_touched() {
    let (screen, input) = (screen(), FakeInput::new());
    let model = FakeModel::replying(["click 100 200\ntype \"hello\""]);

    let (ending, events) = run(&mut agent(&model), &mut session(&screen, &input, Mode::DryRun));

    assert_eq!(ending, Ok(Ending::Shown));
    assert_eq!(
        events,
        [
            "asking 1",
            "aim click 100 200",
            "step click 100 200 (shown)",
            "aim type \"hello\"",
            "step type \"hello\" (shown)"
        ]
    );
    assert_eq!(input.sent(), []);
    assert_eq!(screen.captures(), 1);
    assert_eq!(model.asked().len(), 1);
}

#[test]
fn in_drive_each_turn_is_carried_out_and_the_screen_is_looked_at_again() {
    let (screen, input) = (screen(), FakeInput::new());
    let model = FakeModel::replying(["click 100 200", "type \"hello\"", "done \"Typed hello.\""]);

    let (ending, events) = run(&mut agent(&model), &mut session(&screen, &input, Mode::Drive));

    assert_eq!(
        ending,
        Ok(Ending::Done {
            summary: "Typed hello.".into()
        })
    );
    assert_eq!(
        input.sent(),
        [
            Sent::Move(Point::new(100, 200)),
            Sent::Click(Button::Left),
            Sent::Text("hello".into())
        ]
    );
    assert_eq!(screen.captures(), 3);
    assert_eq!(events.iter().filter(|event| event.starts_with("asking")).count(), 3);
    assert_eq!(events.last().unwrap(), "step done \"Typed hello.\"");
}

#[test]
fn the_model_is_given_the_goal_the_picture_and_what_came_of_earlier_turns() {
    let model = FakeModel::replying(["click 100 200\nwait 50", "done \"Finished.\""]);

    run(&mut agent(&model), &mut session(&screen(), &FakeInput::new(), Mode::Drive))
        .0
        .unwrap();

    let asked = model.asked();
    assert_eq!(asked[0].goal, "open the settings");
    assert_eq!(asked[0].picture, Size::new(1280, 720));
    assert_eq!(asked[0].past, []);
    assert_eq!(asked[1].past.len(), 1);
    assert_eq!(asked[1].past[0].reply, "click 100 200\nwait 50");
    assert_eq!(asked[1].past[0].results, ["click 100 200 (carried out)", "wait 50 (carried out)"]);
}

#[test]
fn a_line_that_is_not_a_command_is_told_back_and_the_lines_after_it_are_left() {
    let input = FakeInput::new();
    let model = FakeModel::replying(["press enter\nclick 5 5", "done \"Gave up.\""]);

    let (ending, events) = run(&mut agent(&model), &mut session(&screen(), &input, Mode::Drive));

    assert!(matches!(ending, Ok(Ending::Done { .. })));
    assert_eq!(input.sent(), []);
    assert!(
        events[1].starts_with("problem press enter: \"press\" is not a command."),
        "{events:?}"
    );
    let results = &model.asked()[1].past[0].results;
    assert_eq!(results.len(), 1);
    assert!(
        results[0].starts_with("press enter (not carried out: \"press\" is not a command."),
        "{results:?}"
    );
}

#[test]
fn a_place_outside_the_picture_is_told_back() {
    let input = FakeInput::new();
    let model = FakeModel::replying(["click 5000 10", "done \"Stopped.\""]);

    run(&mut agent(&model), &mut session(&screen(), &input, Mode::Drive)).0.unwrap();

    assert_eq!(input.sent(), []);
    assert_eq!(
        model.asked()[1].past[0].results,
        ["click 5000 10 (not carried out: (5000, 10) is outside the 1280×720 picture of the screen.)"]
    );
}

#[test]
fn blank_lines_and_code_fences_in_a_reply_are_passed_over() {
    let input = FakeInput::new();
    let model = FakeModel::replying(["```\n\n  click 7 8  \n```", "done \"Clicked.\""]);

    run(&mut agent(&model), &mut session(&screen(), &input, Mode::Drive)).0.unwrap();

    assert_eq!(input.sent(), [Sent::Move(Point::new(7, 8)), Sent::Click(Button::Left)]);
}

#[test]
fn a_reply_with_no_command_is_told_back() {
    let model = FakeModel::replying(["", "done \"Nothing to do.\""]);

    run(&mut agent(&model), &mut session(&screen(), &FakeInput::new(), Mode::Drive))
        .0
        .unwrap();

    assert_eq!(model.asked()[1].past[0].results, ["(the reply had no command in it)"]);
}

#[test]
fn no_more_than_five_lines_of_a_reply_are_carried_out() {
    let input = FakeInput::new();
    let model = FakeModel::replying(["wait 1\nwait 2\nwait 3\nwait 4\nwait 5\nclick 9 9", "done \"Waited.\""]);

    run(&mut agent(&model), &mut session(&screen(), &input, Mode::Drive)).0.unwrap();

    assert_eq!(input.sent(), []);
    assert_eq!(model.asked()[1].past[0].results.len(), 5);
}

#[test]
fn done_written_before_the_result_could_be_seen_is_passed_over() {
    let (screen, input) = (screen(), FakeInput::new());
    let model = FakeModel::replying(["click 4 4\ndone \"Clicked it.\"", "done \"The page is open.\""]);

    let (ending, _) = run(&mut agent(&model), &mut session(&screen, &input, Mode::Drive));

    // The first done is not believed: the screen is looked at again and the model asked again.
    assert_eq!(
        ending,
        Ok(Ending::Done {
            summary: "The page is open.".into()
        })
    );
    assert_eq!(screen.captures(), 2);
    assert_eq!(model.asked()[1].past[0].results, ["click 4 4 (carried out)"]);
}

#[test]
fn nothing_after_done_is_carried_out() {
    let input = FakeInput::new();
    let model = FakeModel::replying(["done \"Already open.\"\nclick 9 9"]);

    let (ending, _) = run(&mut agent(&model), &mut session(&screen(), &input, Mode::Drive));

    assert_eq!(
        ending,
        Ok(Ending::Done {
            summary: "Already open.".into()
        })
    );
    assert_eq!(input.sent(), []);
}

#[test]
fn a_stop_asked_for_during_a_turn_leaves_the_rest_undone() {
    let input = FakeInput::new();
    let stop = Stop::default();
    let model = FakeModel::replying(["click 1 1\nclick 2 2\nclick 3 3"]);
    let mut agent = agent(&model).with_stop(stop.clone());
    let mut session = session(&screen(), &input, Mode::Drive);

    // Someone presses Stop as the first click lands.
    let ending = agent.run(&mut session, "click three times", |event| {
        if matches!(event, Event::Step(_)) {
            stop.ask();
        }
    });

    assert_eq!(ending, Ok(Ending::Stopped));
    assert_eq!(input.sent(), [Sent::Move(Point::new(1, 1)), Sent::Click(Button::Left)]);
    assert_eq!(model.asked().len(), 1);
}

#[test]
fn a_stop_from_the_last_run_does_not_stop_the_next_one() {
    let stop = Stop::default();
    let model = FakeModel::replying(["done \"Second run.\""]);
    let mut agent = agent(&model).with_stop(stop.clone());
    stop.ask();

    let ending = agent.run(&mut session(&screen(), &FakeInput::new(), Mode::Drive), "try again", |_| {});

    assert_eq!(
        ending,
        Ok(Ending::Done {
            summary: "Second run.".into()
        })
    );
}

#[test]
fn it_gives_up_when_the_turns_run_out() {
    let model = FakeModel::replying(["wait 1", "wait 1", "wait 1"]);
    let mut agent = agent(&model).with_max_turns(2);

    let (ending, _) = run(&mut agent, &mut session(&screen(), &FakeInput::new(), Mode::Drive));

    assert_eq!(ending, Ok(Ending::OutOfTurns));
    assert_eq!(model.asked().len(), 2);
}

#[test]
fn the_screen_is_left_to_settle_between_turns() {
    let waits = Arc::new(Mutex::new(Vec::<Duration>::new()));
    let record = waits.clone();
    let model = FakeModel::replying(["click 1 1", "done \"Clicked.\""]);
    let mut agent = Agent::new(model).with_pause(move |wait| record.lock().unwrap().push(wait));

    agent
        .run(&mut session(&screen(), &FakeInput::new(), Mode::Drive), "click", |_| {})
        .unwrap();

    assert_eq!(*waits.lock().unwrap(), [SETTLE]);
}

#[test]
fn a_model_that_fails_ends_the_run_with_its_reason() {
    let input = FakeInput::new();
    let model = FakeModel::default();
    model.then(Err(ModelError::Refused {
        status: 401,
        message: "The key is not valid.".into(),
    }));

    let (ending, _) = run(&mut agent(&model), &mut session(&screen(), &input, Mode::Drive));

    let error = ending.unwrap_err();
    assert_eq!(error.to_string(), "The model turned the request down (401): The key is not valid.");
    assert_eq!(input.sent(), []);
}

#[test]
fn a_screen_that_cannot_be_captured_ends_the_run_before_the_model_is_asked() {
    let screen = screen();
    screen.break_it();
    let model = FakeModel::replying(["click 1 1"]);

    let (ending, _) = run(&mut agent(&model), &mut session(&screen, &FakeInput::new(), Mode::Drive));

    assert!(matches!(ending, Err(Error::Desktop(DesktopError::Capture(_)))));
    assert_eq!(model.asked(), []);
}

#[test]
fn a_mouse_that_cannot_be_used_ends_the_run() {
    let input = FakeInput::new();
    input.break_it();
    let model = FakeModel::replying(["click 1 1", "done \"Never reached.\""]);

    let (ending, _) = run(&mut agent(&model), &mut session(&screen(), &input, Mode::Drive));

    assert!(matches!(ending, Err(Error::Desktop(DesktopError::Input(_)))));
    assert_eq!(model.asked().len(), 1);
}

#[test]
fn an_ending_is_sent_to_the_app_with_its_reason() {
    let done = Ending::Done { summary: "Opened.".into() };

    assert_eq!(serde_json::to_string(&done).unwrap(), r#"{"reason":"done","summary":"Opened."}"#);
    assert_eq!(serde_json::to_string(&Ending::OutOfTurns).unwrap(), r#"{"reason":"out-of-turns"}"#);
    assert_eq!(serde_json::to_string(&Ending::Shown).unwrap(), r#"{"reason":"shown"}"#);
}
