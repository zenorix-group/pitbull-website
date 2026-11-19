import React, { useState } from "react";
import { AiOutlineClose } from "react-icons/ai";
import { blockOrUnBlock } from "../../../../redux/actions/superAdmin/adminAction";
import { useDispatch } from "react-redux";

const BlockOrUnBlock = ({ toggleModal, data }) => {
  const { id, status } = data;
  const dispatch = useDispatch();
  const [selectedStatus, setSelectedStatus] = useState(
    status ? "active" : "blocked"
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await dispatch(blockOrUnBlock({ id, isActive: selectedStatus === "active" })).unwrap();
      toggleModal();
    } catch (failure) {
      setError(typeof failure === "string" ? failure : "Could not change the account status.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="w-full max-w-2xl mx-auto bg-white p-6 rounded-xl shadow-2xl overflow-visible"
    >
      <div className="flex items-start justify-between mb-4">
        <h1 className="text-xl font-semibold">Change staff account status</h1>
        <button
          aria-label="Close"
          disabled={saving}
          onClick={() => toggleModal("")}
          className="p-2 rounded-full hover:bg-gray-100 transition-colors"
        >
          <AiOutlineClose className="text-2xl text-gray-700" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <label htmlFor="status" className="text-sm text-gray-600">Choose a status</label>
        <div>
          <select
            name="status"
            id="status"
            className="w-full appearance-none border border-gray-200 rounded-lg px-4 py-3 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-black transition"
            value={selectedStatus}
            disabled={saving}
            onChange={(e) => setSelectedStatus(e.target.value)}
          >
            <option value="active" className="capitalize">
              Active
            </option>
            <option value="blocked" className="capitalize">
              Blocked
            </option>
          </select>
        </div>

        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex gap-3 mt-2">
          <button
            onClick={() => toggleModal("")}
            disabled={saving}
            className="flex-1 py-3 rounded-lg border border-gray-200 text-sm font-medium hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-3 rounded-lg bg-black text-white text-sm font-medium hover:opacity-95 transition"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BlockOrUnBlock;
