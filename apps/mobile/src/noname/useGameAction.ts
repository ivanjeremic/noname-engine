import { useNavigation } from "@react-navigation/native";
import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { AuthFilesystemReadScope, AuthTerminalReadScope } from "@t3tools/contracts/auth";
import type { ProjectScript } from "@t3tools/contracts/project";
import { T3_PROJECT_FILE_NAME } from "@t3tools/contracts/t3ProjectFile";
import { findGameTarget } from "@t3tools/shared/gameTarget";
import {
  projectScriptCwd,
  projectScriptRuntimeEnv,
  projectScriptTerminalInput,
} from "@t3tools/shared/projectScripts";
import { parseT3ProjectFile } from "@t3tools/shared/t3ProjectFile";
import { nextTerminalId } from "@t3tools/shared/terminalLabels";
import { useGT, useMessages } from "gt-react-native";
import { useState } from "react";

import type { AppBarAction } from "../components/ui/AppBar.types";
import * as Dialog from "../components/ui/Dialog";
import type { TerminalMenuSession } from "../features/terminal/terminalMenu";
import { uuidv4 } from "../lib/uuid";
import { useProject } from "../state/entities";
import { projectEnvironment } from "../state/projects";
import { useEnvironmentQuery } from "../state/query";
import { readEnvironmentScope, useEnvironmentScope } from "../state/session";
import { terminalEnvironment } from "../state/terminal";
import { useAtomCommand } from "../state/use-atom-command";
import { waitForGameServer } from "./waitForGameServer";

const CHECK_TIMEOUT_MS = 4_000;

/** The header button that opens the running game, starting it first when needed. */
export function useGameAction(props: {
  readonly thread: EnvironmentThreadShell | undefined;
  readonly scripts: ReadonlyArray<ProjectScript>;
  readonly terminalSessions: ReadonlyArray<TerminalMenuSession>;
  readonly canOperateTerminal: boolean;
}): AppBarAction | null {
  const { thread } = props;
  const gt = useGT();
  const m = useMessages();
  const navigation = useNavigation();
  const [opening, setOpening] = useState(false);
  const openTerminal = useAtomCommand(terminalEnvironment.open, { reportFailure: false });
  const writeTerminal = useAtomCommand(terminalEnvironment.write, { reportFailure: false });
  const project = useProject(
    thread ? scopeProjectRef(thread.environmentId, thread.projectId) : null,
  );
  const worktreePath = thread?.worktreePath ?? null;
  const cwd = project?.workspaceRoot
    ? projectScriptCwd({ project: { cwd: project.workspaceRoot }, worktreePath })
    : null;
  const canReadFiles = useEnvironmentScope(thread?.environmentId ?? null, AuthFilesystemReadScope);
  const file = useEnvironmentQuery(
    thread && cwd !== null && canReadFiles
      ? projectEnvironment.readFile({
          environmentId: thread.environmentId,
          input: { cwd, relativePath: T3_PROJECT_FILE_NAME, allowMissing: true },
        })
      : null,
  ).data;
  const fileScripts =
    file && file.exists !== false && !file.truncated
      ? (parseT3ProjectFile(file.contents)?.scripts ?? [])
      : [];
  const target = findGameTarget(props.scripts, fileScripts);
  if (!thread || !project || cwd === null || target === null) return null;
  const { environmentId } = thread;

  const show = () => navigation.navigate("ThreadGame", { environmentId, url: target.url });

  const start = async () => {
    const canList = readEnvironmentScope(environmentId, AuthTerminalReadScope);
    const terminalId = nextTerminalId(
      props.terminalSessions.map((session) => session.terminalId),
      canList ? undefined : uuidv4(),
    );
    const opened = await openTerminal({
      environmentId,
      input: {
        threadId: thread.id,
        terminalId,
        cwd,
        worktreePath,
        env: projectScriptRuntimeEnv({ project: { cwd: project.workspaceRoot }, worktreePath }),
        stopOnSettle: target.script.stopOnSettle ?? false,
      },
    });
    if (opened._tag === "Failure") throw squashAtomCommandFailure(opened);
    const written = await writeTerminal({
      environmentId,
      input: {
        threadId: thread.id,
        terminalId,
        data: projectScriptTerminalInput(target.script.command),
      },
    });
    if (written._tag === "Failure") throw squashAtomCommandFailure(written);
    show();
  };

  const fail = (error: unknown) =>
    Dialog.alert(gt`Could not open the game`, errorDisplayMessage(error, m) ?? String(error));

  const open = async () => {
    const live = await waitForGameServer({
      environmentId,
      gameUrl: target.url,
      timeoutMs: CHECK_TIMEOUT_MS,
      once: true,
    });
    if (live) return show();
    if (!props.canOperateTerminal) {
      return Dialog.alert(
        gt`The game is not running`,
        gt`You are not allowed to start it on this computer.`,
      );
    }
    if (target.source === "project") return start();
    // A repository can name any command, so one from t3.json runs only after the user agrees.
    await Dialog.confirm({
      title: gt`Start the game with this command?`,
      message: target.script.command,
      confirmText: gt`Start game`,
      onConfirm: () => void start().catch(fail),
    });
  };

  return {
    accessibilityLabel: gt`Play the game`,
    icon: "gamecontroller",
    loading: opening,
    disabled: opening,
    separateBackground: false,
    onPress: () => {
      setOpening(true);
      void open()
        .catch(fail)
        .finally(() => setOpening(false));
    },
  };
}
