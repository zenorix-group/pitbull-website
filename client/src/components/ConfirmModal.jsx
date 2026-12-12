import React, { useEffect, useId, useRef } from "react";
import { AlertTriangle, ClipboardCheck, X } from "lucide-react";

const ConfirmModal = ({ title, positiveAction, negativeAction, description, type = "confirmation" }) => {
  const titleId = useId();
  const descriptionId = useId();
  const closeButton = useRef(null);
  const cancelButton = useRef(null);
  const confirmButton = useRef(null);
  const danger = type === "danger";
  const warning = type === "warning";
  const Icon = danger || warning ? AlertTriangle : ClipboardCheck;
  const iconStyle = danger
    ? "bg-[#3b2325] text-[#ffb5b8]"
    : warning
      ? "bg-[#382d1d] text-[#f5ce89]"
      : "bg-[#292f23] text-[#cfecaa]";

  useEffect(() => {
    const previousFocus = document.activeElement;
    cancelButton.current?.focus({ preventScroll: true });
    return () => previousFocus?.focus({ preventScroll: true });
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      negativeAction();
    } else if (event.key === "Tab") {
      const first = closeButton.current;
      const last = confirmButton.current;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#070a0d]/75 p-4 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) negativeAction();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        onKeyDown={handleKeyDown}
        className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl border border-[#3a4046] bg-[#191d21] text-[#f4f6f7] shadow-[0_24px_72px_rgba(0,0,0,0.5)]"
      >
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 p-5 sm:gap-4 sm:p-6">
          <span className={`grid h-10 w-10 place-items-center rounded-xl ${iconStyle}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="self-center">
            <h2 id={titleId} className="text-lg font-semibold leading-snug">{title}</h2>
            {description && (
              <p id={descriptionId} className="mt-1.5 text-sm leading-relaxed text-[#bbc1c7]">
                {description}
              </p>
            )}
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={negativeAction}
            aria-label="Close confirmation"
            className="grid h-9 w-9 place-items-center rounded-lg text-[#bbc1c7] hover:bg-[#30363d] hover:text-[#f4f6f7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cfecaa]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-[#343a40] bg-[#15191d] px-5 py-4 sm:px-6">
          <button
            ref={cancelButton}
            type="button"
            onClick={negativeAction}
            className="pb-btn min-h-10 rounded-lg border border-[#515961] bg-[#22272c] px-4 text-sm font-semibold text-[#f4f6f7] hover:bg-[#30363d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cfecaa]"
          >
            Cancel
          </button>
          <button
            ref={confirmButton}
            type="button"
            onClick={positiveAction}
            className={`pb-btn min-h-10 rounded-lg px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
              danger
                ? "bg-[#a8303c] text-white hover:bg-[#ba3c48] focus-visible:outline-[#ffb5b8]"
                : "bg-[#c5ee91] text-[#17200d] hover:bg-[#d7f6ad] focus-visible:outline-[#cfecaa]"
            }`}
          >
            Confirm
          </button>
        </div>
      </section>
    </div>
  );
};

export default ConfirmModal;
