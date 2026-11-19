import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { URL } from "@/Common/api";
import "./profile-page.css";

const config = { withCredentials: true, timeout: 12000 };
const endpoint = `${URL}/user/rewards`;
const labels = { purchase: "Order reward", referral: "Referral reward", redemption: "Voucher redemption" };
const rupees = amount => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount);

export default function Rewards() {
  const [account, setAccount] = useState(null);
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [points, setPoints] = useState("");
  const [busy, setBusy] = useState(false);
  const redemption = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    setFailure("");
    axios.get(endpoint, { ...config, signal: controller.signal }).then(({ data }) => setAccount(data))
      .catch(error => {
        if (!controller.signal.aborted) setFailure(error.response?.data?.error || "Could not load your rewards.");
      });
    return () => controller.abort();
  }, [attempt]);

  async function copy(value, success) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(success);
    } catch {
      toast.error("Copy the code or link from the page.");
    }
  }

  async function redeem(event) {
    event.preventDefault();
    if (busy) return;
    if (redemption.current?.points !== points) {
      const bytes = window.crypto.getRandomValues(new Uint8Array(16));
      const key = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
      redemption.current = { points, key };
    }
    setBusy(true);
    try {
      const { data } = await axios.post(`${endpoint}/redeem`, { points: Number(points), redemptionKey: redemption.current.key }, config);
      toast.success(`Voucher created: ${data.voucher.code}`);
      redemption.current = null;
      setPoints("");
      setAttempt(value => value + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || "Could not redeem these points.");
    } finally {
      setBusy(false);
    }
  }

  const shareLink = account?.referralCode && new window.URL(`/register?ref=${account.referralCode}`, window.location.origin).href;
  return <main className="profile-page">
    <section className="profile-shell space-y-6">
      <nav className="profile-tabs" aria-label="Account navigation">
        <Link to="/dashboard/profile">Profile</Link><Link to="/my-orders">My orders</Link>
        <Link to="/dashboard/rewards" className="is-active" aria-current="page">Rewards</Link>
      </nav>
      <div className="profile-heading-row"><h1>Rewards</h1>{account && <span className="profile-order-pill">{account.points.toLocaleString()} points</span>}</div>
      {failure && <p role="alert">{failure} <button type="button" className="profile-outline-button" onClick={() => setAttempt(value => value + 1)}>Retry</button></p>}
      {!account && !failure && <p role="status">Loading your rewards…</p>}
      {account && <>
        <section className="profile-panel space-y-4">
          <h2>Use your points</h2>
          {account.settings.enabled ? <>
            <p>Earn one point per {rupees(account.settings.spendPerPoint)} of eligible spend after delivery and the return window. Turn points into a voucher for your next order.</p>
            <form onSubmit={redeem} className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-2">Points to redeem
                <input className="w-44 rounded border border-zinc-600 bg-zinc-900 p-2 text-white" type="number" min="1" max={account.points} required
                  disabled={!account.points || busy} value={points} onChange={event => setPoints(event.target.value)} />
              </label>
              <button className="profile-lime-button disabled:opacity-50" disabled={!account.points || busy || !points}>
                {busy ? "Creating…" : `Create voucher · ${rupees(Number(points) * account.settings.redemptionPaise / 100)}`}
              </button>
            </form>
          </> : <p>The rewards program is currently paused. Your existing vouchers are listed below.</p>}
          {account.vouchers.length > 0 && <ul className="space-y-3">
            {account.vouchers.map(voucher => <li key={voucher.code} className="profile-wide-row">
              <div><code>{voucher.code}</code><strong>{rupees(voucher.value)}</strong></div>
              <button type="button" onClick={() => copy(voucher.code, "Voucher copied")}>Copy code</button>
            </li>)}
          </ul>}
        </section>
        {shareLink && <section className="profile-panel space-y-4">
          <h2>Refer a friend</h2>
          <p>Share this link with someone new to PITBULL. You earn {account.settings.referralPoints} points after their first qualifying order passes the return window.</p>
          <div className="flex flex-wrap items-center gap-3">
            <code>{account.referralCode}</code>
            <button type="button" className="profile-outline-button" onClick={() => copy(shareLink, "Referral link copied")}>Copy referral link</button>
          </div>
        </section>}
        <section className="profile-panel space-y-4">
          <h2>Recent activity</h2>
          {!account.activity.length && <p>No rewards activity yet.</p>}
          {account.activity.length > 0 && <ul className="space-y-3">
            {account.activity.map(entry => <li key={entry._id} className="profile-wide-row">
              <div>{labels[entry.type]}{entry.type === "purchase" && entry.order?.orderId ? ` · #${entry.order.orderId}` : ""}
                <span>{new Date(entry.createdAt).toLocaleDateString()}</span></div>
              <strong>{entry.points > 0 ? "+" : ""}{entry.points}</strong>
            </li>)}
          </ul>}
        </section>
      </>}
    </section>
  </main>;
}
