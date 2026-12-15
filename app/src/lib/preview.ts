import type { Point, Size } from "@/lib/desktop";

/** Where a picture is drawn in the window. */
export type Box = { left: number; top: number; width: number; height: number };

/** The pixel of the frame under a pointer on its picture, which is drawn smaller than the frame. */
export function framePoint(frame: Size, box: Box, pointer: Point): Point | null {
  if (box.width <= 0 || box.height <= 0) return null;
  const across = (pointer.x - box.left) / box.width;
  const down = (pointer.y - box.top) / box.height;
  if (across < 0 || across >= 1 || down < 0 || down >= 1) return null;
  return { x: Math.floor(across * frame.width), y: Math.floor(down * frame.height) };
}
