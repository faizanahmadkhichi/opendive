//! Asks a real model what to do next.
//!
//! One kind of server is spoken to: a chat endpoint that takes a picture, the shape OpenAI and
//! OpenRouter share and most local servers copy. Which server, which model and which key come
//! from [`Config`]. The network is the [`Transport`] trait, so tests never use it.

mod chat;
mod config;
pub mod fakes;
mod transport;

pub use chat::ChatModel;
pub use config::{Config, Provider};
pub use transport::{Answer, HttpTransport, Transport};
