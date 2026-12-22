import { useSyncExternalStore } from "react";

// Lets a page that draws its own header/footer (e.g. the 404 page, which has no fixed route) hide the app-level ones.
let forced = false;
const listeners = new Set();

export function setForcedOwnChrome(value) {
  if (forced === value) return;
  forced = value;
  listeners.forEach((listener) => listener());
}

export function useForcedOwnChrome() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    () => forced,
  );
}
