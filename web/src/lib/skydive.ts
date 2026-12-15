/**
 * The figures behind the Skydive comparison. All were read on the day below: check them again before
 * changing that day. Model use is an estimate, worked out from the prices and the pace given here.
 */
export const CHECKED = "December 15, 2026";

/** OpenAI's own page on Skydive: the plans, the hours and the speed. */
export const SKYDIVE_URL = "https://openai.com/index/meet-skydive/";
export const PRICES_URL = "https://developers.openai.com/api/docs/pricing";

/** The ChatGPT plans with Skydive, smallest first: US dollars a month, and hours of Skydive a week if the whole allowance goes to it. */
export const SKYDIVE_PLANS = [
  { name: "Pro 100", price: 100, hours: 5 },
  { name: "Pro 200", price: 200, hours: 10 },
];

/** OpenAI's price in US dollars for a million tokens. */
export const MODELS = [
  { name: "gpt-6-luna", input: 0.1, output: 0.5 },
  { name: "gpt-6.1-terra", input: 1, output: 5 },
  { name: "gpt-6.2-sol", input: 2, output: 10 },
];
export type Model = (typeof MODELS)[number];

/** What the app asks when no model is named. */
export const USUAL_MODEL = MODELS[2];

/** One look at the screen: the picture with the instructions, and the answer. */
const LOOK = { input: 2300, output: 300 };
export const LOOKS_A_MINUTE = 12;
const WEEKS_A_MONTH = 52 / 12;

/** Tokens the app counted in one of our own runs. */
export const RUN_TOKENS = 38_000;

/** What so many tokens cost, with input and output in the share one look has. */
export function tokensCost({ input, output }: Model, tokens: number): number {
  return (tokens / (LOOK.input + LOOK.output)) * ((LOOK.input * input + LOOK.output * output) / 1e6);
}

/** A month of opendive working so many hours a week without a break, on the model alone. */
export function monthlyCost(model: Model, hoursAWeek: number): number {
  return tokensCost(model, (LOOK.input + LOOK.output) * LOOKS_A_MINUTE * 60 * hoursAWeek * WEEKS_A_MONTH);
}

/** The smallest Skydive plan with that many hours a week, or the largest here. */
export function planFor(hoursAWeek: number) {
  return SKYDIVE_PLANS.find(({ hours }) => hours >= hoursAWeek) ?? SKYDIVE_PLANS[SKYDIVE_PLANS.length - 1];
}
