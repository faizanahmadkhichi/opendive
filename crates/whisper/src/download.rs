//! Gets the model's file, once. It comes from one fixed version of the page that offers it, and is
//! only kept when it is exactly the file that is expected.

use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use sha2::{Digest, Sha256};
use ureq::Agent;

use crate::WhisperError;

const URL: &str = "https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base-q5_1.bin";

/// The length of the file in bytes, and its fingerprint.
pub const LENGTH: usize = 59_707_625;
const SHA256: &str = "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898";

/// The name the file is kept under. Another model would get another name.
pub const NAME: &str = "whisper-base.bin";

/// The file is asked for in parts this long, so a connection that hangs is noticed, one that drops
/// costs little, and stopping takes a moment.
const PART: usize = 2 << 20;

/// The longest one part may take: a connection slower than 17 kB a second is as good as none.
const TIMEOUT: Duration = Duration::from_secs(120);

/// How often a part is asked for before giving up.
const TRIES: usize = 3;

/// Where the file comes from. Tests use one of their own.
pub trait Source {
    /// The `length` bytes that start at `from`, or why they did not come.
    fn part(&self, from: usize, length: usize) -> Result<Vec<u8>, String>;
}

/// The real network.
pub struct Web(Agent);

impl Default for Web {
    fn default() -> Self {
        Self(Agent::config_builder().timeout_global(Some(TIMEOUT)).build().into())
    }
}

impl Source for Web {
    fn part(&self, from: usize, length: usize) -> Result<Vec<u8>, String> {
        let range = format!("bytes={from}-{}", from + length - 1);
        let mut answer = self.0.get(URL).header("Range", range).call().map_err(|error| error.to_string())?;
        let mut part = Vec::with_capacity(length);
        // No more is read than was asked for, whatever is sent.
        let mut body = answer.body_mut().as_reader().take(length as u64);
        body.read_to_end(&mut part).map_err(|error| error.to_string())?;
        Ok(part)
    }
}

/// Gets the file and keeps it at `path`, telling `on_part` how many bytes have come. False when
/// `stopped` was set before it was done: then nothing is kept.
pub fn download(source: &impl Source, path: &Path, stopped: &AtomicBool, on_part: impl Fn(usize)) -> Result<bool, WhisperError> {
    fetch(source, (LENGTH, SHA256), path, stopped, on_part)
}

fn fetch(
    source: &impl Source,
    (length, sha256): (usize, &str),
    path: &Path,
    stopped: &AtomicBool,
    on_part: impl Fn(usize),
) -> Result<bool, WhisperError> {
    let mut file = Vec::with_capacity(length);
    while file.len() < length {
        if stopped.load(Ordering::Relaxed) {
            return Ok(false);
        }
        file.extend(part(source, file.len(), PART.min(length - file.len()))?);
        on_part(file.len());
    }
    if fingerprint(&file) != sha256 {
        return Err(WhisperError::Download("what came is not the file that was asked for.".to_owned()));
    }
    if stopped.load(Ordering::Relaxed) {
        return Ok(false);
    }
    keep(&file, path).map_err(|error| WhisperError::Download(format!("it could not be saved. {error}")))?;
    Ok(true)
}

fn part(source: &impl Source, from: usize, length: usize) -> Result<Vec<u8>, WhisperError> {
    let mut why = String::new();
    for _ in 0..TRIES {
        match source.part(from, length) {
            Ok(part) if part.len() == length => return Ok(part),
            Ok(_) => why = "a part of it was cut short.".to_owned(),
            Err(error) => why = error,
        }
    }
    Err(WhisperError::Download(why))
}

fn fingerprint(file: &[u8]) -> String {
    Sha256::digest(file).iter().map(|byte| format!("{byte:02x}")).collect()
}

/// The file has its name only once it is whole, so one that has it can be used.
fn keep(file: &[u8], path: &Path) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let unfinished = path.with_extension("part");
    let written = File::create(&unfinished).and_then(|mut kept| {
        kept.write_all(file)?;
        kept.sync_all()
    });
    written.and_then(|()| fs::rename(&unfinished, path)).inspect_err(|_| {
        // What is left of it is no use, and may be what filled the disk.
        let _ = fs::remove_file(&unfinished);
    })
}

#[cfg(test)]
mod tests {
    use std::cell::{Cell, RefCell};
    use std::path::PathBuf;

    use super::*;

    /// A file of three parts, the last a short one, whose first requests fail.
    struct Fake {
        file: Vec<u8>,
        failures: Cell<usize>,
        asked: RefCell<Vec<(usize, usize)>>,
    }

    impl Fake {
        fn failing(failures: usize) -> Self {
            Self {
                file: (0..PART * 2 + 5).map(|at| (at % 251) as u8).collect(),
                failures: Cell::new(failures),
                asked: RefCell::default(),
            }
        }

        /// Gets the file into `folder`, as the file it is.
        fn fetch(&self, folder: &Folder, stopped: &AtomicBool, on_part: impl Fn(usize)) -> Result<bool, WhisperError> {
            let expected = (self.file.len(), fingerprint(&self.file));
            fetch(self, (expected.0, &expected.1), &folder.path(), stopped, on_part)
        }
    }

    impl Source for Fake {
        fn part(&self, from: usize, length: usize) -> Result<Vec<u8>, String> {
            self.asked.borrow_mut().push((from, length));
            if self.failures.get() > 0 {
                self.failures.set(self.failures.get() - 1);
                return Err("no connection".to_owned());
            }
            Ok(self.file[from..from + length].to_vec())
        }
    }

    /// A folder for one test, made by the download and gone when the test ends.
    struct Folder(PathBuf);

    impl Folder {
        fn new(name: &str) -> Self {
            let folder = std::env::temp_dir().join(format!("opendive-whisper-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&folder);
            Self(folder)
        }

        fn path(&self) -> PathBuf {
            self.0.join(NAME)
        }

        fn files(&self) -> usize {
            fs::read_dir(&self.0).map_or(0, Iterator::count)
        }
    }

    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn the_file_is_put_together_from_its_parts() {
        let (folder, source, parts) = (Folder::new("whole"), Fake::failing(0), RefCell::new(Vec::new()));

        let done = source.fetch(&folder, &AtomicBool::new(false), |came| parts.borrow_mut().push(came));

        assert_eq!(done, Ok(true));
        assert!(fs::read(folder.path()).expect("the file") == source.file);
        assert_eq!(folder.files(), 1);
        assert_eq!(*source.asked.borrow(), [(0, PART), (PART, PART), (PART * 2, 5)]);
        assert_eq!(*parts.borrow(), [PART, PART * 2, PART * 2 + 5]);
    }

    #[test]
    fn a_part_that_fails_is_asked_for_again() {
        let (folder, source) = (Folder::new("again"), Fake::failing(TRIES - 1));

        assert_eq!(source.fetch(&folder, &AtomicBool::new(false), |_| {}), Ok(true));
    }

    #[test]
    fn with_no_connection_it_says_so_and_keeps_nothing() {
        let (folder, source) = (Folder::new("none"), Fake::failing(TRIES));

        let error = source.fetch(&folder, &AtomicBool::new(false), |_| {}).unwrap_err();

        assert_eq!(error.to_string(), "The voice download did not finish: no connection");
        assert_eq!(folder.files(), 0);
    }

    #[test]
    fn another_file_than_the_expected_one_is_not_kept() {
        let (folder, source) = (Folder::new("other"), Fake::failing(0));

        let done = fetch(
            &source,
            (source.file.len(), SHA256),
            &folder.path(),
            &AtomicBool::new(false),
            |_| {},
        );

        assert!(done.is_err());
        assert_eq!(folder.files(), 0);
    }

    #[test]
    fn it_can_be_stopped_between_parts_and_keeps_nothing() {
        let (folder, source, stopped) = (Folder::new("stopped"), Fake::failing(0), AtomicBool::new(false));

        let done = source.fetch(&folder, &stopped, |_| stopped.store(true, Ordering::Relaxed));

        assert_eq!(done, Ok(false));
        assert_eq!(source.asked.borrow().len(), 1);
        assert_eq!(folder.files(), 0);
    }
}
