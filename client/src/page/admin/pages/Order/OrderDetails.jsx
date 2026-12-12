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
import toast from "react-hot-toast";
import OrderDecision, { DeliveryDate, StatusSelect } from "../../Components/OrderDecision";

// One labelled value. The label sits above the value, so long values wrap
// instead of colliding with it.
const Field = ({ icon: Icon, label, children }) => (
  <div className="flex items-start gap-3">
    <div className="tile-row-icon shrink-0"><Icon /></div>
    <div className="min-w-0 flex-1">
      <p className="text-xs font-normal text-gray-500">{label}</p>
      <div className="mt-0.5 break-words text-sm font-semibold">{children || "-"}</div>
    </div>
  </div>
);

const Card = ({ title, action, className = "", children }) => (
  <section className={`min-w-0 rounded-lg bg-white p-5 ${className}`}>
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

const formatDate = (value) => (value ? date.format(new Date(value), "MMM DD YYYY") : "");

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

  const address = orderData.address || {};
  const fullName = [address.firstName, address.lastName].filter(Boolean).join(" ");
  const addressLines = [
    address.address,
    [address.city, address.regionState, address.pinCode].filter(Boolean).join(", "),
    address.country,
  ].filter(Boolean);

  async function reloadOrder() {
    const { data } = await axios.get(`${URL}/admin/order/${orderData._id}`, { withCredentials: true });
    setOrderData(data.order);
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText([fullName, ...addressLines, address.phoneNumber].filter(Boolean).join("\n"));
      toast.success("Address copied");
    } catch {
      toast.error("Could not copy the address.");
    }
  }

  return (
    <div className="p-5 w-full min-h-screen overflow-x-hidden md:overflow-visible text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 font-semibold">
        <div>
          <h1 className="font-bold text-2xl">Orders Details</h1>
          <BreadCrumbs list={["Dashboard", "Orders", "Order Details"]} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {orderData._id && <OrderDecision order={orderData} onDone={reloadOrder} />}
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
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            <Card title="Order" action={orderData._id && <StatusSelect order={orderData} onDone={reloadOrder} />}>
              <div className="space-y-4">
                <Field icon={BiHash} label="Order ID">
                  {orderData.publicId || orderData.orderId || orderData._id}
                  {orderData.publicId && <span className="ml-2 font-normal text-gray-500">#{orderData.orderId}</span>}
                </Field>
                <Field icon={BiCalendar} label="Order date">{formatDate(orderData.createdAt)}</Field>
                <Field icon={BiCalendar} label={orderData.status === "delivered" ? "Delivered on" : ["returned", "canceled", "cancelled"].includes(orderData.status) ? "Delivery date" : "Estimated delivery"}>
                  {orderData._id && <DeliveryDate order={orderData} onDone={reloadOrder} />}
                </Field>
                <Field icon={FaRegCreditCard} label="Payment method">
                  {orderData.paymentMode === "cashOnDelivery" ? "Pay on delivery" : orderData.paymentMode}
                </Field>
              </div>
            </Card>
            <Card title="Customer">
              <div className="space-y-4">
                <Field icon={AiOutlineUser} label="Name">{fullName}</Field>
                <Field icon={AiOutlinePhone} label="Phone">
                  {address.phoneNumber && <a className="hover:underline" href={`tel:${address.phoneNumber}`}>{address.phoneNumber}</a>}
                </Field>
                <Field icon={HiOutlineMail} label="Email">
                  {address.email && <a className="break-all hover:underline" href={`mailto:${address.email}`}>{address.email}</a>}
                </Field>
              </div>
            </Card>
            <Card
              title="Shipping address"
              className="md:col-span-2 xl:col-span-1"
              action={addressLines.length > 0 && <button type="button" onClick={copyAddress} className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold">Copy</button>}
            >
              <Field icon={FaMapMarkerAlt} label="Deliver to">
                <address className="not-italic leading-6">
                  <p>{fullName}</p>
                  {addressLines.map((line, index) => <p key={index} className="font-normal">{line}</p>)}
                </address>
              </Field>
            </Card>
          </div>
          {orderData.notes && <p className="bg-white rounded-lg p-5 mt-5"><strong>Delivery instructions:</strong> {orderData.notes}</p>}
          <div className="mt-5 grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
            <div className="min-w-0 overflow-x-auto rounded-lg bg-white p-5 font-semibold xl:col-span-2">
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
            <div className="min-w-0 rounded-lg bg-white p-5 font-semibold">
              <h1 className="text-lg font-bold">Order Summary</h1>
              <div className="border-b border-gray-200 pb-2 mb-2">
                <div className="cart-total-li">
                  <p className="cart-total-li-first">Sub Total</p>
                  <p className="cart-total-li-second">{orderData.currency || "AED"} {orderData.subTotal}</p>
                </div>
                <div className="cart-total-li">
                  <p className="cart-total-li-first">Shipping</p>
                  <p className="cart-total-li-second">
                    {orderData.shipping === 0 ? "Free" : `${orderData.currency || "AED"} ${orderData.shipping}`}
                  </p>
                </div>
                <div className="cart-total-li">
                  <p className="cart-total-li-first">Discount</p>
                  <p className="cart-total-li-second">
                    {orderData.currency || "AED"} {orderData.discount || 0}
                  </p>
                </div>
                <div className="cart-total-li">
                  <p className="cart-total-li-first">{orderData.taxIncluded ? "Tax included" : "Tax"}</p>
                  <p className="cart-total-li-second">{orderData.currency || "AED"} {orderData.tax || 0}</p>
                </div>
              </div>
              <div className="cart-total-li">
                <p className="font-semibold text-gray-500">Total</p>
                <p className="font-semibold">
                  {orderData.currency || "AED"} {orderData.totalPrice}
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
