import type { CSSProperties, ReactNode } from "react";

export interface RoomioWindowProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** Roomio window chrome — decorative dots, no extra copy. */
export function RoomioWindow({ children, className = "", style }: RoomioWindowProps) {
  return (
    <div className={`roomio-window${className ? ` ${className}` : ""}`} style={style}>
      <div className="roomio-window-bar">
        <div className="roomio-window-dots" aria-hidden="true">
          <span className="roomio-window-dot bg-red-200" />
          <span className="roomio-window-dot bg-yellow-200" />
          <span className="roomio-window-dot bg-green-200" />
        </div>
      </div>
      {children}
    </div>
  );
}