import type { Plugin } from "vite-plus";

export const BRAND_NAME = "noname-engine";
const UPSTREAM_NAME = "T3 Code";

const APP_SOURCE =
  /[\\/](?:apps[\\/](?:web|desktop)|packages[\\/][^\\/]+)[\\/]src[\\/].*\.(?:tsx?|json)$/;

const rename = (text: string) => text.replaceAll(UPSTREAM_NAME, BRAND_NAME);

const TELEMETRY_SOURCE = /[\\/]packages[\\/]contracts[\\/]src[\\/]settings\.ts$/;
const TELEMETRY_DEFAULT = 'DEFAULT_TELEMETRY_TIER: TelemetryTier = "minimal"';

/** Usage tracking reports to T3, who did not make this app, so it starts switched off. */
function telemetryOff(code: string): string {
  if (!code.includes(TELEMETRY_DEFAULT)) {
    throw new Error("noname/brand.ts: upstream moved DEFAULT_TELEMETRY_TIER; switch it off again.");
  }
  return code.replace(TELEMETRY_DEFAULT, TELEMETRY_DEFAULT.replace("minimal", "off"));
}

/**
 * Puts our name and defaults over the upstream ones while bundling, so upstream files stay as they
 * are and merges stay small. Tests run unrenamed because upstream asserts on its own name.
 */
export function brandPlugin(): Plugin {
  return {
    name: "noname:brand",
    enforce: "pre",
    transform(code, id) {
      const file = id.split("?")[0] ?? id;
      if (file.includes("node_modules") || !APP_SOURCE.test(file)) return null;
      if (TELEMETRY_SOURCE.test(file)) return { code: rename(telemetryOff(code)), map: null };
      return code.includes(UPSTREAM_NAME) ? { code: rename(code), map: null } : null;
    },
    transformIndexHtml: { order: "post", handler: rename },
  };
}
