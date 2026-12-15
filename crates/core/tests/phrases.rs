use std::time::Duration;

use opendive_core::{Phrases, Sound};

const RATE: u32 = 16_000;

/// Sound at one level, from 0 to 1, for so many milliseconds.
fn sound(level: f32, ms: u64) -> Sound {
    let samples = (u64::from(RATE) * ms / 1000) as usize;
    Sound::new(RATE, vec![(level * f32::from(i16::MAX)) as i16; samples])
}

fn quiet(ms: u64) -> Sound {
    sound(0.001, ms)
}

fn speech(ms: u64) -> Sound {
    sound(0.2, ms)
}

/// Everything heard, one sound after another, and the phrases that ended.
fn hear(phrases: &mut Phrases, sounds: &[Sound]) -> Vec<Sound> {
    sounds.iter().flat_map(|sound| phrases.hear(sound)).collect()
}

fn millis(sound: &Sound) -> u128 {
    sound.duration().as_millis()
}

#[test]
fn quiet_is_no_phrase() {
    let mut phrases = Phrases::default();

    assert_eq!(hear(&mut phrases, &[quiet(5_000)]), []);
    assert!(!phrases.speaking());
}

#[test]
fn a_phrase_ends_once_it_has_been_quiet_for_a_moment() {
    let mut phrases = Phrases::default();

    assert_eq!(hear(&mut phrases, &[quiet(1_000), speech(1_000), quiet(800)]), []);
    assert!(phrases.speaking());

    let ended = hear(&mut phrases, &[quiet(100)]);
    assert_eq!(ended.len(), 1);
    assert!(!phrases.speaking());
    // The quiet just before it, the words, and the pause that ended it.
    assert_eq!(millis(&ended[0]), 300 + 1_000 + 900);
    assert_eq!(ended[0].rate(), RATE);
}

#[test]
fn a_breath_between_words_does_not_end_it() {
    let mut phrases = Phrases::default();

    let ended = hear(&mut phrases, &[speech(500), quiet(600), speech(500), quiet(1_000)]);

    assert_eq!(ended.len(), 1);
    assert_eq!(millis(&ended[0]), 500 + 600 + 500 + 900);
}

#[test]
fn two_things_said_are_two_phrases() {
    let mut phrases = Phrases::default();

    let ended = hear(&mut phrases, &[speech(500), quiet(1_500), speech(700), quiet(1_000)]);

    assert_eq!(ended.iter().map(millis).collect::<Vec<_>>(), [500 + 900, 300 + 700 + 900]);
}

#[test]
fn it_does_not_matter_how_the_sound_is_cut_up() {
    let mut phrases = Phrases::default();
    // Seven milliseconds at a time: no call brings a whole piece.
    let mut ended = Vec::new();
    for sound in [speech(700), quiet(1_001)] {
        for part in sound.samples().chunks(112) {
            ended.extend(phrases.hear(&Sound::new(RATE, part.to_vec())));
        }
    }

    assert_eq!(ended.iter().map(millis).collect::<Vec<_>>(), [700 + 900]);
}

#[test]
fn a_knock_is_not_a_phrase() {
    let mut phrases = Phrases::default();

    assert_eq!(hear(&mut phrases, &[quiet(500), speech(100), quiet(1_000)]), []);
    assert!(!phrases.speaking());
}

#[test]
fn a_noisy_room_is_not_speech_but_talking_over_it_is() {
    let mut phrases = Phrases::default();
    let room = || sound(0.03, 2_000);

    assert_eq!(hear(&mut phrases, &[quiet(1_000)]), []);
    // The first of the noise is taken for speech, until it has gone on too long to be.
    let noise: Vec<Sound> = (0..20).map(|_| room()).collect();
    let taken = hear(&mut phrases, &noise);
    assert_eq!(
        taken.iter().map(|sound| sound.duration()).collect::<Vec<_>>(),
        [Duration::from_secs(30)]
    );
    assert!(!phrases.speaking());

    let ended = hear(&mut phrases, &[speech(600), room()]);
    assert_eq!(ended.len(), 1);
}

#[test]
fn another_microphone_starts_again() {
    let mut phrases = Phrases::default();
    hear(&mut phrases, &[speech(500)]);

    let ended = phrases.hear(&Sound::new(8_000, vec![0; 8_000]));

    assert_eq!(ended, []);
    assert!(!phrases.speaking());
}
