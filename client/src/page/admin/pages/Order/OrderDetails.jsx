import React, { useEffect, useState } from "react";
import BreadCrumbs from "../../Components/BreadCrumbs";
import { useParams } from "react-router-dom";
import axios from "axios";
import { useSelector } from "react-redux";
import date from "date-and-time";

import { URL } from "../../../../Common/api";
import { getImageUrl } from "@/Common/functions";
import { FiDownload } from "react-icons/fi";
import { BiCalendar, BiHash } from "react-icons/bi";
import { FaRegCreditCard, FaMapMarkerAlt } from "react-icons/fa";
import { AiOutlineUser, AiOutlinePhone } from "react-icons/ai";
import { HiOutlineMail } from "react-icons/hi";
import StatusComponent from "../../../../components/StatusComponent";

const OrderDetails = () => {
  const { id } = useParams();
  const [orderData, setOrderData] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [awb, setAwb] = useState("");
  const [shipmentFeedback, setShipmentFeedback] = useState("");
  const [shipmentSaving, setShipmentSaving] = useState(false);
  const user = useSelector(state => state.user.user);
  const canEditShipment = user?.role === "superAdmin" || user?.permissions?.some(permission => ["orders", "orders:edit"].includes(permission));
  const indiaOrder = ["in", "india"].includes(String(orderData.marketCountry || orderData.address?.country || "").trim().toLowerCase());

  useEffect(() => {
    const loadInitialData = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${URL}/admin/order/${id}`, {
          withCredentials: true,
        });

        if (res) {
          setOrderData(res.data.order);
          setAwb(res.data.order.shipment?.awb || "");
          setLoading(false);

          // Mark order as read when viewed
          try {
            await axios.patch(`${URL}/admin/order-mark-read/${id}`, {}, {
              withCredentials: true,
            });
          } catch (markReadError) {
            console.error("Failed to mark order as read:", markReadError);
          }
        }
      } catch (error) {
        setLoading(false);
        setError(error);
      }
    };
    loadInitialData();
  }, [id]);

  async function saveShipment(event) {
    event.preventDefault();
    setShipmentSaving(true);
    setShipmentFeedback("");
    try {
      const { data } = await axios.patch(`${URL}/admin/order/${id}/shipment`, { awb }, { withCredentials: true, timeout: 25000 });
      setOrderData(current => ({ ...current, shipment: data.shipment }));
      setAwb(data.shipment.awb);
      setShipmentFeedback(`Shipment linked. Courier status: ${data.status}`);
    } catch (failure) {
      setShipmentFeedback(failure.response?.data?.error || "Could not link the shipment.");
    } finally {
      setShipmentSaving(false);
    }
  }

  // Downloading invoice
  const handleGenerateInvoice = async () => {
    try {
      const response = await axios.get(`${URL}/admin/order-invoice/${id}`, {
        responseType: "blob",
        withCredentials: true,
      });
      const contentType = response.headers["content-type"] || "";
      if (contentType.includes("application/pdf")) {
        const blob = new Blob([response.data], { type: "application/pdf" });
        const link = document.createElement("a");
        link.href = window.URL.createObjectURL(blob);
        link.download = "invoice.pdf";
        link.click();
      } else {
        // attempt to read error message returned as JSON
        try {
          const text = await response.data.text();
          const json = JSON.parse(text);
          console.error("Invoice generation error:", json);
          alert(json.error || "Unable to generate invoice");
        } catch (e) {
          console.error("Unknown response while generating invoice", e);
          alert("Unable to generate invoice");
        }
      }
    } catch (error) {
      console.error("Error generating invoice:", error);
    }
  };

  return (
    <div className="p-5 w-full min-h-screen overflow-x-hidden md:overflow-visible text-sm">
      <div className="xy-center font-semibold">
        <div>
          <h1 className="font-bold text-2xl">Orders Details</h1>
          <BreadCrumbs list={["Dashboard", "Orders", "Order Details"]} />
        </div>
        <div className="flex">
          <button
            className="admin-button-fl bg-blue-700 hover:bg-blue-500 active:bg-blue-400 text-white"
            onClick={handleGenerateInvoice}
          >
            <FiDownload />
            Invoice
          </button>
        </div>
      </div>
      {indiaOrder && <section className="admin-div mt-5 space-y-3">
        <h2 className="text-lg font-bold">Carrier shipment</h2>
        {orderData.shipment?.carrier && <p>{orderData.shipment.carrier}{orderData.shipment.awb && ` · AWB ${orderData.shipment.awb}`}</p>}
        {canEditShipment && <form onSubmit={saveShipment} className="flex flex-wrap items-end gap-2">
          <label className="flex max-w-64 flex-col gap-1">Booked Shiprocket AWB
            <input className="admin-input" minLength={4} maxLength={35} required value={awb} onChange={event => setAwb(event.target.value)} />
          </label>
          <button className="rounded border bg-white px-4 py-2 font-semibold" type="submit" disabled={shipmentSaving}>{shipmentSaving ? "Checking…" : "Link shipment"}</button>
        </form>}
        {shipmentFeedback && <p role="status">{shipmentFeedback}</p>}
      </section>}
      {orderData && (
        <>
          <div className="flex flex-col lg:flex-row gap-5 mt-5">
            <div className="tile">
              <div className="flex items-center justify-between">
                <h1 className="text-lg font-bold line-clamp-1">Order #</h1>
                <div>
                  <StatusComponent status={orderData.status} />
                </div>
              </div>
              <div className="xy-center">
                <div className="tile-row">
                  <div className="tile-row-icon">
                    <BiHash />
                  </div>
                  Order Id
                </div>
                <p>{orderData.orderId || orderData._id}</p>
              </div>
              <div className="xy-center">
                <div className="tile-row ">
                  <div className="tile-row-icon">
                    <BiCalendar />
                  </div>
                  Order Date
                </div>
                <p>
                  {date.format(new Date(orderData.createdAt), "MMM DD YYYY")}
                </p>
              </div>
              <div className="xy-center">
                <div className="tile-row">
                  <div className="tile-row-icon">
                    <FaRegCreditCard />
                  </div>
                  Payment Method
                </div>
                <p>{orderData.paymentMode}</p>
              </div>
            </div>
            <div className="tile">
              <div>
                <h1 className="text-lg font-bold">Customer</h1>
              </div>
              <div className="xy-center">
                <div className="tile-row ">
                  <div className="tile-row-icon">
                    <AiOutlineUser />
                  </div>
                  Customer
                </div>
                <p>
                  {orderData.address?.firstName} {orderData.address?.lastName}
                </p>
              </div>
              <div className="xy-center">
                <div className="tile-row">
                  <div className="tile-row-icon">
                    <HiOutlineMail />
                  </div>
                  Email
                </div>
                <p>{orderData.address?.email}</p>
              </div>
              <div className="xy-center">
                <div className="tile-row">
                  <div className="tile-row-icon">
                    <AiOutlinePhone />
                  </div>
                  Phone
                </div>
                <p>{orderData.address?.phoneNumber}</p>
              </div>
            </div>
            <div className="tile">
              <div>
                <h1 className="text-lg font-bold">Address</h1>
              </div>
              <div className="xy-center">
                <div className="tile-row">
                  <div className="tile-row-icon">
                    <FaMapMarkerAlt />
                  </div>
                  Shipping Address
                </div>
                <p>
                  {orderData.address?.address}, {orderData.address?.pinCode}
                </p>
              </div>
              <div>
                <h1 className="text-lg font-bold mt-5">Delivery Date</h1>
              </div>
              <div className="xy-center">
                <div className="tile-row ">
                  <div className="tile-row-icon">
                    <BiCalendar />
                  </div>
                  Expected Date
                </div>
                <p>
                  {date.format(new Date(orderData.deliveryDate), "MMM DD YYYY")}
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-col lg:flex-row gap-5">
            <div className="bg-white rounded-lg p-5 font-semibold mt-5 lg:w-2/3 overflow-x-scroll lg:overflow-hidden">
              <h1 className="text-lg font-bold">Order List</h1>
              <table className="w-full min-w-max table-auto">
                <thead>
                  <tr>
                    <td className="admin-table-head">No:</td>
                    <td className="admin-table-head w-64">Product</td>
                    <td className="admin-table-head">Quantity</td>
                    <td className="admin-table-head">Price</td>
                    <td className="admin-table-head">Total</td>
                  </tr>
                </thead>
                <tbody>
                  {orderData.products &&
                    orderData.products.map((item, index) => {
                      const isLast = index === orderData.products.length - 1;
                      const classes = isLast
                        ? "p-4"
                        : "p-4 border-b border-gray-200 ";
                      return (
                        <tr
                          key={index}
                          className={`${classes} hover:bg-gray-200 active:bg-gray-300 cursor-pointer`}
                        >
                          <td className="admin-table-row">{index + 1}</td>
                          <td className="admin-table-row">
                            <div className="flex items-center gap-2">
                              <div className="w-10 h-10 overflow-clip flex justify-center items-center shrink-0">
                                {item.productId.imageURL ? (
                                  <img
                                    src={getImageUrl(item.productId.imageURL, URL)}
                                    alt="img"
                                    className="object-contain w-full h-full"
                                  />
                                ) : (
                                  <div className="w-10 h-10 bg-slate-300 rounded-md"></div>
                                )}
                              </div>
                              <div className="flex flex-col gap-1">
                                <p className="line-clamp-2">
                                  {item.productId.name}
                                </p>
                                {item.attributes && (
                                  <div className="text-xs text-gray-500">
                                    {Object.entries(item.attributes).map(
                                      ([key, value]) => (
                                        <p key={key}>
                                          <span className="font-medium">
                                            {key}:
                                          </span>{" "}
                                          {value}
                                        </p>
                                      )
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="admin-table-row">{item.quantity}</td>
                          <td className="admin-table-row">{item.price}</td>
                          <td className="admin-table-row">
                            {item.price * item.quantity}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
            <div className="bg-white rounded-lg p-5 font-semibold mt-5 lg:w-1/3 ">
              <h1 className="text-lg font-bold">Order Summary</h1>
              <div className="border-b border-gray-200 pb-2 mb-2">
                <div className="cart-total-li">
                  <p className="cart-total-li-first">Sub Total</p>
                  <p className="cart-total-li-second">{orderData.currency || "INR"} {orderData.subTotal}</p>
                </div>
                <div className="cart-total-li">
                  <p className="cart-total-li-first">Shipping</p>
                  <p className="cart-total-li-second">
                    {orderData.shipping === 0 ? "Free" : `${orderData.currency || "INR"} ${orderData.shipping}`}
                  </p>
                </div>
                <div className="cart-total-li">
                  <p className="cart-total-li-first">Discount</p>
                  <p className="cart-total-li-second">
                    {orderData.currency || "INR"} {orderData.discount || 0}
                  </p>
                </div>
                <div className="cart-total-li">
                  <p className="cart-total-li-first">{orderData.taxIncluded ? "Tax included" : "Tax"}</p>
                  <p className="cart-total-li-second">{orderData.currency || "INR"} {orderData.tax || 0}</p>
                </div>
              </div>
              <div className="cart-total-li">
                <p className="font-semibold text-gray-500">Total</p>
                <p className="font-semibold">
                  {orderData.currency || "INR"} {orderData.totalPrice}
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default OrderDetails;
