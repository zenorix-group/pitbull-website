import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { URL } from "../../Common/api";

const config = { withCredentials: true, timeout: 12000 };
export const recoveryTokenKey = "pitbull_recovery_token";

function read(key) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

function write(key, value) {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch { /* Checkout still works without browser storage. */ }
}

function newKey() {
  return Array.from(window.crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, "0")).join("");
}

export function useCartRecovery({ active, scope, userId, requestBody, hasItems, email, paying }) {
  const storageKey = `pitbull_cart_reminder_${userId || "guest"}`;
  const [availability, setAvailability] = useState(false);
  const [choice, setChoice] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const revision = useRef(Date.now());
  const attempt = useRef(null);
  const generateRevision = () => {
    revision.current = Math.max(Date.now(), revision.current + 1);
    return revision.current;
  };
  const current = choice?.storageKey === storageKey ? choice : null;
  const enabled = active && availability;
  const endpoint = `${URL}/${scope}/checkout/recovery`;

  useEffect(() => {
    const key = read(storageKey);
    setChoice(key ? { storageKey, key, consent: true } : null);
  }, [storageKey]);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    axios.get(`${URL}/public/checkout/recovery`, { ...config, signal: controller.signal })
      .then(({ data }) => setAvailability(data.enabled === true))
      .catch(() => {});
    return () => controller.abort();
  }, [active]);

  useEffect(() => {
    if (!enabled || !hasItems || !current?.consent || paying || (scope === "public" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email?.trim() || ""))) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const captured = { ...JSON.parse(requestBody), email, key: current.key, consent: true, revision: generateRevision() };
      attempt.current = captured.key;
      axios.post(endpoint, captured, { ...config, signal: controller.signal })
        .then(() => setFeedback({ key: captured.key, text: "Reminder saved." }))
        .catch(error => {
          if (!controller.signal.aborted) setFeedback({
            key: captured.key, text: error.response?.data?.error || "Could not save your reminder.",
          });
        });
    }, 400);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [enabled, hasItems, current, paying, scope, email, requestBody, endpoint]);

  async function setConsent(consent) {
    const key = current?.key || newKey();
    setChoice({ storageKey, key, consent });
    write(storageKey, consent ? key : null);
    setFeedback(null);
    if (!consent && (attempt.current === key || current?.consent)) {
      try {
        await axios.post(`${endpoint}/cancel`, { key, revision: generateRevision() }, config);
      } catch {
        setFeedback({ key, text: "Could not cancel the reminder. Tick the option and untick it to retry." });
      }
    }
  }

  function finish() {
    write(storageKey, null);
    write(recoveryTokenKey, null);
  }

  return {
    enabled, consent: Boolean(current?.consent), toggle: setConsent,
    feedback: feedback?.key === current?.key ? feedback?.text : "",
    paymentFields: () => ({ recoveryKey: current?.key, recoveryToken: read(recoveryTokenKey) }),
    finish,
  };
}
