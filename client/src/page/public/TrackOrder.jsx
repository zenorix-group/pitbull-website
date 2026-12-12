import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import { URL } from "../../Common/api";
import { getImageUrl } from "../../Common/functions";
import CourierStatus from "@/page/user/components/CourierStatus";
import { storeEmail } from "@/lib/storeContact";
import { Check, ClipboardList, PackageCheck, Truck, Home, CalendarDays, MapPin, Mail } from "lucide-react";
import "./track-order.css";

const steps = [
  ["pending", "Order received", ClipboardList],
  ["processing", "Confirmed", PackageCheck],
  ["shipped", "Shipped", Truck],
  ["delivered", "Delivered", Home],
];

const TrackOrder = () => {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [orderId, setOrderId] = useState(id || "");
  const [email, setEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const code = orderId.trim().replace(/^#/, "");
  // Order numbers from before order IDs also need the checkout email.
  const needsEmail = /^\d+$/.test(code);

  async function lookup(value, checkoutEmail) {
    setLoading(true);
    setError("");
    try {
      const { data } = await axios.post(`${URL}/public/order/${encodeURIComponent(value)}`,
        checkoutEmail ? { email: checkoutEmail } : {}, { timeout: 12000 });
      setOrder(data.order);
      setVerifiedEmail(checkoutEmail);
    } catch (failure) {
      setOrder(null);
      setError(failure.response?.data?.error || "Could not look up your order. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // A link from the confirmation email opens the order straight away.
  useEffect(() => {
    setOrderId(id || "");
    setOrder(null);
    setError("");
    if (id && !/^\d+$/.test(id)) lookup(id, "");
  }, [id]);

  function submit(event) {
    event.preventDefault();
    if (loading || !code) return;
    lookup(code, needsEmail ? email.trim() : "");
  }

  const canceled = ["canceled", "cancelled"].includes(order?.status);
  const current = steps.findIndex(([status]) => status === order?.status);
  const returned = order?.status === "returned";
  const longDate = (value) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const reachedOn = (status) => [...(order.statusHistory || [])].reverse().find((entry) => entry.status === status)?.date
    || (status === "pending" ? order.createdAt : null);
  const money = (amount) => new Intl.NumberFormat(undefined, { style: "currency", currency: order.currency || "AED" })
    .format(amount || 0).replace("AED", "⃃");

  const shortDate = (value) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const closed = canceled || returned;
  const delivered = order?.status === "delivered";
  // The headline date: when it arrived, or when it is expected.
  const keyDate = order && !closed && (delivered ? reachedOn("delivered") : order.deliveryDate);
  const statusLabel = canceled ? "Canceled" : returned ? "Returned" : current >= 0 ? steps[current][1] : order?.status;
  const place = [order?.address?.city, order?.address?.regionState, order?.address?.country].filter(Boolean).join(", ");

  return (
    <main className={`trk-page ${order ? "has-order" : ""}`}>
      <nav className="trk-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span>Track order</nav>
      <header className="trk-heading">
        <p>Orders</p>
        <h1>Track order</h1>
      </header>

      <div className="trk-layout">
        <div className="trk-side">
          <form className="trk-card trk-form" onSubmit={submit}>
            <label>Order ID
              <input type="text" required maxLength={25} placeholder="PB-XXXXXXXX" value={orderId} onChange={(event) => setOrderId(event.target.value)} />
            </label>
            {needsEmail && <label>Checkout email
              <input type="email" required autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>}
            <button type="submit" disabled={loading}>{loading ? "Searching…" : "Track order"}</button>
            {error && <p role="alert">{error}</p>}
          </form>

          {order && <section className="trk-card trk-details">
            <h2>Order details</h2>
            <dl>
              <div><CalendarDays aria-hidden="true" /><dt>Ordered on</dt><dd>{longDate(order.createdAt)}</dd></div>
              {place && <div><MapPin aria-hidden="true" /><dt>Delivering to</dt><dd>{place}</dd></div>}
              {order.trackingId && <div><Truck aria-hidden="true" /><dt>Courier tracking ID</dt><dd>{order.trackingId}</dd></div>}
              <div><Mail aria-hidden="true" /><dt>Need help?</dt><dd><a href={`mailto:${storeEmail}`}>{storeEmail}</a></dd></div>
            </dl>
          </section>}
        </div>

        {order && <div className="trk-main">
          <section className="trk-card trk-status">
            <header>
              <div>
                <p className="trk-label">Order ID</p>
                <h2>{order.publicId || `#${order.orderId}`}</h2>
              </div>
              <span className={`trk-badge ${closed ? "is-closed" : ""}`}>{statusLabel}</span>
            </header>

            {keyDate && <p className="trk-eta">{delivered ? "Delivered on" : "Estimated delivery"}<strong>{longDate(keyDate)}</strong></p>}
            {closed ? <p className="trk-closed">This order was {canceled ? "canceled" : "returned"}.</p>
              : current >= 0 && <ol className="trk-steps">{steps.map(([status, label, Icon], index) => (
                <li key={status} className={index <= current ? "is-done" : ""} aria-current={index === current ? "step" : undefined}>
                  <i>{index < current || delivered ? <Check aria-hidden="true" /> : <Icon aria-hidden="true" />}</i>
                  <span>{label}</span>
                  <small>{index <= current && reachedOn(status) ? shortDate(reachedOn(status)) : "Pending"}</small>
                </li>
              ))}</ol>}
            {order.trackingAvailable && <CourierStatus orderId={order.publicId || order._id} checkoutEmail={verifiedEmail} />}
          </section>

          <section className="trk-card">
            <h2>Items <em>{order.products.length}</em></h2>
            <ul className="trk-items">
              {order.products.map((item, index) => (
                <li key={index}>
                  {item.productId?.imageURL ? <img src={getImageUrl(item.productId.imageURL, URL)} alt="" /> : <i />}
                  <div><strong>{item.productId?.name || "Product"}</strong><span>Qty {item.quantity} × {money(item.price)}</span></div>
                  <b>{money(item.price * item.quantity)}</b>
                </li>
              ))}
            </ul>
            <dl className="trk-total">
              <div><dt>Shipping</dt><dd>{order.shipping ? money(order.shipping) : "Free"}</dd></div>
              <div><dt>Total</dt><dd>{money(order.totalPrice)}</dd></div>
            </dl>
          </section>
        </div>}
      </div>
    </main>
  );
};

export default TrackOrder;
