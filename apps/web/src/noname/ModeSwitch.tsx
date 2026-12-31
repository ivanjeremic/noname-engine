import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ProjectScript } from "@t3tools/contracts/project";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import { findGameTab, findGameTarget, type GameTarget } from "@t3tools/shared/gameTarget";
import { useGT, useMessages } from "gt-react";
import { Gamepad2Icon, MessageSquareIcon, MousePointerClickIcon } from "lucide-react";
import { useRef, useState } from "react";

import { resolveDiscoveredServerUrl } from "~/browser/browserTargetResolver";
import { openUrlInPreview } from "~/browser/openFileInPreview";
import { isPreviewAvailableFor } from "~/browser/previewRuntime";
import type {
  NewProjectScriptInput,
  ProjectScriptActionResult,
} from "~/components/projectScriptEditor";
import { Button } from "~/components/ui/button";
import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";
import { Spinner } from "~/components/ui/spinner";
import { toastManager } from "~/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import { useT3ProjectFileState } from "~/hooks/useT3ProjectFileScripts";
import { useThreadPreviewState } from "~/previewStateStore";
import { buildProjectScript } from "~/projectScripts";
import { useRightPanelStore } from "~/rightPanelStore";
import { previewEnvironment } from "~/state/preview";
import { useAtomCommand } from "~/state/use-atom-command";

import { useGamePickStore } from "./gamePick";
import { waitForGameServer } from "./waitForGameServer";

const CHECK_TIMEOUT_MS = 4_000;
const START_TIMEOUT_MS = 90_000;

/** Switches the window between the chat and the running game, starting the game when needed. */
export function ModeSwitch(props: {
  readonly threadRef: ScopedThreadRef;
  readonly projectCwd: string | null;
  readonly scripts: ReadonlyArray<ProjectScript>;
  /** The browser tab that fills the window, if any. */
  readonly fullTabId: string | null;
  readonly onRunScript: (script: ProjectScript) => Promise<void>;
  readonly onAddScript: (
    input: NewProjectScriptInput,
    onActionCreated: (scriptId: string) => void,
  ) => Promise<ProjectScriptActionResult>;
}) {
  const { threadRef, fullTabId } = props;
  const { environmentId } = threadRef;
  const gt = useGT();
  const m = useMessages();
  const fileScripts = useT3ProjectFileState(environmentId, props.projectCwd).scripts;
  const openPreview = useAtomCommand(previewEnvironment.open, { reportFailure: false });
  const [starting, setStarting] = useState(false);
  const attemptRef = useRef(0);

  const { sessions } = useThreadPreviewState(threadRef);
  const target = findGameTarget(props.scripts, fileScripts);
  const gameTabId =
    target === null
      ? null
      : findGameTab(sessions, [target.url, resolveDiscoveredServerUrl(environmentId, target.url)]);
  const gameShown = fullTabId !== null && fullTabId === gameTabId;
  const pick = useGamePickStore((store) => (gameShown ? store.picks[fullTabId] : undefined));

  const fail = (error: unknown) =>
    toastManager.add({
      type: "error",
      title: gt`Could not open the game`,
      description: thrownErrorMessage(error, m) ?? gt`An unexpected error occurred.`,
    });

  const showChat = () => {
    attemptRef.current += 1;
    setStarting(false);
    const panel = useRightPanelStore.getState();
    panel.setMaximized(threadRef, false);
    panel.close(threadRef);
  };

  const showTab = (tabId: string) => {
    const panel = useRightPanelStore.getState();
    panel.openBrowser(threadRef, tabId);
    panel.setMaximized(threadRef, true);
  };

  const isRunning = (gameUrl: string) =>
    waitForGameServer({ environmentId, gameUrl, timeoutMs: CHECK_TIMEOUT_MS, once: true });

  /** The open page reconnects by itself once its stopped dev server is back. */
  const reviveGame = async (target: GameTarget) => {
    if (target.source === "project" && !(await isRunning(target.url))) {
      await props.onRunScript({ ...target.script, autoOpenPreview: false });
    }
  };

  const startGame = async (gameUrl: string, script: ProjectScript) => {
    const attempt = ++attemptRef.current;
    const superseded = () => attemptRef.current !== attempt;
    setStarting(true);
    let live = await isRunning(gameUrl);
    if (superseded()) return;
    if (!live) {
      // The tab opens below, once the server answers; opening it now would show an error page.
      await props.onRunScript({ ...script, autoOpenPreview: false });
      live = await waitForGameServer({ environmentId, gameUrl, timeoutMs: START_TIMEOUT_MS });
      if (superseded()) return;
    }
    setStarting(false);
    if (!live) {
      toastManager.add({
        type: "error",
        title: gt`The game did not start`,
        description: gt`Nothing answered at ${{ url: gameUrl }}. The terminal shows what happened.`,
      });
      return;
    }
    const opened = await openUrlInPreview({
      threadRef,
      url: resolveDiscoveredServerUrl(environmentId, gameUrl),
      openPreview,
    });
    if (opened._tag === "Failure") fail(squashAtomCommandFailure(opened));
    else if (!superseded()) useRightPanelStore.getState().setMaximized(threadRef, true);
  };

  const launchGame = (gameUrl: string, script: ProjectScript) =>
    startGame(gameUrl, script).catch((error: unknown) => {
      setStarting(false);
      fail(error);
    });

  /** A repository can name any command, so one from t3.json runs only after the user agrees. */
  const offerFileScript = (target: Extract<GameTarget, { source: "file" }>) => {
    const { script } = target;
    const input: NewProjectScriptInput = {
      name: script.name,
      command: script.command,
      icon: script.icon ?? "play",
      runOnWorktreeCreate: script.runOnWorktreeCreate ?? false,
      waitForSetup: script.runOnWorktreeCreate === true && script.async === false,
      runOnSettle: script.runOnSettle ?? false,
      stopOnSettle: script.stopOnSettle ?? false,
      previewUrl: target.url,
      autoOpenPreview: script.autoOpenPreview ?? false,
    };
    const accept = async () => {
      toastManager.close(toastId);
      let scriptId: string | null = null;
      const added = await props.onAddScript(input, (id) => {
        scriptId = id;
      });
      if (added._tag === "Failure") fail(squashAtomCommandFailure(added));
      else if (scriptId !== null) {
        await launchGame(target.url, buildProjectScript(scriptId, input));
      }
    };
    const toastId = toastManager.add({
      type: "info",
      title: gt`Start the game with this command?`,
      description: script.command,
      timeout: 0,
      actionProps: { children: gt`Start game`, onClick: () => void accept() },
    });
  };

  const showGame = () => {
    if (gameShown || starting) return;
    if (!isPreviewAvailableFor(environmentId)) {
      toastManager.add({ type: "warning", title: gt`This device cannot show the game here` });
      return;
    }
    if (target === null) {
      toastManager.add({
        type: "info",
        title: gt`This project has no game yet`,
        description: gt`Add an action with a preview URL. The game opens from there.`,
      });
      return;
    }
    if (gameTabId !== null) {
      showTab(gameTabId);
      void reviveGame(target);
    } else if (target.source === "file") offerFileScript(target);
    else void launchGame(target.url, target.script);
  };

  return (
    <>
      {pick ? (
        <SharedTooltipTrigger
          render={
            <Button
              aria-label={pick.active ? gt`Stop picking` : gt`Pick something in the game`}
              aria-pressed={pick.active}
              className="pointer-events-auto me-1 shrink-0 [-webkit-app-region:no-drag]"
              onClick={pick.toggle}
              size="icon-xs"
              variant={pick.active ? "secondary" : "ghost"}
            />
          }
          label={pick.active ? gt`Stop picking (Esc)` : gt`Pick something in the game`}
        >
          <MousePointerClickIcon />
        </SharedTooltipTrigger>
      ) : null}
      <ToggleGroup
        aria-label={gt`Window mode`}
        className="pointer-events-auto me-1 shrink-0 [-webkit-app-region:no-drag]"
        data-mode-switch={gameShown ? "game" : "chat"}
        value={gameShown ? ["game"] : fullTabId === null ? ["chat"] : []}
      >
        <ToggleGroupItem value="chat" onClick={showChat}>
          <MessageSquareIcon />
          {gt({ context: "noun, switches the window to the conversation" })`Chat`}
        </ToggleGroupItem>
        <ToggleGroupItem value="game" aria-busy={starting} onClick={showGame}>
          {starting ? <Spinner className="size-4" /> : <Gamepad2Icon />}
          {gt({ context: "noun, switches the window to the running game" })`Game`}
        </ToggleGroupItem>
      </ToggleGroup>
    </>
  );
}
