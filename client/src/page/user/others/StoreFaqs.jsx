import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { URL } from "@/Common/api";

export default function StoreFaqs() {
  const [faqs, setFaqs] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    axios.get(`${URL}/public/faqs`, { signal: controller.signal, timeout: 8000 })
      .then(({ data }) => setFaqs(data.faqs))
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt]);

  return (
    // Starts on the shared site column (index.css --site-gutter) like every other page; text keeps a narrow reading width.
    <main className="min-h-[65vh] bg-[#090b08] px-[var(--site-gutter)] py-14 text-[#f5f7f2]">
      <section className="max-w-3xl space-y-6">
        <h1 className="text-4xl font-bold">Frequently asked questions</h1>
        {!faqs && !error && <p role="status">Loading FAQs…</p>}
        {error && <div role="alert" className="space-y-3">
          <p>FAQs are temporarily unavailable.</p>
          <button className="text-[#9cff00] underline" type="button" onClick={() => setAttempt(value => value + 1)}>Try again</button>
        </div>}
        {faqs?.length === 0 && <p>No FAQs have been published yet.</p>}
        <div className="space-y-3">
          {faqs?.map(({ _id, question, answer }) => (
            <details key={_id} className="rounded-xl border border-[#424938] bg-[#161a14] px-5 py-4">
              <summary className="cursor-pointer font-semibold">{question}</summary>
              <p className="mt-3 whitespace-pre-wrap break-words leading-relaxed">{answer}</p>
            </details>
          ))}
        </div>
        <nav aria-label="More support" className="flex flex-wrap gap-5 text-[#9cff00] underline">
          <Link to="/track-order">Track an order</Link>
          <Link to="/return-policy">Shipping and returns</Link>
          <Link to="/contact-us">Contact PITBULL</Link>
        </nav>
      </section>
    </main>
  );
}
