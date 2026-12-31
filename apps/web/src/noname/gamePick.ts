import { useEffect } from "react";
import { create } from "zustand";

interface GamePick {
  readonly active: boolean;
  readonly toggle: () => void;
}

/** Game mode hides the browser bar, so the bar's annotate button is offered to the Chat/Game switch. */
export const useGamePickStore = create<{ readonly picks: Readonly<Record<string, GamePick>> }>(
  () => ({ picks: {} }),
);

export function useOfferGamePick(
  tabId: string | null | undefined,
  active: boolean,
  toggle: (() => void) | null,
): void {
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- registers this tab's picker for as long as its view is mounted
  useEffect(() => {
    if (!tabId || !toggle) return;
    const pick = { active, toggle };
    useGamePickStore.setState(({ picks }) => ({ picks: { ...picks, [tabId]: pick } }));
    return () =>
      useGamePickStore.setState(({ picks }) => {
        if (picks[tabId] !== pick) return { picks };
        const { [tabId]: _gone, ...rest } = picks;
        return { picks: rest };
      });
  }, [tabId, active, toggle]);
}
