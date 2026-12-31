import { describe, expect, it } from "vite-plus/test";

import { findGameTab, findGameTarget, isGameServerLive, serverKey } from "./gameTarget.ts";

const saved = (previewUrl?: string) =>
  ({ id: "s", name: "Saved", command: "x", icon: "play", previewUrl }) as never;
const listed = (previewUrl?: string) => ({ name: "Listed", command: "y", previewUrl }) as never;
const tab = (tabId: string, _tag: string, url: string) =>
  ({ [tabId]: { tabId, navStatus: { _tag, url, title: "" } } }) as never;

describe("gameTarget", () => {
  it("prefers the saved action over t3.json", () => {
    expect(
      findGameTarget([saved("http://localhost:1")], [listed("http://localhost:2")]),
    ).toMatchObject({ source: "project", url: "http://localhost:1" });
  });

  it("falls back to t3.json and skips actions without a preview URL", () => {
    expect(findGameTarget([saved()], [listed(), listed("http://localhost:2")])).toMatchObject({
      source: "file",
      url: "http://localhost:2",
    });
    expect(findGameTarget([saved()], [listed()])).toBeNull();
  });

  it("treats every loopback name as the same server, but not another port", () => {
    expect(serverKey("http://[::1]:5173/x")).toBe(serverKey("http://localhost:5173"));
    expect(isGameServerLive([{ url: "http://127.0.0.1:5173" }], "http://localhost:5173")).toBe(
      true,
    );
    expect(isGameServerLive([{ url: "http://127.0.0.1:5174" }], "http://localhost:5173")).toBe(
      false,
    );
    expect(isGameServerLive([{ url: "http://localhost:80" }], "nonsense")).toBe(false);
  });

  it("reuses the tab that shows the game, but not one that failed to load", () => {
    const urls = ["http://localhost:5173"];
    expect(findGameTab(tab("a", "Success", "http://127.0.0.1:5173/?debug"), urls)).toBe("a");
    expect(findGameTab(tab("a", "LoadFailed", "http://localhost:5173"), urls)).toBeNull();
    expect(findGameTab(tab("a", "Success", "http://localhost:3000"), urls)).toBeNull();
  });
});
