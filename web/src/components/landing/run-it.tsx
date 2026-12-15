"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { REPO_URL } from "@/lib/site";

const LINES = [`git clone ${REPO_URL}`, "cd opendive", "pnpm --dir app install", "pnpm --dir app tauri dev"];

/** The commands that run the app from its source, with one button to copy them all. */
export function RunIt() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);
  const copy = () => navigator.clipboard.writeText(LINES.join("\n")).then(() => setCopied(true));
  return (
    <div className="rounded-2xl bg-[#101828] text-left font-mono text-[13px] leading-7 text-gray-100 shadow-float">
      <div className="flex items-center justify-between border-b border-white/10 py-2 pr-2 pl-5 font-sans text-[12px] text-gray-400">
        In a terminal
        <button type="button" onClick={copy} className="flex h-7 items-center gap-1.5 rounded-md bg-white/10 px-2.5 font-medium text-gray-100 transition-colors hover:bg-white/15">
          {copied ? <Check size={12} className="text-[#45d483]" /> : <Copy size={12} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="overflow-x-auto px-5 py-4">
        {LINES.map((line) => (
          <p key={line} className="whitespace-nowrap">
            <span aria-hidden="true" className="mr-3 text-gray-500 select-none">
              $
            </span>
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}
