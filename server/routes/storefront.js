const express = require("express");
const mongoose = require("mongoose");
const fs = require("node:fs");
const path = require("node:path");
const Product = require("../model/productModel");
const Category = require("../model/categoryModel");
const { slugify, loadProductSlugs, findProductSlug } = require("../util/slug");
const { escapeHtml, httpUrl, productStatus, productMetadata } = require("../util/storefrontSeo");

const sitemapPageSize = 10000;
const privatePath = /^\/(admin|manager|dashboard|my-orders|track-order)(\/|$)/;
const utilityPaths = new Set([
  "/recover-cart",
  "/cart", "/checkout", "/buy-now", "/order-confirmation", "/wishlist", "/collection",
  "/login", "/register", "/old-register", "/forgot-password", "/login-demo", "/design-demo",
  "/manager-signup", "/home", "/product",
]);
const previewProduct = /^(pb3-performance-s3|preview|preview-(?:[1-9]|1\d|2[0-4]))$/;

function renderShell(shell, metadata, origin) {
  const tags = [`<meta name="pitbull-storefront-origin" content="${escapeHtml(origin)}">`];
  const addMeta = (attribute, key, value) => {
    if (value) tags.push(`<meta data-storefront-seo ${attribute}="${key}" content="${escapeHtml(value)}">`);
  };
  if (metadata.url) tags.push(`<link data-storefront-seo rel="canonical" href="${escapeHtml(metadata.url)}">`);
  addMeta("name", "description", metadata.description);
  addMeta("property", "og:title", metadata.title);
  addMeta("property", "og:description", metadata.description);
  addMeta("property", "og:url", metadata.url);
  addMeta("property", "og:image", metadata.image);
  addMeta("property", "og:type", metadata.type || "website");
  addMeta("name", "twitter:card", metadata.image ? "summary_large_image" : "summary");
  addMeta("name", "twitter:title", metadata.title);
  addMeta("name", "twitter:description", metadata.description);
  addMeta("name", "twitter:image", metadata.image);
  if (metadata.schema) {
    const json = JSON.stringify(metadata.schema).replace(/</g, "\\u003c");
    tags.push(`<script data-storefront-seo type="application/ld+json">${json}</script>`);
  }
  return shell.replace(/<title>[^<]*<\/title>/i, () => `<title>${escapeHtml(metadata.title)}</title>`)
    .replace("</head>", () => `${tags.join("\n")}\n</head>`);
}

function createStorefrontRouter() {
  const router = express.Router();
  const staticPages = require("../../client/src/storefront-pages.json");
  const dist = path.resolve(__dirname, "../../client/dist");
  const shell = fs.readFileSync(path.join(dist, "index.html"), "utf8");
  const storefront = httpUrl(process.env.FRONTEND_URL || process.env.CLIENT_URL);
  if (!storefront) throw new Error("Set FRONTEND_URL to the public storefront URL when SERVE_STOREFRONT=true.");
  const origin = storefront.origin;
  const absolute = (pathname) => escapeHtml(new URL(pathname, origin).href);

  router.get("/robots.txt", (_req, res) => {
    res.type("text/plain").send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  });

  router.get("/sitemap.xml", async (_req, res) => {
    try {
      if (mongoose.connection.readyState !== 1) return res.sendStatus(503);
      const total = await Product.countDocuments({ status: productStatus, isActive: { $ne: false } }).maxTimeMS(5000);
      const pages = Math.max(1, Math.ceil(total / sitemapPageSize));
      const entries = Array.from({ length: pages }, (_, index) =>
        `<sitemap><loc>${absolute(`/sitemap-${index + 1}.xml`)}</loc></sitemap>`);
      return res.set("Cache-Control", "public, max-age=300").type("application/xml").send(
        `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</sitemapindex>`);
    } catch (error) {
      console.error("Could not build sitemap index:", error.message);
      return res.sendStatus(503);
    }
  });

  router.get("/sitemap-:page.xml", async (req, res) => {
    const page = Number(req.params.page);
    if (!Number.isSafeInteger(page) || page < 1 || page > 50000) return res.sendStatus(404);
    try {
      if (mongoose.connection.readyState !== 1) return res.sendStatus(503);
      const products = (await loadProductSlugs()).slice((page - 1) * sitemapPageSize, page * sitemapPageSize);
      if (page > 1 && !products.length) return res.sendStatus(404);
      const entries = page === 1 ? Object.keys(staticPages).map((route) => `<url><loc>${absolute(route)}</loc></url>`) : [];
      if (page === 1) {
        const categories = await Category.find({ isActive: { $ne: false } }).select("name").maxTimeMS(5000).lean();
        entries.push(...categories.map((category) => `<url><loc>${absolute(`/collections/${slugify(category.name)}`)}</loc></url>`));
      }
      for (const item of products) {
        const lastModified = item.updatedAt instanceof Date ? `<lastmod>${item.updatedAt.toISOString()}</lastmod>` : "";
        entries.push(`<url><loc>${absolute(`/product/${item.slug}`)}</loc>${lastModified}</url>`);
      }
      return res.set("Cache-Control", "public, max-age=300").type("application/xml").send(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</urlset>`);
    } catch (error) {
      console.error("Could not build product sitemap:", error.message);
      return res.sendStatus(503);
    }
  });

  router.get("/index.html", (_req, res) => res.redirect(301, "/"));
  router.use("/assets", express.static(path.join(dist, "assets"), { maxAge: "1y", immutable: true }));
  router.use(express.static(dist, { index: false, redirect: false, maxAge: "1h" }));

  router.get("*", async (req, res, next) => {
    if (/^\/api(\/|$)/i.test(req.path) || /\.(?!html$)[a-z0-9]+$/i.test(req.path)) return next();
    const route = (req.path.replace(/\/+$/, "") || "/").toLowerCase();
    const send = (status, metadata, indexable = false) => {
      res.set("Cache-Control", "no-cache");
      if (!indexable && status !== 503) res.set("X-Robots-Tag", "noindex, follow");
      return res.status(status).type("html").send(renderShell(shell, metadata, origin));
    };
    const base = staticPages["/"];
    if (Object.hasOwn(staticPages, route)) {
      const indexable = !("preview" in req.query) && !("search" in req.query);
      return send(200, { ...staticPages[route], url: new URL(route, origin).href }, indexable);
    }
    const categoryRoute = /^\/collections\/([a-z0-9-]+)$/.exec(route);
    if (categoryRoute) {
      try {
        const categories = await Category.find({ isActive: { $ne: false } }).select("name").maxTimeMS(5000).lean();
        const category = categories.find((item) => slugify(item.name) === categoryRoute[1]);
        if (!category) return send(404, { title: "Page Not Found | PITBULL" });
        return send(200, {
          title: `${category.name} | PITBULL`,
          description: `Shop PITBULL ${category.name}.`,
          url: new URL(route, origin).href,
        }, true);
      } catch (error) {
        console.error("Could not generate category metadata:", error.message);
        return send(503, { title: "PITBULL" });
      }
    }
    const productRoute = /^\/product\/([^/]+)$/.exec(route);
    if (productRoute) {
      const key = productRoute[1];
      if (previewProduct.test(key)) return send(200, { title: "Product Preview | PITBULL" });
      if (!/^[a-z0-9-]+$/.test(key)) return send(404, { title: "Product Unavailable | PITBULL" });
      if (mongoose.connection.readyState !== 1) return send(503, { title: "Product Temporarily Unavailable | PITBULL" });
      try {
        const entry = await findProductSlug(key);
        if (!entry) return send(404, { title: "Product Unavailable | PITBULL" });
        if (entry.slug !== key) return res.redirect(301, `/product/${entry.slug}`);
        const product = await Product.findOne({ _id: entry.id, status: productStatus, isActive: { $ne: false } })
          .select("name description imageURL sku price currency status stockQuantity").maxTimeMS(5000).lean();
        if (!product) return send(404, { title: "Product Unavailable | PITBULL" });
        return send(200, productMetadata(product, origin, origin, entry.slug), true);
      } catch (error) {
        console.error("Could not generate product metadata:", error.message);
        return send(503, { title: "Product Temporarily Unavailable | PITBULL" });
      }
    }
    if (privatePath.test(route) || utilityPaths.has(route)) return send(200, base);
    return send(404, { title: "Page Not Found | PITBULL" });
  });
  return router;
}

module.exports = { createStorefrontRouter };
