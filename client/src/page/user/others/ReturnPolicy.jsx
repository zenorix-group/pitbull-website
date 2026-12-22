import React from "react";
import { Link } from "react-router-dom";
import { storeEmail } from "@/lib/storeContact";
import PbdPage, { Crumb, Heading } from "@/components/pbd/PbdPage";
import Icon from "@/components/pbd/PbdIcon";

// Layout and classes follow the design reference pages/returns-refunds.html; the copy is the store's own policy.
export default function ReturnPolicy() {
  const mail = <a className="v1-link" href={`mailto:${storeEmail}`}>{storeEmail}</a>;
  return (
    <PbdPage>
      <Crumb current="Shipping & returns" />
      <Heading eyebrow="AFTER-SALES SUPPORT" title="Shipping & returns">
        Guidance on delivery, return requests and tracking your order.
      </Heading>
      <div className="v1-layout v1-policy-columns">
        <article className="v1-panel v1-prose">
          <section id="shipping">
            <h2>01. Shipping & tracking</h2>
            <p>Enter your delivery address at checkout to see the available shipping options and charges for your market.</p>
            <p>Use your order details to view delivery status. If you checked out as a guest, use your order number and checkout email on the tracking page.</p>
            <p><Link className="v1-link" to="/track-order">Track your order →</Link></p>
          </section>
          <section id="return">
            <h2>02. Request a return</h2>
            <p>To request a return within seven days of delivery, email {mail} with your order ID and a description of the issue. Include photos of any damage or incorrect item if available.</p>
          </section>
          <section id="after">
            <h2>03. After you submit</h2>
            <p>The PITBULL team reviews your request and provides instructions for approved returns. Keep the item, its packaging, and your order details until you hear from the team.</p>
          </section>
        </article>
        <aside className="v1-stack">
          <div className="v1-panel">
            <h3>On this page</h3>
            <nav className="v1-toc">
              <a href="#shipping">Shipping & tracking</a>
              <a href="#return">Request a return</a>
              <a href="#after">After you submit</a>
            </nav>
          </div>
          <div className="v1-panel">
            <Icon name="headset" className="lead" />
            <h3>Need assistance?</h3>
            <p>Our team can help you find the right information.</p>
            <div className="v1-actions">
              <Link className="btn ghost" to="/contact-us">Contact us<Icon name="arrow" /></Link>
              <Link className="btn ghost" to="/track-order">Track order<Icon name="arrow" /></Link>
            </div>
          </div>
        </aside>
      </div>
    </PbdPage>
  );
}
