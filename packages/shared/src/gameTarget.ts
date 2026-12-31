import type { ProjectScript } from "@t3tools/contracts/project";
import type { DiscoveredLocalServer, PreviewSessionSnapshot } from "@t3tools/contracts/preview";
import type { T3ProjectFileScript } from "@t3tools/contracts/t3ProjectFile";
import { isLoopbackHost } from "./preview.ts";

export type GameTarget =
  | { readonly source: "project"; readonly url: string; readonly script: ProjectScript }
  | { readonly source: "file"; readonly url: string; readonly script: T3ProjectFileScript };

/** The game is the first action with a preview URL. Actions the user saved win over t3.json. */
export function findGameTarget(
  scripts: ReadonlyArray<ProjectScript>,
  fileScripts: ReadonlyArray<T3ProjectFileScript>,
): GameTarget | null {
  const saved = scripts.find((script) => script.previewUrl);
  if (saved?.previewUrl) return { source: "project", url: saved.previewUrl, script: saved };
  const listed = fileScripts.find((script) => script.previewUrl);
  if (listed?.previewUrl) return { source: "file", url: listed.previewUrl, script: listed };
  return null;
}

/** `localhost`, `127.0.0.1` and `[::1]` count as one host, since servers report any of them. */
export function serverKey(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const { hostname, port, protocol } = new URL(url);
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return `${isLoopbackHost(host) ? "loopback" : host}:${port || (protocol === "https:" ? "443" : "80")}`;
}

export function isGameServerLive(
  servers: ReadonlyArray<Pick<DiscoveredLocalServer, "url">>,
  gameUrl: string,
): boolean {
  const key = serverKey(gameUrl);
  return key !== null && servers.some((server) => serverKey(server.url) === key);
}

/** An open tab that already shows the game. A tab whose page failed to load does not count. */
export function findGameTab(
  sessions: Readonly<Record<string, Pick<PreviewSessionSnapshot, "tabId" | "navStatus">>>,
  gameUrls: ReadonlyArray<string>,
): string | null {
  const keys = new Set(gameUrls.map(serverKey));
  for (const { tabId, navStatus } of Object.values(sessions)) {
    if (navStatus._tag !== "Success" && navStatus._tag !== "Loading") continue;
    const key = serverKey(navStatus.url);
    if (key !== null && keys.has(key)) return tabId;
  }
  return null;
}

/**
 * Watches the machine's local servers until the game answers. Resolves false once the time is up,
 * or, with `once`, when the first scan does not list the game.
 */
export function waitForGameServer(input: {
  /** Reports each scan of the machine's servers; returns how to stop. */
  readonly watch: (
    onServers: (servers: ReadonlyArray<Pick<DiscoveredLocalServer, "url">>) => void,
  ) => () => void;
  readonly gameUrl: string;
  readonly timeoutMs: number;
  readonly once?: boolean;
}): Promise<boolean> {
  const { promise, resolve } = Promise.withResolvers<boolean>();
  const unsubscribe = input.watch((servers) => {
    if (isGameServerLive(servers, input.gameUrl)) resolve(true);
    else if (input.once) resolve(false);
  });
  // oxlint-disable-next-line effecttsgo/global-timers -- both clients call this outside Effect
  const timer = setTimeout(() => resolve(false), input.timeoutMs);
  return promise.finally(() => {
    clearTimeout(timer);
    unsubscribe();
  });
}
