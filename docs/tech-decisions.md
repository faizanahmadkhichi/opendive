# Tech decisions

Technical decisions made by the project owner, newest first. Each says what was decided and, when
given, why. A reversed decision stays here, marked as replaced, with a link to the new one.
Product decisions are in [product-decisions.md](product-decisions.md).

## 2026-12-15: No references to other projects or competitors, except Skydive

**Decision.** The code, the docs and these files name no other project and no competitor. OpenAI's Skydive is the
one exception.

## 2026-12-15: Tests with every change, and nothing real in a test

**Decision.** Each change comes with its tests. No test captures the real screen, moves the real mouse or calls
a real service: the Rust tests use the stand-ins in `crates/core/src/fakes.rs`, and the frontend tests use
`app/tests/fake-desktop.ts`. A stand-in keeps every request made to it.

**Why.** Owner: a good unit test suite, with proper mocks. A test that moves the mouse is also a danger to
whoever runs it.

## 2026-12-15: The code is organized so the deciding part has no operating system in it

**Decision.** Three Rust crates. `crates/core` decides what a command does and calls no operating system.
`crates/platform` is the real screen, mouse and keyboard. `app/src-tauri` only joins the two to the windows. The
frontend is in `app/src`, with all of its tests in `app/tests`.

**Why.** Owner: proper code organization. The part with the logic can then be tested whole.

## 2026-12-15: A Rust core in a Tauri shell

**Decision.** The app is Rust, with Tauri for its windows and React for what is drawn in them. Not Electron.

**Why.** Owner: Electron comes with a whole browser and is heavy; the app must be light and fast. Tauri uses
the webview the system already has.

## 2026-12-15: Windows and macOS first

**Decision.** The app supports Windows and macOS at least. Linux comes after, if possible.

## 2026-12-15: Decisions are in two files

**Decision.** Tech decisions are in this file, and product decisions in [product-decisions.md](product-decisions.md).
