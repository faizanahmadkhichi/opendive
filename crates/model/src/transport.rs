//! The network: one request out, one answer back. Tests use [`crate::fakes::FakeTransport`].

use std::time::Duration;

use opendive_core::ModelError;
use serde_json::Value;
use ureq::Agent;

/// The longest one request may take. A model that reasons can take a while.
const TIMEOUT: Duration = Duration::from_secs(120);

/// The most of a server's answer quoted in an error.
const QUOTED: usize = 300;

/// What a JSON body is sent as.
pub const JSON: &str = "application/json";

/// What a server answered: its status, and the body as text whatever the status.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Answer {
    pub status: u16,
    pub body: String,
}

impl Answer {
    /// The answer as JSON, when the server took the request.
    pub(crate) fn json(&self) -> Result<Value, ModelError> {
        let parsed: Option<Value> = serde_json::from_str(&self.body).ok();
        if !(200..300).contains(&self.status) {
            return Err(ModelError::Refused {
                status: self.status,
                message: parsed.as_ref().and_then(error_message).unwrap_or_else(|| self.quoted()),
            });
        }
        let parsed = parsed.ok_or_else(|| self.unreadable())?;
        // Some servers answer 200 with an error inside.
        if let Some(message) = error_message(&parsed) {
            return Err(ModelError::Refused {
                status: self.status,
                message,
            });
        }
        Ok(parsed)
    }

    /// The error for an answer that does not hold what was asked for.
    pub(crate) fn unreadable(&self) -> ModelError {
        ModelError::Unreadable(self.quoted())
    }

    /// The start of the body, to show in an error.
    fn quoted(&self) -> String {
        let body = self.body.trim();
        if body.is_empty() {
            return "the answer was empty".to_owned();
        }
        match body.char_indices().nth(QUOTED) {
            Some((end, _)) => format!("{}…", &body[..end]),
            None => body.to_owned(),
        }
    }
}

/// The message in `{"error": {"message": "…"}}` or `{"error": "…"}`.
fn error_message(body: &Value) -> Option<String> {
    let error = body.get("error")?;
    error.get("message").unwrap_or(error).as_str().map(str::to_owned)
}

pub trait Transport {
    /// Sends `body`, which is written the way `content_type` names. `Err` is why no answer came,
    /// in words for a person.
    fn post(&self, url: &str, key: Option<&str>, content_type: &str, body: &[u8]) -> Result<Answer, String>;
}

/// The real network.
#[derive(Debug, Clone)]
pub struct HttpTransport {
    agent: Agent,
}

impl Default for HttpTransport {
    fn default() -> Self {
        let agent = Agent::config_builder()
            // An error from the server has a message in its body, so it is read like any answer.
            .http_status_as_error(false)
            .timeout_global(Some(TIMEOUT))
            .build()
            .into();
        Self { agent }
    }
}

impl Transport for HttpTransport {
    fn post(&self, url: &str, key: Option<&str>, content_type: &str, body: &[u8]) -> Result<Answer, String> {
        let mut request = self.agent.post(url).header("Content-Type", content_type);
        if let Some(key) = key {
            request = request.header("Authorization", format!("Bearer {key}"));
        }
        let mut response = request.send(body).map_err(|error| error.to_string())?;
        let status = response.status().as_u16();
        let body = response.body_mut().read_to_string().map_err(|error| error.to_string())?;
        Ok(Answer { status, body })
    }
}
