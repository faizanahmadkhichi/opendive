import { CHECKOUT, FREE_FOR_NOW, INSTALLER_PRICE } from "@/lib/pricing";

/** Questions on the homepage. Each answer describes what the app does today. */

export interface Question {
  q: string;
  a: string;
}

export const HOME_QUESTIONS: Question[] = [
  {
    q: "Does it run on my computer?",
    a: "It has been run on Windows. The macOS code builds from the same source, but nobody has tried it yet.",
  },
  {
    q: "Can I talk to it?",
    a: "Yes. Press the microphone once and talk: what you say is sent when you pause, also while it works and when it asks you something. It listens until you press again, so close it when you talk to someone else. A server of your own needs a speech model for this.",
  },
  {
    q: "Can I step in while it works?",
    a: "Yes. Say or write what to change, and it goes on from there. Move the mouse and it waits until you let go, then looks at the screen again. Typing on your keyboard is not noticed yet.",
  },
  {
    q: "Which models can I use?",
    a: "Any model that can read a picture. Add an OpenRouter or OpenAI key, or point it at any other server that speaks the same chat API, such as one on your own machine.",
  },
  {
    q: "What does it send, and where?",
    a: "Each turn sends a picture of your main display to the provider you chose. While the microphone is on, what you say goes there too, to be written down; the quiet between does not. Nothing is sent until you ask for something. A command you write yourself is carried out on your computer and sent nowhere.",
  },
  {
    q: "Can it do something I did not ask for?",
    a: "It starts in Drive, where it uses your real mouse and keyboard, and Esc stops it from any program. Pick Dry-run and it only shows where it would act. The model is told to ask you before it sends, buys or deletes something, but it can be wrong, so watch it. A goal also ends by itself after 25 turns.",
  },
  {
    q: "What does it cost?",
    a: `${FREE_FOR_NOW ? "Nothing: the installer is free." : `The installer costs $${INSTALLER_PRICE.yearly} a year or $${INSTALLER_PRICE.lifetime} once.`} Building the app from the source is free${FREE_FOR_NOW ? " too" : ""}. The model is not included: you pay your provider for what you use, at their price. The app shows what each goal cost: in dollars with OpenRouter, in tokens with OpenAI.`,
  },
  {
    q: "Is there an installer?",
    a: FREE_FOR_NOW || CHECKOUT
      ? `Yes. ${FREE_FOR_NOW ? "Download it from this page, without an account." : "Sign in, pay, and download it from your account."} It is not signed yet, so Windows and macOS warn before they open it. You can also build the app from the source for free, which needs Rust, Node.js 22 and pnpm.`
      : "Not yet. It is on the way, as the paid way to get the app. Today you run it from the source, which needs Rust, Node.js 22 and pnpm.",
  },
];
