import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";

/*
 * In-app replacement for window.confirm() in the admin panel.
 *
 *   if (!(await confirmDialog({ title: "Delete announcement?", message: "…" }))) return;
 *
 * Resolves true when the user confirms, false on Cancel / Esc / backdrop click.
 * <ConfirmDialogHost /> is mounted once in the admin layout (Dashboard.jsx).
 */
let showDialog = null;

export function confirmDialog({
  title = "Are you sure?",
  message = "",
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  tone = "danger", // "danger" (red, delete) or "primary" (lime, approve)
} = {}) {
  // Fallback if the host is not mounted (should not happen inside the admin layout).
  if (!showDialog) return Promise.resolve(window.confirm(message || title));
  return new Promise((resolve) => showDialog({ title, message, confirmLabel, cancelLabel, tone, resolve }));
}

export function ConfirmDialogHost() {
  const [dialog, setDialog] = useState(null);
  const confirmRef = useRef(null);
  const cancelRef = useRef(null);

  useEffect(() => {
    showDialog = setDialog;
    return () => {
      if (showDialog === setDialog) showDialog = null;
    };
  }, []);

  const close = (result) => {
    dialog?.resolve(result);
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return undefined;
    // Focus Cancel for destructive actions so Enter never deletes by accident.
    (dialog.tone === "danger" ? cancelRef : confirmRef).current?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog]);

  if (!dialog) return null;
  const danger = dialog.tone === "danger";
  const Icon = danger ? AlertTriangle : CheckCircle2;

  return (
    <div className="pitbull-confirm-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close(false)}>
      <div
        className={`pitbull-confirm ${danger ? "is-danger" : "is-primary"}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="pitbull-confirm-title"
        aria-describedby={dialog.message ? "pitbull-confirm-message" : undefined}
      >
        <button type="button" className="pitbull-confirm-close" onClick={() => close(false)} aria-label="Close">
          <X size={16} aria-hidden="true" />
        </button>
        <span className="pitbull-confirm-icon" aria-hidden="true">
          <Icon size={24} />
        </span>
        <h2 id="pitbull-confirm-title">{dialog.title}</h2>
        {dialog.message && <p id="pitbull-confirm-message">{dialog.message}</p>}
        <div className="pitbull-confirm-actions">
          <button ref={cancelRef} type="button" className="pitbull-confirm-cancel" onClick={() => close(false)}>
            {dialog.cancelLabel}
          </button>
          <button ref={confirmRef} type="button" className="pitbull-confirm-ok" onClick={() => close(true)}>
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
