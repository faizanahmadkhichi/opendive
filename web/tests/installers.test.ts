import { expect, test } from "vitest";
import { installersIn, newest } from "../src/server/installers";

test("the newest version of each system is the one handed out", () => {
  const files = ["opendive_0.9.0_x64_en-US.msi", "opendive_0.10.0_x64_en-US.msi", "opendive_0.2.1_universal.dmg", "opendive_0.10.0_universal.dmg", "notes.txt", "opendive.msi"];
  expect(newest(files)).toEqual({
    windows: { file: "opendive_0.10.0_x64_en-US.msi", version: "0.10.0" },
    macos: { file: "opendive_0.10.0_universal.dmg", version: "0.10.0" },
  });
});

test("a system without a file has no installer", () => {
  expect(newest(["opendive_1.0.0_x64_en-US.msi"])).toEqual({ windows: { file: "opendive_1.0.0_x64_en-US.msi", version: "1.0.0" } });
  expect(installersIn("no/such/folder")).toEqual({});
});
