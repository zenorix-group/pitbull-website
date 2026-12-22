import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import PbdPage, { Crumb } from "@/components/pbd/PbdPage";
import Icon from "@/components/pbd/PbdIcon";
import { setForcedOwnChrome } from "@/lib/ownChrome";

// Layout and classes follow the design reference pages/404.html.
export default function NotFound() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  useEffect(() => {
    setForcedOwnChrome(true);
    return () => setForcedOwnChrome(false);
  }, []);

  function search(event) {
    event.preventDefault();
    const term = query.trim();
    if (term) navigate(`/search?q=${encodeURIComponent(term)}`);
  }

  return (
    <PbdPage className="error-v2">
      <Crumb current="Page not found" />
      <section className="error-layout" aria-labelledby="error-title">
        <div className="error-copy">
          <div className="eyebrow">LET'S GET YOU BACK ON TRACK</div>
          <div className="error-number" aria-hidden="true">404<span>.</span></div>
          <h1 id="error-title">Page not found<span>.</span><span className="error-sr"> Error 404.</span></h1>
          <p className="error-description">The page you're looking for may have moved or no longer exists. Let's find the right footwear for your next step.</p>
          <div className="v1-actions error-actions">
            <Link className="btn primary" to="/">Back to homepage <Icon name="arrow" /></Link>
            <Link className="btn ghost" to="/collections">Shop safety shoes <Icon name="arrow" /></Link>
          </div>
          <div className="error-search-area">
            <form className="error-search" role="search" onSubmit={search}>
              <label htmlFor="error-query">Find a product</label>
              <div className="error-search-row">
                <Icon name="search" className="error-search-icon" />
                <input id="error-query" name="q" type="search" placeholder="Model or SKU" required maxLength={120}
                  autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} />
                <button className="btn ghost" type="submit">Search <Icon name="arrow" /></button>
              </div>
            </form>
            <p className="error-help">Still need help? <Link to="/contact-us">Contact our team <Icon name="arrow" /></Link></p>
          </div>
        </div>
        <div className="error-visual">
          <img src="/images/v2/404.webp" width="1600" height="900" alt="" decoding="async" />
          <div className="error-visual-caption" aria-hidden="true"><span></span> FIND YOUR NEXT STEP.</div>
        </div>
      </section>
    </PbdPage>
  );
}
