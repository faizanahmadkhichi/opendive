//! The network: one request out, one answer back. Tests use [`crate::fakes::FakeTransport`].

use std::time::Duration;

use ureq::Agent;

/// The longest one request may take. A model that reasons can take a while.
const TIMEOUT: Duration = Duration::from_secs(120);

/// What a server answered: its status, and the body as text whatever the status.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Answer {
    pub status: u16,
    pub body: String,
}

pub trait Transport {
    /// Sends `body` as JSON. `Err` is why no answer came, in words for a person.
    fn post(&self, url: &str, key: Option<&str>, body: &str) -> Result<Answer, String>;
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
    fn post(&self, url: &str, key: Option<&str>, body: &str) -> Result<Answer, String> {
        let mut request = self.agent.post(url).header("Content-Type", "application/json");
        if let Some(key) = key {
            request = request.header("Authorization", format!("Bearer {key}"));
        }
        let mut response = request.send(body).map_err(|error| error.to_string())?;
        let status = response.status().as_u16();
        let body = response.body_mut().read_to_string().map_err(|error| error.to_string())?;
        Ok(Answer { status, body })
    }
}
