import { useState } from "react";
import { copy } from "../copy.ts";
import { money } from "../format.ts";
import { packageTierBgClass } from "../packageTier.ts";
import type { Catalog } from "../api/types.ts";

export function ManualTicketDialog({
  open,
  catalog,
  onCreate,
  onClose,
}: {
  open: boolean;
  catalog: Catalog | null;
  onCreate: (packageId: string, people: number, note: string | null) => Promise<void>;
  onClose: () => void;
}) {
  const [packageId, setPackageId] = useState<string | null>(null);
  const [people, setPeople] = useState(2);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  if (!open || !catalog) return null;

  const pkg = catalog.packages.find((p) => p.id === packageId);
  const amount = pkg?.priceVnd ?? 0;

  return (
    <div className="roomio-window-overlay" role="dialog" aria-modal="true">
      <div className="roomio-window p-6 max-w-lg w-full" data-testid="manual-ticket-dialog">
        <h2 className="text-lg font-semibold mb-4">{copy.manualTitle}</h2>
        <div className="staff-package-btns">
          {[...catalog.packages]
            .sort((a, b) => a.tier - b.tier)
            .map((p) => {
              const bg = packageTierBgClass(p.tier);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`roomio-button-white px-4 py-3 ${bg ?? ""} ${packageId === p.id ? "ring-2 ring-blue-500" : ""}`}
                  onClick={() => setPackageId(p.id)}
                >
                  {p.name.vi}
                </button>
              );
            })}
        </div>
        <div className="mt-4">
          <span className="text-sm">{copy.manualPeople}</span>
          <div className="flex gap-2 mt-1">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                type="button"
                className={people === n ? "roomio-button px-3" : "roomio-button-white px-3"}
                onClick={() => setPeople(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4">
          <span className="text-sm">{copy.manualAmount}</span>
          <div className="font-medium text-lg mt-1">{money(amount)}</div>
        </div>
        <label className="block text-sm mt-4">
          {copy.noteLabel}
          <textarea
            className="roomio-input w-full mt-1 min-h-[60px]"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="flex gap-2 justify-end mt-4">
          <button type="button" className="roomio-button-white" onClick={onClose}>
            {copy.dialogCancel}
          </button>
          <button
            type="button"
            className="roomio-button"
            disabled={!packageId || busy}
            onClick={() => {
              if (!packageId) return;
              setBusy(true);
              void onCreate(packageId, people, note.trim() || null)
                .then(onClose)
                .finally(() => setBusy(false));
            }}
          >
            {copy.action.createManual}
          </button>
        </div>
      </div>
    </div>
  );
}