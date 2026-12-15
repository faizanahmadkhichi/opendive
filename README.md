# opendive

An open-source alternative to OpenAI's Skydive: tell your computer what to do and watch it happen.
For Windows and macOS, with any provider and any model.

Currently supported:
- take a picture of your screen,
- carry out a command you write (`click 640 360`, `type "hello"`) with the real mouse and keyboard,
  or in dry-run only show where it would act,
- draw its own pointer over your screen, with a caption saying what it is doing.

It has been run on Windows only. The macOS code compiles from the same source but has not been tried.

## Run it

You need [Rust](https://rustup.rs), Node.js 22 and pnpm. On Windows you also need the Visual Studio C++
build tools.

```sh
pnpm --dir app install
pnpm --dir app tauri dev
```

Click **Look at the screen**, click a place on the picture, and press Enter. The app starts in dry-run,
where nothing is clicked or typed. **Drive** uses your real mouse and keyboard.

## Commands

A place is a pixel of the picture of the screen, which is at most 1280 wide.

```
move X Y            click X Y [left|right|middle] [xN]     double X Y
scroll X Y DX DY    type "text"                             wait MS
done "summary"
```


## Tests

No test captures your screen or moves your mouse: they use stand-ins.

```sh
cargo test --workspace
pnpm --dir app test
```

To try the real screen and mouse by hand, without the app:

```sh
cargo run -p opendive-platform --example probe -- shot screen.png
cargo run -p opendive-platform --example probe -- act "click 640 360"
```
