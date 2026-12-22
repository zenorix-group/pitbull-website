import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { commonRequest } from "@/Common/api";
import { mapSearch, showroomPhone, showroomPhoneUrl, storeEmail, whatsappNumber, whatsappUrl } from "@/lib/storeContact";
import PbdHeader from "@/components/pbd/PbdHeader";
import PbdFooter, { PbdFloating } from "@/components/pbd/PbdFooter";
import Icon from "@/components/pbd/PbdIcon";
import "./home-v2.css";
import "./home-v2-extra.css";
import "./about-v2.css";
import "./contact-v2.css";

// Layout, classes and copy follow the design reference pages/contact-us.html.
const channels = [
  ["message", "General enquiries", storeEmail, `mailto:${storeEmail}`],
  ["headset", "Main showroom", showroomPhone, showroomPhoneUrl],
  ["whatsapp", "WhatsApp", whatsappNumber, whatsappUrl],
];

const support = [
  ["package-track", "Track your order", "Check your delivery status.", "/track-order"],
  ["return", "Returns & refunds", "Review the return request process.", "/return-policy"],
  ["building", "Corporate & bulk enquiries", "Request a quotation for your business.", "/contact-us?enquiry=bulk#contact-form-section"],
  ["message", "Frequently asked questions", "Find answers to common questions.", "/faqs"],
];

const showrooms = [
  ["Maliha / Main Showroom", "Maliha Road, Industrial Area 18, Sharjah, UAE", "+971 6 533 5697"],
  ["Al Quoz Showroom", "Warehouse 30, First Al Khail Street, Al Quoz Industrial Area 3, Dubai, UAE", "+971 4 395 4478"],
  ["Deira Showroom", "Al Burj Street, Naif, Deira, Dubai, UAE", "+971 4 221 2525"],
  ["King Faisal Showroom", "King Faisal Road, next to Kamat Restaurant, Sharjah, UAE", "+971 6 521 5043"],
  ["Rolla Showroom", "Al Zahra’a Street, Al Gharb Al Ghuwair, Rolla, Sharjah, UAE", "+971 6 546 3716"],
  ["Ajman Showroom", "Ajman Industrial Area 2, Ajman, UAE", "+971 6 569 9622"],
];

const enquiryTypes = ["Product guidance", "Bulk order", "Distributor enquiry", "Showroom visit"];

export default function Contact() {
  const [params] = useSearchParams();
  const product = (params.get("product") || "").slice(0, 120);
  const sku = (params.get("sku") || "").slice(0, 100);
  const bulk = params.get("enquiry") === "bulk";
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);
    const form = event.currentTarget;
    try {
      const result = await commonRequest("POST", "/public/enquiries", new FormData(form));
      if (result?.ok && result?.enquiryId) {
        form.reset();
        setFeedback({ ok: true, title: "Enquiry sent.", text: "Thanks — your enquiry has been sent to the PITBULL team." });
        toast.success("Thanks — your enquiry has been sent to the PITBULL team.");
      } else {
        const message = result?.response?.data?.error || result?.error || result?.message || "We could not send your enquiry. Please try again.";
        setFeedback({ ok: false, title: "Enquiry not sent.", text: message });
      }
    } catch (error) {
      setFeedback({ ok: false, title: "Enquiry not sent.", text: error?.response?.data?.error || "We could not send your enquiry. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return <div className="pbd pbd-page">
    <PbdHeader />
    <main className="contact-v2" id="main">
      <div className="wrap">
        <nav className="contact-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Contact Us</span></nav>
        <header className="contact-heading">
          <div className="eyebrow">CONTACT PITBULL</div>
          <h1>Let’s talk safety<span>.</span></h1>
          <p>Need product guidance, help with an order or advice for your business? Connect with the right team.</p>
        </header>

        <div className="contact-channels" aria-label="Direct contact options">
          {channels.map(([icon, label, value, href]) => <a className="contact-channel" href={href} key={label} {...(href.startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            <span className="contact-channel-icon"><Icon name={icon} /></span>
            <div><span className="contact-label">{label}</span><strong>{value}</strong></div>
            <Icon name="arrow" className="channel-arrow" />
          </a>)}
        </div>

        <section className="contact-form-layout" id="contact-form-section" aria-labelledby="contact-title">
          <div className="contact-panel">
            <h2 id="contact-title">Send us a message<span>.</span></h2>
            <p className="contact-intro">Fields marked * are required.</p>
            <form id="contact-form" className="contact-form" onSubmit={submit}>
              <div className="contact-fields">
                <label htmlFor="contact-name">Full name <span className="required-mark">*</span><input id="contact-name" name="name" type="text" autoComplete="name" maxLength={120} required /></label>
                <label htmlFor="contact-email">Email address <span className="required-mark">*</span><input id="contact-email" name="email" type="email" autoComplete="email" maxLength={254} required /></label>
                <label htmlFor="contact-phone">Phone / WhatsApp <span className="required-mark">*</span><input id="contact-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} required /></label>
                <label htmlFor="contact-country">Country / market <span className="required-mark">*</span><input id="contact-country" name="country" type="text" autoComplete="country-name" maxLength={100} required /></label>
                <label htmlFor="contact-type">Enquiry type <span className="required-mark">*</span>
                  <select id="contact-type" name="type" required defaultValue={bulk ? "Bulk order" : ""} key={bulk ? "bulk" : "plain"}>
                    <option value="" disabled>Select enquiry type</option>
                    {enquiryTypes.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                <label htmlFor="contact-company">Company<input id="contact-company" name="company" type="text" autoComplete="organization" maxLength={160} /></label>
              </div>
              <label htmlFor="contact-message">Message <span className="required-mark">*</span><textarea id="contact-message" name="message" rows={5} required maxLength={3000} placeholder="Tell us how we can help." defaultValue={product ? `I’d like to ask about ${product}${sku ? ` (${sku})` : ""}.` : ""} key={product} /></label>
              {(product || sku) && <div className="contact-context" aria-live="polite">Enquiring about <strong>{product || sku}</strong>{sku && product ? ` · SKU ${sku}` : ""}</div>}
              <input type="hidden" name="sku" value={sku} />
              <p className="contact-privacy">We use your enquiry details to review and respond to your request. Read our <Link to="/return-policy">Privacy Policy</Link>.</p>
              <div className="contact-submit"><button className="btn primary" type="submit" disabled={submitting}>{submitting ? "Sending…" : "Send enquiry"} <Icon name="arrow" action /></button></div>
              {feedback && <div className={`contact-feedback${feedback.ok ? "" : " error"}`} role="status" aria-live="polite">
                <Icon name={feedback.ok ? "check" : "message"} /><div><strong>{feedback.title}</strong><p>{feedback.text}</p></div>
              </div>}
            </form>
          </div>
          <aside className="contact-support" aria-labelledby="support-title">
            <h2 id="support-title">Find the right support.</h2>
            <div className="support-links">
              {support.map(([icon, title, text, to]) => <Link className="support-link" to={to} key={title}>
                <Icon name={icon} className="support-icon" /><div><h3>{title}</h3><p>{text}</p></div><Icon name="arrow" className="support-arrow" />
              </Link>)}
            </div>
          </aside>
        </section>

        <section className="contact-showrooms" id="showrooms" aria-labelledby="showrooms-title">
          <div className="showroom-heading"><div><h2 id="showrooms-title">Visit PITBULL in the UAE<span>.</span></h2><p>Find your nearest showroom and open directions in Google Maps.</p></div><span className="showroom-count">{showrooms.length} showrooms</span></div>
          <div className="showroom-grid">{showrooms.map(([name, address, tel]) => <article className="showroom-card" key={name}>
            <h3>{name}</h3>
            <address>{address}</address>
            <a className="showroom-phone" href={`tel:+${tel.replace(/\D/g, "")}`}><Icon name="headset" />{tel}</a>
            <a className="showroom-map" href={mapSearch(`PITBULL Safety Products ${address}`)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${name} in Google Maps`}>Open in Google Maps<Icon name="arrow" /></a>
          </article>)}</div>
        </section>
      </div>
    </main>
    <PbdFooter />
    <PbdFloating />
  </div>;
}
