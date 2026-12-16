//! What the answers cost, as the provider reports it with each one.

use std::fs;
use std::io;
use std::ops::AddAssign;
use std::path::Path;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::config::Provider;

/// Called with what each answer cost, as it arrives.
pub type OnSpent = Box<dyn Fn(Spent) + Send>;

/// What was spent on one answer, or on many added up.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
pub struct Spent {
    /// Money the provider says it charged, in US dollars.
    pub dollars: f64,
    /// Tokens of the answers that came without a price. OpenAI names none, and no price is
    /// guessed for them: it would be wrong as soon as prices change.
    pub tokens: u64,
}

impl AddAssign for Spent {
    fn add_assign(&mut self, other: Self) {
        self.dollars += other.dollars;
        self.tokens += other.tokens;
    }
}

impl Spent {
    /// What an answer of `provider` says it cost. Nothing when it does not say, or cost nothing.
    pub(crate) fn on(answer: &Value, provider: Provider) -> Option<Self> {
        let usage = answer.get("usage")?;
        let tokens = match provider {
            // Tokens of a server of the person's own are not charged for, unless it names a price.
            Provider::Other => 0,
            _ => usage.get("total_tokens").and_then(Value::as_u64).unwrap_or(0),
        };
        let spent = match money(usage.get("cost")) {
            None => Self { dollars: 0.0, tokens },
            // With a key of the person's own behind OpenRouter's, `cost` is only OpenRouter's
            // fee. What the model's maker charges that key is beside it.
            Some(fee) if usage.get("is_byok").and_then(Value::as_bool) == Some(true) => {
                match money(usage.pointer("/cost_details/upstream_inference_cost")) {
                    Some(rest) => Self {
                        dollars: fee + rest,
                        tokens: 0,
                    },
                    None => Self { dollars: fee, tokens },
                }
            }
            Some(dollars) => Self { dollars, tokens: 0 },
        };
        (spent != Self::default()).then_some(spent)
    }

    /// The total kept at `path`. Nothing spent when there is none, or it cannot be read.
    pub fn read(path: &Path) -> Self {
        fs::read(path)
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default()
    }

    /// Keeps the total at `path`, making the folders above it. It is written beside the old one
    /// and then put in its place, so a crash cannot leave half a file.
    pub fn save(&self, path: &Path) -> io::Result<()> {
        if let Some(folder) = path.parent() {
            fs::create_dir_all(folder)?;
        }
        let fresh = path.with_extension("new");
        fs::write(&fresh, serde_json::to_vec_pretty(self).map_err(io::Error::other)?)?;
        fs::rename(fresh, path)
    }
}

/// An amount that can be added up.
fn money(value: Option<&Value>) -> Option<f64> {
    value?.as_f64().filter(|amount| amount.is_finite() && *amount >= 0.0)
}
