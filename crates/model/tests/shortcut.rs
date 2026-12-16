use std::fs;
use std::path::PathBuf;

use opendive_model::{Provider, Settings, shortcut};

/// A place for one test's file that no other test uses. It is emptied first.
fn place(name: &str) -> PathBuf {
    let folder = std::env::temp_dir().join(format!("opendive-shortcut-{}-{name}", std::process::id()));
    let _ = fs::remove_dir_all(&folder);
    folder.join("app").join("settings.json")
}

fn openai() -> Settings {
    Settings::new(Provider::OpenAi, "sk-test-0123456789", "")
}

#[test]
fn a_shortcut_is_read_back_and_is_not_a_setup() {
    let file = place("alone");
    assert_eq!(shortcut::read(&file), None);

    shortcut::save(&file, Some("alt+KeyO")).unwrap();

    assert_eq!(shortcut::read(&file).as_deref(), Some("alt+KeyO"));
    assert_eq!(Settings::read(&file), None);
}

#[test]
fn saving_a_shortcut_keeps_the_setup() {
    let file = place("keeps-setup");
    openai().save(&file).unwrap();

    shortcut::save(&file, Some("alt+KeyO")).unwrap();
    assert_eq!(Settings::read(&file), Some(openai()));

    shortcut::save(&file, None).unwrap();
    assert_eq!(shortcut::read(&file), None);
    assert_eq!(Settings::read(&file), Some(openai()));
}

#[test]
fn saving_or_forgetting_the_setup_keeps_the_shortcut() {
    let file = place("keeps-shortcut");
    shortcut::save(&file, Some("alt+KeyO")).unwrap();

    openai().save(&file).unwrap();
    assert_eq!(Settings::read(&file), Some(openai()));
    assert_eq!(shortcut::read(&file).as_deref(), Some("alt+KeyO"));

    Settings::forget(&file).unwrap();
    assert_eq!(Settings::read(&file), None);
    assert_eq!(shortcut::read(&file).as_deref(), Some("alt+KeyO"));
    assert!(!fs::read_to_string(&file).unwrap().contains("sk-test"));
}

#[test]
fn a_file_that_is_not_settings_has_no_shortcut_and_can_be_saved_over() {
    let file = place("garbage");
    fs::create_dir_all(file.parent().unwrap()).unwrap();

    for garbage in ["", "not json", "[]", r#"{"shortcut":7}"#] {
        fs::write(&file, garbage).unwrap();
        assert_eq!(shortcut::read(&file), None, "{garbage}");
        shortcut::save(&file, Some("alt+KeyO")).unwrap();
        assert_eq!(shortcut::read(&file).as_deref(), Some("alt+KeyO"));
    }
}

#[test]
fn a_file_that_cannot_be_read_is_not_written_over() {
    let file = place("unreadable");
    // A folder where the file should be is there, and cannot be read.
    fs::create_dir_all(&file).unwrap();

    assert!(shortcut::save(&file, Some("alt+KeyO")).is_err());
}
