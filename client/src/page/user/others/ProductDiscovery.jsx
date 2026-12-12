import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { ArrowRight } from "lucide-react";
import "./card-design.css";
import { URL } from "@/Common/api";
import { getImageUrl } from "@/Common/functions";
import { money } from "../components/checkout-reference";
import "./product-discovery.css";

// The "Recently viewed" feature was removed; drop any history saved by earlier versions.
try {
  localStorage.removeItem("pitbull_recent_products");
} catch {
  // Browser storage may be unavailable.
}

function ProductRail({ title, products }) {
  if (!products?.length) return null;
  return <section className="pitbull-discovery-rail" aria-label={title}>
    <header><h2>{title}</h2></header>
    <div className="pitbull-discovery-products">
      {products.map(product => <article key={product._id}>
        <Link to={`/product/${product._id}`} className="pitbull-discovery-card">
          {product.imageURL && <img src={getImageUrl(product.imageURL, URL)} alt="" loading="lazy" />}
          <div className="pitbull-discovery-copy">
            <h3>{product.name}</h3>
            <span>{product.price != null ? money(product.price, product.currency || "AED") : "Request price"}</span>
            {product.stockQuantity === 0 && <span className="pitbull-discovery-stock">Out of stock</span>}
            <span className="pitbull-discovery-link">View product <ArrowRight size={13} aria-hidden="true" /></span>
          </div>
        </Link>
      </article>)}
    </div>
  </section>;
}

export default function ProductDiscovery({ current }) {
  const [result, setResult] = useState(null);
  const request = JSON.stringify({ viewed: [], ...(current && { current }) });
  const data = result?.request === request ? result.data : null;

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
  </div>;
}
