import React, { useEffect } from "react";

// Full-screen loader that matches the one in index.html (shared .pb-pre styles), used while a page or the admin panel loads.
// The first one appears at once so it continues straight from the static loader; later ones (page-to-page) fade in
// after a short delay so quick navigations never flash it.
export default function Preloader({ label = "Loading PITBULL", compact = false }) {
  const first = typeof window !== "undefined" && !window.__pbReady;
  useEffect(() => () => { window.__pbReady = true; }, []);
  const timing = first ? "" : " pb-pre--late";
  if (compact) {
    return <div className={`pb-pre-inline${timing}`} role="status" aria-label={label}><div className="pb-pre-bar" aria-hidden="true" />Loading</div>;
  }
  return (
    <div className={`pb-pre${timing}`} role="status" aria-live="polite" aria-label={label}>
      <img className="pb-pre-logo" src="/images/home-v2/pitbull-logo.webp" alt="PITBULL" width="190" height="52" />
      <div className="pb-pre-bar" aria-hidden="true" />
      <p className="pb-pre-tag">Engineered for better safety</p>
    </div>
  );
}
