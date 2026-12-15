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
        "No model is set up. OPENDIVE_PROVIDER is \"acme\". Use openrouter or openai."
    );
}

#[test]
fn with_no_key_it_says_which_keys_to_add() {
    assert_eq!(
        reason(&[]),
        "No model is set up. Add OPENROUTER_API_KEY or OPENAI_API_KEY to the .env file."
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
fn the_key_is_never_printed() {
    let config = setup(&[("OPENAI_API_KEY", "sk-very-secret")]).unwrap();

    let printed = format!("{config:?}");

    assert!(!printed.contains("sk-very-secret"), "{printed}");
    assert!(printed.contains("<hidden>"));
}
