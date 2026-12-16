//! The setup a person chose in the app, kept in a file on their computer.

use std::fmt;
use std::fs;
use std::io::{self, Write};
use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::config::{MODEL, PROVIDER, Provider};
use crate::shortcut::{self, SHORTCUT};

/// The fewest characters a key must have for its end to be shown: the end of a shorter one
/// would give too much of it away.
const SHOWN_FROM: usize = 12;

/// How much of a key's end is shown.
const SHOWN: usize = 4;

#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Settings {
    pub provider: Provider,
    /// Empty for a ChatGPT subscription, which has none.
    key: String,
    /// The model to use. Nothing means the provider's usual one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,
}

impl Settings {
    /// The space around the key and the model is left out. An empty model means the usual one.
    pub fn new(provider: Provider, key: &str, model: &str) -> Self {
        let model = model.trim();
        Self {
            provider,
            key: key.trim().to_owned(),
            model: (!model.is_empty()).then(|| model.to_owned()),
        }
    }

    /// What is saved next, when the person chose `provider`, wrote `key` and named `model`.
    ///
    /// The key is not shown again once it is saved, so an empty `key` keeps the saved one:
    /// the model can be changed without pasting the key again. A key saved for another
    /// provider is no use, and then there is nothing to save. A ChatGPT
    /// subscription needs no key, and one written for it is not kept.
    pub fn changed(saved: Option<&Self>, provider: Provider, key: &str, model: &str) -> Option<Self> {
        let key = match key.trim() {
            _ if provider == Provider::ChatGpt => "",
            "" => saved.filter(|saved| saved.provider == provider)?.key(),
            key => key,
        };
        Some(Self::new(provider, key, model))
    }

    pub fn key(&self) -> &str {
        &self.key
    }

    /// The last characters of the key, to tell one key from another without showing it.
    /// Nothing for a key too short to show any of.
    pub fn key_end(&self) -> &str {
        if self.key.chars().count() < SHOWN_FROM {
            return "";
        }
        let start = self.key.char_indices().rev().nth(SHOWN - 1).map_or(0, |(at, _)| at);
        &self.key[start..]
    }

    /// What a variable of the environment would hold, had this setup been written there.
    pub(crate) fn var(&self, name: &str) -> Option<String> {
        match name {
            PROVIDER => Some(self.provider.name().to_owned()),
            MODEL => self.model.clone(),
            name if name == self.provider.key_name() => Some(self.key.clone()),
            _ => None,
        }
    }

    /// The settings saved at `path`. Nothing when none were saved, and nothing when the file
    /// cannot be read as settings: saving again from the app writes a good one over it.
    pub fn read(path: &Path) -> Option<Self> {
        serde_json::from_slice(&fs::read(path).ok()?).ok()
    }

    /// Writes the settings to `path`. A shortcut saved there stays.
    pub fn save(&self, path: &Path) -> io::Result<()> {
        let mut file = serde_json::to_value(self).map_err(io::Error::other)?;
        if let Some(shortcut) = shortcut::read(path) {
            file[SHORTCUT] = shortcut.into();
        }
        write(path, &file)
    }

    /// Deletes the settings saved at `path`. Having none is fine, and a shortcut saved there stays.
    pub fn forget(path: &Path) -> io::Result<()> {
        if let Some(shortcut) = shortcut::read(path) {
            return write(path, &serde_json::json!({ SHORTCUT: shortcut }));
        }
        match fs::remove_file(path) {
            Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error),
            _ => Ok(()),
        }
    }
}

/// Writes the settings file, making the folders above it.
pub(crate) fn write(path: &Path, file: &impl Serialize) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let mut options = fs::OpenOptions::new();
    options.write(true).create(true).truncate(true);
    // The file holds a key: nobody but its owner may read it. On Windows the folder it is
    // in already belongs to one person.
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    let json = serde_json::to_vec_pretty(file).map_err(io::Error::other)?;
    options.open(path)?.write_all(&json)
}

/// The key is never printed, in a log or an error.
impl fmt::Debug for Settings {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("Settings")
            .field("provider", &self.provider)
            .field("key", &"<hidden>")
            .field("model", &self.model)
            .finish()
    }
}
