import { useState } from "react";
import { copy } from "../copy.ts";
import { noteMaxLength } from "../config.ts";
import { ApiError } from "../api/errors.ts";

export function ConfirmDialog({
  open,
  title,
  needsNote,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  needsNote: boolean;
  onConfirm: (note: string | null) => Promise<void>;
  onClose: () => void;
}) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const disabled = needsNote && note.trim().length === 0;

  return (
    <div className="roomio-window-overlay" role="dialog" aria-modal="true">
      <div className="roomio-window p-6 max-w-md w-full">
        <h2 className="text-lg font-semibold mb-4">{title}</h2>
        {needsNote && (
          <label className="block text-sm mb-2">
            {copy.noteLabel}
            <textarea
              className="roomio-input w-full mt-1 min-h-[80px]"
              maxLength={noteMaxLength}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        )}
        {error && <p className="text-danger text-sm mb-2">{error}</p>}
        <div className="flex gap-2 justify-end mt-4">
          <button type="button" className="roomio-button-white" onClick={onClose}>
            {copy.dialogCancel}
          </button>
          <button
            type="button"
            className="roomio-button"
            disabled={disabled || busy}
            onClick={() => {
              setBusy(true);
              void onConfirm(needsNote ? note.trim() : null)
                .then(() => onClose())
                .catch((e) => {
                  if (e instanceof ApiError) {
                    if (e.kind === "conflict") setError(copy.errorConflict);
                    else if (e.kind === "invalid") setError(e.message || copy.errorInvalid);
                    else if (e.kind === "notFound") setError(copy.errorNotFound);
                    else if (e.kind === "unauthorized") setError(copy.unauthorized);
                    else setError(copy.errorRetry);
                  } else setError(copy.errorRetry);
                })
                .finally(() => setBusy(false));
            }}
          >
            {copy.dialogConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}