import { useEffect, useState } from "react";
import { slideSec } from "../config";
import { t, type Lang } from "../i18n";
import type { PosStatus } from "../api/types";
import { Button } from "../components/Button";
import { RoomioWindow } from "../components/RoomioWindow.tsx";
import { kioskScreenStyle } from "../kioskLayout.ts";

const SAMPLE_COUNT = 4;

const idleRootStyle = {
  ...kioskScreenStyle,
  padding: "10px 16px 12px",
  gap: 10,
} as const;

const idleStageStyle = {
  position: "relative" as const,
  flex: "1 1 auto",
  minHeight: 0,
  overflow: "hidden",
};

/** Full kiosk row width (overrides .pos-idle__starts 520px) so landscape labels fit one line. */
const idleStartsStyle = {
  maxWidth: "100%",
  width: "100%",
} as const;

/**
 * Roomio InvoiceDetailModal: whitespace-nowrap on labels.
 * lineHeight 64px matches min-height so e2e assertSingleLine (scrollHeight / lineHeight) ≤ 1.
 */
const idleStartButtonStyle = {
  whiteSpace: "nowrap",
  lineHeight: "64px",
} as const;

export interface IdleScreenProps {
  lang: Lang;
  queue: PosStatus["queue"] | undefined;
  onStartVi: () => void;
  onStartEn: () => void;
}

function queueLine(lang: Lang, queue: PosStatus["queue"] | undefined): string | null {
  if (queue === undefined) return null;
  if (queue === null) return null;
  if (queue.groupsWaiting <= 0) return t(lang, "idle.queueEmpty");
  if (queue.groupsWaiting === 1) {
    return t(lang, "idle.queueOne", { m: String(queue.estimatedMinutes) });
  }
  return t(lang, "idle.queue", {
    n: String(queue.groupsWaiting),
    m: String(queue.estimatedMinutes),
  });
}

export function IdleScreen({ lang, queue, onStartVi, onStartEn }: IdleScreenProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reducedMotion) return;
    let id: ReturnType<typeof setInterval> | undefined;

    const start = () => {
      if (id != null) return;
      id = window.setInterval(() => {
        setSlideIndex((i) => (i + 1) % SAMPLE_COUNT);
      }, slideSec * 1000);
    };
    const stop = () => {
      if (id != null) {
        window.clearInterval(id);
        id = undefined;
      }
    };
    const onVis = () => {
      if (document.hidden) stop();
      else start();
    };

    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [reducedMotion]);

  const queueText = queueLine(lang, queue);

  return (
    <div className="pos-idle" style={idleRootStyle}>
      <RoomioWindow
        className="pos-idle__stage-wrap"
        style={{ flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column" }}
      >
        <div className="pos-idle__stage" style={idleStageStyle} aria-hidden="true">
          {Array.from({ length: SAMPLE_COUNT }, (_, i) => (
            <img
              key={i}
              className={`pos-idle__slide${i === (reducedMotion ? 0 : slideIndex) ? " pos-idle__slide--on" : ""}`}
              src={`${import.meta.env.BASE_URL}samples/sample-${i + 1}.svg`}
              alt=""
              decoding="async"
            />
          ))}
        </div>
      </RoomioWindow>
      <div className="pos-idle__overlay" style={{ flexShrink: 0, padding: "8px 0 0" }}>
        <p className="pos-shop">{t(lang, "shopName")}</p>
        {queueText ? <p className="pos-idle__queue">{queueText}</p> : null}
        <div className="pos-idle__starts" style={idleStartsStyle}>
          <Button block style={idleStartButtonStyle} onClick={onStartVi}>
            {t(lang, "idle.startVi")}
          </Button>
          <Button block style={idleStartButtonStyle} variant="secondary" onClick={onStartEn}>
            {t(lang, "idle.startEn")}
          </Button>
        </div>
      </div>
    </div>
  );
}