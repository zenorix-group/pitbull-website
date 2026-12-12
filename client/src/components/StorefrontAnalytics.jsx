import { useEffect, useLayoutEffect, useState } from "react";
import { rewrittenPaths } from "@/lib/slug";
import { useLocation } from "react-router-dom";
import {
  analyticsAvailable, analyticsSettingsEvent, isAnalyticsPage, readAnalyticsChoice, saveAnalyticsChoice, updateAnalytics,
} from "@/lib/analytics";

export default function StorefrontAnalytics({ storefront }) {
  const location = useLocation();
  const [choice, setChoice] = useState(readAnalyticsChoice);
  const [open, setOpen] = useState(false);
  const measurable = storefront && isAnalyticsPage(location);

  useEffect(() => {
    if (!analyticsAvailable) return;
    const requestSettings = () => setOpen(true);
    const sync = () => setChoice(readAnalyticsChoice());
    window.addEventListener(analyticsSettingsEvent, requestSettings);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(analyticsSettingsEvent, requestSettings);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useLayoutEffect(() => {
    if (rewrittenPaths.delete(location.pathname)) return;
    if (analyticsAvailable) updateAnalytics(choice, storefront);
  }, [choice, storefront, location.pathname, location.search, location.hash]);

  if (!analyticsAvailable || !storefront || (!open && (choice || !measurable))) return null;

  const choose = value => {
    saveAnalyticsChoice(value);
    setChoice(value);
    setOpen(false);
  };
  return <aside aria-label="Analytics preferences" className="fixed bottom-4 right-4 left-4 z-40 max-w-md space-y-3 rounded-2xl border border-zinc-700 bg-zinc-950 p-4 text-sm text-white shadow-xl sm:left-auto">
    <h2 className="font-semibold">Analytics preferences</h2>
    <p className="text-zinc-300">Allow us to measure visits and shopping activity with our analytics providers. You can change your choice in the footer.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="pb-btn rounded-full border border-zinc-600 px-4 py-2" onClick={() => choose("decline")}>Continue without analytics</button>
      <button type="button" className="pb-btn rounded-full bg-lime-300 px-4 py-2 font-semibold text-black" onClick={() => choose("allow")}>Allow analytics</button>
    </div>
  </aside>;
}
