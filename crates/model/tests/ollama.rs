use opendive_core::{Ask, Display, Frame, Model, ModelError, Point, Size};
use opendive_model::codex::Offered;
use opendive_model::fakes::FakeTransport;
use opendive_model::ollama::{OllamaModel, State, state_of};
use opendive_model::{Answer, Transport};
use serde_json::json;

fn ok(body: &str) -> Result<Answer, String> {
    Ok(Answer {
        status: 200,
        body: body.to_owned(),
    })
}

/// What is found when Ollama lists `tags`, and then shows each model asked about in turn.
fn found(tags: &str, shown: &[&str]) -> (State, FakeTransport) {
    let transport = FakeTransport::answering(200, tags);
    for body in shown {
        transport.then(ok(body));
    }
    (state_of(&transport), transport)
}

fn offered(names: &[&str]) -> State {
    let models = names
        .iter()
        .map(|name| Offered {
            value: (*name).to_owned(),
            label: (*name).to_owned(),
        })
        .collect();
    State::Ready { models }
}

const SEES: &str = r#"{"capabilities":["completion","vision"]}"#;
const BLIND: &str = r#"{"capabilities":["completion","tools"]}"#;

#[test]
fn only_models_that_read_pictures_are_offered() {
    let tags = r#"{"models":[{"name":"words:7b"},{"name":"sees:4b"}]}"#;

    let (state, transport) = found(tags, &[BLIND, SEES]);

    assert_eq!(state, offered(&["sees:4b"]));
    let posted = transport.posted();
    assert_eq!(posted[0].url, "http://127.0.0.1:11434/api/tags");
    assert_eq!(posted[1].url, "http://127.0.0.1:11434/api/show");
    assert_eq!(posted[1].body, json!({ "model": "words:7b" }));
    assert!(posted.iter().all(|each| each.key.is_none()));
}

#[test]
fn a_model_an_older_ollama_says_nothing_about_is_offered() {
    assert_eq!(found(r#"{"models":[{"name":"old:7b"}]}"#, &["{}"]).0, offered(&["old:7b"]));
}

#[test]
fn a_model_that_runs_on_ollamas_own_servers_is_not_offered() {
    let tags = r#"{"models":[{"name":"big:cloud","remote_host":"https://ollama.com:443","remote_model":"big"}]}"#;

    let (state, transport) = found(tags, &[]);

    assert_eq!(state, State::NoModels);
    assert_eq!(transport.posted().len(), 1);
}

#[test]
fn it_says_when_ollama_is_not_running_and_when_it_has_no_model() {
    assert_eq!(state_of(&FakeTransport::failing("nothing is running there")), State::Missing);
    assert_eq!(found(r#"{"models":[]}"#, &[]).0, State::NoModels);
    assert_eq!(found(r#"{"models":[{"name":"words:7b"}]}"#, &[BLIND]).0, State::NoModels);
    assert!(matches!(found("not json", &[]).0, State::Failed { .. }));
}

#[test]
fn what_was_found_is_sent_to_the_app_by_name() {
    assert_eq!(serde_json::to_value(State::NoModels).unwrap(), json!({ "state": "no-models" }));
    assert_eq!(
        serde_json::to_value(offered(&["sees:4b"])).unwrap(),
        json!({ "state": "ready", "models": [{ "value": "sees:4b", "label": "sees:4b" }] })
    );
}

fn ask(transport: impl Transport) -> Result<String, ModelError> {
    let size = Size::new(64, 36);
    let display = Display {
        id: 1,
        origin: Point::new(0, 0),
        size,
        primary: true,
    };
    let picture = Frame::new(display, size, vec![128; 4 * 64 * 36]).unwrap();
    OllamaModel::new("sees:4b".into(), transport).next(&Ask {
        goal: "open the settings",
        picture: &picture,
        controls: "#3 button \"Save\" 10 20\n",
        past: &[],
    })
}

#[test]
fn a_goal_is_asked_with_the_picture_and_without_thinking_first() {
    let transport = FakeTransport::answering(200, r##"{"message":{"role":"assistant","content":"click #3"},"done":true}"##);

    assert_eq!(ask(transport.clone()).unwrap(), "click #3");

    let posted = &transport.posted()[0];
    assert_eq!(posted.url, "http://127.0.0.1:11434/api/chat");
    assert_eq!(posted.key, None);
    assert_eq!(posted.body["model"], "sees:4b");
    assert_eq!(posted.body["think"], false);
    assert_eq!(posted.body["stream"], false);
    let question = &posted.body["messages"][1];
    let text = question["content"].as_str().unwrap();
    assert!(text.contains("Goal: open the settings"));
    assert!(text.contains("#3 button"));
    // "/9j/" is how every JPEG starts once it is written in base64.
    assert!(question["images"][0].as_str().unwrap().starts_with("/9j/"));
}

#[test]
fn an_ollama_that_was_closed_is_named() {
    let error = ask(FakeTransport::failing("nothing is running at http://127.0.0.1:11434.")).unwrap_err();

    assert_eq!(
        error.to_string(),
        "The model could not be reached: nothing is running at http://127.0.0.1:11434. Check that Ollama is running."
    );
}

#[test]
fn a_model_that_is_gone_is_refused_in_ollamas_words() {
    let error = ask(FakeTransport::answering(404, r#"{"error":"model 'sees:4b' not found"}"#)).unwrap_err();

    assert_eq!(
        error.to_string(),
        "The model turned the request down (404): model 'sees:4b' not found"
    );
}
