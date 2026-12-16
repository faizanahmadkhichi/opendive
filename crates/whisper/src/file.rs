//! Reads the model's file: its sizes, the filters that turn sound into what it looks at, the pieces
//! of words it writes, and its weights. It is the `ggml` format, which holds all of these in one
//! file and the weights in about a fifth of the space.

use std::collections::HashMap;

use candle_core::{Device, Tensor};
use candle_transformers::models::whisper::Config;
use half::f16;

use crate::WhisperError;

const MAGIC: usize = 0x6767_6d6c;

/// No size in a model of this kind comes near this. A larger one is a broken file.
const MOST: usize = 1 << 28;

/// How many weights are packed together, and how many bytes they take.
const PACK: usize = 32;
const PACK_BYTES: usize = 24;

pub struct Parts {
    pub config: Config,
    pub filters: Vec<f32>,
    /// The bytes each piece stands for. A letter may be split over two pieces.
    pub pieces: Vec<Vec<u8>>,
    pub weights: HashMap<String, Tensor>,
}

pub fn read(bytes: &[u8]) -> Result<Parts, WhisperError> {
    let mut rest = Rest(bytes);
    if rest.number()? != MAGIC {
        return Err(broken("it is not a voice file"));
    }
    let config = Config {
        vocab_size: rest.number()?,
        max_source_positions: rest.number()?,
        d_model: rest.number()?,
        encoder_attention_heads: rest.number()?,
        encoder_layers: rest.number()?,
        max_target_positions: rest.number()?,
        decoder_attention_heads: {
            // The width again, for the half that writes.
            rest.number()?;
            rest.number()?
        },
        decoder_layers: rest.number()?,
        num_mel_bins: rest.number()?,
        suppress_tokens: Vec::new(),
    };
    // How most weights are kept. Each says so itself.
    rest.number()?;
    let filters = rest.sizes(2)?.iter().product();
    let filters = rest.floats(filters)?;
    let mut pieces = Vec::new();
    for _ in 0..rest.number()? {
        let length = rest.number()?;
        pieces.push(rest.take(length)?.to_vec());
    }
    let mut weights = HashMap::new();
    while !rest.0.is_empty() {
        let (name, weight) = rest.weight()?;
        weights.insert(name, weight);
    }
    Ok(Parts {
        config,
        filters,
        pieces,
        weights,
    })
}

fn broken(why: &str) -> WhisperError {
    WhisperError::File(why.to_owned())
}

/// What has not been read yet.
struct Rest<'a>(&'a [u8]);

impl<'a> Rest<'a> {
    fn take(&mut self, count: usize) -> Result<&'a [u8], WhisperError> {
        let (taken, rest) = self.0.split_at_checked(count).ok_or_else(|| broken("it ends too soon"))?;
        self.0 = rest;
        Ok(taken)
    }

    fn number(&mut self) -> Result<usize, WhisperError> {
        let bytes = self.take(4)?;
        Ok(u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as usize)
    }

    /// This many sizes, which multiplied are no more than [`MOST`].
    fn sizes(&mut self, count: usize) -> Result<Vec<usize>, WhisperError> {
        let mut sizes = Vec::new();
        let mut all: usize = 1;
        for _ in 0..count {
            let size = self.number()?;
            all = all
                .checked_mul(size)
                .filter(|&all| all <= MOST)
                .ok_or_else(|| broken("a size in it is wrong"))?;
            sizes.push(size);
        }
        Ok(sizes)
    }

    fn floats(&mut self, count: usize) -> Result<Vec<f32>, WhisperError> {
        let bytes = self.take(count * 4)?;
        Ok(bytes.as_chunks().0.iter().map(|&bytes| f32::from_le_bytes(bytes)).collect())
    }

    fn weight(&mut self) -> Result<(String, Tensor), WhisperError> {
        let (dimensions, name, kind) = (self.number()?, self.number()?, self.number()?);
        let mut shape = self.sizes(dimensions)?;
        // The format names the sizes from the inside out.
        shape.reverse();
        let count = shape.iter().product();
        let name = String::from_utf8_lossy(self.take(name)?).into_owned();
        let values = match kind {
            0 => self.floats(count)?,
            1 => {
                let bytes = self.take(count * 2)?;
                bytes
                    .as_chunks()
                    .0
                    .iter()
                    .map(|&bytes| f16::from_le_bytes(bytes).to_f32())
                    .collect()
            }
            7 if count.is_multiple_of(PACK) => {
                let bytes = self.take(count / PACK * PACK_BYTES)?;
                bytes.as_chunks().0.iter().flat_map(unpack).collect()
            }
            _ => return Err(broken("its weights are kept in a way opendive does not know")),
        };
        // These are kept as a column.
        if name.contains("conv") && name.ends_with("bias") {
            shape = vec![count];
        }
        let weight = Tensor::from_vec(values, shape, &Device::Cpu).map_err(|error| broken(&error.to_string()))?;
        Ok((renamed(&name), weight))
    }
}

/// 32 weights of five bits each, with the step between them and the lowest: four bits of each
/// weight are in the last 16 bytes, and the fifth bits are together in the four bytes before those.
fn unpack(pack: &[u8; PACK_BYTES]) -> [f32; PACK] {
    let step = f16::from_le_bytes([pack[0], pack[1]]).to_f32();
    let lowest = f16::from_le_bytes([pack[2], pack[3]]).to_f32();
    let fifth = u32::from_le_bytes([pack[4], pack[5], pack[6], pack[7]]);
    let low = &pack[8..];
    std::array::from_fn(|at| {
        let four = if at < 16 { low[at] & 15 } else { low[at - 16] >> 4 };
        let level = four | (((fifth >> at) & 1) as u8) << 4;
        f32::from(level) * step + lowest
    })
}

/// The file names the weights as the model's makers did. The code that runs it has other names.
fn renamed(name: &str) -> String {
    const NAMES: [(&str, &str); 16] = [
        ("blocks", "layers"),
        ("cross_attn_ln", "encoder_attn_layer_norm"),
        ("attn_ln", "self_attn_layer_norm"),
        ("cross_attn.", "encoder_attn."),
        (".attn.", ".self_attn."),
        (".query.", ".q_proj."),
        (".key.", ".k_proj."),
        (".value.", ".v_proj."),
        (".out.", ".out_proj."),
        ("mlp_ln", "final_layer_norm"),
        ("mlp.0", "fc1"),
        ("mlp.2", "fc2"),
        ("ln_post", "layer_norm"),
        ("decoder.ln.", "decoder.layer_norm."),
        ("token_embedding", "embed_tokens"),
        ("positional_embedding", "embed_positions.weight"),
    ];
    NAMES
        .iter()
        .fold(format!("model.{name}"), |name, (theirs, ours)| name.replace(theirs, ours))
}

#[cfg(test)]
mod tests {
    use super::*;

    const WEIGHT: &[u8] = b"decoder.blocks.0.attn.query.weight";

    fn numbers(numbers: &[usize]) -> Vec<u8> {
        numbers.iter().flat_map(|&number| (number as u32).to_le_bytes()).collect()
    }

    /// A file with one filter and the pieces "a" and "b", and no weights.
    fn without_weights() -> Vec<u8> {
        let mut file = numbers(&[MAGIC, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 1]);
        file.extend(0.5f32.to_le_bytes());
        file.extend(numbers(&[2, 1]));
        file.push(b'a');
        file.extend(numbers(&[1]));
        file.push(b'b');
        file
    }

    /// The same file with one weight.
    fn whole() -> Vec<u8> {
        let mut file = without_weights();
        file.extend(numbers(&[2, WEIGHT.len(), 0, 1, 2]));
        file.extend(WEIGHT);
        file.extend(1.0f32.to_le_bytes());
        file.extend(2.0f32.to_le_bytes());
        file
    }

    #[test]
    fn a_file_is_read_into_its_parts() {
        let parts = read(&whole()).expect("a whole file");

        let config = parts.config;
        assert_eq!((config.vocab_size, config.d_model, config.max_target_positions), (2, 4, 7));
        assert_eq!(
            (config.decoder_attention_heads, config.decoder_layers, config.num_mel_bins),
            (9, 10, 11)
        );
        assert_eq!(parts.filters, [0.5]);
        assert_eq!(parts.pieces, [b"a", b"b"]);
        let weight = &parts.weights["model.decoder.layers.0.self_attn.q_proj.weight"];
        assert_eq!(weight.to_vec2::<f32>().expect("two rows"), [[1.0], [2.0]]);
    }

    #[test]
    fn a_file_cut_short_anywhere_is_refused() {
        let file = whole();
        for length in (0..file.len()).filter(|&length| length != without_weights().len()) {
            assert!(read(&file[..length]).is_err(), "{length} bytes were taken for a whole file");
        }
    }

    #[test]
    fn another_file_is_refused() {
        let error = read(b"<html>Not found</html>").err().expect("an error");

        assert_eq!(error.to_string(), "The voice file could not be read: it is not a voice file");
    }

    #[test]
    fn a_size_that_cannot_be_is_refused() {
        let mut file = whole();
        file[48..52].copy_from_slice(&u32::MAX.to_le_bytes());

        assert!(read(&file).is_err());
    }

    #[test]
    fn packed_weights_are_unpacked() {
        let mut pack = [0; PACK_BYTES];
        pack[..2].copy_from_slice(&f16::from_f32(0.5).to_le_bytes());
        pack[2..4].copy_from_slice(&f16::from_f32(-8.0).to_le_bytes());
        pack[4] = 0b10; // the fifth bit of the second weight
        pack[8] = 0xF3; // the first weight is 3, and the seventeenth is 15

        let weights = unpack(&pack);

        assert_eq!(weights[..3], [-6.5, 0.0, -8.0]);
        assert_eq!(weights[16], -0.5);
    }
}
