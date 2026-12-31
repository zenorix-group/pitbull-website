import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PbdPage from "@/components/pbd/PbdPage";
import Icon from "@/components/pbd/PbdIcon";
import { storeEmail } from "@/lib/storeContact";
import "./corporate-v2.css";

// Follows the design reference pages/corporate-bulk.html. Static: the enquiry is written into
// an email in the visitor's own mail app; nothing is sent or stored by the website.
const labels = { full_name: "Full name", company: "Company", email: "Work email", phone: "Telephone", country: "Country / region", city: "Delivery city / market", enquiry_type: "Enquiry type", quantity: "Estimated quantity (pairs)", collection: "Preferred collection", target_delivery_date: "Target delivery date", requirements: "Requirements" };
const Req = () => <span className="required-mark">*</span>;
const Opt = () => <span className="optional">(optional)</span>;

export default function CorporateBulk() {
  const [opened, setOpened] = useState(false);
  const product = useSearchParams()[0].get("product"); // set by a product page's bulk quote button
  const submit = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = Object.entries(labels).map(([key, label]) => data.get(key) && `${label}: ${data.get(key)}`).filter(Boolean).join("\n");
    window.location.href = `mailto:${storeEmail}?subject=${encodeURIComponent(`Bulk enquiry from ${data.get("company")}`)}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  };
  const input = (id, name, label, mark, props = {}) => <label htmlFor={id}>{label} {mark}<input id={id} name={name} required={mark.type === Req} {...props} /></label>;
  return (
    <PbdPage base="b2b-v2">
      <nav className="b2b-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Corporate & Bulk Enquiries</span></nav>
      <header className="b2b-heading">
        <div className="eyebrow">CORPORATE & DISTRIBUTOR ENQUIRIES</div>
        <h1>Equip your entire team<span>.</span></h1>
        <p>Professional safety footwear solutions for businesses, contractors and distribution partners.</p>
      </header>
      <section className="b2b-campaign" aria-labelledby="safety-at-scale">
        <div className="b2b-campaign-copy">
          <h2 id="safety-at-scale">Safety at scale<span>.</span></h2>
          <p>Find suitable footwear for your team, project or distribution network.</p>
          <ul className="b2b-audiences">
            <li><Icon name="shield" /> Corporate & workforce requirements</li>
            <li><Icon name="bag" /> Bulk orders & project enquiries</li>
            <li><Icon name="headset" /> Distributor partnerships</li>
          </ul>
          <div className="b2b-campaign-actions"><a className="btn primary" href="#quote">Request a quotation <Icon name="arrow" /></a><Link className="b2b-link" to="/collections">Explore collections <Icon name="arrow" /></Link></div>
        </div>
        <figure className="b2b-campaign-media"><img src="/images/home-v2/corporate-enquiry.webp" alt="Corporate buyers reviewing safety footwear models together" width="1410" height="716" /></figure>
      </section>
      <section id="quote" className="b2b-quote" aria-labelledby="quote-title">
        <div className="b2b-section-heading"><h2 id="quote-title">Request a bulk quote<span>.</span></h2><p>Tell us what you need and our team can review your enquiry.</p></div>
        <div className="b2b-form-layout">
          <div className="b2b-form-card">
            <form className="b2b-form" onSubmit={submit}>
              <div className="b2b-fields-heading"><h3>Your details</h3><p>Fields marked <Req /> are required.</p></div>
              <div className="b2b-fields">
                {input("full-name", "full_name", "Full name", <Req />, { autoComplete: "name", maxLength: 100 })}
                {input("company", "company", "Company name", <Req />, { autoComplete: "organization", maxLength: 160 })}
                {input("work-email", "email", "Work email", <Req />, { type: "email", autoComplete: "email", maxLength: 254 })}
                {input("phone", "phone", "Telephone", <Opt />, { type: "tel", autoComplete: "tel", maxLength: 40, placeholder: "+971 ..." })}
                {input("country", "country", "Country / region", <Req />, { autoComplete: "country-name", maxLength: 100 })}
                {input("city", "city", "Delivery city / market", <Opt />, { maxLength: 120 })}
              </div>
              <div className="b2b-fields-heading b2b-divider"><h3>Enquiry details</h3></div>
              <div className="b2b-fields">
                <label htmlFor="enquiry-type">Enquiry type <Req /><select id="enquiry-type" name="enquiry_type" required><option value="">Select enquiry type</option><option>Corporate footwear</option><option>Bulk / project order</option><option>Distributor enquiry</option><option>Other business enquiry</option></select></label>
                {input("quantity", "quantity", "Estimated quantity (pairs)", <Opt />, { type: "number", min: 1, step: 1, placeholder: "e.g. 100" })}
                <label htmlFor="collection">Preferred collection <Opt /><select id="collection" name="collection"><option value="">Select collection</option><option>Executive</option><option>Sports Style</option><option>ESD</option><option>Industrial</option><option>Multiple collections</option><option>Not decided yet</option></select></label>
                {input("delivery", "target_delivery_date", "Target delivery date", <Opt />, { type: "date" })}
              </div>
              <label htmlFor="requirements">Models, sizes & requirements <Req /><textarea id="requirements" name="requirements" rows="5" minLength={10} maxLength={1500} required defaultValue={product ? `Model: ${product.slice(0, 120)}\n` : ""} placeholder="Describe the work environment, footwear models, size ranges, protection needs or distribution requirements." /></label>
              <p className="b2b-privacy">Submitting opens an email in your own mail app for you to send. See our <Link to="/privacy-cookies">Privacy Policy</Link>.</p>
              <div className="b2b-submit-row"><button className="btn primary" type="submit">Email enquiry <Icon name="arrow" /></button></div>
              {opened && <p className="b2b-privacy" role="status">Send the email that just opened to complete your enquiry. If nothing opened, write to {storeEmail}.</p>}
            </form>
          </div>
          <aside className="b2b-form-aside" aria-label="Enquiry guidance">
            <div className="b2b-guidance">
              <h3>Help us understand your needs.</h3>
              <p>Include these details if available, so your enquiry can be reviewed more efficiently.</p>
              <ul>
                {["Work environment and protection requirements", "Preferred footwear models and size breakdown", "Estimated order volume and delivery location", "Target date or distribution requirements"].map(item => <li key={item}><Icon name="arrow" /><span>{item}</span></li>)}
              </ul>
            </div>
            <div className="b2b-aside-card"><Icon name="shield" /><h3>Product documentation</h3><p>Explore safety technology and request available model-specific technical information.</p><Link className="b2b-link" to="/technology-safety">Technology & safety <Icon name="arrow" /></Link></div>
            <div className="b2b-aside-contact"><h3>Need to discuss your enquiry?</h3><Link className="b2b-link" to="/contact-us">Contact our team <Icon name="arrow" /></Link></div>
          </aside>
        </div>
      </section>
    </PbdPage>
  );
}
