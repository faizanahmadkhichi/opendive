//! One question to a chat endpoint: the instructions, what has happened so far, and the picture.

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use opendive_core::prompt::{instructions, question};
use opendive_core::{Ask, Model, ModelError};
use serde_json::{Value, json};

use crate::config::Config;
use crate::transport::{HttpTransport, Transport};

/// How finely the picture is kept, from 1 to 100. Small text must stay readable.
const PICTURE_QUALITY: u8 = 85;

/// The most of a server's answer quoted in an error.
const QUOTED: usize = 300;

pub struct ChatModel<T = HttpTransport> {
    config: Config,
    transport: T,
}

impl ChatModel<HttpTransport> {
    /// A model reached over the real network.
    pub fn over_http(config: Config) -> Self {
        Self::new(config, HttpTransport::default())
    }
}

impl<T: Transport> ChatModel<T> {
    pub fn new(config: Config, transport: T) -> Self {
        Self { config, transport }
    }

    pub fn config(&self) -> &Config {
        &self.config
    }

    fn body(&self, ask: &Ask<'_>) -> Result<Value, ModelError> {
        let jpeg = ask
            .picture
            .jpeg(PICTURE_QUALITY)
            .map_err(|error| ModelError::Unreadable(error.to_string()))?;
        Ok(json!({
            "model": self.config.model,
            "messages": [
                { "role": "system", "content": instructions(ask.picture.size()) },
                { "role": "user", "content": [
                    { "type": "text", "text": question(ask.goal, ask.past) },
                    // "high" keeps the picture at its own size, so a pixel the model names is a pixel of it.
                    { "type": "image_url", "image_url": { "url": format!("data:image/jpeg;base64,{}", STANDARD.encode(jpeg)), "detail": "high" } },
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
            .post(&self.config.url, self.config.key(), &body)
            .map_err(ModelError::Unreachable)?;
        let parsed: Option<Value> = serde_json::from_str(&answer.body).ok();
        if !(200..300).contains(&answer.status) {
            return Err(ModelError::Refused {
                status: answer.status,
                message: parsed.as_ref().and_then(error_message).unwrap_or_else(|| quoted(&answer.body)),
            });
        }
        let parsed = parsed.ok_or_else(|| ModelError::Unreadable(quoted(&answer.body)))?;
        // Some servers answer 200 with an error inside.
        if let Some(message) = error_message(&parsed) {
            return Err(ModelError::Refused {
                status: answer.status,
                message,
            });
        }
        reply_text(&parsed).ok_or_else(|| ModelError::Unreadable(quoted(&answer.body)))
    }
}

/// The message in `{"error": {"message": "…"}}` or `{"error": "…"}`.
fn error_message(body: &Value) -> Option<String> {
    let error = body.get("error")?;
    error.get("message").unwrap_or(error).as_str().map(str::to_owned)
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

fn quoted(body: &str) -> String {
    let body = body.trim();
    if body.is_empty() {
        return "the answer was empty".to_owned();
    }
    match body.char_indices().nth(QUOTED) {
        Some((end, _)) => format!("{}…", &body[..end]),
        None => body.to_owned(),
    }
}
