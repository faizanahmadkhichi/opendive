/**
 * Page views and session replays of the site, with PostHog. Next.js runs this file in the browser
 * before the page can be used. Without the two settings (web/.env.example) nothing is loaded or sent.
 */

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

if (token && host) {
  // Loaded apart from the page, so the page does not wait for it.
  void import("posthog-js").then(
    ({ default: posthog }) => {
      posthog.init(token, {
        api_host: host,
        defaults: "2026-05-30",
        // No cookie of its own, and nobody who asked not to be tracked.
        persistence: "localStorage",
        respect_dnt: true,
        // A signed-in visitor is never named to PostHog: every visitor stays anonymous.
        person_profiles: "identified_only",
        // Pages and replays, nothing else.
        capture_pageview: "history_change",
        autocapture: false,
        rageclick: false,
        capture_dead_clicks: false,
        capture_heatmaps: false,
        capture_exceptions: false,
        capture_performance: false,
        disable_surveys: true,
        enable_recording_console_log: false,
        // What a visitor writes in the demo is not recorded.
        session_recording: { maskAllInputs: true, recordHeaders: false, recordBody: false },
      });
    },
    // Blocked or offline: the site works without it.
    () => undefined,
  );
} else if ((token || host) && process.env.NODE_ENV === "development") {
  // One of the two is set: a mistake that would otherwise go unseen.
  const missing = token ? "NEXT_PUBLIC_POSTHOG_HOST" : "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN";
  console.error(`${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`);
}
