import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEvent,
} from "react";

export interface PosPeoplePickerProps {
  maxPeople: number;
  people: number | null;
  onSelectPeople: (n: number) => void;
  "aria-labelledby": string;
}

function segmentedColumnClass(maxPeople: number): string {
  if (maxPeople === 8) return "segmented-control-8";
  if (maxPeople === 4) return "segmented-control-4";
  if (maxPeople === 2) return "segmented-control-2";
  return "";
}

export function PosPeoplePicker({
  maxPeople,
  people,
  onSelectPeople,
  "aria-labelledby": ariaLabelledBy,
}: PosPeoplePickerProps) {
  const controlRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [controlPulse, setControlPulse] = useState(false);
  const [indicatorReady, setIndicatorReady] = useState(false);

  const activeOptionRef = useCallback((): HTMLButtonElement | null => {
    if (people == null || people < 1 || people > maxPeople) return null;
    return optionRefs.current[people - 1] ?? null;
  }, [people, maxPeople]);

  const updateSegmentedIndicator = useCallback(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });

    const control = controlRef.current;
    const activeButton = activeOptionRef();
    if (!control || !activeButton) return;

    if (activeButton.offsetParent === control) {
      control.style.setProperty("--segmented-x", `${activeButton.offsetLeft}px`);
      control.style.setProperty("--segmented-w", `${activeButton.offsetWidth}px`);
    } else {
      const track = control.getBoundingClientRect();
      const btn = activeButton.getBoundingClientRect();
      const x = btn.left - track.left - control.clientLeft;
      control.style.setProperty("--segmented-x", `${x}px`);
      control.style.setProperty("--segmented-w", `${btn.width}px`);
    }

    if (!indicatorReady) {
      void control.offsetWidth;
      requestAnimationFrame(() => {
        setIndicatorReady(true);
      });
    }
  }, [activeOptionRef, indicatorReady]);

  const handleControlPulseEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.animationName === "segmented-control-pulse") {
      setControlPulse(false);
    }
  };

  const selectPeople = (n: number) => {
    if (n !== people) setControlPulse(true);
    onSelectPeople(n);
  };

  useLayoutEffect(() => {
    void updateSegmentedIndicator();
  }, [people, maxPeople, updateSegmentedIndicator]);

  useEffect(() => {
    const onResize = () => {
      void updateSegmentedIndicator();
    };
    window.addEventListener("resize", onResize);
    void updateSegmentedIndicator();
    return () => window.removeEventListener("resize", onResize);
  }, [updateSegmentedIndicator]);

  useEffect(() => {
    const control = controlRef.current;
    if (!control) return;

    const observer = new ResizeObserver(() => {
      void updateSegmentedIndicator();
    });
    observer.observe(control);
    return () => observer.disconnect();
  }, [updateSegmentedIndicator]);

  const columnClass = segmentedColumnClass(maxPeople);
  const needsInlineGrid = columnClass === "";

  return (
    <div
      ref={controlRef}
      className={[
        "segmented-control",
        "pos-people__grid",
        "w-full",
        columnClass,
        controlPulse ? "segmented-control-pulse" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      role="tablist"
      aria-labelledby={ariaLabelledBy}
      onAnimationEnd={handleControlPulseEnd}
      style={
        needsInlineGrid
          ? { gridTemplateColumns: `repeat(${maxPeople}, minmax(0, 1fr))` }
          : undefined
      }
    >
      <div
        className={[
          "segmented-control-indicator",
          indicatorReady ? "segmented-control-indicator--ready" : "segmented-control-indicator--unready",
        ].join(" ")}
        aria-hidden="true"
      />
      {Array.from({ length: maxPeople }, (_, i) => i + 1).map((n) => {
        const selected = people === n;
        return (
          <button
            key={n}
            ref={(el) => {
              optionRefs.current[n - 1] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            className={`segmented-control-option pos-people__btn tabular${selected ? " pos-people__btn--on" : ""}`}
            onClick={() => selectPeople(n)}
          >
            <span className="segmented-control-option-label">{n}</span>
          </button>
        );
      })}
    </div>
  );
}