import { describe, expect, it } from "vitest";
import { framePoint } from "@/lib/preview";

const FRAME = { width: 1280, height: 720 };
// The frame drawn a quarter of its size, 40 from the left and 100 from the top.
const BOX = { left: 40, top: 100, width: 320, height: 180 };

describe("framePoint", () => {
  it("is the frame pixel under the pointer", () => {
    expect(framePoint(FRAME, BOX, { x: 40, y: 100 })).toEqual({ x: 0, y: 0 });
    expect(framePoint(FRAME, BOX, { x: 200, y: 190 })).toEqual({ x: 640, y: 360 });
    expect(framePoint(FRAME, BOX, { x: 359.9, y: 279.9 })).toEqual({ x: 1279, y: 719 });
  });

  it("is nothing when the pointer is off the picture", () => {
    for (const pointer of [{ x: 39, y: 150 }, { x: 360, y: 150 }, { x: 100, y: 99 }, { x: 100, y: 280 }]) {
      expect(framePoint(FRAME, BOX, pointer)).toBeNull();
    }
  });

  it("is nothing while the picture has no size", () => {
    expect(framePoint(FRAME, { left: 0, top: 0, width: 0, height: 0 }, { x: 0, y: 0 })).toBeNull();
  });
});
