import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** What a test holds of something it drew: the box it is in, and how to take it away. */
export type Drawn = { box: HTMLElement; remove: () => void };

/** Draws `element` into the page and waits for its first requests to settle. */
export async function draw(element: React.ReactNode): Promise<Drawn> {
  const box = document.body.appendChild(document.createElement("div"));
  let root: Root;
  await act(async () => {
    root = createRoot(box);
    root.render(element);
  });
  return {
    box,
    remove: () => {
      act(() => root.unmount());
      box.remove();
    },
  };
}

export const click = (element: Element) => act(async () => void element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })));

/** Types into a field the way a person does, so React sees the change. */
export async function type(field: HTMLInputElement, text: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    set.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** Picks a choice of a list by its value. */
export const pick = (list: HTMLSelectElement, value: string) =>
  act(async () => {
    list.value = value;
    list.dispatchEvent(new Event("change", { bubbles: true }));
  });

export const submit = (form: HTMLFormElement) => act(async () => void form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
