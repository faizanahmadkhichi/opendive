import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { DOWNLOADS_SCHEMA, GATHER_MS, gathered, news, recordDownload } from "../src/lib/downloads";

let store: DatabaseSync;
beforeEach(() => {
  vi.useFakeTimers();
  store = new DatabaseSync(":memory:");
  store.exec(DOWNLOADS_SCHEMA);
});
afterEach(() => {
  vi.useRealTimers();
});

const download = (system: "windows" | "macos") => recordDownload(store, system, "1.0.0", 0);

test("with no new downloads there is nothing to tell", () => {
  expect(news(store)).toBeNull();
});

test("downloads within ten minutes are one message, and the total keeps growing", async () => {
  const tell = vi.fn(async () => true);
  const soon = gathered(() => store, tell);
  for (const system of ["windows", "macos", "windows"] as const) {
    download(system);
    soon();
  }
  await vi.advanceTimersByTimeAsync(GATHER_MS - 1);
  expect(tell).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(tell.mock.calls).toEqual([["3 new downloads (2 Windows, 1 macOS). Total: 3"]]);

  // Quiet until someone downloads again.
  await vi.advanceTimersByTimeAsync(GATHER_MS * 5);
  expect(tell).toHaveBeenCalledTimes(1);

  download("macos");
  soon();
  await vi.advanceTimersByTimeAsync(GATHER_MS);
  expect(tell).toHaveBeenLastCalledWith("1 new download (1 macOS). Total: 4");
});

test("downloads Slack did not take go with the next message", async () => {
  const tell = vi.fn(async () => true).mockResolvedValueOnce(false);
  const soon = gathered(() => store, tell);
  download("windows");
  soon();
  await vi.advanceTimersByTimeAsync(GATHER_MS);
  download("windows");
  soon();
  await vi.advanceTimersByTimeAsync(GATHER_MS);
  expect(tell).toHaveBeenLastCalledWith("2 new downloads (2 Windows). Total: 2");
  expect(news(store)).toBeNull();
});

test("a download during the sending is kept for the next message", async () => {
  const soon = gathered(
    () => store,
    async () => {
      download("macos");
      return true;
    },
  );
  download("windows");
  soon();
  await vi.advanceTimersByTimeAsync(GATHER_MS);
  expect(news(store)?.text).toBe("1 new download (1 macOS). Total: 2");
});
