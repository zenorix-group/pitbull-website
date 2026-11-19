const User = require("../../model/userModel");
const validator = require("validator");

const DEFAULT_ADMIN_PERMISSIONS = [
  "dashboard:view",
  "reports:view",
  "products:view", "products:add", "products:edit", "products:delete",
  "categories:view", "categories:add", "categories:edit", "categories:delete",
  "orders:view", "orders:edit",
  "enquiries:view", "enquiries:edit",
  "payments:view",
  "coupons:view", "coupons:add", "coupons:edit", "coupons:delete",
  "users:view", "users:add", "users:edit", "users:delete",
  "banners:view", "banners:add", "banners:edit", "banners:delete",
  "announcements:view", "announcements:add", "announcements:edit", "announcements:delete",
  "faqs:view", "faqs:add", "faqs:edit", "faqs:delete",
];

const VALID_ADMIN_PERMISSIONS = new Set(DEFAULT_ADMIN_PERMISSIONS);
const normalizePermissions = (permissions) => {
  const values = Array.isArray(permissions) ? permissions : permissions ? [permissions] : [];
  const normalized = [...new Set(values.map((value) => String(value).trim()).filter(Boolean))];
  if (normalized.some((permission) => !VALID_ADMIN_PERMISSIONS.has(permission))) {
    throw new Error("One or more selected permissions are invalid");
  }
  if (!normalized.length) throw new Error("Select at least one permission for this staff account");
  return normalized;
};

// Getting all Admins to list on super admin dashboard
const getAdmins = async (req, res) => {
  try {
    const {
      status,
      search,
      page = 1,
      limit = 10,
      startingDate,
      endingDate,
    } = req.query;

    let filter = {};

    if (status && status !== "all") {
      if (status === "active") {
        filter.isActive = true;
      } else {
        filter.isActive = false;
      }
    }

    // Date
    if (startingDate) {
      const date = new Date(startingDate);
      filter.createdAt = { $gte: date };
    }
    if (endingDate) {
      const date = new Date(endingDate);
      filter.createdAt = { ...filter.createdAt, $lte: date };
    }

    if (search) {
      const safeSearch = String(search).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (safeSearch.includes(" ")) {
        const [firstName, lastName] = safeSearch.split(" ");
        filter.firstName = { $regex: new RegExp(firstName, "i") };
        filter.lastName = { $regex: new RegExp(lastName, "i") };
      } else {
        filter.$or = [
          { firstName: { $regex: new RegExp(safeSearch, "i") } },
          { lastName: { $regex: new RegExp(safeSearch, "i") } },
        ];
      }
    }
    const skip = (page - 1) * limit;

    const admins = await User.find(
      { role: "admin", ...filter },
      {
        password: 0,
        dateOfBirth: 0,
        role: 0,
        walletBalance: 0,
        isEmailVerified: 0,
      }
    )
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });
  const totalAvailableAdmins = await User.countDocuments({ role: "admin", ...filter });

    res.status(200).json({ admins, totalAvailableAdmins });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const getAdmin = async (req, res) => {
  try {
    const admin = await User.findOne({ _id: req.params.id, role: "admin" }).select("-password");
    if (!admin) return res.status(404).json({ error: "Admin not found" });
    return res.status(200).json({ admin });
  } catch (error) {
    return res.status(400).json({ error: "Invalid admin ID" });
  }
};

// Creating new Admin if needed for Super Admin
  const addAdmin = async (req, res) => {
  try {
    const permissions = normalizePermissions(req.body.permissions);
    const userCredentials = { ...req.body, permissions };

    // create a user with 'admin' role (super-admin endpoint)
    const user = await User.signup(userCredentials, "admin", true);

    return res.status(201).json(user);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const updateAdmin = async (req, res) => {
  try {
    const update = {};
    for (const field of ["firstName", "lastName"]) {
      if (req.body[field] !== undefined) update[field] = String(req.body[field]).trim().slice(0, 120);
    }
    if (req.body.email !== undefined) {
      const email = String(req.body.email).trim().toLowerCase();
      if (!validator.isEmail(email)) return res.status(400).json({ error: "Enter a valid email address" });
      update.email = email;
    }
    if (req.body.phoneNumber !== undefined) update.phoneNumber = req.body.phoneNumber;
    if (req.body.permissions !== undefined) update.permissions = normalizePermissions(req.body.permissions);
    if (!Object.keys(update).length) return res.status(400).json({ error: "No updatable fields provided" });

    const admin = await User.findOneAndUpdate(
      { _id: req.params.id, role: "admin" },
      { $set: update },
      { new: true, runValidators: true }
    ).select("-password");
    if (!admin) return res.status(404).json({ error: "Admin not found" });
    return res.status(200).json({ admin });
  } catch (error) {
    return res.status(400).json({ error: error.message || "Could not update admin" });
  }
};

const deleteAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    if (String(id) === String(req.user._id)) return res.status(400).json({ error: "You cannot delete your own account" });
    const admin = await User.findOneAndDelete({ _id: id, role: "admin" }).select("-password");

    if (!admin) return res.status(404).json({ error: "Admin not found" });

    return res.status(200).json({ admin });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

const blockOrUnBlock = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    if (typeof isActive !== "boolean") return res.status(400).json({ error: "isActive must be a boolean" });
    if (String(id) === String(req.user._id)) return res.status(400).json({ error: "You cannot disable your own account" });

    const admin = await User.findOneAndUpdate(
      { _id: id, role: "admin" },
      { $set: { isActive } },
      { new: true }
    ).select("-password");
    if (!admin) return res.status(404).json({ error: "Admin not found" });
    return res.status(200).json({ admin });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

module.exports = {
  getAdmins,
  getAdmin,
  addAdmin,
  deleteAdmin,
  updateAdmin,
  blockOrUnBlock,
};
