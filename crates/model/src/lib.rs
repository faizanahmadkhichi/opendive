//! Asks a real model what to do next, and another to write down what was said.
//!
//! One kind of server is spoken to: a chat endpoint that takes a picture, with a speech endpoint
//! beside it, the shape OpenAI and OpenRouter share and most local servers copy. Which server,
//! which models and which key come from [`Config`]. The network is the [`Transport`] trait, so
//! tests never use it.
//!
//! The other way to a model is a ChatGPT subscription, through the person's own Codex: [`codex`].
//! And models can run on this computer, through the person's own Ollama: [`ollama`].
//!
//! The one other thing asked over the network is whether a newer version of the app is out:
//! [`update`].

mod address;
mod chat;
pub mod codex;
mod config;
pub mod fakes;
pub mod ollama;
mod settings;
pub mod shortcut;
mod speech;
mod spent;
mod transport;
pub mod update;

pub use chat::ChatModel;
pub use codex::CodexModel;
pub use config::{Config, Provider};
pub use ollama::OllamaModel;
pub use settings::Settings;
pub use speech::SpeechModel;
pub use spent::{OnSpent, Spent};
pub use transport::{Answer, HttpTransport, Transport};
