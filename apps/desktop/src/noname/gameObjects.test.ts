import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { gameObjectContext, gameObjectName, inspectGame } from "./gameObjects.ts";

const element = (localName: string) =>
  ({ localName, getAttribute: () => "totem" }) as unknown as Element;

describe("game objects", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("leaves normal pages alone", async () => {
    expect(() => inspectGame(true)).not.toThrow();
    expect(gameObjectName(element("button"))).toBeNull();
    expect(await gameObjectContext(element("button"))).toBeNull();
    expect(await gameObjectContext(element("game-object"))).toBeNull();
  });

  it("passes on what the game says about a thing", async () => {
    const stack = [{ functionName: "totem", fileName: "a.ts", lineNumber: 3, columnNumber: 1 }];
    const inspect = vi.fn();
    const describeThing = async () => ({
      name: "totem",
      selector: "#totem-1",
      text: "tall",
      stack,
    });
    vi.stubGlobal("gameDev", { inspect, describe: describeThing });
    inspectGame(true);
    expect(inspect).toHaveBeenCalledWith(true);
    expect(gameObjectName(element("game-object"))).toBe("totem");
    expect(await gameObjectContext(element("game-object"))).toEqual({
      selector: "#totem-1",
      htmlPreview: "tall",
      componentName: "totem",
      styles: "",
      stack,
    });
  });

  it("survives a game that breaks", () => {
    vi.stubGlobal("gameDev", {
      inspect: () => {
        throw new Error("broken");
      },
    });
    expect(() => inspectGame(true)).not.toThrow();
  });
});
