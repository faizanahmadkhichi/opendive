//! What a microphone heard, kept small enough to send: one channel, at about the rate speech needs.

use std::time::Duration;

/// The rate speech is kept at, in samples a second. More than this makes the sound larger, not
/// the words clearer.
const SPEECH_RATE: u32 = 16_000;

/// Less than this is a slip of the finger, not something said.
const SHORTEST: Duration = Duration::from_millis(300);

/// The length of the header [`Sound::wav`] writes before the samples.
const WAV_HEADER: usize = 44;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Sound {
    /// Samples a second.
    rate: u32,
    samples: Vec<i16>,
}

impl Sound {
    /// Sound that is already one channel: `rate` samples a second.
    pub fn new(rate: u32, samples: Vec<i16>) -> Self {
        Self {
            rate: rate.max(1),
            samples,
        }
    }

    /// Takes sound as a microphone gives it: `rate` moments a second, and for each moment one
    /// sample per channel, from -1 to 1.
    ///
    /// The channels are averaged into one, and so are neighbouring moments, as many as bring the
    /// rate down to about [`SPEECH_RATE`]. Averaging also takes out the high tones that the lower
    /// rate could not hold.
    pub fn from_microphone(rate: u32, channels: u16, heard: &[f32]) -> Self {
        let rate = rate.max(1);
        let together = (rate / SPEECH_RATE).max(1);
        let samples = heard
            .chunks_exact(usize::from(channels.max(1)) * together as usize)
            .map(|chunk| {
                let mean = chunk.iter().sum::<f32>() / chunk.len() as f32;
                (mean.clamp(-1.0, 1.0) * f32::from(i16::MAX)).round() as i16
            })
            .collect();
        Self {
            rate: rate / together,
            samples,
        }
    }

    /// Samples a second.
    pub fn rate(&self) -> u32 {
        self.rate
    }

    pub fn samples(&self) -> &[i16] {
        &self.samples
    }

    pub fn duration(&self) -> Duration {
        Duration::from_secs_f64(self.samples.len() as f64 / f64::from(self.rate))
    }

    /// Too short to hold a word: the key was let go as soon as it was pressed.
    pub fn too_short(&self) -> bool {
        self.duration() < SHORTEST
    }

    /// The sound as a WAV file: 16 bits a sample, one channel, nothing squeezed.
    pub fn wav(&self) -> Vec<u8> {
        const BYTES_A_SAMPLE: u16 = 2;
        // A file this format can hold is at most 4 GB, which is 37 hours at the rate speech is kept at.
        let data = u32::try_from(self.samples.len() * usize::from(BYTES_A_SAMPLE)).unwrap_or(u32::MAX);

        let mut wav = Vec::with_capacity(WAV_HEADER + self.samples.len() * usize::from(BYTES_A_SAMPLE));
        wav.extend_from_slice(b"RIFF");
        wav.extend_from_slice(&data.saturating_add(WAV_HEADER as u32 - 8).to_le_bytes());
        wav.extend_from_slice(b"WAVEfmt ");
        wav.extend_from_slice(&16u32.to_le_bytes()); // the length of what follows, up to "data"
        wav.extend_from_slice(&1u16.to_le_bytes()); // plain samples
        wav.extend_from_slice(&1u16.to_le_bytes()); // one channel
        wav.extend_from_slice(&self.rate.to_le_bytes());
        wav.extend_from_slice(&(self.rate * u32::from(BYTES_A_SAMPLE)).to_le_bytes()); // bytes a second
        wav.extend_from_slice(&BYTES_A_SAMPLE.to_le_bytes()); // bytes a moment
        wav.extend_from_slice(&(BYTES_A_SAMPLE * 8).to_le_bytes()); // bits a sample
        wav.extend_from_slice(b"data");
        wav.extend_from_slice(&data.to_le_bytes());
        for sample in &self.samples {
            wav.extend_from_slice(&sample.to_le_bytes());
        }
        wav
    }
}
