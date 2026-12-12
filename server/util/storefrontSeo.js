const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => entities[character]);
const productStatus = { $in: ["published", "low quantity", "out of stock"] };

function httpUrl(value, base) {
  try {
    const url = new URL(value, base);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function productMetadata(product, origin, apiOrigin = origin, slug) {
  const url = new URL(`/product/${slug || product._id}`, origin).href;
  const imageBase = apiOrigin && new URL("/api/img/", apiOrigin);
  const image = product.imageURL && httpUrl(product.imageURL, imageBase)?.href;
  const description = (product.description || "").replace(/\s+/g, " ").trim().slice(0, 160);
  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    url,
    ...(description && { description }),
    ...(image && { image }),
    ...(product.sku && { sku: product.sku }),
    brand: { "@type": "Brand", name: "PITBULL" },
  };
  if (Number.isFinite(product.price) && product.price >= 0) {
    schema.offers = {
      "@type": "Offer",
      url,
      price: product.price,
      priceCurrency: product.currency || "AED",
      availability: product.status !== "out of stock" && product.stockQuantity > 0
        ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    };
  }
  return { title: `${product.name} | PITBULL`, description, url, image, schema, type: "product" };
}

module.exports = { escapeHtml, httpUrl, productStatus, productMetadata };
