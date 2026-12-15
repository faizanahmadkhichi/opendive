import { readdirSync } from "node:fs";

/**
 * The installers are files in a private bucket (bucket.ts), or in a folder on the server, never under
 * an address anyone can guess. A new version is one more file beside the old ones: the newest for
 * each system is the one handed out.
 */

export const SYSTEMS = { windows: { name: "Windows", ending: ".msi" }, macos: { name: "macOS", ending: ".dmg" } } as const;

export type System = keyof typeof SYSTEMS;

export const isSystem = (value: string): value is System => value in SYSTEMS;

export interface Installer {
  file: string;
  version: string;
}

/** The first `1.2.3` in a file's name, as numbers. */
const versionOf = (file: string) => file.match(/(\d+)\.(\d+)\.(\d+)/)?.slice(1).map(Number);

/** Whether version `a` came after version `b`. */
function later(a: number[], b: number[]): boolean {
  const at = a.findIndex((part, i) => part !== b[i]);
  return at >= 0 && a[at] > b[at];
}

/** The newest installer for each system among `files`. A file whose name has no version is passed over. */
export function newest(files: string[]): Partial<Record<System, Installer>> {
  const found: Partial<Record<System, Installer & { parts: number[] }>> = {};
  for (const file of files) {
    const system = (Object.keys(SYSTEMS) as System[]).find((key) => file.toLowerCase().endsWith(SYSTEMS[key].ending));
    const parts = versionOf(file);
    if (!system || !parts) continue;
    const best = found[system];
    if (!best || later(parts, best.parts)) found[system] = { file, version: parts.join("."), parts };
  }
  return Object.fromEntries(Object.entries(found).map(([system, { file, version }]) => [system, { file, version }]));
}

/** The newest installers in the folder. None when the folder is not there. */
export function installersIn(dir: string): Partial<Record<System, Installer>> {
  try {
    return newest(readdirSync(dir));
  } catch {
    return {};
  }
}
