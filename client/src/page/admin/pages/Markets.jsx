import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Save, Trash2 } from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";
import { URL } from "@/Common/api";

const input = "w-full rounded-lg border border-gray-300 px-3 py-2";
const button = "inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50";
const newMarket = () => ({
  country: "", currency: "INR", exchangeRate: 1, shippingMethod: "flat", shippingPrice: "",
  freeShippingAt: "", taxRate: "", taxMode: "exclusive", taxOnShipping: false, postalRequired: true,
});
const numericFields = ["exchangeRate", "shippingPrice", "taxRate"];

function MarketField({ label, children }) {
  return <label className="flex flex-col gap-1 text-sm text-gray-800">
    {label}
    {children}
  </label>;
}

function serializeMarket(market) {
  const result = { ...market };
  for (const key of numericFields) result[key] = Number(market[key]);
  result.freeShippingAt = market.freeShippingAt === "" ? null : Number(market.freeShippingAt);
  return result;
}

export default function Markets() {
  const [markets, setMarkets] = useState([]);
  const [currencies, setCurrencies] = useState([]);
  const [shiprocketReady, setShiprocketReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const endpoint = `${URL}/admin/markets`;

  const setSettings = (data) => {
    setCurrencies(data.currencies);
    setShiprocketReady(data.shiprocketReady);
    setMarkets(data.markets.map(market => ({ ...market, freeShippingAt: market.freeShippingAt ?? "" })));
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    axios.get(endpoint, { withCredentials: true, signal: controller.signal, timeout: 10000 })
      .then(({ data }) => setSettings(data))
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure.response?.data?.error || "Could not load markets.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt, endpoint]);

  function change(index, field, value) {
    setMarkets(current => current.map((market, position) => {
      if (position !== index) return market;
      const updated = { ...market, [field]: value };
      if (updated.currency === "INR") updated.exchangeRate = 1;
      if (updated.country !== "IN" || updated.currency !== "INR") updated.shippingMethod = "flat";
      if (updated.shippingMethod !== "flat") updated.postalRequired = true;
      return updated;
    }));
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await axios.put(endpoint, { markets: markets.map(serializeMarket) }, {
        withCredentials: true, timeout: 12000,
      });
      setSettings(data);
      toast.success("Market settings saved");
    } catch (failure) {
      toast.error(failure.response?.data?.error || "Could not save market settings.");
    } finally {
      setSaving(false);
    }
  }

  return <main className="space-y-5 p-4 text-gray-900 md:p-7">
    <header className="space-y-2">
      <Link to="/admin/settings" className="text-sm underline">Settings</Link>
      <h1 className="text-2xl font-bold">Delivery markets</h1>
      <p className="max-w-3xl text-sm text-gray-600">Set the checkout currency, shipping and tax for each delivery country. Catalog prices are stored in INR. Enter the amount of the checkout currency per ₹1.</p>
    </header>
    {loading && <p role="status">Loading delivery markets…</p>}
    {error && <div role="alert" className="flex flex-wrap items-center gap-3">
      <p>{error}</p><button className={`${button} bg-white`} onClick={() => setAttempt(value => value + 1)}>Retry</button>
    </div>}
    {!error && !loading && <form onSubmit={save} className="space-y-4">
      {markets.map((market, index) => {
        const countryField = (event) => change(index, "country", event.target.value.toUpperCase());
        const update = (key) => (event) => change(index, key, event.target.value);
        const toggle = (key) => (event) => change(index, key, event.target.checked);
        const postcodeShipping = market.shippingMethod !== "flat";
        return <fieldset key={index} disabled={saving} className="space-y-4 rounded-xl border border-gray-200 bg-white p-4">
          <legend className="px-2 font-semibold">{market.country || "New market"}</legend>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MarketField label="Country code">
              <input className={input} placeholder="IN" pattern="[A-Z]{2}" maxLength={2} required value={market.country} onChange={countryField} />
            </MarketField>
            <MarketField label="Checkout currency">
              <select className={input} value={market.currency} onChange={update("currency")}>
                {currencies.map(currency => <option key={currency}>{currency}</option>)}
              </select>
            </MarketField>
            <MarketField label="Exchange rate from INR">
              <input className={input} type="number" min="0.000001" max="1000" step="0.000001" required
                disabled={market.currency === "INR"} value={market.exchangeRate} onChange={update("exchangeRate")} />
            </MarketField>
            <MarketField label="Shipping method">
              <select className={input} value={market.shippingMethod} onChange={update("shippingMethod")}>
                <option value="flat">Flat rate</option>
                {market.country === "IN" && market.currency === "INR" && <option value="india-postcode">Existing India postcode rates</option>}
                {market.country === "IN" && market.currency === "INR" && <option value="shiprocket" disabled={!shiprocketReady}>
                  {shiprocketReady ? "Shiprocket live rates" : "Shiprocket requires server configuration"}
                </option>}
              </select>
            </MarketField>
            {!postcodeShipping && <>
              <MarketField label={`Shipping charge (${market.currency})`}>
                <input className={input} type="number" min="0" max="1000000" step="0.01" required value={market.shippingPrice} onChange={update("shippingPrice")} />
              </MarketField>
              <MarketField label={`Free shipping subtotal (${market.currency})`}>
                <input className={input} type="number" min="0.01" max="1000000" step="0.01" placeholder="No threshold"
                  value={market.freeShippingAt} onChange={update("freeShippingAt")} />
              </MarketField>
            </>}
            <MarketField label="Tax rate (%)">
              <input className={input} type="number" min="0" max="100" step="0.01" required value={market.taxRate} onChange={update("taxRate")} />
            </MarketField>
            <MarketField label="Tax calculation">
              <select className={input} value={market.taxMode} onChange={update("taxMode")}>
                <option value="exclusive">Add to total</option>
                <option value="inclusive">Included in price</option>
              </select>
            </MarketField>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={market.taxOnShipping} onChange={toggle("taxOnShipping")} /> Tax applies to shipping</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={market.postalRequired} disabled={postcodeShipping} onChange={toggle("postalRequired")} /> Require postal code</label>
            <button type="button" className={`${button} bg-white`} disabled={markets.length === 1}
              onClick={() => setMarkets(current => current.filter((_, position) => position !== index))}>
              <Trash2 size={16} /> Remove market
            </button>
          </div>
        </fieldset>;
      })}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${button} bg-white`} disabled={saving || markets.length >= 60}
          onClick={() => setMarkets(current => [...current, newMarket()])}><Plus size={16} /> Add market</button>
        <button type="submit" className={`${button} bg-black`} disabled={saving}>
          <Save size={16} /> {saving ? "Saving…" : "Save markets"}
        </button>
      </div>
    </form>}
  </main>;
}
