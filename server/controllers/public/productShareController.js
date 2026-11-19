const mongoose = require("mongoose");
const Product = require("../../model/productModel");
const { escapeHtml, httpUrl, productStatus } = require("../../util/storefrontSeo");

async function shareProduct(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).send("Product not found");

  try {
    const product = await Product.findOne({
      _id: id,
      status: productStatus,
      isActive: { $ne: false },
    }).select("name description imageURL").lean();
    if (!product) return res.status(404).send("Product not found");

    const storefront = httpUrl(process.env.FRONTEND_URL || process.env.CLIENT_URL || "http://localhost:5173");
    if (!storefront) return res.status(503).send("Storefront URL is unavailable");
    const productUrl = escapeHtml(new URL(`/product/${product._id}`, storefront).href);
    const title = escapeHtml(`${product.name} | PITBULL`);
    const description = escapeHtml((product.description || "Explore PITBULL safety footwear and workwear.").replace(/\s+/g, " ").trim().slice(0, 160));
    const apiOrigin = httpUrl(process.env.PUBLIC_API_URL || `${req.protocol}://${req.get("host")}`);
    const image = product.imageURL && httpUrl(product.imageURL, apiOrigin && new URL("/api/img/", apiOrigin));
    const imageUrl = escapeHtml(image?.href || new URL("/pitbull-icon.png", storefront).href);

    return res.set("X-Robots-Tag", "noindex, follow").type("html").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="canonical" href="${productUrl}">
  <meta name="description" content="${description}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${imageUrl}">
  <meta property="og:url" content="${productUrl}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${imageUrl}">
  <meta http-equiv="refresh" content="0; url=${productUrl}">
</head>
<body><p><a href="${productUrl}">View ${escapeHtml(product.name)} on PITBULL</a></p></body>
</html>`);
  } catch (error) {
    console.error("Could not generate product share preview:", error.message);
    return res.status(503).send("Product preview is temporarily unavailable");
  }
}

module.exports = { shareProduct };
