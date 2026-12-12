import React, { useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import date from "date-and-time";
import { URL } from "../../../Common/api";
import StatusComponent from "../../../components/StatusComponent";
import { orderStatusLabel } from "../../../Common/orderStatus";

const dialCodes = { AE: "971", IN: "91", IT: "39", SA: "966", QA: "974", OM: "968", KW: "965", BH: "973", GB: "44", US: "1", DE: "49", FR: "33" };

// The moves the server accepts from each status.
const nextStatuses = {
  processing: ["shipped", "delivered", "returned", "canceled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
};

const questions = {
  canceled: "Cancel this order? The items go back into stock and this cannot be undone.",
  returned: "Mark this order as returned? The items go back into stock and this cannot be undone.",
};

async function saveOrder(order, body) {
  const { data } = await axios.patch(`${URL}/admin/order-status/${order._id}`, body, { withCredentials: true, timeout: 45000 });
  return data;
}

// Opens WhatsApp with the update typed in; staff press send themselves.
function whatsappLink(order) {
  const raw = String(order.address?.phoneNumber || order.guestPhone || "").trim();
  let phone = raw.replace(/\D/g, "");
  if (!phone) return null;
  const dial = dialCodes[order.marketCountry];
  if (raw.startsWith("00")) phone = phone.slice(2);
  else if (!raw.startsWith("+") && dial && !(phone.startsWith(dial) && phone.length > 10)) phone = dial + phone.replace(/^0/, "");
  const code = order.publicId || order.orderId;
  const items = (order.products || []).map((item) => {
    const options = Object.values(item.attributes || {}).join(", ");
    return `- ${item.productId?.name || "Product"}${options ? ` (${options})` : ""} x ${item.quantity}`;
  });
  const text = [
    `Hello ${order.address?.firstName || ""}, your PITBULL order is ${orderStatusLabel(order.status).toLowerCase()}.`,
    `Order ID: ${code}`,
    ...items,
    `Total: ${order.currency || "AED"} ${order.totalPrice}`,
    order.deliveryDate && order.status !== "delivered" && `Estimated delivery: ${date.format(new Date(order.deliveryDate), "DD MMM YYYY")}`,
    `Track your order: ${window.location.origin}/track-order/${code}`,
  ].filter(Boolean).join("\n");
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

// Status moves shared by the Confirm/Cancel buttons and the status dropdown.
function useStatusChange(order, onDone) {
  const [busy, setBusy] = useState(false);

  async function decide(status) {
    if (questions[status] && !window.confirm(questions[status])) return;
    const body = { status };
    if (status === "delivered") {
      if (!window.confirm("Mark this order as delivered?")) return;
      if (order.paymentMode === "cashOnDelivery") {
        body.paymentStatus = window.confirm("Has the cash been collected? OK = yes, Cancel = not yet.") ? "yes" : "no";
      }
    }
    setBusy(true);
    try {
      const data = await saveOrder(order, body);
      if (data.confirmationEmail === "sent") toast.success("Order confirmed and emailed to the customer");
      else if (data.confirmationEmail === "failed") toast.error("Order confirmed, but the email did not send. Use WhatsApp.");
      else toast.success(`Order marked ${orderStatusLabel(status).toLowerCase()}`);
      if (data.refund?.manualRefundRequired) toast("This order was paid. Refund the customer yourself.", { duration: 8000 });
      await onDone();
    } catch (error) {
      toast.error(error.response?.data?.error || "Could not update the order.");
    } finally {
      setBusy(false);
    }
  }

  return [busy, decide];
}

const statusColours = {
  processing: "bg-red-600",
  shipped: "bg-blue-600",
  delivered: "bg-green-700",
};

// The status badge. Where a further move is possible it is a dropdown.
export function StatusSelect({ order, onDone }) {
  const [busy, decide] = useStatusChange(order, onDone);
  const next = nextStatuses[order.status];
  if (!next) return <StatusComponent status={order.status} />;
  return (
    <select
      aria-label="Change order status"
      value={order.status}
      disabled={busy}
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => decide(event.target.value)}
      className={`order-status-select ${statusColours[order.status]}`}
    >
      <option value={order.status}>{busy ? "Saving…" : orderStatusLabel(order.status)}</option>
      {next.map((status) => <option key={status} value={status}>{orderStatusLabel(status)}</option>)}
    </select>
  );
}

export default function OrderDecision({ order, onDone }) {
  const [busy, decide] = useStatusChange(order, onDone);
  const link = !["pending", "canceled", "cancelled", "returned"].includes(order.status) && whatsappLink(order);
  return (
    <div className="flex flex-wrap items-center gap-2" onClick={(event) => event.stopPropagation()}>
      {order.status === "pending" && <>
        <button type="button" disabled={busy} onClick={() => decide("processing")} className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50">{busy ? "Saving…" : "Confirm"}</button>
        <button type="button" disabled={busy} onClick={() => decide("canceled")} className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50">Cancel</button>
      </>}
      {link && <a href={link} target="_blank" rel="noreferrer" className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700">WhatsApp</a>}
    </div>
  );
}

// The date the customer sees on Track Order. Editable until the order is closed.
export function DeliveryDate({ order, onDone }) {
  const saved = order.deliveryDate ? date.format(new Date(order.deliveryDate), "YYYY-MM-DD") : "";
  const [value, setValue] = useState(saved);
  const [busy, setBusy] = useState(false);
  useEffect(() => setValue(saved), [saved]);

  if (!["pending", "processing", "shipped"].includes(order.status)) {
    return <span>{saved && date.format(new Date(order.deliveryDate), "MMM DD YYYY")}</span>;
  }

  async function save() {
    setBusy(true);
    try {
      await saveOrder(order, { status: order.status, date: value });
      toast.success("Delivery date saved");
      await onDone();
    } catch (error) {
      toast.error(error.response?.data?.error || "Could not save the delivery date.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2" onClick={(event) => event.stopPropagation()}>
      <input type="date" aria-label="Estimated delivery date" value={value} min={date.format(new Date(), "YYYY-MM-DD")} onChange={(event) => setValue(event.target.value)} className="admin-input w-40 text-xs" />
      {value && value !== saved && <button type="button" disabled={busy} onClick={save} className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>}
    </div>
  );
}
