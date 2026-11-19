import React, { useCallback, useEffect, useState } from "react";
import { BriefcaseBusiness, Download, RefreshCw, Search, X } from "lucide-react";
import toast from "react-hot-toast";
import { commonRequest, URL } from "@/Common/api";

const STATUS_LABELS = {
  new: "New",
  in_progress: "In progress",
  quoted: "Quoted",
  converted: "Converted to order",
  closed: "Closed",
};

const STATUS_STYLES = {
  new: "bg-lime-100 text-lime-900",
  in_progress: "bg-blue-100 text-blue-900",
  quoted: "bg-amber-100 text-amber-900",
  converted: "bg-emerald-100 text-emerald-900",
  closed: "bg-gray-100 text-gray-700",
};

const errorMessage = (result) =>
  result?.response?.data?.error || result?.error || result?.message || "Something went wrong";

export default function StoreEnquiries() {
  const [enquiries, setEnquiries] = useState([]);
  const [staff, setStaff] = useState([]);
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusCounts, setStatusCounts] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", "20");
    if (status !== "all") params.set("status", status);
    if (search.trim()) params.set("search", search.trim());
    try {
      const [listResult, staffResult] = await Promise.all([
        commonRequest("GET", `/admin/store-enquiries?${params.toString()}`),
        commonRequest("GET", "/admin/store-enquiries/staff"),
      ]);
      if (Array.isArray(listResult?.enquiries)) {
        setEnquiries(listResult.enquiries);
        setTotal(listResult.total || 0);
        setPages(listResult.pages || 1);
        setStatusCounts(listResult.statusCounts || {});
        setSelected((current) => current ? listResult.enquiries.find((item) => item._id === current._id) || current : null);
      } else {
        toast.error(errorMessage(listResult));
      }
      if (Array.isArray(staffResult?.staff)) setStaff(staffResult.staff);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [status, search, page]);

  useEffect(() => {
    const timer = window.setTimeout(load, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [load, search]);

  const updateSelected = async (changes) => {
    if (!selected?._id) return;
    setSaving(true);
    try {
      const result = await commonRequest("PATCH", `/admin/store-enquiry/${selected._id}`, changes);
      if (result?.enquiry) {
        setSelected(result.enquiry);
        setEnquiries((current) => current.map((item) => item._id === result.enquiry._id ? result.enquiry : item));
        toast.success("Enquiry updated");
      } else {
        toast.error(errorMessage(result));
      }
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-full bg-gray-50 p-4 text-gray-950 md:p-7">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-lime-700">PITBULL sales desk</p>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><BriefcaseBusiness size={23} /> Business enquiries</h1>
          <p className="mt-1 text-sm text-gray-600">Review product, bulk-order, and distributor requests.</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-100" disabled={loading}>
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </header>

      <section className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        {["new", "in_progress", "quoted", "converted", "closed"].map((key) => (
          <div key={key} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{STATUS_LABELS[key]}</p>
            <p className="mt-1 text-2xl font-bold">{statusCounts[key] || 0}</p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 p-4">
          <label className="flex min-w-56 flex-1 items-center gap-2 rounded-lg border border-gray-300 px-3 py-2">
            <Search size={16} className="text-gray-500" />
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search name, company, email or SKU" className="w-full bg-transparent text-sm outline-none" />
          </label>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900">
            <option value="all">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-600">
              <tr><th className="px-4 py-3">Enquiry</th><th className="px-4 py-3">Request</th><th className="px-4 py-3">Received</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Assigned to</th></tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan="5" className="p-8 text-center text-gray-500">Loading enquiries…</td></tr>
                : enquiries.length ? enquiries.map((item) => (
                  <tr key={item._id} onClick={() => setSelected(item)} className="cursor-pointer border-t border-gray-100 hover:bg-lime-50/50">
                    <td className="px-4 py-3"><strong>{item.name}</strong><div className="text-xs text-gray-600">{item.company || item.email}</div></td>
                    <td className="px-4 py-3">{item.type}<div className="text-xs text-gray-600">{item.sku || item.country}{item.quantity ? ` · ${item.quantity}` : ""}</div></td>
                    <td className="px-4 py-3 text-gray-700">{new Date(item.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLES[item.status] || STATUS_STYLES.closed}`}>{STATUS_LABELS[item.status] || item.status}</span></td>
                    <td className="px-4 py-3 text-gray-700">{item.assignedTo ? `${item.assignedTo.firstName} ${item.assignedTo.lastName || ""}` : "Unassigned"}</td>
                  </tr>
                )) : <tr><td colSpan="5" className="p-8 text-center text-gray-500">No enquiries found.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 p-4 text-sm text-gray-600">
          <span>{total} enquiries · Page {page} of {pages}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-gray-900 disabled:opacity-50">Previous</button>
            <button disabled={page >= pages || loading} onClick={() => setPage((value) => Math.min(pages, value + 1))} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-gray-900 disabled:opacity-50">Next</button>
          </div>
        </div>
      </section>

      {selected && (
        <div className="fixed inset-0 z-[80] flex justify-end bg-black/40" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <aside className="h-full w-full max-w-xl overflow-y-auto bg-white p-5 shadow-2xl md:p-7">
            <div className="mb-6 flex items-start justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-lime-700">Enquiry details</p><h2 className="mt-1 text-xl font-bold">{selected.name}</h2><p className="text-sm text-gray-600">{selected.company || selected.type}</p></div>
              <button aria-label="Close enquiry details" onClick={() => setSelected(null)} className="rounded-lg border border-gray-200 p-2 text-gray-800 hover:bg-gray-100"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-1 gap-3 rounded-xl bg-gray-50 p-4 text-sm sm:grid-cols-2">
              <p><b>Email</b><br/><a className="text-lime-800 underline" href={`mailto:${selected.email}`}>{selected.email}</a></p>
              <p><b>Phone / WhatsApp</b><br/><a className="text-lime-800 underline" href={`tel:${selected.phone}`}>{selected.phone}</a></p>
              <p><b>Market</b><br/>{selected.country}</p>
              <p><b>Enquiry type</b><br/>{selected.type}</p>
              <p><b>Product SKU</b><br/>{selected.sku || "Not supplied"}</p>
              <p><b>Quantity</b><br/>{selected.quantity || "Not supplied"}</p>
            </div>
            <section className="my-5"><h3 className="mb-2 font-bold">Message</h3><p className="whitespace-pre-wrap rounded-xl border border-gray-200 p-4 text-sm leading-6 text-gray-800">{selected.message}</p></section>
            {selected.attachment?.filename && <a className="mb-5 inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-100" href={`${URL}/admin/store-enquiry/${selected._id}/attachment`}><Download size={16}/> Download {selected.attachment.originalName || "attachment"}</a>}
            <label className="mb-4 block text-sm font-semibold text-gray-800">Status<select disabled={saving} value={selected.status} onChange={(event) => updateSelected({ status: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-950">{Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            <label className="mb-4 block text-sm font-semibold text-gray-800">Assign to<select disabled={saving} value={selected.assignedTo?._id || ""} onChange={(event) => updateSelected({ assignedTo: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-950"><option value="">Unassigned</option>{staff.map((person) => <option key={person._id} value={person._id}>{person.firstName} {person.lastName || ""} · {person.email}</option>)}</select></label>
            <label className="block text-sm font-semibold text-gray-800">Staff notes<textarea key={selected._id} defaultValue={selected.staffNotes} rows={4} maxLength={5000} className="mt-1 block w-full rounded-lg border border-gray-300 p-3 text-gray-950" /></label>
            <button disabled={saving} onClick={(event) => { const textarea = event.currentTarget.previousElementSibling?.querySelector("textarea"); updateSelected({ staffNotes: textarea?.value || "" }); }} className="mt-3 rounded-lg bg-lime-400 px-4 py-2 text-sm font-bold text-gray-950 hover:bg-lime-300 disabled:opacity-60">{saving ? "Saving…" : "Save notes"}</button>
          </aside>
        </div>
      )}
    </main>
  );
}
