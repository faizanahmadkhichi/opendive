/** What the installer costs, in US dollars. Change the prices here. */
export const INSTALLER_PRICE = { yearly: 19, lifetime: 49 };

/** For how many days after paying the money is given back. */
export const REFUND_DAYS = 7;

const link = (value: string | undefined) => value?.trim() ?? "";

const yearly = link(process.env.CHECKOUT_URL_YEARLY);
const lifetime = link(process.env.CHECKOUT_URL_LIFETIME);

/**
 * Where each plan is paid for, from the settings (web/.env.example), read while building. Null unless
 * both are there: then the installer is not on sale, and the site says so.
 */
export const CHECKOUT: { yearly: string; lifetime: string } | null = yearly && lifetime ? { yearly, lifetime } : null;
