import { expect, type Locator } from "@playwright/test";

/** Properties compared to roomio (lesson 29); font size and height excluded. */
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
  | "card-pressed"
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
  "card-pressed": {
    roomioSelector: "[data-specimen='card-pressed']",
    roomioClass: "roomio-card :active (selected package)",
    interactive: false,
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
    roomioClass: "pos-roomio-label font-black text-blue-600",
    interactive: false,
  },
  "page-background": {
    roomioSelector: "body",
    roomioClass: "body",
    interactive: false,
  },
};

function normalizeBorderRadius(value: string): string {
  if (value === "50%" || value === "9999px") return "full";
  const n = parseFloat(value);
  if (!Number.isNaN(n) && (n >= 1_000_000 || n === 2_147_483_648)) return "full";
  if (/e\+?3\d/i.test(value)) return "full";
  return value.replace(/\s+/g, " ").trim();
}

export function normalizeCssValue(prop: string, value: string): string {
  if (prop === "borderRadius") {
    return normalizeBorderRadius(value);
  }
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
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) return raw;
        try {
          ctx.fillStyle = "#000000";
          ctx.fillStyle = raw;
        } catch {
          return raw;
        }
        const hex = ctx.fillStyle;
        if (typeof hex !== "string" || !hex.startsWith("#") || hex.length < 7) return raw;
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgb(${r}, ${g}, ${b})`;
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
  card: new Set(["backgroundColor"]),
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

const COLOR_DIFF_PROPS = new Set<string>([
  "backgroundColor",
  "color",
  "borderTopColor",
  "borderRightColor",
  "borderBottomColor",
  "borderLeftColor",
]);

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
  const colorProps = [
    "backgroundColor",
    "color",
    "borderTopColor",
    "borderRightColor",
    "borderBottomColor",
    "borderLeftColor",
  ] as const;
  const colorEqual: Record<string, boolean> = {};
  for (const prop of colorProps) {
    const posVal = posSnap[prop] ?? "";
    const refVal = refSnap[prop] ?? "";
    colorEqual[prop] = await posLocator.evaluate(
      (pair: { pos: string; ref: string }) => {
        const ctx = document.createElement("canvas").getContext("2d");
        if (!ctx) return pair.pos === pair.ref;
        const norm = (raw: string) => {
          if (!raw || raw === "transparent") return raw;
          try {
            ctx.fillStyle = "#000000";
            ctx.fillStyle = raw;
          } catch {
            return raw;
          }
          return ctx.fillStyle;
        };
        return norm(pair.pos) === norm(pair.ref);
      },
      { pos: posVal, ref: refVal },
    );
  }

  const mismatches = diffStyleSnapshots(refSnap, posSnap, `${label} [${state}]`, label).filter(
    (line) => {
      const prop = ROOMIO_PARITY_PROPS.find((k) => line.includes(` · ${k}:`));
      if (prop && COLOR_DIFF_PROPS.has(prop) && colorEqual[prop] === true) return false;
      return true;
    },
  );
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

async function readSettledVisual(locator: Locator): Promise<{ transform: string; boxShadow: string }> {
  await locator.evaluate(async (el) => {
    for (let i = 0; i < 6; i += 1) {
      const running = el.getAnimations().filter((animation) => animation.playState === "running");
      if (running.length === 0) return;
      await Promise.all(running.map((animation) => animation.finished.catch(() => undefined)));
    }
  });
  return locator.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { transform: cs.transform, boxShadow: cs.boxShadow };
  });
}

/** Selected card transform and box-shadow match roomio-card :active. */
export async function assertSelectedMatchesRoomioActive(
  refLocator: Locator,
  posLocator: Locator,
): Promise<void> {
  const refPage = refLocator.page();
  const box = await refLocator.boundingBox();
  expect(box, "roomio :active specimen must have a box").not.toBeNull();
  await refPage.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await refPage.mouse.down();
  const refStyle = await readSettledVisual(refLocator);
  await refPage.mouse.up();

  const posStyle = await readSettledVisual(posLocator);

  expect(posStyle.transform, "selected package transform").toBe(refStyle.transform);
  expect(posStyle.boxShadow, "selected package box-shadow").toBe(refStyle.boxShadow);
  expect(posStyle.boxShadow, "roomio :active shadow removed").toBe("none");
  expect(posStyle.transform, "roomio :active must translate, not none").not.toBe("none");
}