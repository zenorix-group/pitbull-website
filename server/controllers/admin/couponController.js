const Coupon = require("../../model/couponModel");
const mongoose = require("mongoose");

function validatePublicCoupon(body) {
  if (Object.hasOwn(body, "rewardOwner") || (typeof body.code === "string" && /^PBR-/i.test(body.code.trim()))) {
    throw new Error("Rewards vouchers are issued by the rewards program.");
  }
}

const validateSchedule = (body) => {
  if (body.startDate === "") body.startDate = null;
  if (body.startDate) {
    const start = new Date(body.startDate);
    if (Number.isNaN(start.getTime())) throw new Error("Promotion start date is invalid");
    body.startDate = start;
    if (body.expirationDate) {
      const end = new Date(body.expirationDate);
      if (Number.isNaN(end.getTime()) || end <= start) throw new Error("Promotion expiry must be after its start date");
    }
  }
  if (body.maximumUses !== undefined && Number(body.maximumUses) < 0) throw new Error("Maximum uses cannot be negative");
  if (body.isFlashSale !== undefined) body.isFlashSale = body.isFlashSale === true || body.isFlashSale === "true";
};

// Getting all coupons
const getCoupons = async (req, res) => {
  try {
    const {
      status,
      search,
      page = 1,
      limit = 10,
      startingDate,
      endingDate,
    } = req.query;

    const filter = { rewardOwner: null };
    // Date
    if (startingDate) {
      const date = new Date(startingDate);
      filter.createdAt = { $gte: date };
    }
    if (endingDate) {
      const date = new Date(endingDate);
      filter.createdAt = { ...filter.createdAt, $lte: date };
    }

    if (status) {
      if (status === "active") {
        filter.isActive = true;
      } else {
        filter.isActive = false;
      }
    }

    if (search) {
      filter.code = { $regex: new RegExp(search, "i") };
    }

    const skip = (page - 1) * limit;

    const coupons = await Coupon.find(filter, {
      description: 0,
      minimumPurchaseAmount: 0,
      maximumUses: 0,
    })
      .skip(skip)
      .limit(limit);

    const totalAvailableCoupons = await Coupon.countDocuments(filter);

    return res.status(200).json({ coupons, totalAvailableCoupons });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Getting one coupon with URL params
const getCoupon = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw Error("Invalid ID!!!");
    }

    const coupon = await Coupon.findOne({ _id: id, rewardOwner: null });

    return res.status(200).json({ coupon });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Creating new coupon
const addCoupon = async (req, res) => {
  try {
    const body = req.body;
    validatePublicCoupon(body);
    validateSchedule(body);
    if (body.isFirstOrder && !body.expirationDate) {
      body.expirationDate = new Date("2099-12-31");
    }

    const coupon = await Coupon.create(body);

    return res.status(200).json({ coupon });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Editing existing coupons
const editCoupon = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw Error("Invalid ID!!!");
    }

    let formData = req.body;
    validatePublicCoupon(formData);
    validateSchedule(formData);
    if (formData.isFirstOrder && !formData.expirationDate) {
      formData.expirationDate = new Date("2099-12-31");
    }

    const coupon = await Coupon.findOneAndUpdate(
      { _id: id, rewardOwner: null },
      { $set: { ...formData } },
      { new: true }
    );

    if (!coupon) {
      throw Error("No such Coupon");
    }

    res.status(200).json({ coupon });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Deleting a coupon testing only
const deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw Error("Invalid ID!!!");
    }

    const coupon = await Coupon.findOneAndDelete({ _id: id, rewardOwner: null });

    if (!coupon) {
      throw Error("No such Coupon");
    }

    res.status(200).json({ coupon });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  getCoupons,
  getCoupon,
  addCoupon,
  editCoupon,
  deleteCoupon,
};
