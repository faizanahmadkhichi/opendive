use opendive_core::{Button, Command, ParseError, Point, Written};

fn parse(line: &str) -> Result<Command, ParseError> {
    line.parse()
}

fn at(x: i32, y: i32) -> Point {
    Point::new(x, y)
}

#[test]
fn reads_each_command() {
    assert_eq!(parse("move 10 20"), Ok(Command::Move { at: at(10, 20) }));
    assert_eq!(
        parse("click 640 360"),
        Ok(Command::Click {
            at: at(640, 360),
            button: Button::Left,
            count: 1
        })
    );
    assert_eq!(
        parse("double 5 6"),
        Ok(Command::Click {
            at: at(5, 6),
            button: Button::Left,
            count: 2
        })
    );
    assert_eq!(
        parse("scroll 100 200 0 -3"),
        Ok(Command::Scroll {
            at: at(100, 200),
            dx: 0,
            dy: -3
        })
    );
    assert_eq!(
        parse("type \"hello world\""),
        Ok(Command::Type {
            text: "hello world".into()
        })
    );
    assert_eq!(parse("wait 250"), Ok(Command::Wait { ms: 250 }));
    assert_eq!(
        parse("done \"Opened the file\""),
        Ok(Command::Done {
            summary: "Opened the file".into()
        })
    );
}

#[test]
fn a_click_takes_a_button_and_a_count_in_either_order() {
    let right_twice = Ok(Command::Click {
        at: at(1, 2),
        button: Button::Right,
        count: 2,
    });
    assert_eq!(parse("click 1 2 right x2"), right_twice);
    assert_eq!(parse("click 1 2 x2 right"), right_twice);
    assert_eq!(
        parse("click 1 2 middle"),
        Ok(Command::Click {
            at: at(1, 2),
            button: Button::Middle,
            count: 1
        })
    );
    assert_eq!(
        parse("click 1 2 x3"),
        Ok(Command::Click {
            at: at(1, 2),
            button: Button::Left,
            count: 3
        })
    );
}

#[test]
fn spaces_around_a_command_do_not_matter() {
    assert_eq!(
        parse("  click   7   8  "),
        Ok(Command::Click {
            at: at(7, 8),
            button: Button::Left,
            count: 1
        })
    );
    assert_eq!(parse("type   \"a  b\"  "), Ok(Command::Type { text: "a  b".into() }));
}

#[test]
fn quoted_text_keeps_quotes_slashes_and_new_lines() {
    assert_eq!(parse(r#"type "say \"hi\"""#), Ok(Command::Type { text: "say \"hi\"".into() }));
    assert_eq!(parse(r#"type "C:\\Users""#), Ok(Command::Type { text: "C:\\Users".into() }));
    assert_eq!(
        parse(r#"type "one\ntwo\tthree""#),
        Ok(Command::Type {
            text: "one\ntwo\tthree".into()
        })
    );
    assert_eq!(parse(r#"type """#), Ok(Command::Type { text: String::new() }));
}

#[test]
fn an_empty_line_asks_for_a_command() {
    assert_eq!(parse(""), Err(ParseError::Empty));
    assert_eq!(parse("   "), Err(ParseError::Empty));
    assert_eq!(ParseError::Empty.to_string(), "Write a command, such as: click 640 360");
}

#[test]
fn an_unknown_word_is_named_in_the_error() {
    let error = parse("tap 1 2").unwrap_err();
    assert_eq!(error, ParseError::Unknown("tap".into()));
    assert_eq!(
        error.to_string(),
        "\"tap\" is not a command. Use move, click, double, scroll, type, wait or done."
    );
}

#[test]
fn a_badly_written_command_says_how_to_write_it() {
    for line in [
        "click",
        "click 1",
        "click -1 2",
        "click 1.5 2",
        "click 1 2 left right",
        "click 1 2 x2 x3",
        "click 1 2 x0",
        "click 1 2 x4",
        "click 1 2 twice",
    ] {
        assert_eq!(parse(line), Err(ParseError::Usage("click X Y [left|right|middle] [xN]")), "{line}");
    }
    assert_eq!(parse("move 1"), Err(ParseError::Usage("move X Y")));
    assert_eq!(parse("move 1 2 3"), Err(ParseError::Usage("move X Y")));
    assert_eq!(parse("double 1 2 right"), Err(ParseError::Usage("double X Y")));
    assert_eq!(parse("scroll 1 2 3"), Err(ParseError::Usage("scroll X Y DX DY")));
    assert_eq!(parse("scroll 1 2 up down"), Err(ParseError::Usage("scroll X Y DX DY")));
    assert_eq!(parse("wait"), Err(ParseError::Usage("wait MS")));
    assert_eq!(parse("wait -5"), Err(ParseError::Usage("wait MS")));
    assert_eq!(parse("wait soon"), Err(ParseError::Usage("wait MS")));
    assert_eq!(parse("click 1 2").map(|_| ()), Ok(()));
    assert_eq!(ParseError::Usage("wait MS").to_string(), "Write it as: wait MS");
}

#[test]
fn text_must_be_in_one_pair_of_quotes() {
    for line in [
        "type",
        "type hello",
        "type \"hello",
        "type \"hello\" there",
        r#"type "a\qb""#,
        r#"type "end\"#,
    ] {
        assert_eq!(parse(line), Err(ParseError::Usage("type \"text\"")), "{line}");
    }
    assert_eq!(parse("done finished"), Err(ParseError::Usage("done \"summary\"")));
}

#[test]
fn a_command_prints_as_a_line_that_reads_back_the_same() {
    for (line, printed) in [
        ("move 10 20", "move 10 20"),
        ("click 640 360", "click 640 360"),
        ("click 1 2 x2 right", "click 1 2 right x2"),
        ("double 5 6", "click 5 6 x2"),
        ("scroll 100 200 0 -3", "scroll 100 200 0 -3"),
        (r#"type "say \"hi\"\n""#, r#"type "say \"hi\"\n""#),
        ("wait 250", "wait 250"),
        (r#"done "C:\\ is open""#, r#"done "C:\\ is open""#),
    ] {
        let command = parse(line).unwrap();
        assert_eq!(command.to_string(), printed);
        assert_eq!(parse(printed), Ok(command));
    }
}

#[test]
fn only_pointer_commands_have_a_place() {
    assert_eq!(parse("move 3 4").unwrap().at(), Some(at(3, 4)));
    assert_eq!(parse("click 3 4").unwrap().at(), Some(at(3, 4)));
    assert_eq!(parse("scroll 3 4 0 1").unwrap().at(), Some(at(3, 4)));
    assert_eq!(parse("type \"x\"").unwrap().at(), None);
    assert_eq!(parse("wait 1").unwrap().at(), None);
    assert_eq!(parse("done \"x\"").unwrap().at(), None);
}

#[test]
fn a_line_that_parses_is_read_as_a_command() {
    assert!(matches!(Written::read("click 640 360"), Written::Command(Command::Click { .. })));
    assert!(matches!(Written::read("wait 5"), Written::Command(Command::Wait { ms: 5 })));
}

#[test]
fn plain_words_are_read_as_a_goal_even_when_they_start_like_a_command() {
    for words in [
        "open the settings",
        "click the Save button",
        "type hello into the search box",
        "click the 2nd link",
        "wait a second",
    ] {
        assert_eq!(Written::read(words), Written::Goal, "{words}");
    }
}

#[test]
fn a_command_with_a_part_missing_is_mistyped_not_a_goal() {
    for line in [
        "click 640",
        "click",
        "move 10",
        "scroll 5 5 1",
        "double 1 2 3",
        "click 5 5 right x9 7",
        "  ",
    ] {
        assert!(matches!(Written::read(line), Written::Mistyped(_)), "{line}");
    }
}
