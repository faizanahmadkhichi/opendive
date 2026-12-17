import { onMac } from "@/lib/mac";

const MODIFIERS = ["Control", "Shift", "Alt", "Meta", "AltGraph"];

/** Whether the key is only ever held with another. */
export const isModifier = (event: KeyboardEvent) => MODIFIERS.includes(event.key);

/**
 * The keys pressed together, as the Rust side reads them: "ctrl+shift+Space".
 *
 * Windows finds a letter by what is printed on the key and macOS by where the key is, so on a
 * keyboard that is not laid out as a US one the same press has to be named differently.
 */
export function keysOf(event: KeyboardEvent, mac = onMac()): string {
  const held = [event.ctrlKey && "ctrl", event.altKey && "alt", event.shiftKey && "shift", event.metaKey && "super"].filter(Boolean);
  const key = !mac && /^[a-z]$/i.test(event.key) ? `Key${event.key.toUpperCase()}` : event.code;
  return [...held, key].join("+");
}
