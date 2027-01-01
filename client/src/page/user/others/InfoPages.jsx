import React, { useState } from "react";
import { Link } from "react-router-dom";
import PbdPage, { Crumb, Heading } from "@/components/pbd/PbdPage";
import Icon from "@/components/pbd/PbdIcon";
import { storeEmail, mainShowroom, showroomPhone } from "@/lib/storeContact";
import { analyticsAvailable, analyticsSettingsEvent } from "@/lib/analytics";

// Static pages that follow the design reference. Legal wording is the reference outline,
// so each policy page says it is still being finalised.
const Go = ({ to, primary, children }) => (
  <Link className={`btn ${primary ? "primary" : "ghost"}`} to={to}>{children}<Icon name="arrow" /></Link>
);

function Policy({ current, eyebrow, title, intro, sections, children }) {
  return (
    <PbdPage>
      <Crumb current={current} />
      <Heading eyebrow={eyebrow} title={title}>{intro}</Heading>
      <p className="v1-note">We are still finalising this page. For current details, please <Link className="v1-link" to="/contact-us">contact us</Link>.</p>
      <div className="v1-layout v1-policy-columns">
        <article className="v1-panel v1-prose">
          {sections.map(([heading, text], i) => (
            <section id={`policy-${i}`} key={heading}>
              <h2>{String(i + 1).padStart(2, "0")}. {heading}</h2>
              <p>{text}</p>
            </section>
          ))}
        </article>
        <aside className="v1-stack">
          <div className="v1-panel">
            <h3>On this page</h3>
            <nav className="v1-toc">{sections.map(([heading], i) => <a key={heading} href={`#policy-${i}`}>{heading}</a>)}</nav>
          </div>
          <div className="v1-panel">
            <Icon name="headset" className="lead" />
            <h3>Need assistance?</h3>
            <p>Our team can help you find the right information.</p>
            <div className="v1-actions"><Go to="/contact-us">Contact us</Go><Go to="/track-order">Track order</Go></div>
          </div>
        </aside>
      </div>
      {children}
    </PbdPage>
  );
}

export function Terms() {
  return (
    <Policy current="Terms & conditions" eyebrow="WEBSITE & PURCHASE TERMS" title="Terms & conditions"
      intro="Information about online purchases and use of the PITBULL website."
      sections={[
        ["Seller information & scope", `PITBULL, ${mainShowroom}. Email ${storeEmail}, telephone ${showroomPhone}.`],
        ["Product information", "Product information, availability, prices and applicable taxes."],
        ["Order formation", "Ordering process, order acceptance and confirmation."],
        ["Payments & invoices", "Orders placed on this website are paid on delivery. No online payment is taken."],
        ["Delivery", "Shipping, delivery arrangements and applicable responsibilities."],
        ["Returns, cancellation & remedies", "Returns, cancellations and applicable remedies."],
        ["Website use", "Use of the website. No customer account is needed to order."],
        ["Liability & disputes", "Applicable liability provisions and dispute procedures."],
        ["Changes & contact", "Changes to the terms and contact information."],
        ["Statutory legal guarantee", "Applicable statutory conformity rights are distinct from commercial warranties."],
        ["Consumer and business purchases", "Terms for consumer and business purchases."],
        ["Withdrawal rights", "Applicable withdrawal rights, conditions and procedures."],
        ["Complaints & dispute resolution", "Complaint channels and applicable dispute resolution procedures."],
        ["Effective date & version", "Effective date and terms information."],
      ]}>
      <div className="v1-actions"><Go to="/shipping-delivery">Shipping & delivery</Go><Go to="/return-policy">Returns & refunds</Go><Go to="/withdrawal-form">Withdrawal form</Go></div>
    </Policy>
  );
}

export function Privacy() {
  return (
    <Policy current="Privacy & cookies" eyebrow="DATA & PRIVACY" title="Privacy & cookies"
      intro="Understand how personal information and website preferences are handled."
      sections={[
        ["Data controller", `PITBULL, ${mainShowroom}. Privacy questions: ${storeEmail}.`],
        ["Information collected", "Checkout, enquiry, device and website data."],
        ["Purposes & legal bases", "The purposes of processing and applicable legal bases."],
        ["Recipients & international transfers", "Recipients, service providers and cross-border data transfers."],
        ["Retention & security", "Retention, deletion and protection of personal information."],
        ["Your rights & contact", "Privacy rights and contact channels."],
        ["Cookies & preferences", "Website cookies and preference controls. Your cart and wishlist are kept in this browser."],
        ["Required and optional information", "Required and optional personal information."],
        ["Marketing choices", "Marketing choices and how to manage communications."],
        ["Automated decisions", "Information about any applicable automated decision-making or profiling."],
        ["Policy version", "Effective date and policy information."],
      ]}>
      {analyticsAvailable && <div className="v1-actions"><button type="button" className="btn ghost" onClick={() => window.dispatchEvent(new Event(analyticsSettingsEvent))}>Manage analytics preferences</button></div>}
    </Policy>
  );
}

export function Shipping() {
  return (
    <Policy current="Shipping & delivery" eyebrow="DELIVERY INFORMATION" title="Shipping & delivery"
      intro="Information about delivery destinations, charges and order progress."
      sections={[
        ["Delivery destinations", "Choose your delivery country at checkout to see whether we deliver there."],
        ["Delivery options & costs", "Delivery charges for your address are shown at checkout before you place the order."],
        ["Processing & estimated delivery", "Order processing, estimated delivery windows and stock availability."],
        ["Order tracking", "Use Track Order with your order ID and order email. Carrier information is shown when available."],
        ["Delivery exceptions", "Delivery delays, unsuccessful deliveries, missing or damaged parcels and support options."],
        ["Business orders", "Delivery arrangements for corporate and bulk orders."],
        ["Partial shipments", "Shipment-specific tracking and delivery arrangements for orders sent in more than one parcel."],
        ["Address changes", "Contact support about a delivery address change."],
        ["Restrictions & customs", "Destination restrictions and applicable cross-border charges."],
        ["Consumer delivery rights", "Delivery timing, responsibilities and applicable consumer rights."],
      ]}>
      <div className="v1-actions"><Go to="/track-order" primary>Track order</Go><Go to="/contact-us">Contact support</Go></div>
    </Policy>
  );
}

const models = ["PB-2077", "PBT 355", "PB3-3003", "PB-999", "PB-2088", "PBT 410", "PB-EH-750", "PB-7050", "PF-9009", "PBS-7005", "PBN-5001", "PB-7051", "PB3-2010", "PBS-7007", "PBN-5005", "PB3 145"];

export function SizeGuide() {
  const [model, setModel] = useState("");
  const [message, setMessage] = useState("");
  const checkSize = event => {
    event.preventDefault();
    setMessage(model
      ? `Verified manufacturer size chart is not available for ${model}. Contact support for model-specific guidance.`
      : "Select a model first.");
  };
  return (
    <PbdPage>
      <Crumb current="Find your fit" />
      <Heading eyebrow="SIZE & FIT GUIDANCE" title="Find your fit">Measure carefully and use the model-specific size guide before choosing your footwear.</Heading>
      <div className="v1-grid v1-size-steps">
        <section className="v1-panel"><h3>Prepare</h3><p>Wear the type of socks you expect to use with the footwear. Place your foot on a flat surface.</p></section>
        <section className="v1-panel"><h3>Measure</h3><p>Measure from the heel to the tip of your longest toe. Measure both feet.</p></section>
        <section className="v1-panel"><h3>Check the model</h3><p>Use the larger measurement and compare it with the verified manufacturer chart for your selected model.</p></section>
      </div>
      <section className="v1-section v1-layout">
        <div className="v1-panel">
          <h2>EU size guide.</h2>
          <p>Size availability and fit can vary between models. Choose your model before consulting its approved measurements.</p>
          <svg className="v2-measure" viewBox="0 0 300 144" role="img" aria-label="Foot length measurement from heel to longest toe">
            <rect fill="#151815" stroke="#292d28" x="16" y="16" width="268" height="112" rx="8" />
            <path d="M51 77 C36 62 42 39 65 35 C99 28 139 44 169 39 C188 36 211 22 233 29 C252 36 261 55 251 71 C240 88 202 91 172 89 C126 87 90 99 65 91 Z" fill="none" stroke="#a8ada5" strokeWidth="2" />
            <path d="M48 99V118M253 86V118M48 112H253M48 112l9 -5m-9 5 9 5m196 -5 -9 -5m9 5 -9 5" fill="none" stroke="#b6ff00" strokeWidth="2" />
            <text fill="#b6ff00" fontSize="10" textAnchor="middle" x="151" y="106">HEEL TO LONGEST TOE</text>
          </svg>
          <div className="v1-rule" />
          <form className="v1-form" onSubmit={checkSize}>
            <label>Select reference model
              <select value={model} onChange={event => { setModel(event.target.value); setMessage(""); }}>
                <option value="">Select model</option>
                {models.map(name => <option key={name}>{name}</option>)}
              </select>
            </label>
            <label>Foot length (mm), optional<input type="number" min="1" step="1" placeholder="Enter measurement" /></label>
            <button className="btn primary" type="submit">Check size guide <Icon name="arrow" /></button>
            <p className="v1-msg" role="status">{message}</p>
          </form>
          <p className="v1-small" style={{ marginTop: 16 }}>Choose a model to check its fit information.</p>
          <div className="v1-rule" />
          <h3>{model ? `Size chart · ${model}` : "Model-specific chart"}</h3>
          <div className="v1-tablewrap">
            <table>
              <thead><tr><th>EU size</th><th>Foot length (mm)</th><th>Fit note</th></tr></thead>
              <tbody><tr><td colSpan="3">{model ? `Manufacturer measurements pending for ${model}.` : "Select a model to view the size chart."}</td></tr></tbody>
            </table>
          </div>
          <p className="v2-muted v2-compact"><Link className="v1-link" to="/contact-us">Contact our team</Link> for model-specific measurements.</p>
        </div>
        <div className="v1-panel">
          <h3>Fit guidance</h3>
          <details><summary>Between sizes?</summary><p>Consult the model-specific guide and ask the team if you are unsure.</p></details>
          <details><summary>Different models</summary><p>Construction and fit may vary. Check the model you intend to buy.</p></details>
          <details><summary>Need to exchange?</summary><p>See our returns policy.</p></details>
          <div className="v1-actions"><Go to="/return-policy">Returns & refunds</Go></div>
          <div className="v1-actions"><Go to="/contact-us">Ask for sizing assistance</Go></div>
        </div>
      </section>
    </PbdPage>
  );
}

const features = [
  ["Toe protection", "Explore toe-cap materials and model-specific impact protection."],
  ["Slip resistance", "Compare verified outsole grip specifications for different working surfaces."],
  ["Penetration resistance", "Check model-specific resistance to penetration from sharp objects underfoot."],
  ["ESD control", "Check verified electrostatic discharge control properties. ESD footwear is not electrical insulation."],
  ["Materials & construction", "Compare upper material, lining and fastening construction against the verified model specification."],
  ["Outsole & midsole", "Review outsole material, flexibility and model-specific penetration protection; these are different components."],
  ["Comfort & ergonomics", "Consider fit, cushioning, weight and working conditions. Confirm any comfort claims at model level."],
  ["Care & inspection", "Follow manufacturer cleaning and inspection instructions. Replace damaged footwear when appropriate; do not use footwear with compromised protection."],
];

export function Technology() {
  return (
    <PbdPage>
      <Crumb current="Every detail has a purpose" />
      <Heading eyebrow="TECHNOLOGY & SAFETY" title="Every detail has a purpose">Understand the footwear features that help you choose protection suited to your workplace.</Heading>
      <div className="v1-hero">
        <div>
          <h2>Protection starts with the right specification<span>.</span></h2>
          <p>Compare verified product specifications against your workplace risk assessment. Safety features, classifications and certifications vary by model.</p>
          <div className="v1-actions"><Go to="/collections" primary>Explore safety shoes</Go></div>
        </div>
        <img alt="Industrial safety footwear" className="v1-hero-img" src="/images/home-v2/tech-industrial.webp" />
      </div>
      <section className="v1-section">
        <h2>Core protection features<span>.</span></h2>
        <div className="v1-grid two">{features.map(([name, text]) => <section className="v1-panel" key={name}><h3>{name}</h3><p>{text}</p></section>)}</div>
      </section>
      <section className="v1-section v1-layout">
        <div className="v1-panel">
          <h2>Standards & documentation.</h2>
          <details><summary>Safety classifications</summary><p>Check the exact applicable standard, edition and model classification on the verified product datasheet.</p></details>
          <details><summary>Declaration of conformity</summary><p>Model-specific documents should be available where verified and applicable.</p></details>
          <details><summary>Selecting footwear</summary><p>Use the relevant workplace risk assessment and manufacturer guidance. Do not rely on collection names alone.</p></details>
          <details><summary>Understanding safety markings</summary><p>Safety classifications combine defined requirements under a particular standard edition. Additional markings such as SRC, HRO and ESD must be interpreted against the relevant verified documentation; a collection label is not a certification.</p></details>
        </div>
        <div className="v1-panel">
          <h3>Product-level information</h3>
          <p>Technical details and protection features are shown on each product page.</p>
          <div className="v1-actions"><Go to="/collections">View products</Go></div>
          <p className="v2-muted v2-spaced">Contact our team for model-specific technical documentation.</p>
        </div>
      </section>
    </PbdPage>
  );
}

export function WithdrawalForm() {
  const line = (label, area) => <label key={label}>{label}{area ? <textarea rows="3" /> : <input />}</label>;
  return (
    <PbdPage className="withdrawal">
      <Crumb current="Withdrawal form" />
      <Heading eyebrow="MODEL FORM" title="Withdrawal form">Complete and return this form only if you wish to withdraw from the contract.</Heading>
      <div className="v1-panel">
        <p>To: PITBULL, {mainShowroom}, {storeEmail}</p>
        <p>I/We hereby give notice that I/we withdraw from my/our contract of sale of the following goods / provision of the following service:</p>
        <form className="v1-form" onSubmit={event => event.preventDefault()}>
          {line("Goods or service", true)}
          {line("Ordered on / received on")}
          {line("Name of consumer(s)")}
          {line("Address of consumer(s)", true)}
          {line("Signature (only if notified on paper)")}
          {line("Date")}
          <div className="v1-actions"><button type="button" className="btn primary" onClick={() => window.print()}>Print form</button></div>
        </form>
      </div>
    </PbdPage>
  );
}
