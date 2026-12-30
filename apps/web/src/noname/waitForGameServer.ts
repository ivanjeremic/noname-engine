import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import * as AsyncResult from "effect/reactivity/AsyncResult";

import { appAtomRegistry } from "~/rpc/atomRegistry";
import { previewEnvironment } from "~/state/preview";

import { isGameServerLive } from "./gameTarget";

/**
 * Watches the machine's local servers until the game answers. Resolves false once the time is up,
 * or, with `once`, when the first scan does not list the game.
 */
export function waitForGameServer(input: {
  readonly environmentId: EnvironmentId;
  readonly gameUrl: string;
  readonly timeoutMs: number;
  readonly once?: boolean;
}): Promise<boolean> {
  const { promise, resolve } = Promise.withResolvers<boolean>();
  const unsubscribe = appAtomRegistry.subscribe(
    previewEnvironment.discoveredServers({
      environmentId: input.environmentId,
      input: { configuredUrls: [input.gameUrl] },
    }),
    (result) => {
      if (!AsyncResult.isSuccess(result)) return;
      if (isGameServerLive(result.value.servers, input.gameUrl)) resolve(true);
      else if (input.once) resolve(false);
    },
    { immediate: true },
  );
  const timer = setTimeout(() => resolve(false), input.timeoutMs);
  return promise.finally(() => {
    clearTimeout(timer);
    unsubscribe();
  });
}
