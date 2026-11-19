import React from "react";
import { ArrowUpRight, Mail, Share2 } from "lucide-react";
import logo from "../assets/pitbull-logo.png";
import icon from "../assets/pitbull-icon.png";
import { analyticsAvailable, analyticsSettingsEvent } from "@/lib/analytics";
import { mainShowroom, mapSearch, showroomPhoneUrl, storeEmail } from "@/lib/storeContact";
import "./pitbull-footer.css";

const columns = [
  { title: "Shop", links: ["Safety shoes", "Work wears", "Sports safety", "Formal safety", "Electrical safety", "Workwear"] },
  { title: "Company", links: ["About us", "Our mission", "Contact", "Careers"] },
  { title: "Support", links: ["Size guide", "Shipping & delivery", "Returns", "FAQs", "Contact support"] },
  { title: "Business", links: ["Bulk orders", "Corporate enquiries", "Dealer program", "Request a quote"] },
  { title: "Contact", links: ["Email us", "Contact number", "HQ location"] },
];

function footerHref(label) {
  if (label === "About us") return "/about-us";
  if (label === "Our mission") return "/about-us#mission";
  if (label === "Returns") return "/return-policy";
  if (label === "FAQs") return "/faqs";
  if (label === "Shipping & delivery") return "/return-policy#shipping";
  if (label === "Email us") return `mailto:${storeEmail}`;
  if (label === "Contact number") return showroomPhoneUrl;
  if (label === "HQ location") return mapSearch(mainShowroom);
  if (["Contact", "Contact support", "Bulk orders", "Corporate enquiries", "Dealer program", "Request a quote"].includes(label)) return "/contact-us";
  return "/collections";
}

export default function Footer() {
  return <footer className="pitbull-footer">
    <section className="pitbull-footer-cta">
      <div>
        <h2>Ready to work with<br />confidence?</h2>
        <p>Equip yourself with the toughest, most engineered safety footwear<br />on the market. Do not compromise on your foundation.</p>
        <div className="pitbull-footer-cta-actions">
          <a className="pitbull-footer-primary-action" href="/collections">Shop safety shoes <ArrowUpRight size={17} /></a>
          <a className="pitbull-footer-secondary-action" href="/collections">View all products</a>
        </div>
      </div>
      <img className="pitbull-footer-cta-mark" src={icon} alt="PITBULL mark" />
    </section>
    <div className="pitbull-footer-inner">
      <div className="pitbull-footer-brand"><img src={logo} alt="PITBULL" /><span>ENGINEERED FOR BETTER SAFETY</span><p>International-ready safety footwear, workwear and PPE ecommerce concept for retail, distributors and bulk-order workflows.</p></div>
      <div className="pitbull-footer-columns">{columns.map((column) => <div key={column.title}><h3>{column.title}</h3>{column.links.map((link) => <a href={footerHref(link)} key={link}>{link}</a>)}</div>)}</div>
    </div>
    <div className="pitbull-footer-bottom"><span>© {new Date().getFullYear()} PITBULL. ALL RIGHTS RESERVED.</span><div><a href="/return-policy">Privacy policy</a><a href="/return-policy">Terms of service</a><a href="/return-policy">Shipping & returns</a>{analyticsAvailable && <button type="button" onClick={() => window.dispatchEvent(new Event(analyticsSettingsEvent))}>Analytics preferences</button>}</div><div className="pitbull-footer-social"><Share2 size={15} /><Mail size={15} /><img src={icon} alt="PITBULL mark" /></div></div>
  </footer>;
}
