import type { ViewStyle } from "react-native";

interface Insets {
  readonly top: number;
  readonly left: number;
  readonly right: number;
}

/** Room for a 36pt button where the device has no camera cutout to sit beside. */
const MIN_BAR = 44;
const SIDE = 20;

/** The buttons take the strip beside the camera: above the game upright, at its left sideways. */
export function gameLayout(
  window: { readonly width: number; readonly height: number },
  insets: Insets,
): { readonly screen: ViewStyle; readonly bar: ViewStyle; readonly showLabel: boolean } {
  const sideways = window.width > window.height;
  const size = Math.max(sideways ? insets.left : insets.top, MIN_BAR);
  const bar: ViewStyle = { alignItems: "center", justifyContent: "space-between" };
  return sideways
    ? {
        screen: { flexDirection: "row" },
        bar: { ...bar, width: size, paddingVertical: SIDE },
        showLabel: false,
      }
    : {
        screen: { flexDirection: "column" },
        bar: { ...bar, height: size, flexDirection: "row", paddingHorizontal: SIDE },
        showLabel: true,
      };
}
