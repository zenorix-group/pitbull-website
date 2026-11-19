import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { URL } from "../../Common/api";
import { getCart } from "../../redux/actions/user/cartActions";
import { recoveryTokenKey } from "./useCartRecovery";
import "./profile-page.css";

const config = { withCredentials: true, timeout: 12000 };
const incomingLinkKey = "pitbull_recovery_link";

function incomingLink() {
  const fragment = window.location.hash.slice(1);
  const unsubscribe = fragment.startsWith("unsubscribe-");
  const token = unsubscribe ? fragment.slice("unsubscribe-".length) : fragment;
  if (/^[a-f0-9]{64}$/.test(token)) return { token, unsubscribe };
  if (fragment) return {};
  try { return { token: sessionStorage.getItem(incomingLinkKey) }; } catch { return {}; }
}

export default function RecoverCart() {
  const [link] = useState(incomingLink);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector(state => state.user.user);
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [unsubscribed, setUnsubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const scope = user ? "user" : "public";

  useEffect(() => {
    if (!link.token) return;
    if (!link.unsubscribe) {
      try { sessionStorage.setItem(incomingLinkKey, link.token); } catch { /* The open link can still be used. */ }
    }
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [link]);

  useEffect(() => {
    if (!link.token || link.unsubscribe) return;
    const controller = new AbortController();
    setFailure(null);
    setData(null);
    axios.post(`${URL}/${scope}/checkout/recovery/load`, { token: link.token }, { ...config, signal: controller.signal })
      .then(({ data: recovery }) => { if (!controller.signal.aborted) setData(recovery); })
      .catch(error => {
        if (!controller.signal.aborted) setFailure({
          status: error.response?.status, message: error.response?.data?.error || "Could not load this cart.",
        });
      });
    return () => controller.abort();
  }, [link, scope, user?._id, attempt]);

  async function unsubscribe() {
    setBusy(true);
    setFailure(null);
    try {
      await axios.post(`${URL}/public/checkout/recovery/unsubscribe`, { token: link.token }, config);
      setUnsubscribed(true);
    } catch (error) {
      setFailure({ message: error.response?.data?.error || "Could not stop this reminder. Try again." });
    } finally {
      setBusy(false);
    }
  }

  function openCart() {
    try {
      if (!data.accountCart) {
        localStorage.setItem("guest_cart", JSON.stringify(data.items));
        window.dispatchEvent(new Event("guest_cart_updated"));
      }
      try {
        sessionStorage.setItem(recoveryTokenKey, link.token);
        sessionStorage.removeItem(incomingLinkKey);
      } catch { /* The cart itself can still be opened. */ }
      dispatch(getCart());
      navigate("/cart");
    } catch {
      setFailure({ message: "This browser could not save your cart. Allow site storage and try again." });
    }
  }

  return <main className="profile-page">
    <section className="profile-shell space-y-5">
      <h1 className="text-3xl font-bold">{link.unsubscribe ? "Cart reminder preferences" : "Recover your cart"}</h1>
      <div className="profile-panel space-y-4">
        {!link.token && <p role="alert">Open the link from your cart reminder email.</p>}
        {failure && <p role="alert">{failure.message}</p>}
        {link.unsubscribe && link.token && (unsubscribed ? <p role="status">Reminders for this cart are off.</p> :
          <button type="button" className="profile-lime-button disabled:opacity-50" disabled={busy} onClick={unsubscribe}>
            {busy ? "Updating…" : "Stop reminders for this cart"}
          </button>)}
        {!link.unsubscribe && link.token && !data && !failure && <p role="status">Loading your saved cart…</p>}
        {!link.unsubscribe && failure?.status === 401 && <Link className="profile-lime-button" to="/login?redirect=%2Frecover-cart">Sign in to view your cart</Link>}
        {!link.unsubscribe && failure && !failure.status && <button type="button" className="profile-outline-button" onClick={() => setAttempt(value => value + 1)}>Retry</button>}
        {data?.accountCart && <button type="button" className="profile-lime-button" onClick={openCart}>Open my cart</button>}
        {data?.items && <>
          <ul className="space-y-2">
            {data.items.map((item, index) => <li key={index}>{item.product.name} × {item.quantity}</li>)}
          </ul>
          {data.unavailable > 0 && <p>Some saved items are no longer available.</p>}
          {user ? <p>This cart was saved as a guest. Open the email link in a browser where you’re signed out to restore it.</p> :
            <button type="button" className="profile-lime-button" onClick={openCart}>Replace this browser’s cart with saved items</button>}
        </>}
        <div><Link className="profile-outline-button" to="/cart">View current cart</Link></div>
      </div>
    </section>
  </main>;
}
