import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Was from '@/components/pbd/Was';
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import toast from "react-hot-toast";
import { URL } from "@/Common/api";
import { slugify } from "@/lib/slug";
import { getImageUrl } from "@/Common/functions";
import { addToWishlist, deleteOneProductFromWishlist, getWishlist } from "@/redux/actions/user/wishlistActions";
import { sentenceCase, titleCase } from "@/lib/textCase";
import { money } from "../components/checkout-reference";
import { normalizeProduct } from "./shop-catalog";
import { SAFETY_BADGE_OPTIONS } from "@/constants/productFilters";
import PbdPage, { Crumb, Heading } from "@/components/pbd/PbdPage";
import Icon from "@/components/pbd/PbdIcon";

const pageSize = 12;
const sorts = [["recommended", "Relevance"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"], ["name-asc", "Model name"]];

// Layout and classes follow the design reference pages/search.html; results come from the shop's product API.
export default function Search() {
  const [params, setParams] = useSearchParams();
  const dispatch = useDispatch();
  const wishlist = useSelector(state => state.wishlist?.wishlist || []);
  const userId = useSelector(state => state.user.user?._id);
  const q = (params.get("q") || "").trim().slice(0, 120);
  const categorySlug = params.get("collection") || "";
  const sort = sorts.some(([value]) => value === params.get("sort")) ? params.get("sort") : "recommended";
  const minPrice = params.get("minPrice") || "";
  const maxPrice = params.get("maxPrice") || "";
  const safetyBadge = params.get("safetyBadge") || "";
  const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
  const [draft, setDraft] = useState(q);
  const [state, setState] = useState({ key: "", data: null, error: false });
  const [categories, setCategories] = useState([]);
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState(null);
  const timer = useRef();

  const query = new URLSearchParams({ page, limit: pageSize, sort });
  if (q) query.set("search", q);
  if (categorySlug) query.set("categorySlug", categorySlug);
  if (minPrice) query.set("minPrice", minPrice);
  if (maxPrice) query.set("maxPrice", maxPrice);
  if (safetyBadge) query.set("safetyBadge", safetyBadge);
  const key = `${query}:${retry}`;
  const current = state.key === key ? state : null;
  const products = current?.data?.products || [];
  const total = current?.data?.total || 0;
  const pages = current?.data?.pages || 1;
  const filtered = Boolean(q || categorySlug || minPrice || maxPrice || safetyBadge);

  useEffect(() => { setDraft(q); }, [q]);
  useEffect(() => { dispatch(getWishlist()); }, [dispatch, userId]);
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${URL}/public/catalog?${query}`, { timeout: 16000, signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setCategories(data.categories || []);
      setState({ key, error: false, data: { ...data, products: data.products.map(product => normalizeProduct(product, path => getImageUrl(path, URL))) } });
    }).catch(() => { if (!controller.signal.aborted) setState({ key, data: null, error: true }); });
    return () => controller.abort();
  }, [key]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const update = (changes, keepPage = false) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) { if (value) next.set(name, value); else next.delete(name); }
    if (!keepPage) next.delete("page");
    setParams(next, { replace: true });
  };
  const typing = value => {
    setDraft(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => update({ q: value.trim() }), 350);
  };
  const isSaved = product => wishlist.some(item => (item?.product?._id || item?.product) === product.id);
  async function save(product) {
    const saved = isSaved(product);
    setPending(product.id);
    try { await dispatch(saved ? deleteOneProductFromWishlist(product.id) : addToWishlist({ product: product.raw })).unwrap(); }
    catch { toast.error("Could not update your wishlist."); }
    finally { setPending(null); }
  }

  return (
    <PbdPage>
      <Crumb current="Find your footwear" />
      <Heading eyebrow="PRODUCT SEARCH" title="Find your footwear">
        Search by model, SKU, collection or safety marking, then narrow the results with the filters.
      </Heading>
      <form className="v1-toolbar" role="search" onSubmit={event => { event.preventDefault(); clearTimeout(timer.current); update({ q: draft.trim() }); }}>
        <input aria-label="Search products" type="search" placeholder="Search model, SKU or safety marking" value={draft} onChange={event => typing(event.target.value)} />
        <div className="v1-filter">
          <label>Collection
            <select value={categorySlug} onChange={event => update({ collection: event.target.value })}>
              <option value="">All collections</option>
              {categories.map(item => <option key={item._id} value={slugify(item.name)}>{titleCase(item.name)}</option>)}
            </select>
          </label>
          <label>Sort by
            <select value={sort} onChange={event => update({ sort: event.target.value === "recommended" ? "" : event.target.value })}>
              {sorts.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </form>
      <details className="v1-panel v2-spaced" open={Boolean(minPrice || maxPrice || safetyBadge)}>
        <summary>Product filters</summary>
        <div className="v2-filtergrid">
          <label>Safety marking
            <select value={safetyBadge} onChange={event => update({ safetyBadge: event.target.value })}>
              <option value="">All</option>
              {SAFETY_BADGE_OPTIONS.map(option => { const value = typeof option === "string" ? option : option.value; const label = typeof option === "string" ? option : option.label || option.value; return <option key={value} value={value}>{label}</option>; })}
            </select>
          </label>
          <label>Min price (EUR)<input type="number" min="0" step="1" defaultValue={minPrice} key={`min${minPrice}`} onBlur={event => update({ minPrice: event.target.value })} /></label>
          <label>Max price (EUR)<input type="number" min="0" step="1" defaultValue={maxPrice} key={`max${maxPrice}`} onBlur={event => update({ maxPrice: event.target.value })} /></label>
        </div>
        <Link className="v1-link" to="/collections">Browse all products →</Link>
      </details>
      <div className="v1-toolbar">
        <span aria-live="polite">{current?.data ? `${total} ${total === 1 ? "product" : "products"}${q ? ` for “${q}”` : ""}` : current?.error ? "" : "Loading products…"}</span>
        <button className="v1-link" type="button" disabled={!filtered} onClick={() => { setDraft(""); setParams({}, { replace: true }); }}>Clear search &amp; filters</button>
      </div>
      {current?.error && <div className="v1-panel"><p>Product results could not be loaded.</p><button className="btn ghost" type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></div>}
      {products.length > 0 && <div className="v1-products">
        {products.map(product => {
          const path = product.productPage || `/product/${product.id}`;
          const saved = isSaved(product);
          const badges = Array.isArray(product.raw?.safetyBadges) ? product.raw.safetyBadges.join(" · ") : "";
          return <article className="v1-card" key={product.id}>
            <div className="v1-photo">
              <Link to={path} aria-label={`View ${product.name}`}><img src={product.image} alt={product.name} width="800" height="800" loading="lazy" /></Link>
              <button className="v1-heart" type="button" aria-pressed={saved} disabled={pending !== null} aria-label={`${saved ? "Remove" : "Save"} ${product.name}`} onClick={() => save(product)}><Icon name="heart" /></button>
            </div>
            <div className="v1-card-body">
              <span className="v1-small">{[product.eyebrow && titleCase(product.eyebrow), product.raw?.sku].filter(Boolean).join(" · ")}</span>
              <h3>{product.name}</h3>
              <p className="v1-small">{badges || (product.description ? sentenceCase(product.description) : "")}</p>
              <div className="v1-price">{product.price != null ? money(product.price, product.raw?.currency || "EUR") : "Request price"}<Was price={product.price} markup={product.raw?.markup} currency={product.raw?.currency || "EUR"} /></div>
              <Link className="btn ghost" to={path}>View product →</Link>
            </div>
          </article>;
        })}
      </div>}
      {current?.data && products.length === 0 && <div className="v1-empty">
        <Icon name="search" />
        <h2>No matching products<span>.</span></h2>
        <p>Try a different model, SKU or collection.</p>
        <Link className="btn primary" to="/collections">Browse all shoes<Icon name="arrow" /></Link>
      </div>}
      {pages > 1 && <div className="v1-actions">
        <button className="btn ghost" type="button" disabled={page <= 1} onClick={() => update({ page: String(page - 1) === "1" ? "" : String(page - 1) }, true)}>← Previous</button>
        <span className="v1-small" style={{ alignSelf: "center" }}>Page {page} of {pages}</span>
        <button className="btn ghost" type="button" disabled={page >= pages} onClick={() => update({ page: String(page + 1) }, true)}>Next →</button>
      </div>}
    </PbdPage>
  );
}
