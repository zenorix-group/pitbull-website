import { useEffect, useState } from "react";
import axios from "axios";
import { Download } from "lucide-react";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { URL } from "@/Common/api";

const tabs = { sales: "Sales", customers: "Customers", inventory: "Inventory" };
const control = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900";
const button = `${control} inline-flex items-center gap-2 font-semibold disabled:opacity-50`;
const number = (value) => new Intl.NumberFormat().format(value ?? 0);
const money = (value, currency) => `${currency} ${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const today = () => new Date().toISOString().slice(0, 10);
const dates = () => ({ from: new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10), to: today() });
const count = (key) => (row) => number(row[key]);

function Metric({ label, value }) {
  return <div className="rounded-xl border border-gray-200 bg-white p-4">
    <dt className="text-sm text-gray-600">{label}</dt>
    <dd className="mt-1 text-xl font-bold text-gray-900">{value}</dd>
  </div>;
}

function ReportTable({ title, rows, columns, rowKey, footer }) {
  return <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
    <h2 className="px-4 py-3 text-lg font-semibold text-gray-900">{title}</h2>
    {rows.length === 0 ? <p className="px-4 pb-4 text-sm text-gray-600">No records match this report.</p> :
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-gray-900" aria-label={title}>
          <thead className="bg-gray-100 text-gray-700"><tr>
            {columns.map(([label]) => <th key={label} scope="col" className="whitespace-nowrap px-4 py-2">{label}</th>)}
          </tr></thead>
          <tbody>{rows.map((row) => <tr key={rowKey(row)} className="border-t border-gray-200">
            {columns.map(([label, field]) => (
              <td key={label} className="px-4 py-2">{typeof field === "function" ? field(row) : row[field] ?? "—"}</td>
            ))}
          </tr>)}</tbody>
        </table>
      </div>}
    {footer}
  </section>;
}

function SalesReport({ results }) {
  const dailyColumns = [
    ["Date (UTC)", "date"], ["Currency", "currency"], ["Orders placed", count("orders")],
    ["Fulfilled orders", count("fulfilledOrders")], ["Fulfilled units", count("fulfilledUnits")],
    ["Fulfilled value", (row) => money(row.fulfilledValue, row.currency)],
    ["Canceled", count("canceledOrders")], ["Returned", count("returnedOrders")],
  ];
  return <>
    <p className="text-sm text-gray-600">Dates use order creation time in UTC. Fulfilled value is the total for delivered orders and orders whose return was rejected. It includes shipping and tax.</p>
    {results.totals.map((row) => <section key={row.currency}>
      <h2 className="mb-2 font-semibold text-gray-900">{row.currency}</h2>
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric label="Orders placed" value={number(row.orders)} />
        <Metric label="Fulfilled orders" value={number(row.fulfilledOrders)} />
        <Metric label="Fulfilled value" value={money(row.fulfilledValue, row.currency)} />
        <Metric label="Average fulfilled order" value={row.fulfilledOrders ? money(row.fulfilledValue / row.fulfilledOrders, row.currency) : "—"} />
      </dl>
    </section>)}
    <ReportTable title="Daily sales" rows={results.daily} columns={dailyColumns} rowKey={(row) => `${row.date}-${row.currency}`} />
    <div className="grid gap-4 xl:grid-cols-2">
      <ReportTable title="Orders by current status" rows={results.statuses} columns={[["Status", "status"], ["Orders", count("orders")]]} rowKey={(row) => row.status} />
      <ReportTable title="Top products by fulfilled units" rows={results.topProducts} columns={[["Product", "name"], ["Units", count("units")]]} rowKey={(row) => row.productId} />
    </div>
  </>;
}

function CustomerReport({ results }) {
  const signups = results.signups.reduce((total, row) => total + row.signups, 0);
  const buyers = results.purchases.reduce((total, row) => total + row.buyers, 0);
  const repeats = results.purchases.reduce((total, row) => total + row.repeatBuyers, 0);
  return <>
    <p className="text-sm text-gray-600">Repeat buyers placed more than one qualifying order in the selected range. Registered accounts and guest email addresses are counted separately. Canceled orders and orders with active or completed returns are excluded.</p>
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Metric label="Registered accounts at end of range" value={number(results.registeredCustomers)} />
      <Metric label="New signups" value={number(signups)} />
      <Metric label="Identified buyers" value={number(buyers)} />
      <Metric label="Repeat buyers" value={number(repeats)} />
    </dl>
    <ReportTable title="Buyer segments" rows={results.purchases} columns={[
      ["Segment", "segment"], ["Identified buyers", count("buyers")], ["Repeat buyers", count("repeatBuyers")], ["Orders", count("orders")],
    ]} rowKey={(row) => row.segment} />
    <ReportTable title="Daily signups" rows={results.signups} columns={[["Date (UTC)", "date"], ["Signups", count("signups")]]} rowKey={(row) => row.date} />
  </>;
}

function InventoryReport({ results, changePage }) {
  const pageCount = Math.max(1, Math.ceil(results.count / results.pageSize));
  const footer = <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-4 py-3 text-sm text-gray-700">
    <span>{number(results.count)} products · Page {results.page} of {pageCount}</span>
    <div className="flex gap-2">
      <button className={button} disabled={results.page <= 1} onClick={() => changePage(results.page - 1)}>Previous</button>
      <button className={button} disabled={results.page >= pageCount} onClick={() => changePage(results.page + 1)}>Next</button>
    </div>
  </div>;
  return <>
    <p className="text-sm text-gray-600">Stock totals cover the full catalog. Low stock means 1 to {results.lowStockLevel} units. Cost value uses recorded unit costs and excludes uncosted stock.</p>
    <ReportTable title="Inventory totals" rows={results.summary} columns={[
      ["Currency", "currency"], ["Products", count("products")], ["Stock units", count("units")], ["Low stock", count("low")],
      ["Out of stock", count("out")], ["Recorded cost value", (row) => money(row.costValue, row.currency)], ["Stocked products without cost", count("uncosted")],
    ]} rowKey={(row) => row.currency} />
    <ReportTable title="Product stock" rows={results.products} columns={[
      ["Product", "name"], ["SKU", "sku"], ["Category", "category"], ["Status", "status"], ["Units", count("units")],
      ["Unit cost", (row) => row.costPrice > 0 ? money(row.costPrice, row.currency) : "—"],
    ]} rowKey={(row) => row.productId} footer={footer} />
  </>;
}

export default function Reports() {
  const user = useSelector((state) => state.user.user);
  const permitted = user?.role === "superAdmin" || user?.permissions?.some((permission) => ["reports", "reports:view"].includes(permission));
  const [tab, setTab] = useState("sales");
  const [draft, setDraft] = useState(dates);
  const [range, setRange] = useState(draft);
  const [stock, setStock] = useState("all");
  const [page, setPage] = useState(1);
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [exporting, setExporting] = useState(false);
  const query = new URLSearchParams(tab === "inventory" ? { stock, page } : range).toString();
  const endpoint = `${URL}/admin/reports/${tab}?${query}`;
  const requestKey = `${endpoint}:${attempt}`;
  const report = response?.key === requestKey ? response : null;

  useEffect(() => {
    if (!permitted) return;
    const controller = new AbortController();
    axios.get(endpoint, { withCredentials: true, signal: controller.signal, timeout: 20000 })
      .then(({ data }) => setResponse({ key: requestKey, data }))
      .catch((error) => {
        if (!controller.signal.aborted) setResponse({ key: requestKey, error: error.response?.data?.error || "Could not load this report." });
      });
    return () => controller.abort();
  }, [endpoint, requestKey, permitted]);

  async function download() {
    setExporting(true);
    try {
      const { data } = await axios.get(`${endpoint}&format=xlsx`, {
        withCredentials: true, responseType: "blob", timeout: 60000,
      });
      const href = window.URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = href;
      link.download = `pitbull-${tab}.xlsx`;
      link.click();
      window.setTimeout(() => window.URL.revokeObjectURL(href), 1000);
    } catch (error) {
      let message = "Could not export this report.";
      try {
        const data = JSON.parse(await error.response.data.text());
        message = data.error || message;
      } catch {
        // Retain the default message for a connection failure.
      }
      toast.error(message);
    } finally {
      setExporting(false);
    }
  }

  if (!permitted) return <main className="p-6 text-gray-700"><h1 className="text-xl font-bold">Reports</h1><p>Your account needs report access.</p></main>;

  return <main className="space-y-5 p-4 text-gray-900 md:p-7">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Reports</h1>
      <button className={button} disabled={!report?.data || exporting} onClick={download}>
        <Download size={16} /> {exporting ? "Exporting…" : "Export Excel"}
      </button>
    </header>
    <nav aria-label="Report sections" className="flex flex-wrap gap-2">
      {Object.entries(tabs).map(([key, label]) => (
        <button key={key} className={`${button} pitbull-report-tab`}
          aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>
      ))}
    </nav>
    {tab === "inventory" ? <label className="flex flex-wrap items-center gap-2 text-sm">
      Stock level
      <select className={control} value={stock} onChange={(event) => { setStock(event.target.value); setPage(1); }}>
        <option value="all">All products</option>
        <option value="low">Low stock</option>
        <option value="out">Out of stock</option>
        <option value="healthy">In stock above threshold</option>
      </select>
    </label> : <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); setRange({ ...draft }); setAttempt(attempt + 1); }}>
      <label className="flex flex-col gap-1 text-sm">From (UTC)
        <input className={control} type="date" required value={draft.from} max={draft.to || today()}
          onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-sm">Through (UTC)
        <input className={control} type="date" required value={draft.to} min={draft.from} max={today()}
          onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
      </label>
      <button className={button} type="submit">Apply dates</button>
    </form>}
    {!report && <p role="status" className="text-gray-600">Loading report…</p>}
    {report?.error && <div role="alert" className="flex items-center gap-3 text-gray-700">{report.error}
      <button className={button} onClick={() => setAttempt(attempt + 1)}>Retry</button>
    </div>}
    {report?.data && tab === "sales" && <SalesReport results={report.data} />}
    {report?.data && tab === "customers" && <CustomerReport results={report.data} />}
    {report?.data && tab === "inventory" && <InventoryReport results={report.data} changePage={setPage} />}
  </main>;
}
