import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Was from '@/components/pbd/Was';
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import toast from "react-hot-toast";
import { URL } from "@/Common/api";
import { categoryPath, slugify } from "@/lib/slug";
import { getImageUrl } from "@/Common/functions";
import { addToWishlist, deleteOneProductFromWishlist, getWishlist } from "@/redux/actions/user/wishlistActions";
import { trackAddToWishlist } from "@/lib/analytics";
import { sentenceCase, titleCase } from "@/lib/textCase";
import { money } from "../components/checkout-reference";
import { previewCatalog, normalizeProduct } from "./shop-catalog";
import { APPLICATION_OPTIONS, INDUSTRY_OPTIONS, SAFETY_BADGE_OPTIONS } from "@/constants/productFilters";
import PbdHeader from "@/components/pbd/PbdHeader";
import PbdFooter, { PbdFloating } from "@/components/pbd/PbdFooter";
import Icon from "@/components/pbd/PbdIcon";
import { cornerColor, retryWithoutCors } from "./HomeStorefront";
import "./home-v2.css";
import "./home-v2-extra.css";
import "./about-v2.css";
import "./shop-v2.css";

// Layout, classes and copy follow the design reference pages/shop.html.
// Only this project's own filters are offered: collection, price, application, industries and safety badges.
const pageSize = 12;
const idPattern = /^[a-f0-9]{24}$/i;
const previewWishlistKey = "pitbull_preview_wishlist";
const checked = (params, key) => (params.get(key) || "").split(",").filter(Boolean);
const DEFAULT_DESCRIPTION = "Explore our specialist safety footwear collections and find the right pair for your working environment.";
const FACETS = [
  ["application", "Application", APPLICATION_OPTIONS],
  ["industry", "Industries", INDUSTRY_OPTIONS],
  ["safetyBadge", "Safety badges", SAFETY_BADGE_OPTIONS],
];

function readPreviewWishlist() {
  try {
    const data = JSON.parse(sessionStorage.getItem(previewWishlistKey) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function previewResults({ category, selectedApplications, selectedIndustries, selectedSafetyBadges, sort, search, requestedPage }) {
  const products = previewCatalog.filter(product =>
    (!category || product.category === category) &&
    (!selectedApplications.length || selectedApplications.some(value => (product.application || []).includes(value))) &&
    (!selectedIndustries.length || selectedIndustries.some(value => (product.industries || []).includes(value))) &&
    (!selectedSafetyBadges.length || selectedSafetyBadges.some(value => (product.safetyBadges || []).includes(value))) &&
    (!search || `${product.name} ${product.description} ${product.eyebrow}`.toLowerCase().includes(search.toLowerCase()))
  );
  if (sort === "name-asc") products.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "name-desc") products.sort((a, b) => b.name.localeCompare(a.name));
  if (sort === "price-asc") products.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  if (sort === "price-desc") products.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
  const pages = Math.max(1, Math.ceil(products.length / pageSize));
  const page = Math.min(pages, requestedPage);
  return { products: products.slice((page - 1) * pageSize, page * pageSize), total: products.length, page, pages };
}

// The filter drawer: a native dialog, filled from the current address and applied with "Show products".
function FilterDrawer({ dialogRef, params, categories, preview, categoryId, onApply }) {
  const [draft, setDraft] = useState(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const reset = () => setDraft({
      categoryId, min: params.get("minPrice") || "", max: params.get("maxPrice") || "",
      application: checked(params, "application"), industry: checked(params, "industry"), safetyBadge: checked(params, "safetyBadge"),
    });
    reset();
    dialog.addEventListener("close", reset);
    return () => dialog.removeEventListener("close", reset);
  }, [dialogRef, params, categoryId]);
  if (!draft) return <dialog id="filter-drawer" ref={dialogRef} aria-labelledby="filters-title" />;

  const priceInvalid = draft.min !== "" && draft.max !== "" && Number(draft.min) > Number(draft.max);
  const toggleValue = (key, value) => setDraft(current => ({
    ...current, [key]: current[key].includes(value) ? current[key].filter(item => item !== value) : [...current[key], value],
  }));
  const count = key => draft[key].length || "";
  const chosenCategory = categories.find(item => item._id === draft.categoryId);
  const submit = event => {
    event.preventDefault();
    if (priceInvalid) return;
    onApply(draft);
    dialogRef.current?.close();
  };
  return <dialog id="filter-drawer" ref={dialogRef} aria-labelledby="filters-title"
    onClick={event => { if (event.target === dialogRef.current) dialogRef.current.close(); }}>
    <form className="drawer-form" id="filter-form" onSubmit={submit}>
      <div className="drawer-head">
        <div><h2 id="filters-title">Filters</h2><p className="drawer-context">{chosenCategory ? titleCase(chosenCategory.name) : "Safety Shoes"}</p></div>
        <button className="icon-btn" type="button" aria-label="Close filters" onClick={() => dialogRef.current?.close()}><Icon name="close" /></button>
      </div>
      <div className="drawer-scroll">
        {!preview && categories.length > 0 && <details className="facet-group" data-section="collection" open>
          <summary>Collection<span className="facet-count">{draft.categoryId ? 1 : ""}</span></summary>
          <div className="facet-content"><div className="drawer-options">
            {categories.map(item => <label className="filter-option" key={item._id}>
              <input type="checkbox" checked={draft.categoryId === item._id}
                onChange={() => setDraft(current => ({ ...current, categoryId: current.categoryId === item._id ? "" : item._id }))} />{titleCase(item.name)}
            </label>)}
          </div></div>
        </details>}
        <details className="facet-group" data-section="price">
          <summary>Price range (EUR)<span className="facet-count">{draft.min !== "" || draft.max !== "" ? 1 : ""}</span></summary>
          <div className="facet-content">
            <div className="price-fields">
              <label>Minimum<input type="number" min="0" max="99999999" step="0.01" inputMode="decimal" placeholder="0" value={draft.min}
                onChange={event => setDraft({ ...draft, min: event.target.value })} /></label>
              <span>–</span>
              <label>Maximum<input type="number" min="0" max="99999999" step="0.01" inputMode="decimal" placeholder="Any" value={draft.max}
                onChange={event => setDraft({ ...draft, max: event.target.value })} /></label>
            </div>
            {priceInvalid && <p className="filter-hint" role="alert">Maximum must be greater than or equal to minimum.</p>}
          </div>
        </details>
        {FACETS.map(([key, label, options]) => <details className="facet-group" data-section={key} key={key} open={draft[key].length > 0}>
          <summary>{label}<span className="facet-count">{count(key)}</span></summary>
          <div className="facet-content"><div className="drawer-options">
            {options.map(option => <label className="filter-option" key={option}>
              <input type="checkbox" checked={draft[key].includes(option)} onChange={() => toggleValue(key, option)} />{option}
            </label>)}
          </div></div>
        </details>)}
      </div>
      <div className="drawer-actions">
        <button className="btn ghost" type="button" onClick={() => setDraft({ categoryId: "", min: "", max: "", application: [], industry: [], safetyBadge: [] })}>Clear all</button>
        <button className="btn primary" type="submit" disabled={priceInvalid}>{priceInvalid ? "Check price range " : "Show products "}<Icon name="arrow" action /></button>
      </div>
    </form>
  </dialog>;
}

export default function Collections() {
  const [params, setParams] = useSearchParams();
  const [response, setResponse] = useState(null);
  const [availableCategories, setAvailableCategories] = useState([]);
  const [retry, setRetry] = useState(0);
  const [previewSaved, setPreviewSaved] = useState(readPreviewWishlist);
  const [pending, setPending] = useState(null);
  const [status, setStatus] = useState("");
  // The frame around a photo takes the photo's own background colour, so there are no boxed edges.
  const [backgrounds, setBackgrounds] = useState({});
  const dialogRef = useRef(null);
  const dispatch = useDispatch();
  const wishlist = useSelector(state => state.wishlist?.wishlist || []);
  const userId = useSelector(state => state.user.user?._id);
  const preview = import.meta.env.DEV && params.get("preview") === "1";
  const navigate = useNavigate();
  const { categorySlug = "" } = useParams();
  const rawCategory = params.get("category") || "";
  const legacyId = params.get("categoryId") || (idPattern.test(rawCategory) ? rawCategory : "");
  const currentCategory = categorySlug && availableCategories.find(item => slugify(item.name) === categorySlug);
  const categoryId = currentCategory?._id || legacyId;
  const category = idPattern.test(rawCategory) ? "" : rawCategory === "work-wear" ? "work-shoes" : rawCategory;
  const search = (params.get("search") || "").trim().slice(0, 120);
  const sort = params.get("sort") || "recommended";
  const [searchDraft, setSearchDraft] = useState(search);
  const requestedPage = Math.min(100000, Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1));
  const query = new URLSearchParams({ page: requestedPage, limit: pageSize, sort });
  if (category) query.set("category", category);
  if (categorySlug) query.set("categorySlug", categorySlug);
  else if (legacyId) query.set("categoryId", legacyId);
  if (search) query.set("search", search);
  for (const name of ["minPrice", "maxPrice", "application", "industry", "safetyBadge"]) {
    if (params.get(name)) query.set(name, params.get(name));
  }
  const requestUrl = `${URL}/public/catalog?${query}`;
  const requestKey = `${requestUrl}:${retry}`;
  const current = !preview && response?.key === requestKey ? response : null;
  const result = preview ? previewResults({
    category, selectedApplications: checked(params, "application"), selectedIndustries: checked(params, "industry"),
    selectedSafetyBadges: checked(params, "safetyBadge"), sort, search, requestedPage,
  }) : current?.data;
  const products = result?.products || [];

  useEffect(() => { setSearchDraft(search); }, [search]);
  useEffect(() => { if (!preview) dispatch(getWishlist()); }, [dispatch, preview, userId]);
  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    axios.get(requestUrl, { timeout: 16000, signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setAvailableCategories(data.categories);
      setResponse({ key: requestKey, data: {
        ...data, products: data.products.map(product => normalizeProduct(product, path => getImageUrl(path, URL))),
      } });
    }).catch(() => {
      if (!controller.signal.aborted) setResponse({ key: requestKey, error: true });
    });
    return () => controller.abort();
  }, [requestUrl, requestKey, preview]);

  // Older links (/collections?category=<id, slug or name>) move to the readable /collections/<slug> address.
  // A category that no longer exists (e.g. "work-wear") falls back to the full shop.
  useEffect(() => {
    if (categorySlug || preview || !availableCategories.length) return;
    const wanted = (params.get("categoryId") || rawCategory).trim().toLowerCase();
    if (!wanted) return;
    const match = availableCategories.find(item => item._id.toLowerCase() === wanted || slugify(item.name) === wanted || item.name.trim().toLowerCase() === wanted);
    const next = new URLSearchParams(params);
    next.delete("categoryId");
    next.delete("category");
    const rest = next.toString();
    navigate(`${match ? categoryPath(match) : "/collections"}${rest ? `?${rest}` : ""}`, { replace: true });
  }, [categorySlug, rawCategory, availableCategories, params, navigate, preview]);

  // A /collections/<slug> address with no matching category goes to the full shop.
  useEffect(() => {
    if (!categorySlug || preview || !availableCategories.length) return;
    if (availableCategories.some(item => slugify(item.name) === categorySlug)) return;
    navigate(`/collections${params.toString() ? `?${params}` : ""}`, { replace: true });
  }, [categorySlug, availableCategories, params, navigate, preview]);

  // Search as you type, like the reference.
  useEffect(() => {
    if (searchDraft.trim() === search) return undefined;
    const timer = setTimeout(() => change({ search: searchDraft.trim() }), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  function change(values) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!Object.hasOwn(values, "page")) next.delete("page");
    if (Object.hasOwn(values, "categoryId")) {
      next.delete("categoryId");
      const chosen = availableCategories.find(item => item._id === values.categoryId);
      const rest = next.toString();
      navigate(`${chosen ? categoryPath(chosen) : "/collections"}${rest ? `?${rest}` : ""}`);
      return;
    }
    setParams(next);
  }

  function applyDraft(draft) {
    change({
      categoryId: draft.categoryId, minPrice: draft.min, maxPrice: draft.max,
      application: draft.application.join(","), industry: draft.industry.join(","), safetyBadge: draft.safetyBadge.join(","),
    });
  }

  // Removing every filter keeps the collection and the sort order, as in the reference.
  function clearFilters() {
    setSearchDraft("");
    const next = new URLSearchParams(params);
    for (const name of ["search", "minPrice", "maxPrice", "application", "industry", "safetyBadge", "page"]) next.delete(name);
    setParams(next);
  }

  const isSaved = product => product.preview ? previewSaved.some(item => item.product?._id === product.id)
    : wishlist.some(item => (item?.product?._id || item?.product) === product.id);

  async function save(product) {
    const saved = isSaved(product);
    if (product.preview) {
      const next = saved ? previewSaved.filter(item => item.product?._id !== product.id) : [
        ...previewSaved, { product: { _id: product.id, name: product.name, imageURL: product.image, price: product.price } },
      ];
      try {
        sessionStorage.setItem(previewWishlistKey, JSON.stringify(next));
        setPreviewSaved(next);
      } catch { toast.error("Could not save this preview item."); }
      return;
    }
    setPending(product.id);
    try {
      await dispatch(saved ? deleteOneProductFromWishlist(product.id) : addToWishlist({ product: product.raw })).unwrap();
      if (!saved) trackAddToWishlist(product.raw);
      await dispatch(getWishlist()).unwrap();
      setStatus(`${product.name} ${saved ? "removed from" : "saved to"} your wishlist`);
    } catch {
      toast.error("Could not update your wishlist. Please try again.");
    } finally {
      setPending(null);
    }
  }

  const matchBackground = (image, id) => {
    const color = cornerColor(image);
    if (color) setBackgrounds(existing => (existing[id] === color ? existing : { ...existing, [id]: color }));
  };

  const { total = 0, page = 1, pages = 1 } = result || {};
  const visiblePages = [...new Set([1, page - 1, page, page + 1, pages])].filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);
  const title = currentCategory ? titleCase(currentCategory.name) : "Safety Shoes";
  const description = currentCategory ? (currentCategory.description || DEFAULT_DESCRIPTION) : DEFAULT_DESCRIPTION;

  // Filter chips: one per chosen value, each removable.
  const chips = [];
  for (const [key] of FACETS) {
    for (const value of checked(params, key)) {
      chips.push([`${key}:${value}`, value, () => change({ [key]: checked(params, key).filter(item => item !== value).join(",") })]);
    }
  }
  if (params.get("minPrice") || params.get("maxPrice")) {
    chips.push(["price", `${params.get("minPrice") ? `EUR ${params.get("minPrice")}` : "EUR 0"} – ${params.get("maxPrice") ? `EUR ${params.get("maxPrice")}` : "Any"}`,
      () => change({ minPrice: "", maxPrice: "" })]);
  }
  if (search) chips.push(["search", `Search: ${search}`, () => { setSearchDraft(""); change({ search: "" }); }]);
  const filterCount = chips.filter(([key]) => key !== "search").length;
  const loading = !preview && !current;

  return <div className="pbd pbd-page">
    <PbdHeader />
    <main id="main">
      <section className="shop-intro" aria-labelledby="shop-title"><div className="wrap">
        <nav className="shop-crumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link><span aria-hidden="true">/</span>
          {currentCategory ? <><Link to="/collections">Shop</Link><span aria-hidden="true">/</span><span aria-current="page">{title}</span></>
            : <Link to="/collections" aria-current="page">Shop</Link>}
        </nav>
        <div className="shop-heading">
          <div>
            <div className="eyebrow">The collection</div>
            <h1 id="shop-title">{title}<span className="accent">.</span></h1>
            <p>{description}</p>
          </div>
          {currentCategory && <Link className="textlink shop-all" to="/collections">View all safety shoes<Icon name="arrow" action /></Link>}
        </div>
        {availableCategories.length > 0 && <nav className="shop-categories" aria-label="Safety shoe collections">
          {availableCategories.map(item => {
            const image = item.imgURL ? getImageUrl(item.imgURL, URL) : "";
            return <Link className="shop-cat" key={item._id} to={categoryPath(item)} aria-current={currentCategory?._id === item._id ? "page" : undefined}>
              {image && <img src={image} alt="" width="70" height="70" />}
              <span className="shop-cat-copy"><strong>{titleCase(item.name)}</strong>{item.models != null && <small>{item.models} {item.models === 1 ? "model" : "models"}</small>}</span>
              <Icon name="arrow" action />
            </Link>;
          })}
        </nav>}
      </div></section>

      <section className="section model-shelf shop-listing" id="featured-models" aria-label="Safety footwear products"><div className="wrap">
        <div className="shop-toolbar">
          <div className="shop-tools">
            <button className="btn ghost" id="open-filters" type="button" aria-haspopup="dialog" onClick={() => dialogRef.current?.showModal()}>
              <svg className="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18" /><circle cx="8" cy="6" fill="var(--bg)" r="2" /><circle cx="15" cy="12" fill="var(--bg)" r="2" /><circle cx="10" cy="18" fill="var(--bg)" r="2" /></svg> Filters
              {filterCount > 0 && <span id="filter-count">({filterCount})</span>}
            </button>
            <label className="shop-search"><Icon name="search" action />
              <input type="search" aria-label="Search products" maxLength={120} placeholder="Search by model or SKU" value={searchDraft}
                onChange={event => setSearchDraft(event.target.value)} />
            </label>
          </div>
          <div className="shop-tools shop-sort">
            <span role="status" aria-live="polite">{result ? `${total} ${total === 1 ? "product" : "products"}` : ""}</span>
            <label className="sort-field"><span>Sort by:</span>
              <select aria-label="Sort products" value={sort} onChange={event => change({ sort: event.target.value })}>
                <option value="recommended">Featured</option><option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option><option value="name-asc">Name: A–Z</option><option value="name-desc">Name: Z–A</option>
              </select>
              <Icon name="chevron" action />
            </label>
          </div>
        </div>

        {chips.length > 0 && <div className="active-filters">
          {chips.map(([key, label, remove]) => <button type="button" key={key} aria-label={`Remove ${label} filter`} onClick={remove}>{label}<Icon name="close" action /></button>)}
          <button type="button" className="clear-chips" onClick={clearFilters}>Clear all</button>
        </div>}

        {loading && <p className="shop-note" role="status">Loading products…</p>}
        {current?.error && <div className="empty-results" role="status"><h2>The catalogue is temporarily unavailable</h2>
          <button className="btn ghost" type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></div>}
        {result && !products.length && <div className="empty-results">
          <span className="empty-icon"><Icon name="search" action /></span><h2>No matching products</h2><p>Try a different search or remove a filter.</p>
          <button className="btn ghost" type="button" onClick={clearFilters}>Reset filters</button></div>}

        {products.length > 0 && <div className="model-grid">
          {products.map(product => {
            const path = product.productPage || `/product/${product.id}`;
            const saved = isSaved(product);
            const soldOut = !preview && (product.raw.stockQuantity === 0 || product.raw.status === "out of stock");
            const badges = Array.isArray(product.raw?.safetyBadges) ? product.raw.safetyBadges : [];
            return <article className="model-card" key={product.id}>
              <div className="model-photo">
                <Link className="model-image" style={backgrounds[product.id] ? { background: backgrounds[product.id] } : undefined} to={path} aria-label={`View ${product.name}`}>
                  <img src={product.image} alt={product.name} loading="lazy" width="800" height="800" crossOrigin="anonymous" onError={retryWithoutCors}
                    onLoad={event => matchBackground(event.currentTarget, product.id)} />
                </Link>
                <button className="model-wish" type="button" aria-pressed={saved} disabled={pending !== null}
                  aria-label={`${saved ? "Remove from" : "Add to"} wishlist: ${product.name}`} onClick={() => save(product)}><Icon name="heart" /></button>
              </div>
              <div className="model-body">
                {product.eyebrow && <span className="mini">{titleCase(product.eyebrow)}</span>}
                <h3>{product.name}</h3>
                {product.description && <p className="model-description">{sentenceCase(product.description)}</p>}
                {badges.length > 0 && <div className="model-marks" aria-label="Safety markings">{badges.map(code => <span className="model-mark" key={code}>{code}</span>)}</div>}
                <strong className="model-price">{product.price != null ? money(product.price, product.raw?.currency || "EUR") : "Request price"}<Was price={product.price} markup={product.raw?.markup} currency={product.raw?.currency || "EUR"} /></strong>
                <Link className="btn ghost" to={path}>{soldOut ? "View product" : "View Product"}<Icon name="arrow" action /></Link>
              </div>
            </article>;
          })}
        </div>}

        {result && products.length > 0 && <div className="shop-end"><span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total} matching {total === 1 ? "product" : "products"}</span></div>}
        {pages > 1 && <nav className="shop-pages" aria-label="Product pages">
          <button className="prev" aria-label="Previous page" disabled={page === 1} onClick={() => change({ page: page - 1 })}><Icon name="arrow" /></button>
          {visiblePages.map((value, index) => <Fragment key={value}>
            {index > 0 && value - visiblePages[index - 1] > 1 && <span>…</span>}
            <button aria-label={`Page ${value}`} aria-current={page === value ? "page" : undefined} onClick={() => change({ page: value })}>{value}</button>
          </Fragment>)}
          <button aria-label="Next page" disabled={page === pages} onClick={() => change({ page: page + 1 })}><Icon name="arrow" /></button>
        </nav>}
        <span className="model-wish-status" role="status">{status}</span>
      </div></section>

      <section className="shop-help"><div className="wrap"><div className="shop-help-inner">
        <div className="shop-help-copy"><Icon name="headset" action /><div><h3>Need help choosing the right footwear?</h3><p>Talk to our team about fit, safety specifications and workplace requirements.</p></div></div>
        <Link className="btn ghost" to="/contact-us">Contact Us<Icon name="arrow" action /></Link>
      </div></div></section>
    </main>
    <FilterDrawer dialogRef={dialogRef} params={params} categories={availableCategories} preview={preview} categoryId={categoryId} onApply={applyDraft} />
    <PbdFooter />
    <PbdFloating />
  </div>;
}
