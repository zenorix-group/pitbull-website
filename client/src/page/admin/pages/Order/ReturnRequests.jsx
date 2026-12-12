import React, { useEffect, useState } from "react";
import {
  AiOutlineCalendar,
  AiOutlineDelete,
  AiOutlineEdit,
} from "react-icons/ai";
import { useNavigate, useSearchParams } from "react-router-dom";
import BreadCrumbs from "../../Components/BreadCrumbs";
import { useSelector, useDispatch } from "react-redux";
import date from "date-and-time";
import Modal from "../../../../components/Modal";

import { getReturnOrders, updateReturnOrderStatus } from "../../../../redux/actions/admin/ordersAction";
import { BsFilterRight } from "react-icons/bs";
import StatusComponent from "../../../../components/StatusComponent";
import FilterArray from "../../Components/FilterArray";
import UpdateReturnOrder from "./UpdateReturnOrder";
import SearchBar from "../../../../components/SearchBar";
import { URL } from "@common/api";
import { getImageUrl } from "@/Common/functions";
import RangeDatePicker from "../../../../components/RangeDatePicker";
import ClearFilterButton from "../../Components/ClearFilterButton";

const ReturnRequests = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { orders, loading, error } = useSelector((state) => state.orders);

  // Filtering
  const [startingDate, setStartingDate] = useState("");
  const [endingDate, setEndingDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();

  const handleFilter = (type, value) => {
    const params = new URLSearchParams(window.location.search);
    if (value === "") {
      params.delete(type);
    } else {
      params.set(type, value);
      if (type === "page") {
        setPage(value);
      }
    }
    setSearchParams(params.toString() ? "?" + params.toString() : "");
  };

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
    dispatch(getReturnOrders(searchParams));
  }, [searchParams]);

  const [selectedOrderToUpdate, setSelectedOrderToUpdate] = useState({});
  const [updateModal, setUpdateModal] = useState(false);
  const [processingIds, setProcessingIds] = useState([]);
  const toggleUpdateModal = (data) => {
    setUpdateModal(!updateModal);
    setSelectedOrderToUpdate(data);
  };

  const handleAccept = async (e, item) => {
    e.stopPropagation();
    // only allow when still a pending return request
    if (String(item.status).toLowerCase() !== "return request") return;
    const formData = {
      status: "return approved",
      date: new Date().toISOString(),
      description: "Return approved by admin",
    };
    try {
      setProcessingIds((s) => [...s, item._id]);
      await dispatch(updateReturnOrderStatus({ id: item._id, formData }));
      // refresh list
      await dispatch(getReturnOrders(searchParams));
    } catch (err) {
      console.error("Accept return error", err);
    } finally {
      setProcessingIds((s) => s.filter((id) => id !== item._id));
    }
  };

  const handleReject = async (e, item) => {
    e.stopPropagation();
    // only allow when still a pending return request
    if (String(item.status).toLowerCase() !== "return request") return;
    const reason = window.prompt("Reason for rejection (optional):", "");
    const formData = {
      status: "return rejected",
      date: new Date().toISOString(),
      reason: reason || "",
      description: reason ? `Rejected: ${reason}` : "Return rejected by admin",
    };
    try {
      setProcessingIds((s) => [...s, item._id]);
      await dispatch(updateReturnOrderStatus({ id: item._id, formData }));
      await dispatch(getReturnOrders(searchParams));
    } catch (err) {
      console.error("Reject return error", err);
    } finally {
      setProcessingIds((s) => s.filter((id) => id !== item._id));
    }
  };

  return (
    <>
      {updateModal && (
        <Modal
          tab={
            <UpdateReturnOrder
              toggleModal={toggleUpdateModal}
              data={selectedOrderToUpdate}
            />
          }
        />
      )}
  <div className="p-5 w-full min-h-screen overflow-x-hidden md:overflow-visible text-sm h-screen">
    <SearchBar
          handleClick={handleFilter}
          search={search}
          setSearch={setSearch}
        />
  <div className="flex flex-col md:flex-row justify-between items-start md:items-center font-semibold gap-3 md:gap-0">
          <div>
            <h1 className="font-bold text-2xl">Return Requests</h1>
            <BreadCrumbs list={["Dashboard", "Orders", "Return Requests"]} />
          </div>
        </div>
  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center font-semibold gap-3 lg:gap-0">
          <FilterArray
            list={[
              "all",
              "return request",
              "return approved",
              "return rejected",
              "pickup completed",
              "returned",
            ]}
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
            <button className="admin-button-fl bg-white">
              <BsFilterRight />
              Filters
            </button>
          </div>
        </div>
        {orders && orders.length > 0 ? (
          <div className="overflow-x-scroll lg:overflow-hidden bg-white rounded-lg">
            <table className="w-full min-w-max table-auto">
              <thead className="font-normal">
                <tr className="border-b border-gray-200">
                  <th className="admin-table-head">No:</th>
                  <th className="admin-table-head">Product</th>
                  <th className="admin-table-head">Order Date</th>
                  <th className="admin-table-head">Customer</th>
                  <th className="admin-table-head">Total</th>
                  <th className="admin-table-head">Status</th>
                  <th className="admin-table-head">Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((item, index) => {
                  const isLast = index === orders.length - 1;
                  const classes = isLast
                    ? "p-4"
                    : "p-4 border-b border-gray-200 ";
                  return (
                    <tr
                      key={item._id || index}
                      className={`${classes} hover:bg-gray-200 active:bg-gray-300 cursor-pointer`}
                      onClick={() => navigate(`detail/${item._id}`)}
                    >
                      <td className="admin-table-row">{index + 1}</td>
                      <td className="admin-table-row flex items-center gap-2">
                        <div className="w-10 h-10 overflow-clip flex justify-center items-center">
                          {item.products?.[0]?.productId?.imageURL ? (
                            <img
                              src={getImageUrl(item.products[0].productId.imageURL, URL)}
                              alt={item.products[0].productId?.name || "product"}
                              className="object-contain w-full h-full"
                            />
                          ) : (
                            <div className="w-10 h-10 bg-slate-300 rounded-md flex items-center justify-center text-xs text-gray-600">
                              N/A
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="line-clamp-1 mb-1 font-semibold w-40">
                            {item.products?.[0]?.productId?.name || "Product unavailable"}
                          </p>
                          <p className="font-semibold text-gray-500">
                            {item.totalQuantity === 1
                              ? item.totalQuantity + " Product"
                              : "+" + (item.totalQuantity - 1) + " Products"}
                          </p>
                        </div>
                      </td>
                      <td className="admin-table-row">
                        {date.format(new Date(item.createdAt), "MMM DD YYYY")}
                      </td>
                      <td className="admin-table-row">
                        {item.user ? `${item.user.firstName} ${item.user.lastName}` : (item.guestEmail || "Guest")}
                      </td>
                      <td className="admin-table-row">{item.totalPrice} ⃃</td>
                      <td className="admin-table-row capitalize">
                        <StatusComponent status={item.status} />
                      </td>
                      <td className="admin-table-row">
                        <div className="flex items-center gap-2 text-lg">
                          {/* show actions only when request is pending */}
                          {String(item.status).toLowerCase() === "return request" ? (
                            <>
                              <button
                                className={`px-2 py-1 rounded text-xs text-white ${processingIds.includes(item._id) ? 'bg-gray-400 opacity-60 cursor-not-allowed' : 'bg-green-600'}`}
                                onClick={(e) => handleAccept(e, item)}
                                disabled={processingIds.includes(item._id)}
                              >
                                {processingIds.includes(item._id) ? 'Processing' : 'Accept'}
                              </button>
                              <button
                                className={`ml-2 px-2 py-1 rounded text-xs text-white ${processingIds.includes(item._id) ? 'bg-gray-400 opacity-60 cursor-not-allowed' : 'bg-red-600'}`}
                                onClick={(e) => handleReject(e, item)}
                                disabled={processingIds.includes(item._id)}
                              >
                                {processingIds.includes(item._id) ? 'Processing' : 'Reject'}
                              </button>
                            </>
                          ) : (
                            <span className="text-sm text-gray-500">{item.status}</span>
                          )}
                          <span
                            className="ml-2 hover:text-gray-500"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleUpdateModal({
                                id: item._id,
                                status: item.status,
                                deliveryDate: item.deliveryDate,
                                orderDate: item.createdAt,
                              });
                            }}
                          >
                            <AiOutlineEdit />
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="absolute top-1/2 left-1/3 lg:left-1/2 lg:right-1/2">
            <p className="w-44">{error ? error : "No orders are placed yet"}</p>
          </div>
        )}
      </div>
    </>
  );
};

export default ReturnRequests;
