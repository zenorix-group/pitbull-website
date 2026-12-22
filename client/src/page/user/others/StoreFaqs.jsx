import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { URL } from "@/Common/api";
import PbdPage, { Crumb, Heading } from "@/components/pbd/PbdPage";
import Icon from "@/components/pbd/PbdIcon";

// Layout and classes follow the design reference pages/faqs.html; questions come from the admin FAQ list.
export default function StoreFaqs() {
  const [faqs, setFaqs] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    axios.get(`${URL}/public/faqs`, { signal: controller.signal, timeout: 8000 })
      .then(({ data }) => setFaqs(data.faqs))
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt]);

  const shown = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!faqs || !term) return faqs;
    return faqs.filter(({ question, answer }) => `${question} ${answer}`.toLowerCase().includes(term));
  }, [faqs, query]);

  return (
    <PbdPage>
      <Crumb current="Frequently asked questions" />
      <Heading eyebrow="PRODUCT & ORDER SUPPORT" title="Frequently asked questions">
        Find guidance on product selection, sizing, ordering and delivery.
      </Heading>
      <div className="v1-layout">
        <div className="v1-stack">
          <input aria-label="Search frequently asked questions" type="search" placeholder="Search questions"
            value={query} onChange={(event) => setQuery(event.target.value)} />
          {faqs && query.trim() && <p className="v1-small" aria-live="polite">{shown.length} {shown.length === 1 ? "question" : "questions"} found</p>}
          {!faqs && !error && <p role="status" className="v1-small">Loading FAQs…</p>}
          {error && (
            <div className="v1-empty" role="alert">
              <h2>FAQs are temporarily unavailable.</h2>
              <button className="btn ghost" type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
            </div>
          )}
          {faqs?.length === 0 && <div className="v1-empty"><h2>No FAQs yet.</h2><p>No FAQs have been published yet.</p></div>}
          {faqs?.length > 0 && shown.length === 0 && (
            <div className="v1-empty">
              <h2>No matching questions.</h2><p>Try another keyword.</p>
              <button className="btn ghost" type="button" onClick={() => setQuery("")}>Clear search</button>
            </div>
          )}
          {shown?.length > 0 && (
            <section className="v1-panel faq-group">
              <h2>Questions & answers</h2>
              {shown.map(({ _id, question, answer }) => (
                <details key={_id}>
                  <summary>{question}</summary>
                  <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{answer}</p>
                </details>
              ))}
            </section>
          )}
        </div>
        <div className="v1-stack">
          <div className="v1-panel">
            <Icon name="headset" className="lead" />
            <h3>Still have a question?</h3>
            <p>Ask the team for product-specific or order-related guidance.</p>
            <div className="v1-actions">
              <Link className="btn ghost" to="/contact-us">Contact us<Icon name="arrow" /></Link>
              <Link className="btn ghost" to="/track-order">Track order<Icon name="arrow" /></Link>
            </div>
          </div>
          <section className="v1-panel">
            <Icon name="ruler" className="lead" />
            <h3>Find your fit</h3>
            <p>Check delivery and returns details before placing an order.</p>
            <div className="v1-actions">
              <Link className="btn ghost" to="/return-policy">Shipping & returns<Icon name="arrow" /></Link>
            </div>
          </section>
        </div>
      </div>
    </PbdPage>
  );
}
