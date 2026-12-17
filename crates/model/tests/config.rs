use opendive_core::ModelError;
use opendive_model::{Config, Provider};

/// A setup read from these variables and no others.
fn setup(vars: &[(&str, &str)]) -> Result<Config, ModelError> {
    Config::from_env(|name| vars.iter().find(|(key, _)| *key == name).map(|(_, value)| (*value).to_owned()))
}

fn reason(vars: &[(&str, &str)]) -> String {
    setup(vars).unwrap_err().to_string()
}

#[test]
fn an_openai_key_alone_asks_openai() {
    let config = setup(&[("OPENAI_API_KEY", "sk-test")]).unwrap();

    assert_eq!(config.provider, Provider::OpenAi);
    assert_eq!(config.url, "https://api.openai.com/v1/chat/completions");
    assert_eq!(config.key(), Some("sk-test"));
    assert!(!config.model.is_empty());
}

#[test]
fn an_openrouter_key_alone_asks_openrouter() {
    let config = setup(&[("OPENROUTER_API_KEY", "or-test")]).unwrap();

    assert_eq!(config.provider, Provider::OpenRouter);
    assert_eq!(config.url, "https://openrouter.ai/api/v1/chat/completions");
    assert_eq!(config.key(), Some("or-test"));
}

#[test]
fn a_gemini_key_alone_asks_gemini_and_speech_stays_on_this_computer() {
    let config = setup(&[("GEMINI_API_KEY", "gem-test")]).unwrap();

    assert_eq!(config.provider, Provider::Gemini);
    assert_eq!(
        config.url,
        "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
    );
    assert_eq!(config.key(), Some("gem-test"));
    assert!(!config.model.is_empty());
    // No speech model: what is said is written down on this computer instead.
    assert_eq!(config.speech_model, None);
}

#[test]
fn gemini_can_be_chosen_between_keys() {
    let config = setup(&[
        ("OPENROUTER_API_KEY", "or-test"),
        ("GEMINI_API_KEY", "gem-test"),
        ("OPENDIVE_PROVIDER", "Gemini"),
    ])
    .unwrap();

    assert_eq!(config.provider, Provider::Gemini);
    assert_eq!(config.key(), Some("gem-test"));
}

#[test]
fn with_both_keys_openrouter_is_asked() {
    let config = setup(&[("OPENAI_API_KEY", "sk-test"), ("OPENROUTER_API_KEY", "or-test")]).unwrap();

    assert_eq!(config.provider, Provider::OpenRouter);
}

#[test]
fn the_provider_can_be_chosen_between_two_keys() {
    let config = setup(&[
        ("OPENAI_API_KEY", "sk-test"),
        ("OPENROUTER_API_KEY", "or-test"),
        ("OPENDIVE_PROVIDER", "OpenAI"),
    ])
    .unwrap();

    assert_eq!(config.provider, Provider::OpenAi);
    assert_eq!(config.key(), Some("sk-test"));
}

#[test]
fn a_chosen_provider_without_its_key_says_which_key_to_add() {
    assert_eq!(
        reason(&[("OPENAI_API_KEY", "sk-test"), ("OPENDIVE_PROVIDER", "openrouter")]),
        "No model is set up. Add OPENROUTER_API_KEY to the .env file."
    );
}

#[test]
fn a_provider_that_is_not_known_is_refused_by_name() {
    assert_eq!(
        reason(&[("OPENAI_API_KEY", "sk-test"), ("OPENDIVE_PROVIDER", "acme")]),
        "No model is set up. OPENDIVE_PROVIDER is \"acme\". Use openrouter, openai or gemini."
    );
}

#[test]
fn with_no_key_it_says_which_keys_to_add() {
    assert_eq!(
        reason(&[]),
        "No model is set up. Add OPENROUTER_API_KEY, OPENAI_API_KEY or GEMINI_API_KEY to the .env file."
    );
}

#[test]
fn an_empty_value_counts_as_not_set() {
    let config = setup(&[("OPENROUTER_API_KEY", "  "), ("OPENAI_API_KEY", "sk-test"), ("OPENDIVE_MODEL", "")]).unwrap();

    assert_eq!(config.provider, Provider::OpenAi);
}

#[test]
fn a_named_model_replaces_the_usual_one() {
    let config = setup(&[("OPENROUTER_API_KEY", "or-test"), ("OPENDIVE_MODEL", "google/some-model")]).unwrap();

    assert_eq!(config.model, "google/some-model");
}

#[test]
fn another_server_is_asked_at_its_own_address_and_needs_no_key() {
    let config = setup(&[
        ("OPENDIVE_BASE_URL", "http://localhost:11434/v1/"),
        ("OPENDIVE_MODEL", "local-model"),
    ])
    .unwrap();

    assert_eq!(config.provider, Provider::Other);
    assert_eq!(config.url, "http://localhost:11434/v1/chat/completions");
    assert_eq!(config.key(), None);
}

#[test]
fn another_server_uses_its_own_key_not_a_providers() {
    let config = setup(&[
        ("OPENDIVE_BASE_URL", "http://localhost:1234/v1"),
        ("OPENDIVE_MODEL", "local-model"),
        ("OPENDIVE_API_KEY", "local-key"),
        ("OPENAI_API_KEY", "sk-test"),
    ])
    .unwrap();

    assert_eq!(config.key(), Some("local-key"));
}

#[test]
fn another_server_needs_its_model_named() {
    assert_eq!(
        reason(&[("OPENDIVE_BASE_URL", "http://localhost:11434/v1")]),
        "No model is set up. Name the model to use in OPENDIVE_MODEL."
    );
}

#[test]
fn speech_goes_to_the_same_server_as_the_chat_request() {
    let openai = setup(&[("OPENAI_API_KEY", "sk-test")]).unwrap();
    let openrouter = setup(&[("OPENROUTER_API_KEY", "or-test")]).unwrap();

    assert_eq!(openai.speech_url, "https://api.openai.com/v1/audio/transcriptions");
    assert_eq!(openrouter.speech_url, "https://openrouter.ai/api/v1/audio/transcriptions");
    assert!(openai.speech_model.is_some());
    assert!(openrouter.speech_model.is_some());
}

#[test]
fn a_named_speech_model_replaces_the_usual_one() {
    let config = setup(&[("OPENAI_API_KEY", "sk-test"), ("OPENDIVE_SPEECH_MODEL", "some-speech-model")]).unwrap();

    assert_eq!(config.speech_model.as_deref(), Some("some-speech-model"));
}

#[test]
fn another_server_is_set_up_without_a_speech_model_and_takes_the_one_named() {
    let local = [
        ("OPENDIVE_BASE_URL", "http://localhost:8000/v1/"),
        ("OPENDIVE_MODEL", "local-model"),
    ];

    let without = setup(&local).unwrap();
    let with = setup(&[local[0], local[1], ("OPENDIVE_SPEECH_MODEL", "local-speech")]).unwrap();

    assert_eq!(without.speech_model, None);
    assert_eq!(without.speech_url, "http://localhost:8000/v1/audio/transcriptions");
    assert_eq!(with.speech_model.as_deref(), Some("local-speech"));
}

#[test]
fn the_key_is_never_printed() {
    let config = setup(&[("OPENAI_API_KEY", "sk-very-secret")]).unwrap();

    let printed = format!("{config:?}");

    assert!(!printed.contains("sk-very-secret"), "{printed}");
    assert!(printed.contains("<hidden>"));
}
