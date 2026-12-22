import React, { useEffect, useState } from "react";
import Preloader from "./Preloader";

// Keeps the loader on screen for a minimum time after the page first opens (measured from page load),
// then fades it out. The app mounts underneath, so it keeps loading in the meantime.
const MIN_MS = 2200;
const FADE_MS = 450;

export default function Splash() {
  const [phase, setPhase] = useState(() => (performance.now() >= MIN_MS ? "done" : "show"));
  useEffect(() => {
    if (phase !== "show") return undefined;
    const fade = setTimeout(() => setPhase("fade"), Math.max(0, MIN_MS - performance.now()));
    return () => clearTimeout(fade);
  }, [phase]);
  useEffect(() => {
    if (phase !== "fade") return undefined;
    const done = setTimeout(() => setPhase("done"), FADE_MS);
    return () => clearTimeout(done);
  }, [phase]);
  if (phase === "done") return null;
  return <div className={`pb-splash${phase === "fade" ? " is-fading" : ""}`}><Preloader /></div>;
}
