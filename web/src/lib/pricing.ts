/**
 * While true, the installer is free: anyone may download it, without an account, and the site shows
 * no price and sells nothing. Set it to false to sell it again, with the prices and plans below.
 */
export const FREE_FOR_NOW: boolean = true;

/** What the installer costs, in US dollars. Change the prices here. */
export const INSTALLER_PRICE = { yearly: 19, lifetime: 49 };

/** For how many days after paying the money is given back. */
export const REFUND_DAYS = 7;

const link = (value: string | undefined) => value?.trim() ?? "";

const yearly = link(process.env.CHECKOUT_URL_YEARLY);
const lifetime = link(process.env.CHECKOUT_URL_LIFETIME);
// Without it Dodo could not be asked whether a payment was made, and someone would pay and get nothing.
const key = link(process.env.DODO_API_KEY);

/**
 * Where each plan is paid for, from the settings (web/.env.example), read while building and while
 * running. Null unless all three are there: then the installer is not on sale, and the site says so.
 * Only the server reads this. A buyer is sent there by /buy/<plan>, which names their account, and
 * comes back through /paid.
 */
export const CHECKOUT: { yearly: string; lifetime: string } | null = yearly && lifetime && key ? { yearly, lifetime } : null;
