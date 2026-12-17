//! The shortcut that shows the panel from any program. It can be changed in the settings.
//!
//! Another program may hold the same keys. Then the shortcut does nothing, the settings say so,
//! and the tray icon still shows the panel.

use std::sync::{Mutex, PoisonError};

use opendive_model::shortcut;
use serde::Serialize;
use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut};

use crate::commands;

const MAC: bool = cfg!(target_os = "macos");

/// The shortcut as the settings show it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Summon {
    /// Such as `Ctrl+Shift+Space`.
    keys: String,
    /// Another program holds it, so it does nothing.
    taken: bool,
    /// It is the one the app comes with.
    usual: bool,
}

#[derive(Clone, Copy)]
struct Chosen {
    shortcut: Shortcut,
    taken: bool,
}

impl Chosen {
    fn shown(self) -> Summon {
        Summon {
            keys: label(self.shortcut, MAC),
            taken: self.taken,
            usual: self.shortcut == usual(),
        }
    }
}

/// Beside Ctrl+Space, which is the microphone while the panel is in front. Ctrl+Space itself
/// switches keyboards on many computers, and Alt+Space opens the menu of a window on Windows.
fn usual() -> Shortcut {
    Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space)
}

/// Takes the saved shortcut, or the usual one, as the app starts.
pub fn start(app: &AppHandle) {
    let saved = commands::settings_file(app).ok().and_then(|file| shortcut::read(&file));
    let shortcut = saved.and_then(|keys| read(&keys, MAC).ok()).unwrap_or_else(usual);
    let taken = app.global_shortcut().register(shortcut).is_err();
    app.manage(Mutex::new(Chosen { shortcut, taken }));
}

pub fn now(app: &AppHandle) -> Summon {
    chosen(app).shown()
}

/// Changes the shortcut and saves it. The old one is let go only once the new one is held and
/// saved, so a refusal leaves everything as it was.
pub fn change(app: &AppHandle, keys: Option<&str>) -> Result<Summon, String> {
    let shortcut = keys.map_or_else(|| Ok(usual()), |keys| read(keys, MAC))?;
    let old = chosen(app);
    if shortcut == old.shortcut && !old.taken {
        return Ok(old.shown());
    }
    let held = app.global_shortcut();
    held.register(shortcut)
        .map_err(|_| format!("{} is used by another app.", label(shortcut, MAC)))?;
    let kept = (shortcut != usual()).then(|| shortcut.to_string());
    let saved = commands::settings_file(app)
        .and_then(|file| shortcut::save(&file, kept.as_deref()).map_err(|error| format!("The shortcut could not be saved: {error}")));
    if let Err(error) = saved {
        let _ = held.unregister(shortcut);
        return Err(error);
    }
    if !old.taken {
        let _ = held.unregister(old.shortcut);
    }
    let new = Chosen { shortcut, taken: false };
    *app.state::<Mutex<Chosen>>().lock().unwrap_or_else(PoisonError::into_inner) = new;
    Ok(new.shown())
}

fn chosen(app: &AppHandle) -> Chosen {
    *app.state::<Mutex<Chosen>>().lock().unwrap_or_else(PoisonError::into_inner)
}

/// Reads keys such as `ctrl+shift+Space`, or says why they cannot be the shortcut.
fn read(keys: &str, mac: bool) -> Result<Shortcut, &'static str> {
    let shortcut: Shortcut = keys.parse().map_err(|_| "That key cannot be used.")?;
    if shortcut.key == Code::Escape {
        return Err("Esc is used to stop a task.");
    }
    // Shift and a letter is only a capital letter.
    if !shortcut.mods.intersects(Modifiers::CONTROL | Modifiers::ALT | Modifiers::SUPER) {
        return Err(if mac {
            "Include Cmd, Ctrl or Option."
        } else {
            "Include Ctrl or Alt."
        });
    }
    if shortcut == Shortcut::new(Some(Modifiers::CONTROL), Code::Space) {
        return Err("Ctrl+Space is used for the microphone.");
    }
    if is_reserved(shortcut, mac) {
        return Err(if mac {
            "That shortcut is used by macOS."
        } else {
            "That shortcut is used by Windows."
        });
    }
    Ok(shortcut)
}

/// Whether the system, or copying and pasting in every program, depends on these keys.
fn is_reserved(shortcut: Shortcut, mac: bool) -> bool {
    const CTRL: Modifiers = Modifiers::CONTROL;
    const ALT: Modifiers = Modifiers::ALT;
    const SHIFT: Modifiers = Modifiers::SHIFT;
    const CMD: Modifiers = Modifiers::SUPER;
    let Shortcut { mods, key, .. } = shortcut;
    let editing = matches!(key, Code::KeyA | Code::KeyC | Code::KeyS | Code::KeyV | Code::KeyX | Code::KeyZ);
    if mac {
        let cmd = editing || matches!(key, Code::Space | Code::Tab | Code::KeyH | Code::KeyM | Code::KeyQ | Code::KeyW);
        return (mods == CMD && cmd)
            || (mods == CMD | SHIFT && matches!(key, Code::Tab | Code::KeyQ | Code::Digit3 | Code::Digit4 | Code::Digit5))
            || (mods == CMD | CTRL && key == Code::KeyQ)
            || (mods == CMD | ALT && key == Code::Space)
            || (mods == CTRL | ALT && key == Code::Space);
    }
    // Windows keeps every shortcut with its own key for itself.
    mods.contains(CMD)
        || (mods == CTRL && editing)
        || (mods.contains(ALT) && key == Code::Tab)
        || (mods == ALT && key == Code::F4)
        || (mods == CTRL | ALT && key == Code::Delete)
}

/// The shortcut in the words on the keys.
fn label(shortcut: Shortcut, mac: bool) -> String {
    let names = [
        (Modifiers::CONTROL, "Ctrl"),
        (Modifiers::ALT, if mac { "Option" } else { "Alt" }),
        (Modifiers::SHIFT, "Shift"),
        (Modifiers::SUPER, if mac { "Cmd" } else { "Win" }),
    ];
    let key = shortcut.key.to_string();
    let key = ["Key", "Digit", "Arrow"]
        .into_iter()
        .find_map(|kind| key.strip_prefix(kind))
        .unwrap_or(&key);
    let mut words: Vec<&str> = names
        .into_iter()
        .filter(|(held, _)| shortcut.mods.contains(*held))
        .map(|(_, name)| name)
        .collect();
    words.push(key);
    words.join("+")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn refused(keys: &str, mac: bool) -> &'static str {
        read(keys, mac).expect_err(keys)
    }

    #[test]
    fn the_usual_shortcut_is_allowed_everywhere_and_survives_being_saved() {
        for mac in [false, true] {
            assert_eq!(read(&usual().to_string(), mac), Ok(usual()));
            assert_eq!(read("ctrl+shift+Space", mac), Ok(usual()));
            assert_eq!(label(usual(), mac), "Ctrl+Shift+Space");
        }
    }

    #[test]
    fn keys_are_named_as_they_are_on_the_keyboard() {
        let named = |keys: &str, mac| label(read(keys, mac).unwrap(), mac);

        assert_eq!(named("shift+alt+KeyO", false), "Alt+Shift+O");
        assert_eq!(named("ctrl+Digit1", false), "Ctrl+1");
        assert_eq!(named("alt+ArrowUp", false), "Alt+Up");
        assert_eq!(named("ctrl+alt+F9", false), "Ctrl+Alt+F9");
        assert_eq!(named("super+alt+KeyO", true), "Option+Cmd+O");
    }

    #[test]
    fn a_shortcut_needs_a_modifier_other_than_shift() {
        for keys in ["KeyO", "Space", "shift+KeyO", "F9"] {
            assert_eq!(refused(keys, false), "Include Ctrl or Alt.");
        }
    }

    #[test]
    fn esc_and_the_microphone_key_stay_what_they_are() {
        for mac in [false, true] {
            for keys in ["Escape", "ctrl+Escape", "ctrl+alt+Escape"] {
                assert_eq!(refused(keys, mac), "Esc is used to stop a task.");
            }
            assert_eq!(refused("ctrl+Space", mac), "Ctrl+Space is used for the microphone.");
        }
    }

    #[test]
    fn what_the_system_needs_is_refused() {
        for keys in [
            "super+KeyO",
            "alt+F4",
            "alt+Tab",
            "alt+shift+Tab",
            "ctrl+alt+Delete",
            "ctrl+KeyC",
            "ctrl+KeyV",
        ] {
            assert_eq!(refused(keys, false), "That shortcut is used by Windows.", "{keys}");
        }
        for keys in [
            "super+Space",
            "super+Tab",
            "super+KeyQ",
            "super+KeyC",
            "super+shift+Digit4",
            "ctrl+alt+Space",
        ] {
            assert_eq!(refused(keys, true), "That shortcut is used by macOS.", "{keys}");
        }
        assert!(read("ctrl+alt+Space", false).is_ok());
        assert!(read("super+shift+KeyO", true).is_ok());
    }

    #[test]
    fn what_is_not_a_shortcut_is_refused() {
        for keys in ["", "ctrl+", "ctrl+shift", "ctrl+Nothing", "ctrl+KeyA+KeyB"] {
            assert_eq!(refused(keys, false), "That key cannot be used.", "{keys}");
        }
    }
}
