import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { URL } from "../../Common/api";

// A guest payment whose server confirmation has not finished yet. Kept per tab so a
// refresh or closed confirmation request cannot lead to the same cart being paid twice.
const PENDING_KEY = "pitbull_pending_guest_payment";
let inFlight = null;

export function readPendingPayment() {
  try {
    const value = JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null");
    return typeof value?.razorpay_order_id === "string" ? value : null;
  } catch {
    return null;
  }
}

export function savePendingPayment(response) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({
      razorpay_order_id: response.razorpay_order_id,
      razorpay_payment_id: response.razorpay_payment_id,
      razorpay_signature: response.razorpay_signature,
    }));
  } catch {
    // Storage can be unavailable (private mode); confirmation still proceeds.
  }
}

export function clearPendingPayment() {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing stored.
  }
}

export function clearGuestCart() {
  try {
    localStorage.removeItem("guest_cart");
  } catch {
    // Nothing stored.
  }
  window.dispatchEvent(new Event("guest_cart_updated"));
}

export function orderIdOf(order) {
  return order?._id || order?.orderId;
}

export function confirmationPath(order) {
  const id = orderIdOf(order);
  return id ? `/order-confirmation?${new URLSearchParams({ order: String(id) })}` : "/order-confirmation";
}

export function confirmationState(order, paid, authenticated) {
  return {
    ...order, orderId: order.orderId || order._id, items: paid.items,
    subtotal: paid.subtotal, discount: paid.discount, email: order.address?.email, authenticated,
  };
}

/**
 * On cart/checkout mount, re-checks a guest payment that was submitted but never
 * confirmed in this tab. The guest verify endpoint is idempotent: it returns the
 * existing order when one was already created for this Razorpay order.
 */
export function usePendingGuestPayment(enabled) {
  const navigate = useNavigate();
  const [status, setStatus] = useState(() => (enabled && readPendingPayment() ? "checking" : "idle"));

  useEffect(() => {
    const pending = enabled ? readPendingPayment() : null;
    if (!pending) {
      setStatus("idle");
      return;
    }
    let active = true;
    setStatus("checking");
    inFlight ||= axios.post(`${URL}/public/guest-razor-verify`, pending, { withCredentials: true, timeout: 20000 })
      .finally(() => { inFlight = null; });
    inFlight.then(({ data }) => {
      clearPendingPayment();
      clearGuestCart();
      if (!active) return;
      setStatus("idle");
      navigate(confirmationPath(data.order), { replace: true, state: confirmationState(data.order, data.quote, false) });
    }).catch(error => {
      const code = error.response?.status;
      // 400/404: the payment reference is invalid or no checkout exists — nothing was charged here.
      if (code === 400 || code === 404) {
        clearPendingPayment();
        if (active) setStatus("idle");
        return;
      }
      // Payment may be captured but not yet confirmed (409), or the server is unreachable.
      if (active) setStatus("unconfirmed");
    });
    return () => { active = false; };
  }, [enabled, navigate]);

  const dismiss = () => {
    clearPendingPayment();
    clearGuestCart();
    setStatus("idle");
  };

  return { status, dismiss };
}
