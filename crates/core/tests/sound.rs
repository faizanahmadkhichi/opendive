use std::time::Duration;

use opendive_core::Sound;

/// One second from a microphone with one channel at the rate speech is kept at, all at `level`.
fn second_of(level: f32) -> Sound {
    Sound::from_microphone(16_000, 1, &vec![level; 16_000])
}

fn u16_at(bytes: &[u8], at: usize) -> u16 {
    u16::from_le_bytes([bytes[at], bytes[at + 1]])
}

fn u32_at(bytes: &[u8], at: usize) -> u32 {
    u32::from_le_bytes([bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]])
}

#[test]
fn sound_at_the_rate_of_speech_is_kept_as_it_is() {
    let sound = Sound::from_microphone(16_000, 1, &[0.0, 0.5, -0.5, 1.0]);

    assert_eq!(sound.rate(), 16_000);
    assert_eq!(sound.samples(), [0, 16_384, -16_384, 32_767]);
}

#[test]
fn two_channels_are_averaged_into_one() {
    let sound = Sound::from_microphone(16_000, 2, &[1.0, 0.0, -1.0, -1.0, 0.5, -0.5]);

    assert_eq!(sound.samples(), [16_384, -32_767, 0]);
}

#[test]
fn a_faster_microphone_is_brought_down_to_the_rate_of_speech() {
    // 48 000 a second is three times the rate kept, so three moments become one.
    let sound = Sound::from_microphone(48_000, 1, &[0.3, 0.6, 0.9, -0.3, -0.6, -0.9]);

    assert_eq!(sound.rate(), 16_000);
    assert_eq!(sound.samples(), [19_660, -19_660]);
}

#[test]
fn a_rate_that_does_not_divide_evenly_stays_above_the_rate_of_speech() {
    let sound = Sound::from_microphone(44_100, 2, &vec![0.0; 2 * 44_100]);

    assert_eq!(sound.rate(), 22_050);
    assert_eq!(sound.duration(), Duration::from_secs(1));
}

#[test]
fn a_slower_microphone_is_not_stretched() {
    let sound = Sound::from_microphone(8_000, 1, &[0.0; 8_000]);

    assert_eq!(sound.rate(), 8_000);
    assert_eq!(sound.samples().len(), 8_000);
}

#[test]
fn sound_louder_than_the_microphone_can_say_is_held_at_the_loudest() {
    let sound = Sound::from_microphone(16_000, 1, &[3.0, -3.0]);

    assert_eq!(sound.samples(), [32_767, -32_767]);
}

#[test]
fn a_moment_that_is_not_whole_is_left_out() {
    let sound = Sound::from_microphone(16_000, 2, &[0.5, 0.5, 1.0]);

    assert_eq!(sound.samples(), [16_384]);
}

#[test]
fn it_knows_how_long_it_lasts() {
    assert_eq!(second_of(0.0).duration(), Duration::from_secs(1));
}

#[test]
fn a_slip_of_the_finger_is_too_short_and_a_word_is_not() {
    let slip = Sound::from_microphone(16_000, 1, &[0.0; 1_600]);
    let word = Sound::from_microphone(16_000, 1, &[0.0; 8_000]);

    assert!(slip.too_short());
    assert!(!word.too_short());
    assert!(Sound::from_microphone(48_000, 2, &[]).too_short());
}

#[test]
fn the_wav_file_says_what_is_in_it() {
    let wav = second_of(0.0).wav();

    assert_eq!(&wav[0..4], b"RIFF");
    assert_eq!(u32_at(&wav, 4) as usize, wav.len() - 8);
    assert_eq!(&wav[8..16], b"WAVEfmt ");
    assert_eq!(u16_at(&wav, 20), 1, "plain samples");
    assert_eq!(u16_at(&wav, 22), 1, "one channel");
    assert_eq!(u32_at(&wav, 24), 16_000, "samples a second");
    assert_eq!(u32_at(&wav, 28), 32_000, "bytes a second");
    assert_eq!(u16_at(&wav, 32), 2, "bytes a moment");
    assert_eq!(u16_at(&wav, 34), 16, "bits a sample");
    assert_eq!(&wav[36..40], b"data");
    assert_eq!(u32_at(&wav, 40), 32_000);
    assert_eq!(wav.len(), 44 + 32_000);
}

#[test]
fn the_wav_file_holds_the_samples_low_byte_first() {
    let wav = Sound::from_microphone(16_000, 1, &[1.0, -1.0]).wav();

    assert_eq!(&wav[44..], [0xFF, 0x7F, 0x01, 0x80]);
}
