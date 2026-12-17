//! The real Codex: where it is on this computer, and the running program.

use std::env;
use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{Receiver, RecvTimeoutError, channel};
use std::thread;
use std::time::Duration;

use serde_json::Value;

use super::{LOCKED, Wire};

/// What Codex is called. On Windows npm puts a `.cmd` file in place of a program.
const NAMES: &[&str] = if cfg!(windows) { &["codex.exe", "codex.cmd"] } else { &["codex"] };

/// What is said once Codex has ended by itself.
const ENDED: &str = "it closed unexpectedly. Run codex in a terminal to see why, or update it.";

/// How often, and how many times, a Codex that was let go is looked at before it is made to end.
const LEAVING: (Duration, u32) = (Duration::from_millis(100), 30);

/// The Codex on this computer, if there is one.
pub fn find() -> Option<PathBuf> {
    find_in(folders())
}

/// The first Codex in these folders. A folder named from wherever the app was started is passed
/// over: anyone could have put a program there.
pub fn find_in(folders: impl IntoIterator<Item = PathBuf>) -> Option<PathBuf> {
    folders
        .into_iter()
        .filter(|folder| folder.is_absolute())
        .flat_map(|folder| NAMES.iter().map(move |name| folder.join(name)))
        .find(|file| file.is_file())
}

/// Where programs are looked for, and then where Codex is usually put: an app opened from the
/// Dock or Finder is not told of the folders a terminal knows.
fn folders() -> Vec<PathBuf> {
    let mut folders: Vec<PathBuf> = env::var_os("PATH").iter().flat_map(env::split_paths).collect();
    if cfg!(windows) {
        folders.extend(env::var_os("APPDATA").map(|data| Path::new(&data).join("npm")));
        folders.extend(env::var_os("LOCALAPPDATA").map(|data| Path::new(&data).join("Programs/OpenAI/Codex/bin")));
        return folders;
    }
    folders.extend(["/opt/homebrew/bin", "/usr/local/bin"].map(PathBuf::from));
    if let Some(home) = env::home_dir() {
        folders.extend([".local/bin", ".npm-global/bin", ".bun/bin", ".volta/bin"].map(|folder| home.join(folder)));
        // One folder for each version of Node.js.
        let versions = fs::read_dir(home.join(".nvm/versions/node")).into_iter().flatten().flatten();
        folders.extend(versions.map(|version| version.path().join("bin")));
    }
    folders.push("/Applications/Codex.app/Contents/Resources".into());
    folders
}

/// A running `codex app-server`. It ends when this is dropped.
pub struct Process {
    /// Both are there until this is dropped.
    child: Option<Child>,
    input: Option<ChildStdin>,
    output: Receiver<Value>,
}

impl Process {
    /// Starts the Codex at `file`. `Err` is why it could not, in words for a person.
    pub fn start(file: &Path) -> Result<Self, String> {
        let mut command = Command::new(file);
        command.arg("app-server");
        for setting in LOCKED {
            command.args(["-c", setting]);
        }
        // A key in the environment, which a `.env` file fills, must never be what Codex is paid with.
        for (name, _) in env::vars_os() {
            if name.to_string_lossy().to_ascii_uppercase().ends_with("_API_KEY") {
                command.env_remove(name);
            }
        }
        command.env_remove("OPENAI_BASE_URL");
        // Codex from npm is a script that needs Node.js, which is beside it or in one of the others.
        let beside = file.parent().map(Path::to_owned);
        if let Ok(path) = env::join_paths(beside.into_iter().chain(folders())) {
            command.env("PATH", path);
        }
        // Codex reads settings from the folder it is started in. This one is the person's own.
        if let Some(home) = env::home_dir() {
            command.current_dir(home);
        }
        #[cfg(windows)]
        {
            // No console window, which would come up over the screen being looked at.
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            std::os::windows::process::CommandExt::creation_flags(&mut command, CREATE_NO_WINDOW);
        }
        let mut child = command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|error| format!("it could not be started: {error}"))?;

        let (tell, output) = channel();
        if let Some(stdout) = child.stdout.take() {
            // Reading waits for as long as Codex is quiet, so it has a thread of its own. It ends with Codex.
            thread::spawn(move || {
                for line in BufReader::new(stdout).lines().map_while(Result::ok) {
                    // A line that is no message is something Codex printed.
                    let Ok(message) = serde_json::from_str(&line) else { continue };
                    if tell.send(message).is_err() {
                        break;
                    }
                }
            });
        }
        Ok(Self {
            input: child.stdin.take(),
            child: Some(child),
            output,
        })
    }
}

impl Wire for Process {
    fn send(&mut self, message: &Value) -> Result<(), String> {
        let input = self.input.as_mut().ok_or(ENDED)?;
        // Codex reads a message once its line has ended.
        let line = format!("{message}\n");
        input.write_all(line.as_bytes()).map_err(|_| ENDED.to_owned())
    }

    fn receive(&mut self, wait: Duration) -> Result<Option<Value>, String> {
        match self.output.recv_timeout(wait) {
            Ok(message) => Ok(Some(message)),
            Err(RecvTimeoutError::Timeout) => Ok(None),
            Err(RecvTimeoutError::Disconnected) => Err(ENDED.to_owned()),
        }
    }
}

impl Drop for Process {
    /// Codex ends by itself once nothing more can be said to it. It is let go that way first,
    /// because what was started may be a script with Codex under it, which would be left behind.
    fn drop(&mut self) {
        self.input = None;
        let Some(mut child) = self.child.take() else { return };
        // Nobody waits for it here: the run it answered is over.
        thread::spawn(move || {
            let (pause, times) = LEAVING;
            for _ in 0..times {
                if !matches!(child.try_wait(), Ok(None)) {
                    return;
                }
                thread::sleep(pause);
            }
            let _ = child.kill();
            let _ = child.wait();
        });
    }
}
