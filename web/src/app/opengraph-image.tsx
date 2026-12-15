import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";

/** The picture a link to the site shows where it is shared. Drawn once, when the site is built. */

export const alt = "opendive: tell your computer what to do, and watch it happen";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The site's light colors (globals.css). A picture can't read them from there.
const GROUND = "#ececee";
const SHEET = "#fbfbfb";
const INK = "#18181b";
const INK_QUIET = "#8e8e93";
const MUTED_INK = "#6e6e76";
const PRIMARY = "#2f5be6";

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", padding: 26, background: GROUND }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "52px 64px", borderRadius: 36, background: SHEET, border: "1px solid rgba(0, 0, 0, 0.06)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {/* The mark, as in components/logo.tsx. */}
          <svg width="60" height="60" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="8" fill={PRIMARY} />
            <path d="M9.5 23 12.6 9.4a.8.8 0 0 1 1.4-.33l9.1 10.2a.8.8 0 0 1-.5 1.33l-5 .52-2.4 4.4a.8.8 0 0 1-1.47-.2Z" fill="#fff" transform="rotate(-200 16 16)" />
          </svg>
          <div style={{ fontSize: 38, fontWeight: 600, letterSpacing: -1, color: INK }}>{SITE_NAME}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", fontSize: 76, lineHeight: 1.06, letterSpacing: -3.8 }}>
          <div style={{ color: INK }}>Tell your computer what to do.</div>
          <div style={{ color: INK_QUIET }}>Watch it happen.</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 28, color: MUTED_INK }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ display: "flex", padding: "6px 16px", borderRadius: 999, background: PRIMARY, color: "#fff", fontSize: 24 }}>Open source</div>
            <div>{"An alternative to OpenAI's Skydive"}</div>
          </div>
          <div>By voice or text.</div>
        </div>
      </div>
    </div>,
    size,
  );
}
