use opendive_model::update::newer;

const ANSWER: &str = r#"{"windows":"0.10.0","macos":"0.9.0"}"#;

#[test]
fn a_version_that_came_after_this_one_is_newer() {
    assert_eq!(newer(ANSWER, "windows", "0.9.0"), Some("0.10.0".to_owned()));
    assert_eq!(newer(ANSWER, "macos", "0.8.12"), Some("0.9.0".to_owned()));
}

#[test]
fn the_same_version_or_an_older_one_is_not() {
    assert_eq!(newer(ANSWER, "windows", "0.10.0"), None);
    assert_eq!(newer(ANSWER, "macos", "1.0.0"), None);
}

#[test]
fn a_system_without_an_installer_has_none() {
    assert_eq!(newer(ANSWER, "linux", "0.1.0"), None);
    assert_eq!(newer("{}", "windows", "0.1.0"), None);
}

#[test]
fn an_answer_that_cannot_be_read_is_no_newer_version() {
    for answer in [
        "",
        "<html>Not found</html>",
        r#"{"windows":2}"#,
        r#"{"windows":"soon"}"#,
        r#"{"windows":"1.2"}"#,
        r#"{"windows":"1.2.3.4"}"#,
    ] {
        assert_eq!(newer(answer, "windows", "0.1.0"), None, "{answer}");
    }
}
