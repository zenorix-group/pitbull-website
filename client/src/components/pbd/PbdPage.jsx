import React from "react";
import { Link } from "react-router-dom";
import PbdHeader from "./PbdHeader";
import PbdFooter, { PbdFloating } from "./PbdFooter";
import "@/page/user/others/home-v2.css";
import "@/page/user/others/home-v2-extra.css";
import "@/page/user/others/about-v2.css";
import "@/page/user/others/v1-v2.css";

// Shared frame for the redesigned pages: header, <main class="v1">, footer, floating buttons.
export default function PbdPage({ children, className = "", base = "v1" }) {
  return (
    <div className="pbd pbd-page">
      <PbdHeader />
      <main className={`${base} ${className}`.trim()} id="main">
        <div className="wrap">{children}</div>
      </main>
      <PbdFooter />
      <PbdFloating />
    </div>
  );
}

export function Crumb({ current }) {
  return (
    <nav aria-label="Breadcrumb" className="v1-crumb">
      <Link to="/">Home</Link><span>/</span><span aria-current="page">{current}</span>
    </nav>
  );
}

export function Heading({ eyebrow, title, children }) {
  return (
    <header className="v1-heading">
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <h1>{title}<span>.</span></h1>
      {children && <p>{children}</p>}
    </header>
  );
}
