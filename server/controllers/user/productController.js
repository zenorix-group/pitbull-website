const Product = require("../../model/productModel");
const mongoose = require("mongoose");
const storefrontStatuses = ["published", "low quantity", "out of stock"];

const getProducts = async (req, res) => {
  try {
    const { category, price, maxPrice, rating, search, sort, page = 1, limit = 100 } = req.query;

    let filter = {};
    if (category) filter.category = { $in: category.split(",") };
    if (typeof search === "string" && search.trim()) {
      const term = search.trim().slice(0, 120);
      // Escape search text so user input is never interpreted as a pattern.
      filter.name = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    }
    
    // Rating filter - filter products with rating >= selected minimum
    if (rating) {
      const ratingValues = rating.split(",").map(Number);
      // Get products with rating >= the minimum selected rating
      const minRating = Math.min(...ratingValues);
      filter.rating = { $gte: minRating };
    }
    
    // Max price slider filter
    if (maxPrice && parseInt(maxPrice) < 5000) {
      filter.price = { $lte: parseInt(maxPrice) };
    }
    
    if (price) {
      if (price === "Under 2500") {
        filter.price = { $lte: 2500 };
      }
      if (price === "2500-5000") {
        filter.price = { $gte: 2500, $lte: 5000 };
      }
      if (price === "5000-10000") {
        filter.price = { $gte: 5000, $lte: 10000 };
      }
      if (price === "10000-15000") {
        filter.price = { $gte: 10000, $lte: 15000 };
      }
      if (price === "20000-30000") {
        filter.price = { $gte: 20000, $lte: 30000 };
      }
      if (price === "Above 10000") {
        filter.price = { $gte: 10000 };
      }
    }

    let sortOptions = {};

    if (sort === "created-desc") {
      sortOptions.createdAt = 1;
    }

    if (sort === "price-asc") {
      sortOptions.price = 1;
    }
    if (sort === "price-desc") {
      sortOptions.price = -1;
    }
    if (sort === "name-asc") {
      sortOptions.name = 1;
    }
    if (sort === "name-desc") {
      sortOptions.name = -1;
    }
    if (!sort) {
      sortOptions.createdAt = -1;
    }

    const skip = (page - 1) * limit;
    const products = await Product.find(
      {
        status: { $in: storefrontStatuses },
        isActive: { $ne: false },
        ...filter,
      },
      {
        name: 1,
        category: 1,
        attributes: 1,
        imageURL: 1,
        moreImageURL: 1,
        price: 1,
        currency: 1,
        status: 1,
        markup: 1,
        numberOfReviews: 1,
        rating: 1,
        offer: 1,
        description: 1, 
      }
    )
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit))
      .populate("category", { name: 1 });

    const totalAvailableProducts = await Product.countDocuments({
      status: { $in: storefrontStatuses },
      isActive: { $ne: false },
      ...filter,
    });

    res.status(200).json({ products, totalAvailableProducts });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const getProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw Error("Invalid ID!!!");
    }

    const product = await Product.findOne({ _id: id, status: { $in: storefrontStatuses }, isActive: { $ne: false } })
      .populate("category", { name: 1 })
      .lean();

    if (!product) return res.status(404).json({ error: "Product not found" });
    res.status(200).json({ product });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const getAvailableQuantity = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw Error("Invalid ID!!!");
    }

    const stockQuantity = await Product.findOne(
      { _id: id, status: { $in: storefrontStatuses }, isActive: { $ne: false } },
      { stockQuantity: 1 }
    );

    if (!stockQuantity) return res.status(404).json({ error: "Product not found" });
    res.status(200).json({ stockQuantity: stockQuantity.stockQuantity });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  getProducts,
  getProduct,
  getAvailableQuantity,
};
