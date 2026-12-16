//! One question to a chat endpoint: the instructions, what has happened so far, and the picture.

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use opendive_core::prompt::{instructions, question};
use opendive_core::{Ask, Frame, Model, ModelError};
use serde_json::{Value, json};

use crate::config::Config;
use crate::spent::{OnSpent, Spent};
use crate::transport::{HttpTransport, JSON, Transport};

/// How finely the picture is kept, from 1 to 100. Small text must stay readable.
const PICTURE_QUALITY: u8 = 85;

pub struct ChatModel<T = HttpTransport> {
    config: Config,
    transport: T,
    on_spent: OnSpent,
}

impl ChatModel<HttpTransport> {
    /// A model reached over the real network.
    pub fn over_http(config: Config) -> Self {
        Self::new(config, HttpTransport::default())
    }
}

impl<T: Transport> ChatModel<T> {
    pub fn new(config: Config, transport: T) -> Self {
        Self {
            config,
            transport,
            on_spent: Box::new(|_| {}),
        }
    }

    /// Calls `on_spent` with what each answer cost, even when its words cannot be used.
    pub fn with_spent(mut self, on_spent: impl Fn(Spent) + Send + 'static) -> Self {
        self.on_spent = Box::new(on_spent);
        self
    }

    pub fn config(&self) -> &Config {
        &self.config
    }

    fn body(&self, ask: &Ask<'_>) -> Result<Value, ModelError> {
        Ok(json!({
            "model": self.config.model,
            "messages": [
                { "role": "system", "content": instructions(ask.picture.size()) },
                { "role": "user", "content": [
                    { "type": "text", "text": question(ask.goal, ask.controls, ask.past) },
                    // "high" keeps the picture at its own size, so a pixel the model names is a pixel of it.
                    { "type": "image_url", "image_url": { "url": picture_url(ask.picture)?, "detail": "high" } },
                ] },
            ],
        }))
    }
}

impl<T: Transport> Model for ChatModel<T> {
    fn next(&mut self, ask: &Ask<'_>) -> Result<String, ModelError> {
        let body = self.body(ask)?.to_string();
        let answer = self
            .transport
            .post(&self.config.url, self.config.key(), JSON, body.as_bytes())
            .map_err(ModelError::Unreachable)?;
        let body = answer.json()?;
        if let Some(spent) = Spent::on(&body) {
            (self.on_spent)(spent);
        }
        reply_text(&body).ok_or_else(|| answer.unreadable())
    }
}

/// The picture as an image URL, which holds the picture itself.
pub(crate) fn picture_url(picture: &Frame) -> Result<String, ModelError> {
    let jpeg = picture
        .jpeg(PICTURE_QUALITY)
        .map_err(|error| ModelError::Unreadable(error.to_string()))?;
    Ok(format!("data:image/jpeg;base64,{}", STANDARD.encode(jpeg)))
}

/// The text of the first choice: a plain string, or the text parts of a list joined.
fn reply_text(body: &Value) -> Option<String> {
    let content = body.get("choices")?.get(0)?.get("message")?.get("content")?;
    match content {
        Value::String(text) => Some(text.clone()),
        Value::Array(parts) => {
            let texts: Vec<&str> = parts.iter().filter_map(|part| part.get("text")?.as_str()).collect();
            (!texts.is_empty()).then(|| texts.join("\n"))
        }
        _ => None,
    }
}
