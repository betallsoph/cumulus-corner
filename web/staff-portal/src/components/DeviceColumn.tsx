import { copy } from "../copy.ts";
import { clockTime } from "../format.ts";
import { screenLabel } from "../orders.ts";
import type { DeviceStatus } from "../api/types.ts";

export function DeviceColumn({
  devices,
  onReset,
}: {
  devices: DeviceStatus[];
  onReset: (device: DeviceStatus) => void;
}) {
  return (
    <section className="staff-column" data-testid="device-column">
      <h2 className="staff-column__title">{copy.columnIpads}</h2>
      <div className="staff-column__scroll">
        {devices.map((d) => (
          <div key={d.id} className="roomio-card p-4 mb-3" data-testid={`device-${d.id}`}>
            <div className="font-medium">{d.name}</div>
            <div className={d.online ? "" : "staff-topbar__conn--off"}>
              {d.online ? copy.deviceOnline : copy.deviceOffline}
            </div>
            {d.screen && (
              <div className="text-sm mt-1">
                {screenLabel(d.screen)}
              </div>
            )}
            {d.orderCode && (
              <div className="text-sm">{d.orderCode}</div>
            )}
            {d.lastSeenAt && (
              <div className="text-sm tabular">{clockTime(d.lastSeenAt)}</div>
            )}
            {d.build && <div className="text-xs text-gray-500">{d.build}</div>}
            {d.resetPending && (
              <div className="text-sm mt-1">{copy.deviceResetPending}</div>
            )}
            <button
              type="button"
              className="roomio-button-white mt-3 w-full"
              disabled={d.resetPending}
              onClick={() => onReset(d)}
            >
              {copy.action.resetIpad}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}