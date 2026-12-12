import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { BiPackage } from "react-icons/bi";
import { URL } from "../../../Common/api";
import { getImageUrl } from "@/Common/functions";
import { getOrders } from "../../../redux/actions/admin/ordersAction";
import SalesChart from "../Components/DashboardComponents/SalesChart";
import ProfitChart from "../Components/DashboardComponents/ProfitChart";
import UserChart from "../Components/DashboardComponents/UserChart";
import RevenueChart from "../Components/DashboardComponents/RevenueChart";
import MostSoldChart from "../Components/DashboardComponents/MostSoldChart";
import StatusComponent from "../../../components/StatusComponent";
import Modal from "../../../components/Modal";
import UpdateOrder from "./Order/UpdateOrder";
import { AiOutlineCalendar } from "react-icons/ai";
import OutsideTouchCloseComponent from "../../../components/OutsideTouchCloseComponent";
import { debounce } from "time-loom";
import { useSearchParams } from "react-router-dom";
import { ExternalLink } from "lucide-react";

const AdminHome = () => {
  const { orders, loading, error } = useSelector((state) => state.orders);
  const { user } = useSelector((state) => state.user);

  const dispatch = useDispatch();
  const [numberOfDates, setNumberOfDates] = useState(7);

  const [dropDown, setDropDown] = useState(false);
  const toggleDropDown = debounce(() => {
    setDropDown(!dropDown);
  }, 100);

  useEffect(() => {
    dispatch(getOrders());
  }, []);

  // Update Orders
  const [selectedOrderToUpdate, setSelectedOrderToUpdate] = useState({});
  const [updateModal, setUpdateModal] = useState(false);
  const toggleUpdateModal = (data) => {
    setUpdateModal(!updateModal);
    setSelectedOrderToUpdate(data);
  };

  return (
    <>
      {updateModal && (
        <Modal
          tab={
            <UpdateOrder
              toggleModal={toggleUpdateModal}
              data={selectedOrderToUpdate}
            />
          }
        />
      )}
  <div className="p-6 w-full bg-gray-50 min-h-screen">
        {/* Welcome Section */}
        <div className="pitbull-admin-dashboard-header sticky top-0 z-40 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-black mb-2">Welcome back, {user?.firstName}!</h1>
            <p className="text-gray-500 text-lg">Here's what's happening with your store today.</p>
          </div>
          <a
            className="pitbull-admin-storefront-button"
            href="/storefront"
            target="_blank"
            rel="noreferrer"
            aria-label="Open storefront in a new tab"
          >
            <ExternalLink size={16} />
            <span>View storefront</span>
          </a>
        </div>
        
        <div className="flex flex-col sm:flex-row justify-between items-center text-xs font-semibold pb-6">
          <h2 className="font-bold text-lg text-gray-800 mb-2 sm:mb-0">Dashboard Overview</h2>
          <div className="flex gap-2 relative">
            <button
              className="bg-white border border-gray-200 rounded px-3 py-1 text-sm text-gray-700 hover:bg-gray-100"
              onClick={toggleDropDown}
            >
              <AiOutlineCalendar className="inline mr-1" />
              Last {numberOfDates} days
            </button>
            {dropDown && (
              <OutsideTouchCloseComponent
                toggleVisibility={toggleDropDown}
                style="absolute top-10 right-0 font-normal w-44 bg-white rounded-lg shadow-2xl"
              >
                <button className="w-full text-left px-4 py-2 hover:bg-gray-100" onClick={() => { setNumberOfDates(7); toggleDropDown(); }}>Last 7 Days</button>
                <button className="w-full text-left px-4 py-2 hover:bg-gray-100" onClick={() => { setNumberOfDates(30); toggleDropDown(); }}>Last 30 Days</button>
                <button className="w-full text-left px-4 py-2 hover:bg-gray-100" onClick={() => { setNumberOfDates(180); toggleDropDown(); }}>Last 180 Days</button>
                <button className="w-full text-left px-4 py-2 hover:bg-gray-100" onClick={() => { setNumberOfDates(365); toggleDropDown(); }}>Last 365 Days</button>
              </OutsideTouchCloseComponent>
            )}
          </div>
        </div>

  <div className="flex lg:flex-row flex-col gap-6 mb-8">
          <SalesChart numberOfDates={numberOfDates} />
          <ProfitChart numberOfDates={numberOfDates} />
          <UserChart numberOfDates={numberOfDates} />
        </div>

  <div className="flex gap-6 lg:flex-row flex-col">
          <RevenueChart numberOfDates={numberOfDates} />
          <div className="bg-white p-6 rounded-lg w-full lg:w-1/3 shadow-sm">
            <h1 className="text-base font-semibold mb-2">Most Sold Items</h1>
            <MostSoldChart numberOfDates={numberOfDates} />
          </div>
        </div>
        {orders && orders.length > 0 ? (
          <div className="mt-8 bg-white w-full rounded-2xl shadow-sm border border-gray-100">
            <div className="px-4 py-3 border-b border-gray-100">
              <h1 className="text-lg font-semibold text-gray-800">Latest Orders {orders.length >= 5 ? "(Last 5)" : `(${orders.length} available)`}</h1>
            </div>
            <div className="p-4 flex flex-col gap-2">
              {orders.slice(0, 5).map((order, index) => {
                const firstItem = order.products?.[0];
                const product = firstItem?.productId || firstItem?.product || firstItem;
                const itemCount = order.products?.length || 0;
                const totalRaw = order.totalPrice ?? order.totalAmount ?? order.total ?? order.amount ?? order.finalTotal ?? order.grandTotal;
                const showTotal = totalRaw !== null && totalRaw !== undefined && totalRaw !== "";
                return (
                  <div key={order._id || index} className="flex items-center gap-3 bg-gray-50 px-3 py-2 rounded-lg border border-gray-200">
                    <div className="relative w-10 h-10 flex-shrink-0 rounded-md bg-gray-100 overflow-hidden flex items-center justify-center">
                      <BiPackage className="text-gray-500 text-lg" />
                      {product?.imageURL && (
                        <img
                          src={getImageUrl(product.imageURL, URL)}
                          alt={product.name}
                          className="absolute inset-0 w-full h-full object-cover"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm text-gray-900">{order.publicId || `#${order.orderId || (order._id || '').toString().slice(-8).toUpperCase()}`}</p>
                        <StatusComponent status={order.status} plain />
                      </div>
                      <p className="text-xs text-gray-700 truncate">
                        {order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '-'}
                        {itemCount > 0 && ` · ${product?.name || 'Product'}${itemCount > 1 ? ` + ${itemCount - 1} more` : ''}`}
                      </p>
                    </div>
                    <p className="font-semibold text-sm text-gray-900 whitespace-nowrap">{showTotal ? `⃃ ${Number(totalRaw).toLocaleString()}` : "—"}</p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex justify-center items-center h-40">
            <p className="text-gray-400">{error ? error : "No orders are placed yet"}</p>
          </div>
        )}
      </div>
    </>
  );
};

export default AdminHome;
