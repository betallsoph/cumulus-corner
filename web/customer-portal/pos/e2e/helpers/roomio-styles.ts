import { expect, type Locator } from "@playwright/test";

/** Các thuộc tính so với roomio (bài 29); bỏ cỡ chữ và chiều cao. */
export const ROOMIO_PARITY_PROPS = [
  "backgroundColor",
  "color",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "borderTopColor",
  "borderRightColor",
  "borderBottomColor",
  "borderLeftColor",
  "borderTopStyle",
  "borderRadius",
  "boxShadow",
  "fontFamily",
  "fontWeight",
  "transitionProperty",
  "transitionDuration",
  "transitionTimingFunction",
  "transform",
  "opacity",
] as const;

export type RoomioVisualState = "normal" | "tap-sink" | "tap-bounce" | "hover";

export type RoomioStyleSnapshot = Record<(typeof ROOMIO_PARITY_PROPS)[number], string>;

const SKIP_PROPS = new Set<string>();

export type RoomioSpecimenKind =
  | "primary-button"
  | "white-button"
  | "card"
  | "blue-card"
  | "tab-inactive"
  | "tab-active"
  | "segmented-control"
  | "segmented-indicator"
  | "window"
  | "window-bar"
  | "window-dot"
  | "keypad-key"
  | "consent"
  | "badge"
  | "page-background";

export const ROOMIO_CONTRACT: Record<
  RoomioSpecimenKind,
  { roomioSelector: string; roomioClass: string; interactive: boolean }
> = {
  "primary-button": {
    roomioSelector: "#button .roomio-button",
    roomioClass: "roomio-button",
    interactive: true,
  },
  "white-button": {
    roomioSelector: "#button .roomio-button-white",
    roomioClass: "roomio-button-white",
    interactive: true,
  },
  card: {
    roomioSelector: "#card .roomio-card",
    roomioClass: "roomio-card",
    interactive: true,
  },
  "blue-card": {
    roomioSelector: "#card .roomio-blue-card",
    roomioClass: "roomio-blue-card",
    interactive: true,
  },
  "tab-inactive": {
    roomioSelector: "#tab .roomio-tab:not(.roomio-tab-active)",
    roomioClass: "roomio-tab",
    interactive: true,
  },
  "tab-active": {
    roomioSelector: "#tab .roomio-tab-active",
    roomioClass: "roomio-tab-active",
    interactive: true,
  },
  "segmented-control": {
    roomioSelector: "#tab .segmented-control.segmented-control-2",
    roomioClass: "segmented-control",
    interactive: false,
  },
  "segmented-indicator": {
    roomioSelector: "[data-specimen='segmented-indicator']",
    roomioClass: "segmented-control-indicator",
    interactive: false,
  },
  window: {
    roomioSelector: "#chrome .roomio-window",
    roomioClass: "roomio-window",
    interactive: false,
  },
  "window-bar": {
    roomioSelector: "#chrome .roomio-window-bar",
    roomioClass: "roomio-window-bar",
    interactive: false,
  },
  "window-dot": {
    roomioSelector: "#chrome .roomio-window-dot",
    roomioClass: "roomio-window-dot",
    interactive: false,
  },
  "keypad-key": {
    roomioSelector: "[data-specimen='keypad-key']",
    roomioClass: "roomio-button-white",
    interactive: true,
  },
  consent: {
    roomioSelector: "[data-specimen='consent']",
    roomioClass:
      "settings-export label + tenant/messages important-flag checkbox (Tailwind trong roomio layout.css)",
    interactive: true,
  },
  badge: {
    roomioSelector: "[data-specimen='badge']",
    roomioClass: "text-sm font-black text-blue-600",
    interactive: false,
  },
  "page-background": {
    roomioSelector: "body",
    roomioClass: "body",
    interactive: false,
  },
};

export function normalizeCssValue(prop: string, value: string): string {
  if (prop === "transform") {
    if (value === "none") return "none";
    const scale = value.match(/^matrix\(([\d.]+),\s*0,\s*0,\s*([\d.]+),\s*0,\s*0\)$/);
    if (scale && scale[1] === scale[2] && Math.abs(parseFloat(scale[1]) - 1) < 0.001) {
      return "none";
    }
  }
  if (prop === "boxShadow" && (value === "none" || value === "")) return "none";
  if (prop.startsWith("border") && value.endsWith("px")) {
    const n = parseFloat(value);
    if (!Number.isNaN(n)) return `${n}px`;
  }
  if (prop === "opacity" && value !== "") {
    const n = parseFloat(value);
    if (!Number.isNaN(n)) return n.toFixed(3).replace(/\.?0+$/, "") || "0";
  }
  return value.replace(/\s+/g, " ").trim();
}

export async function readComputedStyles(
  locator: Locator,
  state: RoomioVisualState,
): Promise<RoomioStyleSnapshot> {
  await locator.waitFor({ state: "attached" });
  if (state === "hover") {
    await locator.hover({ force: true });
  }
  const props = [...ROOMIO_PARITY_PROPS];
  return locator.evaluate(
    (el, { props: p, state: st }) => {
      const node = el as HTMLElement;
      if (st === "tap-sink") node.classList.add("tap-sink");
      if (st === "tap-bounce") node.classList.add("tap-bounce");
      const cs = getComputedStyle(node);
      const out: Record<string, string> = {};
      const colorProps = new Set([
        "backgroundColor",
        "color",
        "borderTopColor",
        "borderRightColor",
        "borderBottomColor",
        "borderLeftColor",
      ]);
      const canon = (prop: string, raw: string): string => {
        if (!colorProps.has(prop) || !raw || raw === "transparent") return raw;
        const el = document.createElement("span");
        const cssName = prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
        el.style.setProperty(cssName, raw);
        document.documentElement.appendChild(el);
        const resolved = getComputedStyle(el).getPropertyValue(cssName).trim();
        el.remove();
        return resolved || raw;
      };
      for (const key of p) {
        const raw = cs[key as keyof CSSStyleDeclaration] as string;
        out[key] = canon(key, raw);
      }
      if (st === "tap-sink") node.classList.remove("tap-sink");
      if (st === "tap-bounce") node.classList.remove("tap-bounce");
      return out as Record<(typeof p)[number], string>;
    },
    { props, state },
  );
}

const EXCLUDE_PROPS: Partial<Record<RoomioSpecimenKind, Set<string>>> = {
  "segmented-indicator": new Set(["transform"]),
};

export function diffStyleSnapshots(
  ref: RoomioStyleSnapshot,
  actual: RoomioStyleSnapshot,
  label: string,
  kind?: RoomioSpecimenKind,
): string[] {
  const mismatches: string[] = [];
  const skip = kind ? EXCLUDE_PROPS[kind] : undefined;
  for (const prop of ROOMIO_PARITY_PROPS) {
    if (SKIP_PROPS.has(prop)) continue;
    if (skip?.has(prop)) continue;
    const a = normalizeCssValue(prop, actual[prop] ?? "");
    const b = normalizeCssValue(prop, ref[prop] ?? "");
    if (a !== b) {
      mismatches.push(`${label} · ${prop}: POS=${a} · roomio=${b}`);
    }
  }
  return mismatches;
}

export async function assertStyleParity(
  refLocator: Locator,
  posLocator: Locator,
  label: RoomioSpecimenKind,
  state: RoomioVisualState,
): Promise<void> {
  const [refSnap, posSnap] = await Promise.all([
    readComputedStyles(refLocator, state),
    readComputedStyles(posLocator, state),
  ]);
  const mismatches = diffStyleSnapshots(refSnap, posSnap, `${label} [${state}]`, label);
  expect(mismatches, mismatches.join("\n")).toEqual([]);
}

export const INTERACTIVE_STATES: RoomioVisualState[] = [
  "normal",
  "tap-sink",
  "tap-bounce",
  "hover",
];

export const STATIC_STATES: RoomioVisualState[] = ["normal"];

export function statesFor(kind: RoomioSpecimenKind): RoomioVisualState[] {
  return ROOMIO_CONTRACT[kind].interactive ? INTERACTIVE_STATES : STATIC_STATES;
}