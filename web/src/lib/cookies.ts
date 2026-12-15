/** Keeps a visitor signed in. Scripts on the page cannot read it. */
export const SESSION_COOKIE = "opendive_session";

/**
 * Set and removed with the session cookie, and readable by the page: the header reads it to show
 * "Account" in place of "Sign in". It opens nothing: the account page asks for the session itself.
 */
export const SIGNED_IN_COOKIE = "opendive_signed_in";
