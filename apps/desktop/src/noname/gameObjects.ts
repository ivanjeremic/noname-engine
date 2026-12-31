/**
 * A game draws everything into one canvas, so the picker would only ever find that canvas. Our engine offers
 * `window.gameDev` while a game is in development: once asked, it puts a see-through `<game-object>` over the thing under
 * the pointer and can tell which code made it. Runs in the page's own world; all of it is the page's word, not ours.
 */
const gameDev = (): Record<string, unknown> | null => {
  const offered: unknown = Reflect.get(globalThis, "gameDev");
  return typeof offered === "object" && offered !== null
    ? (offered as Record<string, unknown>)
    : null;
};

/** Pages without our engine ignore this. */
export function inspectGame(on: boolean): void {
  try {
    const inspect = gameDev()?.["inspect"];
    if (typeof inspect === "function") inspect(on);
  } catch {
    // A broken game must not break the picker.
  }
}

/** `totem` for the label beside the outline, or null for a normal part of the page. */
export const gameObjectName = (element: Element): string | null =>
  element.localName === "game-object" ? element.getAttribute("name") : null;

/** What the picker hands to the chat for a `<game-object>`, or null for a normal part of the page. */
export async function gameObjectContext(element: Element) {
  if (element.localName !== "game-object") return null;
  const describe = gameDev()?.["describe"];
  const report: unknown = typeof describe === "function" ? await describe(element) : null;
  if (typeof report !== "object" || report === null) return null;
  const field = (key: string): unknown => Reflect.get(report, key);
  return {
    selector: field("selector"),
    htmlPreview: field("text"),
    componentName: field("name"),
    styles: "",
    stack: field("stack"),
  };
}
