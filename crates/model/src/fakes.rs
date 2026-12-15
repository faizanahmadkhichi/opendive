//! A stand-in for the network. Tests use it: no test calls a real model or spends real money.

use std::collections::VecDeque;
use std::sync::{Arc, Mutex};

use serde_json::Value;

use crate::transport::{Answer, Transport};

/// One request a [`FakeTransport`] was asked to send.
#[derive(Debug, Clone, PartialEq)]
pub struct Posted {
    pub url: String,
    pub key: Option<String>,
    /// The body, read back from the JSON that was sent.
    pub body: Value,
}

/// A network that answers with what it was given, in order, and keeps every request.
/// A clone shares that record, so a test keeps one clone and gives the other away.
#[derive(Debug, Clone, Default)]
pub struct FakeTransport {
    answers: Arc<Mutex<VecDeque<Result<Answer, String>>>>,
    posted: Arc<Mutex<Vec<Posted>>>,
}

impl FakeTransport {
    /// Answers the next request with this status and body.
    pub fn answering(status: u16, body: &str) -> Self {
        let transport = Self::default();
        transport.then(Ok(Answer {
            status,
            body: body.to_owned(),
        }));
        transport
    }

    /// Fails the next request, as when there is no connection.
    pub fn failing(reason: &str) -> Self {
        let transport = Self::default();
        transport.then(Err(reason.to_owned()));
        transport
    }

    pub fn then(&self, answer: Result<Answer, String>) {
        self.answers.lock().expect("the answers").push_back(answer);
    }

    /// Every request, in order.
    pub fn posted(&self) -> Vec<Posted> {
        self.posted.lock().expect("the record of requests").clone()
    }
}

impl Transport for FakeTransport {
    fn post(&self, url: &str, key: Option<&str>, body: &str) -> Result<Answer, String> {
        self.posted.lock().expect("the record of requests").push(Posted {
            url: url.to_owned(),
            key: key.map(str::to_owned),
            body: serde_json::from_str(body).map_err(|error| format!("the request was not JSON: {error}"))?,
        });
        self.answers
            .lock()
            .expect("the answers")
            .pop_front()
            .unwrap_or_else(|| Err("the fake has no more answers".to_owned()))
    }
}
