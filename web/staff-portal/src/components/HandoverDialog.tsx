import { copy } from "../copy.ts";
import { clockTime, pinGrouped } from "../format.ts";
import type { Handover } from "../api/types.ts";

export function HandoverDialog({
  handover,
  onClose,
}: {
  handover: Handover | null;
  onClose: () => void;
}) {
  if (!handover) return null;

  return (
    <div className="roomio-window-overlay" role="dialog" aria-modal="true">
      <div className="roomio-window p-6 max-w-lg w-full">
        <div className="staff-code-xl">{handover.queueNumber}</div>
        <div className="text-sm mt-2">{copy.handoverQueue}</div>
        <div className="staff-pin-xl mt-6" data-testid="handover-pin">
          {pinGrouped(handover.pin)}
        </div>
        <div className="text-sm mt-2">{copy.handoverPin}</div>
        <div className="mt-4 text-sm">{copy.handoverExpires(clockTime(handover.expiresAt))}</div>
        <button type="button" className="roomio-button mt-6 w-full" onClick={onClose}>
          {copy.action.handedOver}
        </button>
      </div>
    </div>
  );
}