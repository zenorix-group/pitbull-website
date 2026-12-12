import { Fragment, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import toast from "react-hot-toast";
import { Heart, ShoppingBag, ArrowRight, ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { URL } from "@/Common/api";
import { categoryPath, slugify } from "@/lib/slug";
import { getImageUrl } from "@/Common/functions";
import { addToWishlist, deleteOneProductFromWishlist, getWishlist } from "@/redux/actions/user/wishlistActions";
import { trackAddToWishlist } from "@/lib/analytics";
import { money } from "../components/checkout-reference";
import { previewCatalog, normalizeProduct } from "./shop-catalog";
import { APPLICATION_OPTIONS, INDUSTRY_OPTIONS, SAFETY_BADGE_OPTIONS } from "@/constants/productFilters";
import "./shop.css";
import "./shop-filters.css";
import './card-design.css';

const pageSize = 12;
const idPattern = /^[a-f0-9]{24}$/i;
const previewWishlistKey = "pitbull_preview_wishlist";
const checked = (params, key) => (params.get(key) || "").split(",").filter(Boolean);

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

function ClassificationSelect({ label, queryKey, options, params, change }) {
  return <label className="ps-extra-filter">
    <span>{label}</span>
    <select value={params.get(queryKey) || ""} onChange={event => change({ [queryKey]: event.target.value })}>
      <option value="">All {label.toLowerCase()}</option>
      {options.map(option => <option key={option} value={option}>{option}</option>)}
    </select>
  </label>;
}

function CatalogFilters({ open, clear, preview, params, toggle, change, categories, categoryId }) {
  const [min, setMin] = useState(params.get("minPrice") || "");
  const [max, setMax] = useState(params.get("maxPrice") || "");
  const [priceError, setPriceError] = useState("");
  function applyPrice(event) {
    event.preventDefault();
    if (min && max && Number(min) > Number(max)) {
      setPriceError("The maximum must be at least the minimum.");
    } else {
      setPriceError("");
      change({ minPrice: min, maxPrice: max });
    }
  }
  return <aside className={`ps-filters ${open ? "is-open" : ""}`} id="shop-filters" aria-label="Product filters">
    <div className="ps-filter-heading"><h2>Filters</h2><button type="button" onClick={clear}>Clear all</button></div>
    {!preview && categories.length > 0 && <label className="ps-extra-filter">
      <span>Catalog category</span>
      <select value={categoryId} onChange={event => change({ categoryId: event.target.value, category: null })}>
        <option value="">All catalog categories</option>
        {categories.map(category => <option key={category._id} value={category._id}>{category.name}</option>)}
      </select>
    </label>}
    <form onSubmit={applyPrice} className="ps-price-filter">
      <fieldset><legend>Price range (⃃)</legend>
        <div className="ps-price-fields">
          <label><span>Minimum</span><input type="number" min="0" max="99999999" step="0.01" value={min} onChange={event => setMin(event.target.value)} /></label>
          <label><span>Maximum</span><input type="number" min="0" max="99999999" step="0.01" value={max} onChange={event => setMax(event.target.value)} /></label>
        </div>
        {priceError && <p role="alert">{priceError}</p>}
        <button type="submit">Apply price</button>
      </fieldset>
    </form>
    <ClassificationSelect label="Application" queryKey="application" options={APPLICATION_OPTIONS} params={params} change={change} />
    <ClassificationSelect label="Industries" queryKey="industry" options={INDUSTRY_OPTIONS} params={params} change={change} />
    <ClassificationSelect label="Safety badges" queryKey="safetyBadge" options={SAFETY_BADGE_OPTIONS} params={params} change={change} />
  </aside>;
}

export default function Collections() {
  const [params, setParams] = useSearchParams();
  const [response, setResponse] = useState(null);
  const [availableCategories, setAvailableCategories] = useState([]);
  const [retry, setRetry] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [previewSaved, setPreviewSaved] = useState(readPreviewWishlist);
  const [pending, setPending] = useState(null);
  const dispatch = useDispatch();
  const wishlist = useSelector(state => state.wishlist?.wishlist || []);
  const userId = useSelector(state => state.user.user?._id);
  const preview = import.meta.env.DEV && params.get("preview") === "1";
  const navigate = useNavigate();
  const { categorySlug = "" } = useParams();
  const rawCategory = params.get("category") || "";
  const legacyId = params.get("categoryId") || (idPattern.test(rawCategory) ? rawCategory : "");
  const categoryId = (categorySlug && availableCategories.find(item => slugify(item.name) === categorySlug)?._id) || legacyId;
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

  // Older links carry the category's ID; show its name instead.
  useEffect(() => {
    const match = !categorySlug && legacyId && availableCategories.find(item => item._id === legacyId);
    if (!match) return;
    const next = new URLSearchParams(params);
    next.delete("categoryId");
    next.delete("category");
    const rest = next.toString();
    navigate(`${categoryPath(match)}${rest ? `?${rest}` : ""}`, { replace: true });
  }, [categorySlug, legacyId, availableCategories, params, navigate]);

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

  function toggle(key, value) {
    const list = checked(params, key);
    change({ [key]: (list.includes(value) ? list.filter(item => item !== value) : [...list, value]).join(",") });
  }

  function clearFilters() {
    navigate(preview ? "/collections?preview=1" : "/collections");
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
      dispatch(getWishlist());
    } catch {
      toast.error("Could not update your wishlist. Please try again.");
    } finally {
      setPending(null);
    }
  }

  const { total = 0, page = 1, pages = 1 } = result || {};
  const visiblePages = [...new Set([1, page - 1, page, page + 1, pages])].filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);
  return <main className="ps-shop">
    <section className="ps-hero"><img src="/images/home/shop-hero-shoe.png" alt="PITBULL safety boot with bright green laces" /><h1>Shop</h1></section>
    <div className="ps-layout">
      <button className="ps-filter-toggle" aria-expanded={filtersOpen} aria-controls="shop-filters" onClick={() => setFiltersOpen(value => !value)}>
        <SlidersHorizontal size={18} /> {filtersOpen ? "Hide filters" : "Filters"}
      </button>
      <CatalogFilters key={`${params.get("minPrice")}:${params.get("maxPrice")}`} {...{
        open: filtersOpen, clear: clearFilters, preview, params, toggle, change, categories: availableCategories, categoryId,
      }} />
      <section className="ps-catalog" aria-label="Shop products">
        {/* Search and sort share one row; categories live in the filter panel. */}
        <div className="ps-toolbar">
          <form className="ps-catalog-search" role="search" onSubmit={event => { event.preventDefault(); change({ search: searchDraft.trim() }); }}>
            <input type="search" aria-label="Search products" maxLength={120} placeholder="Search products, categories or SKU" value={searchDraft}
              onChange={event => setSearchDraft(event.target.value)} />
            <button type="submit">Search</button>
          </form>
          <label className="ps-sort"><span>Sort by:</span><select aria-label="Sort products" value={sort} onChange={event => change({ sort: event.target.value })}>
            <option value="recommended">Recommended</option><option value="name-asc">Name: A–Z</option>
            <option value="name-desc">Name: Z–A</option><option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select></label>
        </div>
        {preview && <p className="ps-preview-label">Preview collection</p>}
        {current?.error && <div className="ps-empty" role="status"><h2>The catalog is temporarily unavailable</h2>
          <button onClick={() => setRetry(value => value + 1)}>Retry</button></div>}
        {result && !products.length && <div className="ps-empty"><h2>No matching products</h2><p>Try a different search or change the filters.</p>
          <button onClick={clearFilters}>Clear all filters</button></div>}
        {products.length > 0 && <div className="ps-grid">{products.map(product => {
          const path = product.productPage || `/product/${product.id}`;
          const soldOut = !preview && (product.raw.stockQuantity === 0 || product.raw.status === "out of stock");
          const saved = isSaved(product);
          return <article className="ps-card" key={product.id}>
            <div className="ps-card-art">
              <Link to={path} aria-label={`View ${product.name}`}><img src={product.image} alt={product.name} loading="lazy" /></Link>
              <span className="ps-badge">{soldOut ? "Out of stock" : product.badge}</span>
              <div className="ps-card-icons">
                <button aria-label={`${saved ? "Remove" : "Save"} ${product.name} ${saved ? "from" : "to"} wishlist`} aria-pressed={saved}
                  disabled={pending !== null} onClick={() => save(product)}><Heart size={15} fill={saved ? "#9cff00" : "none"} /></button>
                <Link to={path} aria-label={`Shop ${product.name}`}><ShoppingBag size={15} /></Link>
              </div>
            </div>
            <div className="ps-card-copy">
              <span>{product.eyebrow}</span><h2><Link to={path}>{product.name}</Link></h2><p>{product.description}</p>
              {product.price !== null && <strong>{money(product.price)}</strong>}
              <Link className="ps-buy" to={path}>{soldOut ? "View product" : "Buy now"} <ArrowRight size={13} /></Link>
            </div>
          </article>;
        })}</div>}
        {/* Result count sits under the grid so the cards start right below the search row. */}
        <p className="ps-count" aria-live="polite">
          {result ? (total > 0 && <>Showing <strong>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}</strong> of {total} {total === 1 ? "product" : "products"}</>)
            : !current?.error && "Loading catalog…"}
        </p>
        {pages > 1 && <nav className="ps-pagination" aria-label="Product pages">
          <button aria-label="Previous page" disabled={page === 1} onClick={() => change({ page: page - 1 })}><ChevronLeft size={20} /></button>
          {visiblePages.map((value, index) => <Fragment key={value}>
            {index > 0 && value - visiblePages[index - 1] > 1 && <span>…</span>}
            <button aria-label={`Page ${value}`} aria-current={page === value ? "page" : undefined} className={page === value ? "active" : ""}
              onClick={() => change({ page: value })}>{value}</button>
          </Fragment>)}
          <button aria-label="Next page" disabled={page === pages} onClick={() => change({ page: page + 1 })}><ChevronRight size={20} /></button>
        </nav>}
      </section>
    </div>
  </main>;
}
