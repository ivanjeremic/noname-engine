import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { waitForGameServer as waitForServer } from "@t3tools/shared/gameTarget";
import * as AsyncResult from "effect/reactivity/AsyncResult";

import { appAtomRegistry } from "../state/atom-registry";
import { previewEnvironment } from "../state/preview";

export function waitForGameServer(input: {
  readonly environmentId: EnvironmentId;
  readonly gameUrl: string;
  readonly timeoutMs: number;
  readonly once?: boolean;
}): Promise<boolean> {
  const { environmentId, ...wait } = input;
  return waitForServer({
    ...wait,
    watch: (onServers) =>
      appAtomRegistry.subscribe(
        previewEnvironment.discoveredServers({
          environmentId,
          input: { configuredUrls: [input.gameUrl] },
        }),
        (result) => {
          if (AsyncResult.isSuccess(result)) onServers(result.value.servers);
        },
        { immediate: true },
      ),
  });
}
