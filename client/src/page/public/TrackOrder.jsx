import React, { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import { URL } from "../../Common/api";
import { getImageUrl } from "../../Common/functions";
import CourierStatus from "@/page/user/components/CourierStatus";
import PbdHeader from "@/components/pbd/PbdHeader";
import PbdFooter, { PbdFloating } from "@/components/pbd/PbdFooter";
import Icon from "@/components/pbd/PbdIcon";
import "../user/others/home-v2.css";
import "../user/others/home-v2-extra.css";
import "../user/others/about-v2.css";
import "../user/others/track-v2.css";

// Layout, classes and copy follow the design reference pages/track-order.html.
const steps = [
  ["pending", "Order received", "We have received your order.", "box"],
  ["processing", "Confirmed", "Your items are being prepared for dispatch.", "layer"],
  ["shipped", "Dispatched", "Your parcel has been handed to the courier.", "truck"],
  ["delivered", "Delivered", "Your parcel has been delivered.", "check"],
];

const TrackOrder = () => {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [orderId, setOrderId] = useState(id || "");
  const [email, setEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [copied, setCopied] = useState("");
  const resultRef = useRef(null);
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
      setTimeout(() => { resultRef.current?.focus(); resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, 50);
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

  async function copy(text, label) {
    try { await navigator.clipboard.writeText(text); setCopied(label); } catch { setCopied("Copy is not available in this browser."); }
  }

  const canceled = ["canceled", "cancelled"].includes(order?.status);
  const returned = order?.status === "returned";
  const closed = canceled || returned;
  const current = steps.findIndex(([status]) => status === order?.status);
  const delivered = order?.status === "delivered";
  const longDate = (value) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const stamp = (value) => new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const reachedOn = (status) => [...(order?.statusHistory || [])].reverse().find((entry) => entry.status === status)?.date
    || (status === "pending" ? order?.createdAt : null);
  const money = (amount) => new Intl.NumberFormat(undefined, { style: "currency", currency: order?.currency || "EUR" })
    .format(amount || 0).replace("EUR", "€");
  const statusLabel = canceled ? "Cancelled" : returned ? "Returned" : current >= 0 ? steps[current][1] : order?.status;
  const place = [order?.address?.city, order?.address?.regionState, order?.address?.country].filter(Boolean).join(", ");
  const reference = order ? (order.publicId || `#${order.orderId}`) : "";
  const estimate = delivered ? longDate(reachedOn("delivered")) : closed ? "Not applicable" : order?.deliveryDate ? longDate(order.deliveryDate) : "Pending dispatch";

  return <div className="pbd pbd-page">
    <PbdHeader />
    <main className="tr-page" id="main"><div className="wrap">
      <nav className="tr-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><span aria-current="page">Track order</span></nav>
      <div className="tr-heading">
        <div className="eyebrow">ORDER SUPPORT</div>
        <h1>Track your order<span>.</span></h1>
        <p>Find the latest status of your order, follow its journey and check your delivery information.</p>
      </div>

      {!order && <div className="tr-layout" id="tr-lookup">
        <section className="tr-panel" aria-labelledby="tr-lookup-title">
          <h2 id="tr-lookup-title">Find your order.</h2>
          <p>Enter your Order ID{needsEmail ? " and the email address used at checkout" : ""}.</p>
          <form className="tr-form" onSubmit={submit} aria-busy={loading}>
            <div className="tr-fields">
              <div className="tr-field">
                <label className="tr-label" htmlFor="tr-ref">Order ID</label>
                <input id="tr-ref" name="reference" placeholder="e.g. PB-XXXXXXXX" required maxLength={25} autoComplete="off" value={orderId} onChange={(event) => setOrderId(event.target.value)} aria-describedby="tr-ref-note" />
                <span className="tr-small" id="tr-ref-note">Find this in your confirmation email.</span>
              </div>
              {needsEmail && <div className="tr-field">
                <label className="tr-label" htmlFor="tr-email">Order email</label>
                <input id="tr-email" name="email" type="email" placeholder="Email address" required maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
                <span className="tr-small">Use the email from your order.</span>
              </div>}
            </div>
            <button type="submit" className="btn primary" disabled={loading}><span><Icon name="package-track" /> {loading ? "Finding your order…" : "Track order"}</span><Icon name="arrow" /></button>
            {error && <div className="tr-error" role="alert">{error}</div>}
          </form>
        </section>
        <section className="tr-panel" aria-labelledby="tr-help-title">
          <div className="tr-assist"><Icon name="headset" /><div>
            <h3 id="tr-help-title">Need help finding your order?</h3>
            <p>Check your order confirmation email for your Order ID. If you still need assistance, our team can help.</p>
            <Link className="tr-link" to="/contact-us">Contact us →</Link>
          </div></div>
        </section>
      </div>}

      {order && <section className="tr-results" aria-labelledby="tr-result-title">
        <div className="tr-result-head">
          <div>
            <div className="eyebrow">ORDER OVERVIEW</div>
            <div className="tr-reference">
              <h2 id="tr-result-title" tabIndex={-1} ref={resultRef}>{reference}<span>.</span></h2>
              <button type="button" className="tr-copy-order" aria-label="Copy Order ID" title="Copy Order ID" onClick={() => copy(reference, "Order ID copied.")}><Icon name="document" /></button>
            </div>
            <p>Placed {longDate(order.createdAt)}</p>
            <div className="tr-copy-message" role="status">{copied}</div>
          </div>
          <span className={`tr-status${closed ? " issue" : ""}`} role="status">{statusLabel}</span>
        </div>

        <div className="tr-layout">
          <div className="tr-left">
            <section className="tr-panel" aria-labelledby="tr-journey-title">
              <h2 id="tr-journey-title">Delivery progress.</h2>
              <div className="tr-estimate"><Icon name="truck" /><div><span className="tr-small">{delivered ? "Actual delivery date" : "Estimated delivery"}</span><strong>{estimate}</strong></div></div>
              <ol className="tr-timeline">{steps.map(([status, title, text, icon], index) => {
                const type = closed ? (index === 0 ? "done" : "future") : index < current ? "done" : index === current ? "current" : "future";
                const when = type !== "future" && reachedOn(status);
                return <li key={status} className={`tr-step ${type}`} aria-current={type === "current" ? "step" : undefined}>
                  <span className="tr-dot"><Icon name={type === "done" || (delivered && index === current) ? "check" : icon} /></span>
                  <div><h3>{title}</h3><p>{type === "future" ? "Not yet reached." : text}</p></div>
                  <span className="tr-time">{type === "future" ? "Pending" : when ? stamp(when) : "Complete"}</span>
                </li>;
              })}</ol>
              {closed && <div className="tr-alert">This order was {canceled ? "cancelled" : "returned"}. {canceled ? "No further shipment activity is expected." : "Contact support if you have questions about your refund."}</div>}
              {order.trackingAvailable && <CourierStatus orderId={order.publicId || order._id} checkoutEmail={verifiedEmail} />}
            </section>

            <section className="tr-panel" aria-labelledby="tr-shipment-title">
              <h2 id="tr-shipment-title">Shipment details.</h2>
              <div className="tr-meta">
                <div><span className="tr-small">Delivery destination</span><strong>{place || "Not available"}</strong></div>
                <div><span className="tr-small">Tracking reference</span><strong>{order.trackingId || "Not yet assigned"}</strong></div>
              </div>
              <div className="tr-shipment">
                {order.trackingId && <button className="btn ghost" type="button" onClick={() => copy(order.trackingId, "Tracking reference copied.")}><span><Icon name="document" /> Copy tracking reference</span><Icon name="arrow" /></button>}
                {!order.trackingId && <p className="tr-note">Carrier tracking is available after shipment.</p>}
              </div>
            </section>
          </div>

          <div className="tr-right">
            <section className="tr-panel" aria-labelledby="tr-items-title">
              <h2 id="tr-items-title">Items in your order.</h2>
              <div className="tr-items">{order.products.map((item, index) => <article className="tr-item" key={index}>
                <span className="tr-photo">{item.productId?.imageURL && <img src={getImageUrl(item.productId.imageURL, URL)} alt="" width="68" height="68" />}</span>
                <div><h3>{item.productId?.name || "Product"}</h3><p>Qty {item.quantity} × {money(item.price)}</p><p>{money(item.price * item.quantity)}</p></div>
              </article>)}</div>
            </section>
            <section className="tr-panel" aria-labelledby="tr-payment-title">
              <h2 id="tr-payment-title">Order summary.</h2>
              <div className="tr-meta">
                <div><span className="tr-small">Shipping</span><strong>{order.shipping ? money(order.shipping) : "Free"}</strong></div>
                <div><span className="tr-small">Total</span><strong>{money(order.totalPrice)}</strong></div>
              </div>
            </section>
            <section className="tr-panel">
              <div className="tr-assist"><Icon name="headset" /><div>
                <h3>Questions about your delivery?</h3>
                <p>Contact our team with your Order ID for assistance.</p>
                <Link className="tr-link" to="/contact-us">Get support →</Link>
              </div></div>
            </section>
          </div>
        </div>

        <div className="tr-bottom">
          <button className="tr-link" type="button" onClick={() => { setOrder(null); setCopied(""); }}>← Track another order</button>
          <Link className="btn ghost" to="/collections">Continue shopping <Icon name="arrow" /></Link>
        </div>
      </section>}
    </div></main>
    <PbdFooter />
    <PbdFloating />
  </div>;
};

export default TrackOrder;
