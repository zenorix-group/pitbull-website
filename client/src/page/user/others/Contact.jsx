import React, { useMemo, useState } from "react";
import { ArrowRight, Check, FileUp, Mail, MapPin, Phone, Search, Send } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import toast from "react-hot-toast";
import { commonRequest } from "@/Common/api";
import { mainShowroom, mapSearch, showroomPhone, showroomPhoneUrl, storeEmail, whatsappNumber, whatsappUrl } from "@/lib/storeContact";
import "./contact.css";

const contactCards = [
  [Mail, "General enquiries", storeEmail, `mailto:${storeEmail}`],
  [FaWhatsapp, "WhatsApp", whatsappNumber, whatsappUrl],
  [MapPin, "Main showroom", mainShowroom, mapSearch(mainShowroom)],
  [Phone, "Main showroom telephone", showroomPhone, showroomPhoneUrl],
];

const showrooms = [
  ["Maliha / Main showroom", "Maliha Road, Industrial Area 18, Sharjah", "+971 6 533 5697", "+971 56 548 4991", "sales.maliha@pitbullsafety.com"],
  ["Al Quoz showroom", "Warehouse 30, First Al Khail Street, Al Quoz Industrial Area 3, Dubai", "+971 4 395 4478", "+971 56 511 9505", "sales.alquoz@pitbullsafety.com"],
  ["Deira showroom", "Al Burj Street, Naif Area, Deira, Dubai", "+971 4 221 2525", "+971 50 171 3510", "sales.deira@pitbullsafety.com"],
  ["King Faisal showroom", "King Faisal Road, Sharjah", "+971 6 521 5043", "+971 56 548 4991", "sales.kingfaisal@pitbullsafety.com"],
  ["Rolla showroom", "Al Zahra’a Street, Al Gharb Al Ghuwair, Rolla, Sharjah", "+971 6 546 3716", "+971 52 216 8492", "sales.rolla@pitbullsafety.com"],
  ["Ajman showroom", "Ajman Industrial Area 2, Ajman, UAE", "+971 6 569 9622", "+971 50 911 3909", "sales.ajman@pitbullsafety.com"],
];

function Field({ label, children, wide = false }) {
  return <label className={`pc-field${wide ? " pc-field-wide" : ""}`}><span>{label}</span>{children}</label>;
}

export default function Contact() {
  const [query, setQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const filteredShowrooms = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return showrooms;
    return showrooms.filter((row) => row.join(" ").toLowerCase().includes(term));
  }, [query]);

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setSubmitted(false);

    const form = event.currentTarget;
    try {
      const result = await commonRequest("POST", "/public/enquiries", new FormData(form));
      if (result?.ok && result?.enquiryId) {
        form.reset();
        setSubmitted(true);
        toast.success("Thanks — your enquiry has been sent to the PITBULL team.");
      } else {
        const message = result?.response?.data?.error || result?.error || result?.message || "We could not send your enquiry. Please try again.";
        toast.error(message);
      }
    } catch (error) {
      toast.error(error?.response?.data?.error || "We could not send your enquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return <main className="pc-page">
    <section className="pc-intro">
      <span className="pc-eyebrow">Get in touch</span>
      <h1>Let’s talk safety.</h1>
      <p>Need help choosing a product, planning a bulk order, locating a showroom or discussing a distributor requirement? Tell us what you need and our team will connect you with the right support.</p>
      <div className="pc-actions">
        <a className="pc-primary" href="#enquiry">Send an enquiry <ArrowRight size={18}/></a>
        <a className="pc-primary" href={whatsappUrl} target="_blank" rel="noreferrer"><FaWhatsapp size={18}/> WhatsApp us</a>
      </div>
    </section>

    <section className="pc-section pc-contact-points">
      <h2>One contact point. The right support.</h2>
      <div className="pc-point-grid">{contactCards.map(([Icon, title, value, href]) => <a className="pc-point" href={href} key={title} target={href.startsWith("https://") ? "_blank" : undefined} rel={href.startsWith("https://") ? "noreferrer" : undefined}><Icon size={21}/><span>{title}</span><strong>{value}</strong></a>)}</div>
    </section>

    <section className="pc-section pc-enquiry" id="enquiry">
      <div className="pc-enquiry-copy"><h2>Tell us what you need.</h2><p>Use one enquiry form for product guidance, business orders, and distributor requests.</p></div>
      <form className="pc-form" onSubmit={submit}>
        <div className="pc-form-grid">
          <Field label="Full name *"><input required name="name" maxLength={120} autoComplete="name" /></Field>
          <Field label="Company"><input name="company" maxLength={160} autoComplete="organization" /></Field>
          <Field label="Country / market *"><input required name="country" maxLength={100} autoComplete="country-name" /></Field>
          <Field label="Email address *"><input required type="email" name="email" maxLength={254} autoComplete="email" /></Field>
          <Field label="Phone / WhatsApp *"><input required name="phone" maxLength={40} autoComplete="tel" /></Field>
          <Field label="Enquiry type *"><select required name="type" defaultValue=""><option value="" disabled>Select an option</option><option>Product guidance</option><option>Bulk order</option><option>Distributor enquiry</option><option>Showroom visit</option></select></Field>
          <Field label="Product model / SKU (if known)" wide><input name="sku" maxLength={100} /></Field>
          <Field label="Quantity / requirement" wide><input name="quantity" maxLength={160} /></Field>
          <Field label="Message *" wide><textarea required name="message" rows="4" maxLength={5000} /></Field>
          <Field label="Optional file (PDF, image, or spreadsheet; max 10 MB)" wide><div className="pc-file"><FileUp size={19}/><span>Attach a requirement sheet or product list</span><input type="file" name="attachment" accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xls,.xlsx" /></div></Field>
        </div>
        <button className="pc-submit" type="submit" disabled={submitting}>{submitted ? <>Enquiry sent <Check size={16}/></> : submitting ? "Sending…" : <>Submit enquiry <Send size={15}/></>}</button>
      </form>
    </section>

    <section className="pc-section pc-showrooms" id="showrooms">
      <h2>Visit PITBULL in the UAE.</h2>
      <p className="pc-section-lead">Choose a showroom to open its address in Google Maps.</p>
      <div className="pc-showroom-grid">{showrooms.map(([name, address, tel, mobile, email], index) => <article className="pc-showroom" key={name}>
        <b>{String(index + 1).padStart(2, "0")}</b><h3>{name}</h3><p><MapPin size={15}/>{address}</p><p><Phone size={15}/>Tel: {tel}</p><p><Phone size={15}/>Mobile: {mobile}</p><p><Mail size={15}/>{email}</p><a href={mapSearch(address)} target="_blank" rel="noreferrer" className="pc-map-link">Open in Google Maps <ArrowRight size={14}/></a>
      </article>)}</div>
    </section>

    <section className="pc-section pc-locator">
      <div className="pc-locator-copy">
        <h2>Find a showroom.</h2><p>Search by city or area, then open the selected location in Google Maps.</p>
        <label className="pc-search"><Search size={17}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by city or area" /></label>
        <div className="pc-location-list">{filteredShowrooms.map(([name, address]) => <a key={name} href={mapSearch(address)} target="_blank" rel="noreferrer"><strong>{name}</strong><span>{address}</span><em>Open directions in Google Maps</em></a>)}{!filteredShowrooms.length && <p>No matching showrooms.</p>}</div>
      </div>
      <div className="pc-map"><MapPin size={28}/><strong>PITBULL UAE showrooms</strong><a href={mapSearch("PITBULL Safety showrooms, UAE")} target="_blank" rel="noreferrer">View locations in Google Maps <ArrowRight size={14}/></a></div>
    </section>

    <section className="pc-section pc-bulk"><img src="/images/contact/border.png" alt="Industrial safety supply facility"/><div><h2>Planning a larger requirement?</h2><p>For company procurement, project requirements, recurring supply or distributor opportunities, send your product list, expected quantity, destination market and required timeline.</p><ul>{["Bulk company orders", "Contractor and project supply", "Distributor / reseller enquiries", "Product and specification guidance", "International requirements"].map(item => <li key={item}><Check size={14}/>{item}</li>)}</ul><div className="pc-actions"><a className="pc-primary" href="#enquiry">Request bulk quote</a><a className="pc-outline" href="#enquiry">Distributor enquiry</a></div></div></section>
    <section className="pc-response"><h2>Connect with the right market team.</h2><p>Include your market and quantity so your request can be routed to the appropriate team.</p><div><h3>We’ll get back to you.</h3><p>Your submitted enquiry is stored securely for the PITBULL team to review and assign.</p></div></section>
  </main>;
}
