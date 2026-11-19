import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { URL } from "@/Common/api";

const endpoint = `${URL}/admin/cart-recovery`;
const config = { withCredentials: true, timeout: 12000 };
const states = [["pending", "Waiting"], ["sent", "Reminders sent"], ["purchased", "Purchased"], ["failed", "Delivery failures"], ["unsubscribed", "Unsubscribed"]];

export default function CartRecoverySettings() {
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    axios.get(endpoint, { ...config, signal: controller.signal }).then(({ data }) => {
      setData(data);
      setSettings(data.settings);
    }).catch(failure => {
      if (!controller.signal.aborted) setError(failure.response?.data?.error || "Could not load cart recovery settings.");
    });
    return () => controller.abort();
  }, [attempt]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await axios.put(endpoint, {
        enabled: settings.enabled,
        delayHours: settings.delayHours === "" || settings.delayHours === null ? null : Number(settings.delayHours),
      }, config);
      setSettings(data.settings);
      toast.success("Cart recovery settings saved");
      setAttempt(value => value + 1);
    } catch (failure) {
      toast.error(failure.response?.data?.error || "Could not save cart recovery settings.");
    } finally {
      setSaving(false);
    }
  }

  return <main className="space-y-5 p-4 text-gray-900 md:p-7">
    <Link to="/admin/settings" className="text-sm underline">Settings</Link>
    <h1 className="text-2xl font-bold">Abandoned cart recovery</h1>
    {error && <p role="alert">{error} <button type="button" className="rounded border bg-white px-3 py-1" onClick={() => setAttempt(value => value + 1)}>Retry</button></p>}
    {!data && !error && <p role="status">Loading cart recovery…</p>}
    {data && <>
      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Recent checkout activity</h2>
          <button type="button" className="rounded border bg-white px-3 py-1 text-sm" onClick={() => setAttempt(value => value + 1)}>Refresh</button>
        </div>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {states.map(([key, label]) => <div key={key} className="rounded-xl border border-gray-200 bg-white p-4">
            <dt className="text-sm text-gray-600">{label}</dt><dd className="text-xl font-semibold">{data.counts[key] || 0}</dd>
          </div>)}
        </dl>
      </section>
      <form onSubmit={save} className="max-w-2xl space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={settings.enabled} disabled={saving} onChange={event => setSettings({ ...settings, enabled: event.target.checked })} />
          Enable checkout reminders
        </label>
        <p className="text-sm text-gray-600">Send one email to customers who request a reminder at checkout. Customers who purchase or opt out are skipped.</p>
        {!data.smtpReady && <p role="status">Set the storefront URL, SMTP host and sender address before enabling reminders.</p>}
        <label className="flex max-w-xs flex-col gap-1 text-sm">
          Delay after checkout activity (hours)
          <input className="rounded border border-gray-300 px-3 py-2" type="number" min="1" max="168" required={settings.enabled}
            disabled={saving} value={settings.delayHours ?? ""} onChange={event => setSettings({ ...settings, delayHours: event.target.value })} />
        </label>
        <button type="submit" className="rounded border bg-black px-4 py-2 font-semibold" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button>
      </form>
    </>}
  </main>;
}
