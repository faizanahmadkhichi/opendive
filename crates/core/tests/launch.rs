use opendive_core::launch::{find, tidy};
use opendive_core::{App, Folder, OpenError, Thing};

/// The names of apps on a usual computer.
const APPS: [&str; 24] = [
    "Adobe Photoshop 2026",
    "Calculator",
    "Command Prompt",
    "Docker Desktop",
    "File Explorer",
    "Git Bash",
    "Git GUI",
    "Google Chrome",
    "Microsoft Edge",
    "Node.js",
    "Notepad",
    "Notepad++",
    "Outlook",
    "Paint.NET",
    "Photos",
    "Python 3.14",
    "Settings",
    "Snip & Sketch",
    "Uninstall Node.js",
    "Visual Studio 2022",
    "Visual Studio Code",
    "WhatsApp",
    "Word",
    "Wondershare DemoCreator 8",
];

fn named(name: &str, file: bool) -> App {
    App {
        name: name.into(),
        id: format!("id of {name}"),
        file,
    }
}

fn installed() -> Vec<App> {
    APPS.iter().map(|name| named(name, false)).collect()
}

fn opens(text: &str) -> Result<String, OpenError> {
    match find(text, installed)? {
        Thing::App(app) => Ok(app.name),
        other => Ok(other.to_string()),
    }
}

/// What an address is opened as, without looking at what is installed.
fn address(text: &str) -> Option<String> {
    match find(text, Vec::new) {
        Ok(Thing::Address(address)) => Some(address),
        _ => None,
    }
}

#[test]
fn text_is_tidied_until_nothing_more_comes_off() {
    for text in ["Word", " Word. ", "\"Word\"", "\"Word.\"", "'Word'!", "“Word”?", "Word..."] {
        assert_eq!(tidy(text), "Word", "{text}");
    }
    assert_eq!(tidy("Paint.NET"), "Paint.NET");
    assert_eq!(tidy("\"."), "\"");
}

#[test]
fn an_app_is_found_by_the_name_people_use() {
    for (text, app) in [
        ("notepad", "Notepad"),
        ("note pad", "Notepad"),
        ("NOTEPAD.", "Notepad"),
        ("notepad++", "Notepad++"),
        ("the settings app", "Settings"),
        ("Whats App", "WhatsApp"),
        ("edge", "Microsoft Edge"),
        ("chrome", "Google Chrome"),
        ("ms word", "Word"),
        ("Microsoft Outlook", "Outlook"),
        ("photoshop", "Adobe Photoshop 2026"),
        ("python", "Python 3.14"),
        ("visual studio", "Visual Studio 2022"),
        ("vs code", "Visual Studio Code"),
        ("docker", "Docker Desktop"),
        ("explorer", "File Explorer"),
        ("cmd", "Command Prompt"),
        ("snip & sketch", "Snip & Sketch"),
        // These look like an address or a file, and are apps.
        ("paint.net", "Paint.NET"),
        ("node.js", "Node.js"),
    ] {
        assert_eq!(opens(text).as_deref(), Ok(app), "{text}");
    }
}

#[test]
fn a_weak_or_shared_match_opens_nothing_and_names_the_apps() {
    for (text, names) in [
        ("git", &["Git Bash", "Git GUI"][..]),
        ("DemoCreator", &["Wondershare DemoCreator 8"]),
        ("google", &["Google Chrome"]),
        ("bash", &["Git Bash"]),
    ] {
        let several = OpenError::Several {
            name: text.into(),
            apps: names.iter().map(ToString::to_string).collect(),
        };
        assert_eq!(opens(text), Err(several), "{text}");
    }
}

#[test]
fn what_is_not_installed_is_said_to_be_so() {
    for text in [
        "spotify",
        "note",
        "Google Photos",
        "notepad and write hello",
        "uninstall node.js",
        "https://example.com and log in",
    ] {
        assert_eq!(opens(text), Err(OpenError::NotFound(text.into())), "{text}");
    }
}

#[test]
fn the_name_of_a_program_file_counts_only_whole_and_before_a_longer_name() {
    let apps = || {
        vec![
            named("Firefox Developer Edition", false),
            named("Firefox Developer Edition Private Browsing", false),
            named("firefox", true),
            named("Visual Studio Code", false),
            named("code", true),
            named("winword", true),
        ]
    };
    assert_eq!(find("firefox", apps), Ok(Thing::App(named("firefox", true))));
    assert_eq!(find("winword", apps), Ok(Thing::App(named("winword", true))));
    assert_eq!(find("code", apps), Ok(Thing::App(named("Visual Studio Code", false))));
    assert!(find("win", apps).is_err());
}

#[test]
fn of_two_apps_with_one_name_the_first_is_opened() {
    let mut second = named("Spotify", false);
    second.id = "another".into();
    let apps = || vec![named("Spotify", false), second];

    assert_eq!(find("spotify", apps), Ok(Thing::App(named("Spotify", false))));
}

#[test]
fn a_known_folder_is_opened_without_asking_what_is_installed() {
    let never = || panic!("the apps were asked for");
    for (text, folder) in [
        ("Downloads", Folder::Downloads),
        ("my documents", Folder::Documents),
        ("the Desktop folder", Folder::Desktop),
        ("pictures.", Folder::Pictures),
        ("music folder", Folder::Music),
        ("home folder", Folder::Home),
    ] {
        assert_eq!(find(text, never), Ok(Thing::Folder(folder)), "{text}");
    }
    assert!(find("music", Vec::new).is_err());
}

#[test]
fn an_address_is_opened_in_the_browser() {
    for (text, opened) in [
        ("https://example.com/a?b=c&d=%20#e", "https://example.com/a?b=c&d=%20#e"),
        ("HTTP://example.com", "HTTP://example.com"),
        ("Amazon.com.", "https://Amazon.com"),
        ("news.example.co.uk/today", "https://news.example.co.uk/today"),
        ("example.com:8080/x", "https://example.com:8080/x"),
        ("localhost:3000", "http://localhost:3000"),
        ("bücher.de", "https://bücher.de"),
        ("mailto:dana@example.com?subject=Hi", "mailto:dana@example.com?subject=Hi"),
        ("dana@example.com", "mailto:dana@example.com"),
    ] {
        assert_eq!(address(text).as_deref(), Some(opened), "{text}");
    }
}

#[test]
fn only_web_and_mail_addresses_are_opened() {
    for text in [
        "file:///C:/Windows/System32/calc.exe",
        "FILE://server/share/run.bat",
        "file:///C:/Program Files/x.exe",
        "javascript:alert(1)",
        "data:text/html,hello",
        "shell:startup",
        "shell:AppsFolder\\Notepad",
        "ms-settings:display",
        "search-ms:query=x",
        "vbscript:run",
        "ftp://example.com",
        "C:/Windows/System32/calc.exe",
    ] {
        assert!(matches!(opens(text), Err(OpenError::Scheme | OpenError::NotAName)), "{text}");
    }
}

#[test]
fn files_paths_options_and_quotes_are_refused() {
    for text in [
        "C:\\Windows\\System32\\calc.exe",
        "\\\\server\\share\\run.bat",
        "/Applications/Calculator.app",
        "~/run.sh",
        "./run.sh",
        "..\\run.cmd",
        "-a Calculator",
        "calc.exe",
        "setup.msi",
        "run.ps1",
        "run.bat",
        "install.sh",
        "notepad \"C:\\secret.txt\"",
        "\"notepad\" \"secret\"",
        "https://example.com/\"--option",
        "https://example.com\\@evil",
        "https://",
        "https:///C:/x",
        "https://example.com/`x`",
        "mailto:nobody",
        "note\npad",
        "note\0pad",
    ] {
        assert_eq!(opens(text), Err(OpenError::NotAName), "{text}");
    }
    assert_eq!(
        opens(&format!("https://example.com/{}", "a".repeat(2000))),
        Err(OpenError::NotAName)
    );
}

#[test]
fn an_app_with_something_added_to_run_is_no_app() {
    for text in [
        "notepad & calc",
        "notepad && calc",
        "notepad; calc",
        "notepad | calc",
        "notepad > out",
        "notepad $(calc)",
        "notepad `calc`",
        "notepad %COMSPEC%",
        "notepad /p secret.txt",
        "cmd /c calc",
        "powershell -enc AAAA",
        "evil.com@example",
        "example.com & calc",
    ] {
        assert!(matches!(opens(text), Err(OpenError::NotFound(_))), "{text}: {:?}", opens(text));
    }
}
