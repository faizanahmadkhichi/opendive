use std::fs;
use std::path::PathBuf;

use opendive_model::{Config, Provider, Settings};

/// A place for one test's file that no other test uses. It is emptied first.
fn place(name: &str) -> PathBuf {
    let folder = std::env::temp_dir().join(format!("opendive-settings-{}-{name}", std::process::id()));
    let _ = fs::remove_dir_all(&folder);
    folder.join("app").join("settings.json")
}

fn openai() -> Settings {
    Settings::new(Provider::OpenAi, "sk-test-0123456789", "")
}

#[test]
fn what_was_saved_is_read_back() {
    let file = place("read-back");
    let settings = Settings::new(Provider::OpenRouter, "or-test-0123456789", "google/some-model");

    settings.save(&file).unwrap();

    assert_eq!(Settings::read(&file), Some(settings));
}

#[test]
fn saving_again_replaces_what_was_saved() {
    let file = place("replace");
    Settings::new(Provider::OpenRouter, "or-a-much-longer-key-than-the-next", "google/some-model")
        .save(&file)
        .unwrap();

    openai().save(&file).unwrap();

    assert_eq!(Settings::read(&file), Some(openai()));
}

#[test]
fn with_nothing_saved_there_are_no_settings() {
    assert_eq!(Settings::read(&place("nothing")), None);
}

#[test]
fn a_file_that_is_not_settings_counts_as_none() {
    let file = place("garbage");
    fs::create_dir_all(file.parent().unwrap()).unwrap();

    for garbage in ["", "not json", r#"{"provider":"openai"}"#, r#"{"provider":"other","key":"k"}"#] {
        fs::write(&file, garbage).unwrap();
        assert_eq!(Settings::read(&file), None, "{garbage}");
    }
}

#[test]
fn the_file_names_the_provider_in_plain_words() {
    let file = place("words");

    openai().save(&file).unwrap();

    let written: serde_json::Value = serde_json::from_slice(&fs::read(&file).unwrap()).unwrap();
    assert_eq!(written, serde_json::json!({ "provider": "openai", "key": "sk-test-0123456789" }));
}

#[cfg(unix)]
#[test]
fn only_its_owner_may_read_the_file() {
    use std::os::unix::fs::PermissionsExt;
    let file = place("owner");

    openai().save(&file).unwrap();

    assert_eq!(fs::metadata(&file).unwrap().permissions().mode() & 0o777, 0o600);
}

#[test]
fn forgetting_deletes_the_file_and_having_none_is_fine() {
    let file = place("forget");
    openai().save(&file).unwrap();

    Settings::forget(&file).unwrap();
    Settings::forget(&file).unwrap();

    assert_eq!(Settings::read(&file), None);
}

#[test]
fn the_space_around_the_key_and_the_model_is_left_out() {
    let settings = Settings::new(Provider::OpenAi, "  sk-test-0123456789\n", "  some-model ");

    assert_eq!(settings.key(), "sk-test-0123456789");
    assert_eq!(settings.model.as_deref(), Some("some-model"));
}

#[test]
fn an_empty_model_means_the_usual_one() {
    assert_eq!(Settings::new(Provider::OpenAi, "sk-test-0123456789", "  ").model, None);
}

#[test]
fn a_new_key_is_saved_whatever_was_saved_before() {
    let changed = Settings::changed(Some(&openai()), Provider::OpenRouter, "or-new-0123456789", "").unwrap();

    assert_eq!(changed, Settings::new(Provider::OpenRouter, "or-new-0123456789", ""));
}

#[test]
fn an_empty_key_keeps_the_saved_one_so_the_model_can_change_alone() {
    let changed = Settings::changed(Some(&openai()), Provider::OpenAi, " ", "another-model").unwrap();

    assert_eq!(changed.key(), "sk-test-0123456789");
    assert_eq!(changed.model.as_deref(), Some("another-model"));
}

#[test]
fn an_empty_key_is_nothing_to_save_without_one_saved_for_that_provider() {
    assert_eq!(Settings::changed(None, Provider::OpenAi, "", ""), None);
    assert_eq!(Settings::changed(Some(&openai()), Provider::OpenRouter, "", ""), None);
}

#[test]
fn only_the_end_of_the_key_is_shown() {
    assert_eq!(openai().key_end(), "6789");
}

#[test]
fn none_of_a_short_key_is_shown() {
    assert_eq!(Settings::new(Provider::OpenAi, "short-key", "").key_end(), "");
}

#[test]
fn the_key_is_never_printed() {
    let printed = format!("{:?}", openai());

    assert!(!printed.contains("sk-test"), "{printed}");
    assert!(printed.contains("<hidden>"));
}

#[test]
fn saved_settings_make_the_setup() {
    let config = Config::from_settings(&openai()).unwrap();

    assert_eq!(config.provider, Provider::OpenAi);
    assert_eq!(config.url, "https://api.openai.com/v1/chat/completions");
    assert_eq!(config.key(), Some("sk-test-0123456789"));
    assert!(!config.model.is_empty());
    assert!(config.speech_model.is_some());
}

#[test]
fn the_model_named_in_settings_replaces_the_usual_one() {
    let settings = Settings::new(Provider::OpenRouter, "or-test-0123456789", "google/some-model");

    let config = Config::from_settings(&settings).unwrap();

    assert_eq!(config.provider, Provider::OpenRouter);
    assert_eq!(config.url, "https://openrouter.ai/api/v1/chat/completions");
    assert_eq!(config.model, "google/some-model");
}

#[test]
fn a_chatgpt_subscription_is_saved_with_no_key() {
    let file = place("chatgpt");
    let changed = Settings::changed(Some(&openai()), Provider::ChatGpt, "a key left in the box", "").unwrap();

    changed.save(&file).unwrap();

    let written: serde_json::Value = serde_json::from_slice(&fs::read(&file).unwrap()).unwrap();
    assert_eq!(written, serde_json::json!({ "provider": "chatgpt", "key": "" }));
    assert_eq!(Settings::read(&file), Some(changed));
}

#[test]
fn a_chatgpt_subscription_is_never_asked_with_a_key() {
    assert!(Config::from_settings(&Settings::new(Provider::ChatGpt, "", "")).is_err());
}

#[test]
fn a_chatgpt_subscription_leaves_no_key_to_keep_for_another_provider() {
    let chatgpt = Settings::new(Provider::ChatGpt, "", "");

    assert_eq!(Settings::changed(Some(&chatgpt), Provider::OpenAi, "", ""), None);
}
