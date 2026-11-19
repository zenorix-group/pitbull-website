import React, { useEffect, useState } from "react";
import { BsCaretRightFill } from "react-icons/bs";
import { AiOutlinePlus } from "react-icons/ai";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { getAdmins } from "../../../../redux/actions/superAdmin/adminAction";
import TableRow from "./TableRow";
import BlockOrUnBlock from "./BlockOrUnBlock";
import Modal from "../../../../components/Modal";
import FilterArray from "../../Components/FilterArray";
import RangeDatePicker from "../../../../components/RangeDatePicker";
import ClearFilterButton from "../../Components/ClearFilterButton";
import SearchBar from "../../../../components/SearchBar";
import Pagination from "../../../../components/Pagination";
import StaffPermissions, { staffPermissions } from "./StaffPermissions";
import { commonRequest } from "@/Common/api";
import toast from "react-hot-toast";

const ManageAdmins = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { admins, loading, error, totalAvailableAdmins } = useSelector(
    (state) => state.admins
  );

  // Filter variables
  const [startingDate, setStartingDate] = useState("");
  const [endingDate, setEndingDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();

  // Filter Handling Function
  const handleFilter = (type, value) => {
    const params = new URLSearchParams(window.location.search);
    if (value === "") {
      if (type === "page") {
        setPage(1);
      }
      params.delete(type);
    } else {
      if (type === "page" && value === 1) {
        params.delete(type);
        setPage(1);
      } else {
        params.set(type, value);
        if (type === "page") {
          setPage(value);
        }
      }
    }
    setSearchParams(params.toString() ? "?" + params.toString() : "");
  };

  // Removing filters
  const removeFilters = () => {
    const params = new URLSearchParams(window.location.search);
    params.delete("search");
    params.delete("page");
    params.delete("status");
    params.delete("startingDate");
    params.delete("endingDate");
    setSearch("");
    setStartingDate("");
    setEndingDate("");
    setSearchParams(params);
  };

  useEffect(() => {
    dispatch(getAdmins(searchParams));
    const params = new URLSearchParams(window.location.search);
    const pageNumber = params.get("page");
    setPage(parseInt(pageNumber || 1));
  }, [searchParams]);

  const [selectedOrderToUpdate, setSelectedOrderToUpdate] = useState({});
  const [blockUnBlockModal, setBlockUnBlockModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const toggleBlockUnBlockModal = (data) => {
    setBlockUnBlockModal(!blockUnBlockModal);
    setSelectedOrderToUpdate(data);
  };

  function editPermissions(admin) {
    setPermissions(staffPermissions(admin.permissions || []));
    setSaveError("");
    setEditing(admin);
  }

  async function savePermissions(event) {
    event.preventDefault();
    if (saving) return;
    if (!permissions.length) {
      setSaveError("Select at least one permission. To remove access, disable the account.");
      return;
    }
    setSaveError("");
    setSaving(true);
    try {
      const result = await commonRequest("PATCH", `/super-admin/admin/${editing._id}`, { permissions });
      if (!result?.admin) {
        setSaveError(result?.response?.data?.error || "Could not update staff permissions.");
        return;
      }
      toast.success("Staff permissions updated.");
      setEditing(null);
      dispatch(getAdmins(searchParams));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {editing && (
        <Modal onClose={saving ? undefined : () => setEditing(null)}>
          <form role="dialog" aria-modal="true" aria-labelledby="staff-access-title" onSubmit={savePermissions}>
            <h2 id="staff-access-title" className="text-xl font-semibold">Edit access for {editing.firstName} {editing.lastName}</h2>
            <p>{editing.email}</p>
            <StaffPermissions selected={permissions} onChange={setPermissions} disabled={saving} />
            {saveError && <p role="alert" className="my-2 text-red-700">{saveError}</p>}
            <button type="submit" className="admin-button-fl bg-black text-white" disabled={saving}>
              {saving ? "Saving…" : "Save permissions"}
            </button>
          </form>
        </Modal>
      )}
      {blockUnBlockModal && (
        <Modal
          tab={
            <BlockOrUnBlock
              toggleModal={toggleBlockUnBlockModal}
              data={selectedOrderToUpdate}
            />
          }
        />
      )}
  <div className="p-5 w-full min-h-screen overflow-x-hidden md:overflow-visible text-sm">
        <SearchBar
          handleClick={handleFilter}
          search={search}
          setSearch={setSearch}
        />
  <div className="flex flex-col md:flex-row justify-between items-start md:items-center font-semibold gap-3 md:gap-0">
          <div>
            <h1 className="font-bold text-2xl">Staff accounts</h1>
            <div className="flex items-center gap-2 mt-2 mb-4 text-gray-500">
              <p className="text-blue-500 font-semibold">Dashboard</p>
              <span>
                <BsCaretRightFill />
              </span>
              <p className="font-semibold">Staff accounts</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {/* <button className="admin-button-fl w-full md:w-auto bg-gray-200 text-blue-700">
              <FiDownload />
              Export
            </button> */}
            <button
              className="admin-button-fl w-full md:w-auto bg-blue-700 text-white"
              onClick={() => navigate("create")}
            >
              <AiOutlinePlus />
              Create staff account
            </button>
          </div>
        </div>
  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center font-semibold gap-3 lg:gap-0">
          <FilterArray
            list={["all", "active", "blocked"]}
            handleClick={handleFilter}
          />
          <div className="flex flex-wrap my-2 gap-3">
            <RangeDatePicker
              handleFilter={handleFilter}
              startingDate={startingDate}
              setStartingDate={setStartingDate}
              endingDate={endingDate}
              setEndingDate={setEndingDate}
            />
            <ClearFilterButton handleClick={removeFilters} />
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          {error && <p className="p-4" role="alert">{error}</p>}
          {loading && !admins?.length && <p className="p-4" role="status">Loading staff accounts…</p>}
          {!loading && !error && !admins?.length && <p className="p-4">No staff accounts match these filters.</p>}
          {!!admins?.length && (
            <table className="w-full table-auto">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-6 py-3 text-xs text-gray-500 uppercase tracking-wider">Staff member</th>
                  <th className="text-left px-6 py-3 text-xs text-gray-500 uppercase tracking-wider">Email</th>
                  <th className="text-left px-6 py-3 text-xs text-gray-500 uppercase tracking-wider">Phone</th>
                  <th className="text-left px-6 py-3 text-xs text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="text-left px-6 py-3 text-xs text-gray-500 uppercase tracking-wider">Joined</th>
                  <th className="text-right px-6 py-3 text-xs text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {admins.map((admin, index) => {
                  const isLast = index === admins.length - 1;

                  return (
                    <TableRow
                      isLast={isLast}
                      admin={admin}
                      key={admin._id || index}
                      toggleBlockUnBlockModal={toggleBlockUnBlockModal}
                      editPermissions={editPermissions}
                    />
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <div className="py-5">
          <Pagination
            handleClick={handleFilter}
            page={page}
            number={10}
            totalNumber={totalAvailableAdmins}
          />
        </div>
      </div>
    </>
  );
};

export default ManageAdmins;
