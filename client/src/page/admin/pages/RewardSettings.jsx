import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { URL } from "@/Common/api";

const numericSettings = [
  ["spendPerPoint", "Eligible spend for one point (INR)", 1000000],
  ["referralPoints", "Points for a qualifying referral", 100000],
  ["redemptionPaise", "Voucher value per point (paise)", 10000],
];
const config = { withCredentials: true, timeout: 12000 };
const endpoint = `${URL}/admin/rewards`;

export default function RewardSettings() {
  const [settings, setSettings] = useState(null);
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setFailure("");
    axios.get(endpoint, { ...config, signal: controller.signal }).then(({ data }) => setSettings(data.settings))
      .catch(error => {
        if (!controller.signal.aborted) setFailure(error.response?.data?.error || "Could not load rewards settings.");
      });
    return () => controller.abort();
  }, [attempt]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const body = { enabled: settings.enabled };
      for (const [key] of numericSettings) body[key] = Number(settings[key]);
      const { data } = await axios.put(endpoint, body, config);
      setSettings(data.settings);
      toast.success("Rewards settings saved");
    } catch (error) {
      toast.error(error.response?.data?.error || "Could not save rewards settings.");
    } finally {
      setSaving(false);
    }
  }

  return <main className="space-y-5 p-4 text-gray-900 md:p-7">
    <Link to="/admin/settings" className="text-sm underline">Settings</Link>
    <h1 className="text-2xl font-bold">Rewards and referrals</h1>
    {failure && <p role="alert">{failure} <button className="rounded border bg-white px-3 py-1" onClick={() => setAttempt(value => value + 1)}>Retry</button></p>}
    {!settings && !failure && <p role="status">Loading rewards settings…</p>}
    {settings && <form onSubmit={save} className="max-w-2xl space-y-4 rounded-xl border border-gray-200 bg-white p-5">
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={settings.enabled} disabled={saving} onChange={event => setSettings({ ...settings, enabled: event.target.checked })} />
        Enable the rewards program
      </label>
      <p className="text-sm text-gray-600">Points become available after a paid order is delivered and the seven-day return window ends. Rates apply when points are awarded. Set referral points to zero to turn off referrals.</p>
      {numericSettings.map(([key, label, max]) => (
        <label key={key} className="flex flex-col gap-1 text-sm">
          {label}
          <input className="rounded border border-gray-300 px-3 py-2" type="number" min="0" max={max} required
            disabled={saving} value={settings[key]} onChange={event => setSettings({ ...settings, [key]: event.target.value })} />
        </label>
      ))}
      <button type="submit" className="rounded border bg-black px-4 py-2 font-semibold" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button>
    </form>}
  </main>;
}
