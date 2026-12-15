use opendive_core::command::USAGES;
use opendive_core::prompt::{command_lines, instructions, question};
use opendive_core::{Command, Key, Size, Turn};

#[test]
fn the_instructions_show_every_command_the_parser_reads() {
    let text = instructions(Size::new(1280, 720));

    for usage in USAGES {
        assert!(text.contains(usage), "the instructions leave out: {usage}");
    }
}

#[test]
fn every_command_in_the_instructions_starts_with_a_word_the_parser_knows() {
    for usage in USAGES {
        let word = usage.split_whitespace().next().unwrap();
        let unknown = format!("\"{word}\" is not a command");

        let error = word.parse::<Command>().unwrap_err().to_string();

        assert!(!error.contains(&unknown), "the parser does not know: {word}");
    }
}

#[test]
fn the_instructions_name_every_key_and_each_name_is_one_the_parser_reads() {
    let text = instructions(Size::new(1280, 720));
    let names: Vec<String> = Key::names().collect();

    assert!(text.contains(&format!("one of: {}.", names.join(" "))), "{text}");
    for name in names {
        assert!(
            format!("key {name}").parse::<Command>().is_ok(),
            "the parser does not know the key: {name}"
        );
    }
}

#[test]
fn the_instructions_say_how_large_the_picture_is_and_where_its_last_pixel_is() {
    let text = instructions(Size::new(1280, 720));

    assert!(text.contains("1280×720 pixels"));
    assert!(text.contains("X is 0 to 1279 and Y is 0 to 719"));
}

#[test]
fn the_instructions_show_escapes_the_way_they_are_typed() {
    let text = instructions(Size::new(1280, 720));

    assert!(
        text.contains(r#"write \" for a quote, \\ for a backslash and \n for a new line"#),
        "{text}"
    );
}

#[test]
fn the_first_question_is_the_goal_alone() {
    let text = question("open the settings", &[]);

    assert!(text.starts_with("Goal: open the settings\n"));
    assert!(text.contains("This is the first turn."));
}

#[test]
fn a_later_question_lists_what_came_of_each_turn() {
    let past = [
        Turn {
            reply: "click 10 20".into(),
            results: vec!["click 10 20 (carried out)".into()],
        },
        Turn {
            reply: "press enter".into(),
            results: vec!["press enter (not carried out: \"press\" is not a command.)".into()],
        },
    ];

    let text = question("open the settings", &past);

    assert!(text.contains("Turn 1:\n  click 10 20 (carried out)\n"));
    assert!(text.contains("Turn 2:\n  press enter (not carried out:"));
    assert!(!text.contains("This is the first turn."));
}

#[test]
fn the_lines_of_a_reply_are_trimmed_and_fences_and_blanks_dropped() {
    let lines: Vec<&str> = command_lines("```text\n click 1 2 \n\n```\ndone \"ok\"").collect();

    assert_eq!(lines, ["click 1 2", "done \"ok\""]);
}
