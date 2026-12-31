import { useNavigation, type StaticScreenProps } from "@react-navigation/native";
import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { useGT } from "gt-react-native";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppActivityIndicator } from "../components/ui/AppActivityIndicator";
import { SymbolView, type AppSymbolName } from "../components/ui/AppSymbol";
import { AppText } from "../components/ui/AppText";
import { EmptyState } from "../components/ui/EmptyState";
import { localPreviewUrlForDevice } from "../features/browser/browserTabs";
import { TunnelWebView, type TunnelWebViewRef } from "../features/browser/TunnelWebView";
import { useEnvironmentPreviewTunnelOff } from "../state/entities";
import { gameLayout } from "./gameLayout";
import { waitForGameServer } from "./waitForGameServer";

const START_TIMEOUT_MS = 90_000;

type GameState = "starting" | "playing" | "stopped";

/**
 * The game with the screen to itself. The way back to the chat sits beside the camera, where no
 * game can draw anyway, so the game keeps the whole safe area.
 */
export function GameRouteScreen({
  route,
}: StaticScreenProps<{ readonly environmentId: string; readonly url: string }>) {
  const gt = useGT();
  const navigation = useNavigation();
  const environmentId = EnvironmentId.make(route.params.environmentId);
  const gameUrl = localPreviewUrlForDevice(route.params.url);
  const tunnelOff = useEnvironmentPreviewTunnelOff(environmentId);
  const layout = gameLayout(useWindowDimensions(), useSafeAreaInsets());
  const webView = useRef<TunnelWebViewRef>(null);
  const [state, setState] = useState<GameState>("starting");
  const [attempt, setAttempt] = useState(0);
  const [reason, setReason] = useState<string | null>(null);

  const retry = () => {
    setReason(null);
    setState("starting");
    setAttempt((count) => count + 1);
  };

  const problem = tunnelOff
    ? {
        title: gt`This computer does not share its games`,
        detail: gt`Its preview tunnel is off. Turn it on there to play here.`,
      }
    : gameUrl === null
      ? { title: gt`Could not open the game`, detail: route.params.url }
      : state === "stopped"
        ? {
            title: gt`The game did not start`,
            detail:
              reason ??
              gt`Nothing answered at ${{ url: gameUrl }}. The terminal shows what happened.`,
            retry,
          }
        : null;

  return (
    <View className="flex-1 bg-black" style={layout.screen}>
      <View style={layout.bar}>
        <BarButton
          icon="bubble.left"
          label={gt({ context: "noun, switches the window to the conversation" })`Chat`}
          showLabel={layout.showLabel}
          onPress={() => navigation.goBack()}
        />
        <BarButton
          icon="arrow.clockwise"
          label={gt`Restart the game`}
          onPress={() => (state === "playing" ? void webView.current?.reload() : retry())}
        />
      </View>
      {problem ? (
        <View className="flex-1 items-center justify-center bg-screen">
          <EmptyState
            variant="plain"
            title={problem.title}
            detail={problem.detail}
            {...(problem.retry ? { actionLabel: gt`Try again`, onAction: problem.retry } : {})}
          />
        </View>
      ) : gameUrl === null ? null : state === "starting" ? (
        <Starting
          key={attempt}
          environmentId={environmentId}
          gameUrl={gameUrl}
          onSettled={(live) => setState(live ? "playing" : "stopped")}
        />
      ) : (
        <TunnelWebView
          key={attempt}
          ref={webView}
          className="flex-1"
          environmentId={environmentId}
          url={gameUrl}
          onNavigationChange={() => {}}
          onLoadError={(failure) => {
            setReason(failure.description || null);
            setState("stopped");
          }}
        />
      )}
    </View>
  );
}

/** Waits for the computer's dev server, which may just have been started. */
function Starting(props: {
  readonly environmentId: EnvironmentId;
  readonly gameUrl: string;
  readonly onSettled: (live: boolean) => void;
}) {
  const gt = useGT();
  const { environmentId, gameUrl } = props;
  const settled = useEffectEvent(props.onSettled);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- watches the computer's local servers for as long as this waits
  useEffect(() => {
    let left = false;
    void waitForGameServer({ environmentId, gameUrl, timeoutMs: START_TIMEOUT_MS }).then((live) => {
      if (!left) settled(live);
    });
    return () => {
      left = true;
    };
  }, [environmentId, gameUrl]);
  return (
    <View className="flex-1 items-center justify-center gap-3">
      <AppActivityIndicator color="#ffffff" />
      <AppText className="text-sm text-white">{gt`Starting the game…`}</AppText>
    </View>
  );
}

function BarButton(props: {
  readonly icon: AppSymbolName;
  readonly label: string;
  readonly showLabel?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      hitSlop={8}
      onPress={props.onPress}
      className="h-9 min-w-9 flex-row items-center justify-center gap-1.5 rounded-full bg-white/15 px-2.5 active:opacity-60"
    >
      <SymbolView name={props.icon} size={15} tintColor="#ffffff" />
      {props.showLabel ? (
        <AppText className="font-t3-medium text-xs text-white">{props.label}</AppText>
      ) : null}
    </Pressable>
  );
}
