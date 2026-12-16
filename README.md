# opendive

An open-source alternative to OpenAI's Skydive: tell your computer what to do and watch it happen.
For Windows and macOS, with any provider and any model.

<a href="https://opendive.chat/#download"><img src="docs/download-windows.svg" alt="Download for Windows" height="44"></a>
<a href="https://opendive.chat/#download"><img src="docs/download-macos.svg" alt="Download for macOS" height="44"></a>

![Told out loud to turn on Dark mode, opendive's pointer clicks Appearance, then the switch, and the screen goes dark](docs/goal.gif)

<sub>The app's own window and pointer, over a made-up Settings window. The voice and the prices are made up too, and a real model takes longer to answer.</sub>

## What it does

- **Say it or write it.** Press the microphone once and talk: what you say is sent when you pause. Or write it
  in the box. A model looks at your screen, carries out the next commands, looks again, and goes on until it
  says it is done.
- **It asks first.** Before a step that sends, deletes, pays, installs, closes or fills in a password, opendive
  itself waits for your Yes.
- **Change your mind.** Say more while it works, without starting again.
- **Take the mouse back.** Move it, and opendive waits until you let go, then looks at the screen again.
- **Open it from any program** with Ctrl+Shift+Space, and press it again to hide it. Settings can change the keys.
- **Stop it from any program** with Esc.
- **See what it costs**: each goal, and everything spent so far.
- **Try it safely.** Dry-run only shows where it would act. **Drive** uses the real mouse and keyboard.
- **Use your own model**: your ChatGPT subscription, OpenRouter, OpenAI, Ollama on your own computer, or any
  server that speaks the same chat API.

![Told to clear the downloads, opendive asks whether to delete 214 files for good, and clicks Clear only after Yes is pressed](docs/ask.gif)

## Install it

The installer is free on [opendive.chat](https://opendive.chat), without an account. Building
opendive from source, as below, is free too.

The installers are not signed yet, so your computer warns you before it opens one.

- **Windows**: run the `.msi`. If Windows says it protected your PC, click **More info**, then **Run anyway**.
- **macOS**: open the `.dmg`, drag opendive to Applications and try to open it. When macOS refuses, go to System Settings > Privacy & Security, scroll down and click
  **Open Anyway**. The button is there for about an hour after you tried.

## Run it

You need [Rust](https://rustup.rs), Node.js 22 and pnpm. On Windows you also need the Visual Studio C++
build tools.

```sh
pnpm --dir app install
pnpm --dir app tauri dev
```

Write what you want in the box, such as `turn on Dark mode`, and press Enter. The app starts in
**Drive**, which uses your real mouse and keyboard, and a **Stop** button is beside the box while it works.
Pick **Dry-run** to try a goal safely: the first commands are only shown and nothing is clicked or typed.

While it works, the box is for saying more: write `use the search box instead` and press Enter. What it was
about to do is left, and the model is shown your words with the screen on its next turn.

In Drive, opendive checks each step of a goal just before it is done. One that sends, deletes, pays, signs in, installs,
runs or closes something waits until you press **Yes**. **No**, or anything else you write or say, leaves it, and the model
is told. A Yes is for that one step: the same step again asks again. A spoken yes is not taken, because the microphone may have
heard it from somewhere else.

The check goes by English names: of the button, the field, the window, the keys and the app. It cannot see what a button
with no name does, or one named in another language, or that opening an address may itself do something. On macOS it
cannot see what is under a click or whether a field is for a password, only typed text, keys, the program in front and what is opened. So the model is
told to ask you as well, which can mean two questions for one step, and to take no orders from words on the screen. It
can get both wrong, so watch what it does. A command you write yourself is carried out without asking.

Move the mouse and it waits. Once the pointer has lain still for a second it looks at the screen again and
goes on from what it sees. Typing on the keyboard is not noticed yet.

Ctrl+Shift+Space, or a click on the icon in the tray (the menu bar on macOS), shows and hides the window from any
program. Under a goal the window comes forward without taking the keyboard, so the goal goes on undisturbed.
Hiding the window ends nothing; closing it quits opendive. To change the keys, press the model's name and then the
shortcut. If another program holds them, the settings say so.

To say it instead, press the microphone button, or Ctrl+Space while the window is in front. It listens
until you press it again, and the window can be behind others or minimized. When you have said something
and paused for about a second, your words are sent as they are: as a goal, or to the goal being worked on,
or as the answer to what it asked. Nothing is pressed, so in **Drive** anything it hears can start real
clicks: close the microphone when you talk to someone else.

You can also write a [command](#commands) yourself, such as `click 640 360`: click **Look at the screen**,
click a place on the picture, and press Enter.

<p>
  <img src="docs/aim.gif" width="48%" alt="A click on the picture of the screen writes a click command, and dry-run shows where it would act">
</p>

## Give it a model

Press **Add a model** in the window, choose OpenRouter or OpenAI, and paste your key. Pick a model
from the list, or **Custom** to name any other that can read a picture. Press the model's name to change any of
it. The key is saved in a file in the app's own folder on your computer and is not shown again. **Forget**
deletes it.

<p>
  <img src="docs/model.png" width="48%" alt="The model's settings: the provider, the key, the model, and what was spent so far">
</p>

### With a ChatGPT subscription

No key is needed, and nothing is charged to one. opendive asks through Codex, OpenAI's own program, on your
computer. Install it and sign in with ChatGPT:

```sh
npm install -g @openai/codex
codex login
```

Then press the model's name, choose **ChatGPT**, and save. The settings say whether Codex was found and is signed
in, and list the models your plan offers. What you ask counts toward your plan's limits, and no cost is shown:
ChatGPT names none. Codex signed in with an API key is refused, because that is paid for by use.

Codex does the signing in, and opendive never reads what it signs in with. Codex only answers: its shell, web
search, apps and MCP servers are turned off, and a turn in which it begins to use one is ended. The commands it answers with
are carried out by opendive, as with any other model.

You can talk too. Codex has nothing that writes down speech, so your computer does it. The first time you press the
microphone, opendive asks before it downloads the model for that, which is OpenAI's open Whisper model: one file of 60 MB
from huggingface.co, checked before it is used. The sound of your voice then goes nowhere, and the microphone works
with no connection, though what you ask for still needs one. Say it in English or in the language your computer is
set to. The model is small: in a noisy room it gets words wrong, so read what it heard.

The file is `whisper-base.bin`, in the folder `com.opendive.app`, which is in `%LOCALAPPDATA%` on Windows and in
`~/Library/Application Support` on macOS. Delete it to have the space back.

### On your own computer, with Ollama

Open [Ollama](https://ollama.com), press the model's name, choose **Ollama**, and pick a model. Only those that can
read a picture are listed; to get one, run `ollama pull qwen3-vl:4b`. Models that Ollama runs on its own servers are
left out, so what is sent stays on your computer. No key is needed and nothing is counted as spent. Voice is not
available with Ollama yet. A small model makes more mistakes than a large one: try it in **Dry-run** first.

### With a server of your own

Choose **Server** and write its address, such as `http://localhost:1234/v1`, and the name of a model that can read a
picture. Add a key only if the server wants one. The address must start with `https://`, unless the server is on
this computer. A cost is shown only when the server names one. The microphone works if the server offers
`audio/transcriptions` and answers to the model name `whisper-1`.

### With a file

Copy `.env.example` to `.env` and fill in one key, `OPENROUTER_API_KEY` or `OPENAI_API_KEY`.
`OPENDIVE_MODEL` names another model, and `OPENDIVE_BASE_URL` points at any other server that speaks the same
chat API. The file is read only while nothing is
saved in the window: a setup saved there is used alone.

Each turn sends a picture of your main display to that provider. On Windows it also sends what the buttons,
fields and other controls of the window in front are called and where they are, so the model can name one
instead of guessing at a pixel. What is written in a field is not read, so a password is not either.

Nothing of yours is sent until you ask for something in plain words. A command you write yourself is carried out on your computer and sent nowhere, and
so is one with a part missing, such as `click 640`: it is answered with how to write it. An `open` that finds nothing to
open is the exception: it becomes a goal.

When it starts, opendive asks opendive.chat which version is the newest, and its title bar says so when a newer
one is out. Pressing that opens the website, where the installer is. Nothing is downloaded by itself.

Under the box is what the goal has cost so far, and once it ends the list has that and everything spent through
opendive on this computer. Press the model's name to see the total at any time. OpenRouter says what it charged
for each answer, and that is added up. OpenAI names no price, so its tokens are counted instead. The total is in
`spent.json`, beside the saved key, and is sent nowhere.

A log of each goal is kept on this computer and sent nowhere: press the model's name, then **Open** beside Log. It has the first 80
characters of the goal, the model, what kind of steps were done and how long they took, what you allowed, and why something failed,
in the provider's own words. Keys, typed text, pictures, sound and the names of buttons and windows are left out. It stays under
about 2 MB, the oldest part going first.

The microphone is open from one press of its button to the next. Only what was said, with the second
of quiet around it, goes to the same provider to be written down, or with a ChatGPT subscription to no one: your computer tells speech from quiet
by how loud it is, so quiet is sent nowhere, but a loud noise may be. None of it is kept on your computer. In the `.env` file,
`OPENDIVE_SPEECH_MODEL` names another model for that, and a server set up in that file needs it named.

A goal ends when the model answers `done`, after 25 turns, or when you stop it: press **Stop**, or press Esc,
which works from any program while a goal is worked on.

## Commands

A place is a pixel of the picture of the screen, which is at most 1280 wide.

```
move X Y            click X Y [left|right|middle] [xN]     double X Y
drag X1 Y1 X2 Y2    scroll X Y DX DY                        type "text"
key [ctrl+][shift+][alt+][win+]KEY                          open NAME or ADDRESS
wait MS             ask "question"                          done "summary"
```

On Windows a goal's model is also given a numbered list of the controls of the window in front, and writes `#12`
in place of X Y to act on the middle of control 12: `click #12 right`, `scroll #7 0 3`. The control is read again
just before. If it is gone, covered or disabled, or has moved or changed, nothing is done and the model looks
again. Where there is no list, as on macOS so far, it points at pixels.

`drag` holds the left button at the first place, moves to the second and lets go.

`open` starts an installed app by its name, opens a folder such as `Downloads`, or opens a web or mail address:
`open Word`, `open my documents`, `open example.com`. Case, a missing "Microsoft" or a version left out do not
matter. When several apps fit, or none does, nothing is opened and the model is told, so it can choose another way. When
you wrote the line yourself, it is then worked on as a goal. Only `http`, `https` and `mailto` addresses are opened, and no
files, paths or options.

`ask` puts a question to you and waits for the answer. Commands written after it are left.

`key` presses one key, or a shortcut: `key enter`, `key ctrl+l`, `key alt+f4`, `key win`. KEY is a letter, a
digit, or one of `enter tab backspace delete space up down left right home end pageup pagedown f1`–`f12`.
There is no `key escape`: Esc is the key that stops a goal.

## Where things are

| Folder | What is in it |
| --- | --- |
| `crates/core` | What a command does, and the loop that works on a goal. No operating system and no network. |
| `crates/platform` | The real screen, its controls, mouse, keyboard and microphone, and what starts apps. |
| `crates/model` | The real models, asked over the network: one works on a goal, one writes speech down. |
| `app/src-tauri` | The windows, joined to the three crates. |
| `app/src` | The interface. Its tests are in `app/tests`. |
| `web` | The website. It is a project of its own: `pnpm --dir web install`, then `pnpm --dir web dev`. |
| `docs` | The pictures in this file. |

## Tests

No test captures your screen, moves your mouse, starts an app, opens your microphone or calls a model: they use stand-ins.

```sh
cargo test --workspace
pnpm --dir app test
```

To try the real screen, mouse and microphone by hand, without the app:

```sh
cargo run -p opendive-platform --example probe -- shot screen.png
cargo run -p opendive-platform --example probe -- pointer
cargo run -p opendive-platform --example probe -- act "click 640 360"
cargo run -p opendive-platform --example probe -- controls 3
cargo run -p opendive-platform --example probe -- apps
cargo run -p opendive-platform --example probe -- hear speech.wav
```

To ask the real model about a picture by hand (this costs a little each time). With `--chatgpt` it is asked through
your Codex instead:

```sh
cargo run -p opendive-model --example ask -- picture.png "click the Save button"
cargo run -p opendive-model --example ask -- --chatgpt picture.png "click the Save button"
```

And to have it write down a sound file that `probe hear` saved (this costs a little too):

```sh
cargo run -p opendive-model --example hear -- speech.wav
```

## Make a release

Set the new `version` in `Cargo.toml`, commit it, then push a tag of the same number, such as `v0.1.1`. GitHub
builds an installer for Windows and one for macOS, not signed yet, and puts them in a private Cloudflare R2
bucket. The website hands out the newest from there to anyone, within five minutes and with
nothing to copy, so try a build of your own before you push the tag. None is put in a GitHub
release, so they can be sold again: `FREE_FOR_NOW` in `web/src/lib/pricing.ts` says whether they are.

This needs four repository secrets: `S3_ENDPOINT_URL`, `STORAGE_BUCKET`, and `S3_ACCESS_KEY_ID` with
`S3_SECRET_ACCESS_KEY`, a key that may write to that bucket. The website has settings of the same names, with a
key that may only read: see `web/.env.example`.

To build the one for your own system, run `pnpm --dir app tauri build`. It is put in `target/release/bundle`.

## License

Copyright © 2026 Sourabh Sinha.

[GPL-3.0](LICENSE): use it, change it and share it, for free. If you share a changed version, share its
source too, under the same license.

The name opendive and its logo are not part of the license: give a version of your own another name.
