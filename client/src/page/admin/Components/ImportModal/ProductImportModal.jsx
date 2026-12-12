import React, { useState } from "react";
import { FileSpreadsheet, Upload, X } from "lucide-react";
import toast from "react-hot-toast";
import axios from "axios";
import { commonRequest, URL as API_URL } from "@/Common/api";


export default function ProductImportModal({ onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const downloadTemplate = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/admin/products/import-template`, { responseType: "blob", withCredentials: true });
      const link = document.createElement("a");
      link.href = window.URL.createObjectURL(data);
      link.download = "pitbull-product-import-template.xlsx";
      link.click();
      window.URL.revokeObjectURL(link.href);
    } catch {
      toast.error("Could not download the template. Please try again.");
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setResult(null);
    const data = new FormData();
    data.append("file", file);
    try {
      const response = await commonRequest("POST", "/admin/products/import", data);
      if (typeof response?.created === "number" && typeof response?.updated === "number") {
        setResult(response);
        onImported?.();
        toast.success(`Import complete: ${response.created} created, ${response.updated} updated.`);
      } else {
        toast.error(response?.response?.data?.error || response?.error || "The product sheet could not be imported.");
      }
    } catch (error) {
      toast.error(error?.response?.data?.error || "The product sheet could not be imported.");
    } finally {
      setBusy(false);
    }
  };

  return <section className="w-[min(640px,94vw)] max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-xl md:p-7">
    <header className="mb-5 flex items-start justify-between gap-4">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-black p-3 text-lime-300"><FileSpreadsheet size={21}/></span><div><h2 className="text-xl font-bold text-gray-950">Bulk product import</h2><p className="text-sm text-gray-600">Add new products or update existing products by SKU.</p></div></div>
      <button type="button" aria-label="Close import" onClick={onClose} className="rounded-lg border border-gray-200 p-2 text-gray-700 hover:bg-gray-100"><X size={18}/></button>
    </header>
    <div className="mb-5 rounded-xl border border-lime-400/40 bg-lime-400/10 p-4 text-sm leading-6 text-gray-800">
      <p><strong>To change products, import an edited export.</strong> Rows are matched by Product ID or SKU. A row with a new SKU creates a product.</p>
      <p>The Excel template has a column for every product page field, with a guide on its second sheet. Images are added as links or server image paths. Blank optional cells leave existing details unchanged.</p>
      <button type="button" onClick={downloadTemplate} className="mt-2 inline-block font-bold text-gray-900 underline">Download Excel template</button>
    </div>
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-semibold text-gray-800">CSV or Excel sheet (.csv, .xlsx; up to 10 MB)
        <input required type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => setFile(event.target.files?.[0] || null)} className="mt-2 block w-full rounded-lg border border-gray-300 bg-white p-3 text-sm text-gray-800 file:mr-3 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:font-semibold" />
      </label>
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border border-gray-300 px-4 py-2 font-semibold text-gray-800">Close</button><button type="submit" disabled={!file || busy} className="inline-flex items-center gap-2 rounded-lg bg-lime-400 px-4 py-2 font-bold text-gray-950 hover:bg-lime-300 disabled:cursor-not-allowed disabled:opacity-50"><Upload size={16}/>{busy ? "Importing…" : "Import products"}</button></div>
    </form>
    {result && <section className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4" aria-live="polite"><h3 className="font-bold text-gray-950">Import results</h3><p className="mt-2 text-sm text-gray-700">{result.created} created · {result.updated} updated · {result.failed} rows skipped</p>{result.errors?.length > 0 && <ul className="mt-3 max-h-44 space-y-1 overflow-y-auto text-xs text-red-800">{result.errors.map((item) => <li key={`${item.row}-${item.error}`}>Row {item.row}: {item.error}</li>)}</ul>}</section>}
  </section>;
}
