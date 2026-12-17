//! What the panel can ask for. Each command is a few lines around a [`Session`] or an [`Agent`]:
//! the work, and its tests, are in `opendive-core`. `app/src/lib/tauri.ts` is the other end.

use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError, mpsc};
use std::thread;
use std::time::{Duration, Instant};

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use opendive_core::log as words;
use opendive_core::{
    Agent, Command, Consent, Display, Ending, Error, Event, Executor, FRAME_WIDTH, Mode, Model, ModelError, Phrases, Said, Session, Size,
    Sound, Step, Stop, Written,
};
use opendive_model::{ChatModel, CodexModel, Config, OllamaModel, Provider, Settings, SpeechModel, Spent, codex, ollama, update};
use opendive_platform::{Listening, SystemControls, SystemInput, SystemLauncher, SystemScreen, system};
use opendive_whisper::{Whisper, download};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State, UserAttentionType};
use tauri_plugin_opener::OpenerExt;

use crate::{PANEL, log, overlay, panel, stop_key, summon, tray};

/// How finely the panel's copy of the picture is kept, from 1 to 100.
const PREVIEW_QUALITY: u8 = 72;

/// The event the overlay listens for: one [`Step`].
const STEP: &str = "step";

/// The event the panel listens for: one [`Progress`].
const PROGRESS: &str = "progress";

/// How often what the open microphone heard is looked through for something said.
const HEARD_EVERY: Duration = Duration::from_millis(100);

/// The file the setup chosen in the app is kept in, in the app's own folder.
const SETTINGS: &str = "settings.json";

/// The file the total spent is kept in, in the same folder.
const SPENT: &str = "spent.json";

/// What the model is called in the panel when it is the usual one of a ChatGPT subscription,
/// which only Codex can name.
const CHATGPT: &str = "ChatGPT";

/// What writes down something that was said, or says why it could not.
type Writer = Box<dyn FnMut(&Sound) -> Result<String, String> + Send>;

type Desktop = Session<SystemScreen, SystemInput>;

/// The one session of the app: this computer's screen, mouse and keyboard.
pub struct Desk {
    session: Mutex<Desktop>,
    /// Stops the goal being worked on. It is apart from the session, which a run keeps locked.
    stop: Stop,
    /// What is said to the goal being worked on. Apart from the session for the same reason.
    said: Said,
    /// The yes to a risky step of it.
    consent: Consent,
    /// Whether a goal is being worked on.
    working: AtomicBool,
    /// Whether the microphone is open, from `listen` until `stop_listening`. Setting it to
    /// false closes the microphone. The rest of the time there is none.
    listening: Mutex<Option<Arc<AtomicBool>>>,
    /// Setting it to true ends the download of the voice file. Nothing when there was none.
    fetching: Mutex<Option<Arc<AtomicBool>>>,
    /// Held while the total spent is added to: a goal and the microphone may both have cost
    /// something in the same moment.
    counting: Mutex<()>,
}

impl Default for Desk {
    /// The app starts in drive. Dry-run is there to be picked.
    fn default() -> Self {
        let executor = Executor::new(SystemInput)
            .with_controls(SystemControls::default())
            .with_launcher(SystemLauncher);
        let mut session = Session::new(SystemScreen, executor);
        session.set_mode(Mode::Drive);
        Self {
            session: Mutex::new(session),
            stop: Stop::default(),
            said: Said::default(),
            consent: Consent::default(),
            working: AtomicBool::default(),
            listening: Mutex::default(),
            fetching: Mutex::default(),
            counting: Mutex::default(),
        }
    }
}

impl Desk {
    fn session(&self) -> MutexGuard<'_, Desktop> {
        // A command that panicked left nothing half-done in the session, so it is still good.
        self.session.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn listening(&self) -> MutexGuard<'_, Option<Arc<AtomicBool>>> {
        self.listening.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn fetching(&self) -> MutexGuard<'_, Option<Arc<AtomicBool>>> {
        self.fetching.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// A picture of the screen for the panel.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Shot {
    frame: Size,
    display: Display,
    /// The picture as an image URL.
    preview: String,
    took_ms: u64,
}

/// What the panel is told while something it sent is worked on.
#[derive(Clone, Copy, Serialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
enum Progress<'a> {
    /// The screen is being looked at and the model asked. `esc` says whether the Esc key will
    /// stop the run: another program may hold that key.
    Asking {
        turn: usize,
        esc: bool,
    },
    Step {
        step: &'a Step,
    },
    /// A line the model wrote that could not be carried out.
    Problem {
        line: &'a str,
        message: &'a str,
    },
    /// The person has taken the mouse. Nothing is done until they have let go of it.
    Waiting,
    /// The next step is risky. It is left until the person says yes to this question, with `approve`
    /// and its number. Anything else they say is a no.
    Approval {
        id: u64,
        question: &'a str,
    },
    /// An answer was paid for: what it cost, and everything spent so far.
    Spent {
        spent: Spent,
        total: Spent,
    },
    /// Someone asked the run to stop. It ends before its next command.
    Stopping,
    /// The open microphone heard something said, which is being written down.
    Writing,
    /// What was said, written down. Empty when the model heard no words in it.
    Heard {
        words: &'a str,
    },
    /// What was said could not be written down.
    Unheard {
        message: &'a str,
    },
    /// How much of the voice file has come, from 0 to 100.
    Fetching {
        percent: usize,
    },
}

#[tauri::command]
pub fn mode(desk: State<'_, Desk>) -> Mode {
    desk.session().mode()
}

#[tauri::command]
pub fn set_mode(desk: State<'_, Desk>, mode: Mode) {
    desk.session().set_mode(mode);
}

/// The setup chosen in the app, as the panel may see it: the key stays here, and only its end
/// is shown.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Saved {
    provider: Provider,
    /// Empty for the provider's usual model.
    model: String,
    key_end: String,
    /// Empty for all but a server of the person's own.
    address: String,
}

/// The model that goals are sent to, or why none is set up.
#[tauri::command]
pub fn model(app: AppHandle) -> Result<String, String> {
    match saved(&app) {
        Some(settings) if settings.provider == Provider::ChatGpt => Ok(settings.model.unwrap_or_else(|| CHATGPT.to_owned())),
        Some(settings) if settings.provider == Provider::Ollama => Ok(settings.model.unwrap_or_default()),
        saved => config(saved.as_ref()).map(|config| config.model),
    }
}

/// Whether goals can be sent through the Codex on this computer. It is started to be asked, which
/// takes a moment, so `async` keeps that off the thread that draws the windows.
#[tauri::command(async)]
pub fn codex_state() -> codex::State {
    codex::state()
}

/// Whether goals can be sent to the Ollama on this computer, and with which models.
#[tauri::command(async)]
pub fn ollama_state() -> ollama::State {
    ollama::state()
}

/// The setup saved in the app, or nothing when none was.
#[tauri::command]
pub fn settings(app: AppHandle) -> Option<Saved> {
    let settings = saved(&app)?;
    Some(Saved {
        provider: settings.provider,
        model: settings.model.clone().unwrap_or_default(),
        key_end: settings.key_end().to_owned(),
        address: settings.address.clone().unwrap_or_default(),
    })
}

/// Saves the setup chosen in the app. An empty key keeps the one already saved. The address is
/// only for a server of the person's own.
#[tauri::command]
pub fn save_settings(app: AppHandle, provider: Provider, key: String, model: String, address: String) -> Result<(), String> {
    let file = settings_file(&app)?;
    Settings::changed(Settings::read(&file).as_ref(), provider, &key, &model, &address)?
        .save(&file)
        .map_err(|error| format!("The settings could not be saved: {error}"))
}

/// Deletes the setup saved in the app, key and all. The `.env` file is used again, if there is one.
#[tauri::command]
pub fn forget_settings(app: AppHandle) -> Result<(), String> {
    Settings::forget(&settings_file(&app)?).map_err(|error| format!("The settings could not be deleted: {error}"))
}

/// The shortcut that shows the panel.
#[tauri::command]
pub fn shortcut(app: AppHandle) -> summon::Summon {
    summon::now(&app)
}

/// Changes the shortcut that shows the panel, at once. No keys means the usual one. When it is
/// refused, the one there was still works.
#[tauri::command]
pub fn set_shortcut(app: AppHandle, keys: Option<String>) -> Result<summon::Summon, String> {
    summon::change(&app, keys.as_deref())
}

/// Everything spent through the app on this computer.
#[tauri::command]
pub fn spent(app: AppHandle) -> Result<Spent, String> {
    Ok(Spent::read(&file_named(&app, SPENT)?))
}

/// The version that came after this one, when the website says one did. It is only said: nothing
/// is downloaded.
#[tauri::command(async)]
pub fn update() -> Option<String> {
    update::newer_than(env!("CARGO_PKG_VERSION"))
}

/// Opens the account page in the browser: the newest installer is downloaded from there.
#[tauri::command]
pub fn get_update(app: AppHandle) -> Result<(), String> {
    app.opener()
        .open_url(update::ACCOUNT, None::<&str>)
        .map_err(|error| format!("The browser could not be opened: {error}"))
}

/// Adds what an answer cost to the total, and tells the panel both.
fn count(app: &AppHandle, spent: Spent) {
    let desk = app.state::<Desk>();
    let _counting = desk.counting.lock().unwrap_or_else(PoisonError::into_inner);
    let file = file_named(app, SPENT).ok();
    let mut total = file.as_deref().map(Spent::read).unwrap_or_default();
    total += spent;
    if let Some(file) = file {
        // A total that cannot be kept must not end the goal it was spent on.
        let _ = total.save(&file);
    }
    tell(app, Progress::Spent { spent, total });
}

pub fn settings_file(app: &AppHandle) -> Result<PathBuf, String> {
    file_named(app, SETTINGS)
}

/// A file in the app's own folder.
fn file_named(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|folder| folder.join(name))
        .map_err(|error| format!("The folder for settings was not found: {error}"))
}

/// What was saved in the app.
fn saved(app: &AppHandle) -> Option<Settings> {
    Settings::read(&settings_file(app).ok()?)
}

/// The setup for a server that takes the chat API: what was saved in the app or, with nothing saved,
/// the environment, which a `.env` file fills.
fn config(saved: Option<&Settings>) -> Result<Config, String> {
    let config = match saved {
        Some(settings) => Config::from_settings(settings),
        None => Config::from_process(),
    }
    .map_err(|error| error.to_string())?;
    log::hide(config.key().unwrap_or_default());
    Ok(config)
}

// `async` keeps capturing and encoding off the thread that draws the windows.
#[tauri::command(async)]
pub fn look(desk: State<'_, Desk>) -> Result<Shot, String> {
    let started = Instant::now();
    let frame = desk
        .session()
        .look(FRAME_WIDTH)
        .map_err(|error| failed("looking at the screen", &error))?;
    let took_ms = u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX);
    let jpeg = frame.jpeg(PREVIEW_QUALITY).map_err(|error| error.to_string())?;
    Ok(Shot {
        frame: frame.size(),
        display: frame.display(),
        preview: format!("data:image/jpeg;base64,{}", STANDARD.encode(jpeg)),
        took_ms,
    })
}

/// Takes what was written in the box. A line that is a command is carried out as it is; anything
/// else is a goal, which the model works on until it ends. Steps are sent as they happen; the
/// answer is how a goal ended, or nothing for a single command.
#[tauri::command(async)]
pub fn send(app: AppHandle, desk: State<'_, Desk>, line: String) -> Result<Option<Ending>, String> {
    let line = line.trim();
    let mut session = desk.session();
    // Why an `open` opened nothing.
    let mut unopened = None;
    match Written::read(line) {
        Written::Command(_) => {
            // The overlay shows where the pointer is going before anything moves.
            let mut aim = session.plan(line);
            // A place is one of a picture of the screen, and none was taken yet.
            if aim == Err(Error::NoFrame) {
                aim = session.look(FRAME_WIDTH).and_then(|_| session.plan(line));
            }
            let aim = aim.map_err(|error| failed("a command by hand", &error))?;
            show(&app, &aim);
            match session.act(line) {
                Ok(step) => {
                    log::write(&format!("by hand: {}", words::step(&step)));
                    took(&app, &step);
                    return Ok(None);
                }
                // `open the report and print it` is a goal: nothing is installed by that name.
                Err(Error::Open(error)) => unopened = Some(error.to_string()),
                Err(error) => return Err(failed("a command by hand", &error)),
            }
        }
        // A slip of the hand is answered here: no picture of the screen is sent anywhere for it.
        Written::Mistyped(error) => return Err(error.to_string()),
        Written::Goal => {}
    }

    let saved = saved(&app);
    let provider = saved.as_ref().map(|settings| settings.provider);
    let mut name = saved.as_ref().and_then(|settings| settings.model.clone());
    let model: Box<dyn Model> = match saved {
        // Nothing is counted as spent: a subscription has no price for one answer, and a model on
        // this computer has none at all.
        Some(settings) if settings.provider == Provider::ChatGpt => {
            Box::new(CodexModel::installed(settings.model).with_stop(desk.stop.clone()))
        }
        Some(settings) if settings.provider == Provider::Ollama => Box::new(OllamaModel::installed(settings.model.unwrap_or_default())),
        saved => {
            let counted = app.clone();
            let config = config(saved.as_ref()).map_err(|missing| {
                log::write(&format!("no goal was started: {}", words::reason(&missing)));
                unopened.unwrap_or(missing)
            })?;
            name = Some(config.model.clone());
            Box::new(ChatModel::over_http(config).with_spent(move |spent| count(&counted, spent)))
        }
    };
    log::write(&format!(
        "goal \"{}\", {:?}, through {}, model {}",
        words::goal(line),
        session.mode(),
        provider.map_or("the .env file".to_owned(), |provider| format!("{provider:?}")),
        name.as_deref().unwrap_or("the usual one"),
    ));
    // Esc stops the run from anywhere, for as long as the run lasts.
    let stop_key = stop_key::Held::take(&app);
    let esc = stop_key.works();
    let _working = Working::start(&app);
    let mut agent = Agent::new(model)
        .with_stop(desk.stop.clone())
        .with_said(desk.said.clone())
        .with_consent(desk.consent.clone());
    let mut last = Instant::now();
    let on = |event: Event<'_>| {
        let after = std::mem::replace(&mut last, Instant::now()).elapsed();
        if let Some(line) = log::event(&event, after) {
            log::write(&line);
        }
        match event {
            Event::Asking { turn } => tell(&app, Progress::Asking { turn, esc }),
            Event::Aim(step) => show(&app, step),
            Event::Step(step) => {
                took(&app, step);
                if step.performed && matches!(step.command, Command::Ask { .. }) {
                    call(&app);
                }
            }
            Event::Problem { line, error } => {
                let message = &error.to_string();
                tell(&app, Progress::Problem { line, message });
            }
            Event::Waiting => tell(&app, Progress::Waiting),
            Event::Approval { question, danger } => {
                tell(
                    &app,
                    Progress::Approval {
                        id: question,
                        question: &danger.question,
                    },
                );
                // Nothing goes on without an answer, so the question is put where it is seen.
                panel::raise(&app);
                call(&app);
            }
            Event::Replied | Event::Answered { .. } => {}
        }
    };
    // Without this the panel would never hear how a run ended that broke.
    let ending = catch_unwind(AssertUnwindSafe(|| agent.run(&mut session, line, on)))
        .map_err(|_| "Something went wrong in opendive, so the task was stopped. Details are in the log.".to_owned())?;
    log::write(&log::ending(&ending));
    ending.map(Some).map_err(|error| error.to_string())
}

/// Says more to the goal being worked on: the model is shown it on its next turn. False when no
/// goal is worked on, as when it ended in that moment: the words went nowhere.
#[tauri::command]
pub fn steer(desk: State<'_, Desk>, line: String) -> bool {
    desk.said.say(line.trim())
}

/// Starts the log, with what it takes to read it.
pub fn start_log(app: &AppHandle) {
    if let Ok(folder) = log_folder(app) {
        log::start(&folder, &format!("opendive {} on {}", env!("CARGO_PKG_VERSION"), system()));
    }
}

/// Opens the folder the log is in.
#[tauri::command]
pub fn open_logs(app: AppHandle) -> Result<(), String> {
    app.opener()
        .open_path(log_folder(&app)?.to_string_lossy(), None::<&str>)
        .map_err(|error| format!("The folder could not be opened: {error}"))
}

fn log_folder(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_local_data_dir()
        .map(|folder| folder.join("logs"))
        .map_err(|error| format!("The folder for the log was not found: {error}"))
}

/// Writes down why something other than a goal failed, and words it for the person.
fn failed(what: &str, error: &Error) -> String {
    log::write(&format!("{what} failed: {}", words::error(error)));
    error.to_string()
}

/// Says yes to one risky step, by the number of its question.
#[tauri::command]
pub fn approve(desk: State<'_, Desk>, id: u64) {
    desk.consent.give(id);
}

/// Opens the microphone, which stays open until `stop_listening`. Each thing said into it is
/// written down as soon as the person pauses, and told to the panel: nothing is pressed. Only
/// what was said goes to the model's provider, never the quiet between, and none of it is kept.
/// Where the connection has no speech it goes nowhere: it is written down on this computer, as said in one
/// of `languages`, which are those of the computer.
///
/// It is refused when what it hears could not be written down, so nobody speaks for nothing. False
/// when all that is missing is the voice file, which `get_voice` downloads.
#[tauri::command(async)]
pub fn listen(app: AppHandle, desk: State<'_, Desk>, languages: Vec<String>) -> Result<bool, String> {
    let Some(mut write) = writer(&app, &languages)? else {
        return Ok(false);
    };
    let open = Arc::new(AtomicBool::new(true));
    let (opened, answer) = mpsc::channel();
    // The microphone is opened by the thread that reads it, and closed when that thread ends.
    thread::spawn({
        let open = open.clone();
        move || {
            let listening = match Listening::start() {
                Ok(listening) => listening,
                Err(error) => {
                    let error = error.to_string();
                    log::write(&format!("the microphone failed: {}", words::reason(&error)));
                    return drop(opened.send(Err(error)));
                }
            };
            let _ = opened.send(Ok(()));
            let mut phrases = Phrases::default();
            while open.load(Ordering::Relaxed) {
                thread::sleep(HEARD_EVERY);
                for phrase in phrases.hear(&listening.take()) {
                    tell(&app, Progress::Writing);
                    match write(&phrase) {
                        Ok(words) => tell(&app, Progress::Heard { words: &words }),
                        Err(message) => tell(&app, Progress::Unheard { message: &message }),
                    }
                }
            }
        }
    });
    answer.recv().map_err(|_| "The microphone could not be opened.".to_owned())??;
    // One that was left open is closed by being replaced.
    if let Some(old) = desk.listening().replace(open) {
        old.store(false, Ordering::Relaxed);
    }
    Ok(true)
}

/// Closes the microphone. What was being said in that moment is left.
#[tauri::command]
pub fn stop_listening(desk: State<'_, Desk>) {
    if let Some(open) = desk.listening().take() {
        open.store(false, Ordering::Relaxed);
    }
}

/// Downloads the voice file, which a person is asked about first. False when it was cancelled.
#[tauri::command(async)]
pub fn get_voice(app: AppHandle, desk: State<'_, Desk>) -> Result<bool, String> {
    let cancelled = Arc::new(AtomicBool::new(false));
    if let Some(old) = desk.fetching().replace(cancelled.clone()) {
        old.store(true, Ordering::Relaxed);
    }
    download::download(&download::Web::default(), &voice_file(&app)?, &cancelled, |came| {
        // What is still on its way after a cancel is not for the panel.
        if !cancelled.load(Ordering::Relaxed) {
            let percent = came * 100 / download::LENGTH;
            tell(&app, Progress::Fetching { percent });
        }
    })
    .map_err(|error| {
        let error = error.to_string();
        log::write(&format!("the voice download failed: {}", words::reason(&error)));
        error
    })
}

/// Ends the download of the voice file, of which nothing is kept.
#[tauri::command]
pub fn cancel_voice(desk: State<'_, Desk>) {
    if let Some(cancelled) = desk.fetching().take() {
        cancelled.store(true, Ordering::Relaxed);
    }
}

/// What writes down what is said: the provider's speech model or, where there is none, the one on this
/// computer. A key lying elsewhere is not used for it without being asked. Nothing when the one on
/// this computer is needed and has not been downloaded.
fn writer(app: &AppHandle, languages: &[String]) -> Result<Option<Writer>, String> {
    let saved = saved(app);
    if let Some(Provider::ChatGpt | Provider::Ollama) = saved.as_ref().map(|settings| settings.provider) {
        return own_writer(app, languages);
    }
    let unheard = |error: ModelError| failed("writing down speech", &error.into());
    let counted = app.clone();
    let model = SpeechModel::over_http(config(saved.as_ref())?).and_then(|model| model.check().map(|()| model));
    match model {
        Ok(model) => {
            let model = model.with_spent(move |spent| count(&counted, spent));
            Ok(Some(Box::new(move |sound| model.words(sound).map_err(unheard))))
        }
        // A server of the person's own that has no speech, or none that was named.
        Err(ModelError::NoVoice(_) | ModelError::NotSetUp(_)) => own_writer(app, languages),
        Err(error) => Err(unheard(error)),
    }
}

/// The speech model on this computer. Nothing when it has not been downloaded.
fn own_writer(app: &AppHandle, languages: &[String]) -> Result<Option<Writer>, String> {
    // A file that cannot be read is as good as none: downloading it again mends it.
    let whisper = Whisper::open(&voice_file(app)?, languages).ok();
    Ok(whisper.map(|mut whisper| -> Writer {
        Box::new(move |sound| {
            whisper.words(sound).map_err(|error| {
                let error = error.to_string();
                log::write(&format!("writing down speech failed: {}", words::reason(&error)));
                error
            })
        })
    }))
}

/// Where the voice file is kept: beside what else belongs to this computer alone, because it is large.
fn voice_file(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_local_data_dir()
        .map(|folder| folder.join(download::NAME))
        .map_err(|error| format!("The folder for the voice file was not found: {error}"))
}

/// Ends the goal being worked on, before its next command.
#[tauri::command]
pub fn stop(app: AppHandle) {
    ask_to_stop(&app);
}

/// Whether a goal is being worked on.
pub fn working(app: &AppHandle) -> bool {
    app.state::<Desk>().working.load(Ordering::Relaxed)
}

/// A goal being worked on, for as long as this lives, however the goal ends.
struct Working(AppHandle);

impl Working {
    fn start(app: &AppHandle) -> Self {
        app.state::<Desk>().working.store(true, Ordering::Relaxed);
        tray::working(app, true);
        Self(app.clone())
    }
}

impl Drop for Working {
    fn drop(&mut self) {
        self.0.state::<Desk>().working.store(false, Ordering::Relaxed);
        tray::working(&self.0, false);
    }
}

/// What the Stop button, the Esc key and the tray's Stop all do.
pub fn ask_to_stop(app: &AppHandle) {
    app.state::<Desk>().stop.ask();
    tell(app, Progress::Stopping);
}

/// A step that was carried out, or in dry-run only shown.
fn took(app: &AppHandle, step: &Step) {
    if step.performed {
        show(app, step);
    }
    tell(app, Progress::Step { step });
}

/// The goal waits for an answer: the panel may be behind other windows, so its button on the
/// taskbar or the Dock asks for attention. A hidden panel has no such button, and is shown.
fn call(app: &AppHandle) {
    panel::unhide(app);
    if let Some(panel) = app.get_webview_window(PANEL) {
        // The question is in the panel whether or not the button could call for it.
        let _ = panel.request_user_attention(Some(UserAttentionType::Critical));
    }
}

fn show(app: &AppHandle, step: &Step) {
    // A step is carried out whether or not the overlay could draw it.
    let _ = app.emit_to(overlay::LABEL, STEP, step);
}

fn tell(app: &AppHandle, progress: Progress<'_>) {
    // The same holds for the panel: its list is a record, not a condition.
    let _ = app.emit_to(PANEL, PROGRESS, progress);
}
