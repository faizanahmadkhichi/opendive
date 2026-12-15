//! Speech written down: the sound goes to a speech endpoint as a file, and the words come back.
//!
//! The endpoint is the one beside the chat endpoint, `audio/transcriptions`, which OpenAI and
//! OpenRouter share and many other servers copy.

use opendive_core::{ModelError, Sound};
use serde_json::Value;

use crate::config::{Config, SPEECH_MODEL};
use crate::spent::{OnSpent, Spent};
use crate::transport::{HttpTransport, Transport};

/// The line between the parts of the form. It only has to be something the parts never hold,
/// and sound does not spell out this many letters by chance.
const BOUNDARY: &str = "opendive-part-7f3a9c41d2e84b06a5c1e97d";

pub struct SpeechModel<T = HttpTransport> {
    config: Config,
    model: String,
    transport: T,
    on_spent: OnSpent,
}

impl SpeechModel<HttpTransport> {
    /// A model reached over the real network.
    pub fn over_http(config: Config) -> Result<Self, ModelError> {
        Self::new(config, HttpTransport::default())
    }
}

impl<T: Transport> SpeechModel<T> {
    /// Fails when the setup names no model for speech, so that is said before anyone speaks.
    pub fn new(config: Config, transport: T) -> Result<Self, ModelError> {
        let model = config
            .speech_model
            .clone()
            .ok_or_else(|| ModelError::NotSetUp(format!("Name the model that writes speech down in {SPEECH_MODEL}.")))?;
        Ok(Self {
            config,
            model,
            transport,
            on_spent: Box::new(|_| {}),
        })
    }

    /// Calls `on_spent` with what each answer cost.
    pub fn with_spent(mut self, on_spent: impl Fn(Spent) + Send + 'static) -> Self {
        self.on_spent = Box::new(on_spent);
        self
    }

    /// The words said in `sound`. Empty when the model heard none.
    pub fn words(&self, sound: &Sound) -> Result<String, ModelError> {
        let answer = self
            .transport
            .post(
                &self.config.speech_url,
                self.config.key(),
                &format!("multipart/form-data; boundary={BOUNDARY}"),
                &form(&self.model, &sound.wav()),
            )
            .map_err(ModelError::Unreachable)?;
        let body = answer.json()?;
        if let Some(spent) = Spent::on(&body) {
            (self.on_spent)(spent);
        }
        body.get("text")
            .and_then(Value::as_str)
            .map(|text| text.trim().to_owned())
            .ok_or_else(|| answer.unreadable())
    }
}

/// The form a speech endpoint takes: the name of the model, and the sound as a file.
fn form(model: &str, wav: &[u8]) -> Vec<u8> {
    let mut form = Vec::with_capacity(wav.len() + 512);
    form.extend_from_slice(format!("--{BOUNDARY}\r\nContent-Disposition: form-data; name=\"model\"\r\n\r\n{model}\r\n").as_bytes());
    form.extend_from_slice(
        format!(
            "--{BOUNDARY}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"speech.wav\"\r\nContent-Type: audio/wav\r\n\r\n"
        )
        .as_bytes(),
    );
    form.extend_from_slice(wav);
    form.extend_from_slice(format!("\r\n--{BOUNDARY}--\r\n").as_bytes());
    form
}
