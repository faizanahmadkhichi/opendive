//! Has the real model write down what is said in a sound file, by hand. This calls the network
//! and costs a little money each time, which is why it is an example and not a test.
//!
//!     cargo run -p opendive-platform --example probe -- hear speech.wav
//!     cargo run -p opendive-model --example hear -- speech.wav [MODEL]
//!
//! The file is a WAV file of plain 16-bit samples, which is what `probe hear` saves.
//! The key comes from the `.env` file, as in the app.

use std::process::ExitCode;
use std::time::Instant;

use opendive_core::Sound;
use opendive_model::{Config, SpeechModel};

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let Some(file) = args.first() else {
        eprintln!("Write it as: hear SPEECH.wav [MODEL]");
        return ExitCode::FAILURE;
    };
    // No .env file is fine: the keys may already be in the environment.
    let _ = dotenvy::dotenv();

    match hear(file, args.get(1)) {
        Ok(()) => ExitCode::SUCCESS,
        Err(reason) => {
            eprintln!("{reason}");
            ExitCode::FAILURE
        }
    }
}

fn hear(file: &str, model: Option<&String>) -> Result<(), String> {
    let config = Config::from_env(|name| match model {
        Some(model) if name == "OPENDIVE_SPEECH_MODEL" => Some(model.clone()),
        _ => std::env::var(name).ok(),
    })
    .map_err(|error| error.to_string())?;

    let bytes = std::fs::read(file).map_err(|error| format!("{file} could not be opened: {error}"))?;
    let sound = read_wav(&bytes).ok_or_else(|| format!("{file} is not a WAV file of plain 16-bit samples."))?;

    println!("model {}", config.speech_model.as_deref().unwrap_or("none"));
    println!("sound {} ms at {} a second", sound.duration().as_millis(), sound.rate());
    let speech = SpeechModel::over_http(config).map_err(|error| error.to_string())?;
    let started = Instant::now();
    let words = speech.words(&sound).map_err(|error| error.to_string())?;
    println!("took  {} ms", started.elapsed().as_millis());
    println!("{words}");
    Ok(())
}

/// Reads a WAV file of plain 16-bit samples. A WAV file is a row of named parts: `fmt ` says
/// how the sound is written and `data` holds it.
fn read_wav(bytes: &[u8]) -> Option<Sound> {
    let u16_at = |at: usize| Some(u16::from_le_bytes(bytes.get(at..at + 2)?.try_into().ok()?));
    let u32_at = |at: usize| Some(u32::from_le_bytes(bytes.get(at..at + 4)?.try_into().ok()?));
    if bytes.get(0..4)? != b"RIFF" || bytes.get(8..12)? != b"WAVE" {
        return None;
    }
    let (mut at, mut format) = (12, None);
    loop {
        let (name, length) = (bytes.get(at..at + 4)?, u32_at(at + 4)? as usize);
        let start = at + 8;
        match name {
            b"fmt " => {
                let plain_16_bit = u16_at(start)? == 1 && u16_at(start + 14)? == 16;
                format = plain_16_bit.then_some((u16_at(start + 2)?, u32_at(start + 4)?));
            }
            b"data" => {
                let (channels, rate) = format?;
                // The length is not trusted past the end of the file.
                let data = bytes.get(start..bytes.len().min(start + length))?;
                let heard: Vec<f32> = data
                    .as_chunks::<2>()
                    .0
                    .iter()
                    .map(|&sample| f32::from(i16::from_le_bytes(sample)) / f32::from(i16::MAX))
                    .collect();
                return Some(Sound::from_microphone(rate, channels, &heard));
            }
            _ => {}
        }
        // A part of odd length is followed by one byte that belongs to nothing.
        at = start + length + length % 2;
    }
}
