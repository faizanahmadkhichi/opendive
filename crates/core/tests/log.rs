use opendive_core::fakes::{FakeControls, FakeInput, FakeLauncher, FakeScreen};
use opendive_core::{Bounds, Control, Error, Executor, Mode, ModelError, OpenError, ParseError, Session, Size, log};

const KEY: &str = "sk-or-v1-0123456789abcdef0123456789abcdef";

/// What is written down of a line that is carried out, with a button called `Ann's secret` as #1.
fn written(line: &str) -> String {
    let name = Control::new(1, "button", "Ann's secret", Bounds::new(0, 0, 10, 10), true);
    let executor = Executor::new(FakeInput::new())
        .with_controls(FakeControls::new(vec![name]))
        .with_launcher(FakeLauncher::new(["Notepad"]))
        .with_pause(|_| {});
    let mut session = Session::new(FakeScreen::new(Size::new(1280, 720)), executor);
    session.set_mode(Mode::Drive);
    session.look(1280).unwrap();
    session.list_controls();
    log::step(&session.act(line).unwrap())
}

#[test]
fn a_step_is_written_down_without_what_is_private_in_it() {
    for (line, expected) in [
        ("click #1", "click left x1 on a button at 5, 5"),
        ("double 100 200", "click left x2 at 100, 200"),
        ("type \"hunter2\"", "type 7 characters"),
        ("key h", "key (a character)"),
        ("key shift+h", "key shift+(a character)"),
        ("key ctrl+w", "key ctrl+w"),
        ("key enter", "key enter"),
        ("open Notepad", "open the app \"Notepad\""),
        ("open https://example.com/reset?token=abc#x", "open https://example.com"),
        ("open mailto:ann@example.com", "open a mail address"),
        ("ask \"Send it to Ann?\"", "ask, 15 characters"),
        ("done \"Sent it to Ann.\"", "done, 15 characters"),
        ("wait 50", "wait 50 ms"),
    ] {
        assert_eq!(written(line), expected, "{line}");
    }
}

#[test]
fn an_error_keeps_its_cause() {
    let refused = |status, message: &str| {
        log::error(
            &ModelError::Refused {
                status,
                message: message.into(),
            }
            .into(),
        )
    };
    assert_eq!(
        refused(429, "Rate limit reached for gpt-6.2-sol"),
        "The model turned the request down (429): Rate limit reached for gpt-6.2-sol"
    );
    assert_eq!(
        log::error(&ModelError::Unreachable("https://example.com took too long to answer.".into()).into()),
        "The model could not be reached: https://example.com took too long to answer."
    );
    assert_eq!(log::error(&Error::NotListed(7)), Error::NotListed(7).to_string());
    assert!(refused(500, &"long ".repeat(500)).chars().count() < 320);
}

#[test]
fn a_key_in_an_error_is_never_written_down() {
    for message in [
        format!("Incorrect API key provided: {KEY}. Find yours at https://example.com/keys?k={KEY}"),
        format!("key=\"{KEY}\""),
        format!("Authorization: Bearer {KEY}"),
        "Authorization: Bearer short-token".to_owned(),
        "Incorrect API key provided: sk-ab********************wxyz.".to_owned(),
        "token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N was refused".to_owned(),
        "http://me:hunter2@localhost:1234/v1 was refused".to_owned(),
        "no access for ann@example.com".to_owned(),
    ] {
        let errors = [
            ModelError::Refused {
                status: 401,
                message: message.clone(),
            },
            ModelError::Unreachable(message.clone()),
            ModelError::Codex(message.clone()),
            ModelError::NotSetUp(message.clone()),
            ModelError::Sightless(message.clone()),
            ModelError::NoVoice(message.clone()),
            ModelError::Unreadable(message.clone()),
            ModelError::NotCommands(message.clone()),
        ];
        for error in errors {
            let line = log::error(&error.into());
            for secret in [
                KEY,
                "0123456789abcdef",
                "short-token",
                "wxyz",
                "sk-",
                "eyJ",
                "dozjg",
                "hunter2",
                "ann@",
            ] {
                assert!(!line.contains(secret), "{secret} is in: {line}");
            }
        }
    }
}

#[test]
fn what_a_model_wrote_and_what_is_on_the_screen_is_not_written_down() {
    for error in [
        ModelError::NotCommands("type \"hunter2".into()).into(),
        ModelError::Unreadable("hunter2".into()).into(),
        Error::Parse(ParseError::Unknown("hunter2".into())),
        Error::Stale("field \"hunter2\"".into()),
        Error::Open(OpenError::NotFound("hunter2".into())),
        Error::Open(OpenError::Several {
            name: "hunter2".into(),
            apps: vec!["hunter2".into()],
        }),
        Error::Open(OpenError::Failed {
            thing: "hunter2".into(),
            why: "access denied".into(),
        }),
    ] {
        assert!(!log::error(&error).contains("hunter2"), "{error:?}");
    }
}

#[test]
fn a_goal_is_cut_short_and_its_secrets_left_out() {
    assert_eq!(log::goal("turn on\nDark mode"), "turn on Dark mode");
    assert_eq!(
        log::goal("log in with password hunter2 please"),
        "log in with password [hidden] please"
    );
    assert_eq!(log::goal("the password is: hunter2"), "the password is: [hidden]");
    assert_eq!(log::goal(&format!("save {KEY} in the notes")), "save [hidden] in the notes");
    assert_eq!(log::goal(&"a word ".repeat(50)).chars().count(), 81);
}

#[test]
fn names_of_models_and_plain_words_stay() {
    for text in [
        "openai/gpt-6.2-sol",
        "claude-sonnet-4-5-20250929",
        "google/gemini-2.5-flash-preview-09-2025",
        "qwen3-vl:4b",
        "Windows 11 build 26300",
        "a/b, c (d) \"e\"",
    ] {
        assert_eq!(log::clean(text), text);
    }
}
