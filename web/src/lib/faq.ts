import { CHECKOUT, FREE_FOR_NOW, INSTALLER_PRICE } from "@/lib/pricing";

/** Questions on the homepage. Each answer describes what the app does today. */

export interface Question {
  q: string;
  a: string;
}

export const HOME_QUESTIONS: Question[] = [
  {
    q: "Does it run on my computer?",
    a: "Yes, on Windows and macOS.",
  },
  {
    q: "Do I need an API key?",
    a: "No. With a ChatGPT subscription, opendive asks through Codex, OpenAI's own program: install it, sign in, and what you ask counts toward your plan's limits. A model on your own computer needs no key either. With OpenRouter or OpenAI you paste your own.",
  },
  {
    q: "Can I talk to it?",
    a: "Yes. Press the microphone once and talk: what you say is sent when you pause, also while it works and when it asks you something. It listens until you press again, so close it when you talk to someone else. With a ChatGPT subscription or Ollama, your own computer writes down what you say, after one download of 60 MB, the Whisper speech model. With a key, your provider does. A server of your own does if it takes speech, and your computer if not.",
  },
  {
    q: "Can I step in while it works?",
    a: "Yes. Say or write what to change, and it goes on from there. Move the mouse and it waits until you let go, then looks at the screen again. Typing on your keyboard is not noticed yet.",
  },
  {
    q: "Which models can I use?",
    a: "Any model that can read a picture: those of your ChatGPT plan, of OpenRouter or of OpenAI, one on your own computer with Ollama, or any server that speaks the same chat API. You choose in the settings.",
  },
  {
    q: "Can it run offline?",
    a: "Yes, with a model on your own computer, through Ollama or a server of your own there. What you ask for and your screen then stay on it. Small models make more mistakes, so try yours in Dry-run first.",
  },
  {
    q: "What does it send, and where?",
    a: "Nothing of yours, until you ask for something. Then each turn sends what you asked and a picture of your main display to the model you chose. On Windows it also sends the names and places of the buttons, fields and other controls in the front window, but does not read what is written in a field. The picture still shows what you can see. Your voice goes to your provider only when you use a key or a server of your own. With a model on your own computer, all of it stays there.",
  },
  {
    q: "Can it do something I did not ask for?",
    a: "It starts in Drive, where it uses your real mouse and keyboard, and Esc stops it from any program. Pick Dry-run and it only shows where it would act. The model is told to ask you before it sends, buys or deletes something, but it can be wrong, so watch it. A goal also ends by itself after 25 turns.",
  },
  {
    q: "What does it cost?",
    a: `${FREE_FOR_NOW ? "Nothing: the installer is free." : `The installer costs $${INSTALLER_PRICE.yearly} a year or $${INSTALLER_PRICE.lifetime} once.`} Building the app from the source is free${FREE_FOR_NOW ? " too" : ""}. The model is not included. A ChatGPT subscription covers it within your plan's limits, and a model on your own computer costs nothing to ask. With a key you pay your provider for what you use, and the app shows what each goal cost: in dollars with OpenRouter, in tokens with OpenAI.`,
  },
  {
    q: "Is there an installer?",
    a: FREE_FOR_NOW || CHECKOUT
      ? `Yes. ${FREE_FOR_NOW ? "Download it from this page, without an account." : "Sign in, pay, and download it from your account."} It is not signed yet, so Windows and macOS warn before they open it. You can also build the app from the source for free, which needs Rust, Node.js 22 and pnpm.`
      : "Not yet. It is on the way, as the paid way to get the app. Today you run it from the source, which needs Rust, Node.js 22 and pnpm.",
  },
];
