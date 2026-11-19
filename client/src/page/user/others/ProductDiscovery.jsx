import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { ArrowRight } from "lucide-react";
import { URL } from "@/Common/api";
import { getImageUrl } from "@/Common/functions";
import { money } from "../components/checkout-reference";
import "./product-discovery.css";

const historyKey = "pitbull_recent_products";
const historyEvent = "pitbull:recent-products";
const productId = /^[a-f0-9]{24}$/i;

function readHistory() {
  try {
    const history = JSON.parse(localStorage.getItem(historyKey) || "[]");
    if (Array.isArray(history)) {
      return [...new Set(history.filter(id => typeof id === "string" && productId.test(id)).map(id => id.toLowerCase()))].slice(0, 12);
    }
  } catch {
    // Product browsing works when browser storage is unavailable.
  }
  return [];
}

function writeHistory(history) {
  try {
    if (history.length) localStorage.setItem(historyKey, JSON.stringify(history));
    else localStorage.removeItem(historyKey);
    window.dispatchEvent(new Event(historyEvent));
  } catch {
    // History is optional on this browser.
  }
}

export function rememberProduct(id) {
  if (typeof id !== "string" || !productId.test(id)) return;
  const normalized = id.toLowerCase();
  const history = readHistory();
  if (history[0] !== normalized) writeHistory([normalized, ...history.filter(item => item !== normalized)].slice(0, 12));
}

function ProductRail({ title, products, action }) {
  if (!products.length) return null;
  return <section className="pitbull-discovery-rail" aria-label={title}>
    <header><h2>{title}</h2>{action}</header>
    <div className="pitbull-discovery-products">
      {products.map(product => <article key={product._id}>
        <Link to={`/product/${product._id}`} className="pitbull-discovery-card">
          {product.imageURL && <img src={getImageUrl(product.imageURL, URL)} alt="" loading="lazy" />}
          <div className="pitbull-discovery-copy">
            <h3>{product.name}</h3>
            <span>{product.price != null ? money(product.price, product.currency || "INR") : "Request price"}</span>
            {product.stockQuantity === 0 && <span className="pitbull-discovery-stock">Out of stock</span>}
            <ArrowRight size={17} aria-hidden="true" />
          </div>
        </Link>
      </article>)}
    </div>
  </section>;
}

export default function ProductDiscovery({ current }) {
  const [history, setHistory] = useState(readHistory);
  const [result, setResult] = useState(null);
  const request = JSON.stringify({ viewed: history, ...(current && { current }) });
  const data = result?.request === request ? result.data : null;

  useEffect(() => {
    const refresh = event => {
      if (event.type !== "storage" || !event.key || event.key === historyKey) setHistory(readHistory());
    };
    window.addEventListener(historyEvent, refresh);
    window.addEventListener("storage", refresh);
    refresh({ type: "mount" });
    return () => {
      window.removeEventListener(historyEvent, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    axios.post(`${URL}/public/product-discovery`, JSON.parse(request), { signal: controller.signal, timeout: 6000 })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ request, data });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [request]);

  if (!data) return null;
  const suggestions = current ? data.related : data.recommended;
  return <div className="pitbull-discovery">
    <ProductRail title={current ? "Related products" : "Recommended products"} products={suggestions} />
    <ProductRail title="Recently viewed" products={data.recent} action={
      <button type="button" onClick={() => {
        writeHistory([]);
        setHistory([]);
      }}>Clear history</button>
    } />
  </div>;
}
