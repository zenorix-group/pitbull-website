import axios from "axios";
import { URL } from "@common/api";
import { config } from "@common/configurations";
import { useState } from "react";

const useProductExportHook = () => {
  const [loading, setLoading] = useState(false);
  const [startingDate, setStartingDate] = useState("");
  const [endingDate, setEndingDate] = useState("");
  const [selectedDateType, setSelectedDateType] = useState("all");
  const [selectedType, setSelectedType] = useState("csv");

  const changeSelectedDate = (value) => setSelectedDateType(value);
  const changeSelectedType = (value) => setSelectedType(value);

  const triggerDownload = (blobData, filename, mimeType) => {
    const blob =
      blobData instanceof Blob ? blobData : new Blob([blobData], { type: mimeType });
    const link = document.createElement("a");
    link.href = window.URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(link.href);
  };

  // Download CSV
  const downloadCSV = async (query) => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${URL}/admin/product-generate-csv${query}`,
        { responseType: "blob", ...config }
      );
      setLoading(false);
      triggerDownload(response.data, `products-export-${Date.now()}.csv`, "text/csv");
    } catch (error) {
      setLoading(false);
      const msg = error?.response?.data
        ? await error.response.data.text?.().then((t) => t).catch(() => error.message)
        : error.message;
      console.error("Error downloading CSV:", msg);
      alert(`Failed to download CSV: ${msg}`);
    }
  };

  // Download Excel
  const downloadExcel = async (query) => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${URL}/admin/product-generate-excel${query}`,
        { responseType: "blob", ...config }
      );
      setLoading(false);
      triggerDownload(
        response.data,
        `products-export-${Date.now()}.xlsx`,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
    } catch (error) {
      setLoading(false);
      const msg = error?.response?.data
        ? await error.response.data.text?.().then((t) => t).catch(() => error.message)
        : error.message;
      console.error("Error downloading Excel:", msg);
      alert(`Failed to download Excel: ${msg}`);
    }
  };

  const handleDownload = () => {
    const params = new URLSearchParams();
    if (startingDate) params.set("startingDate", startingDate);
    if (endingDate) params.set("endingDate", endingDate);
    const query = params.toString() ? `?${params.toString()}` : "";

    if (selectedType === "csv") downloadCSV(query);
    if (selectedType === "excel") downloadExcel(query);
  };

  return {
    loading,
    handleDownload,
    selectedType,
    changeSelectedType,
    selectedDateType,
    changeSelectedDate,
    startingDate,
    setStartingDate,
    endingDate,
    setEndingDate,
  };
};

export default useProductExportHook;
