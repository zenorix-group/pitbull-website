const User = require("../../model/userModel");
const mongoose = require("mongoose");
const { escapeRegex } = require("../../util/escapeRegex");

const VALID_ADMIN_PERMISSIONS = new Set([
  "dashboard:view",
  "reports:view",
  ...["products", "categories", "orders", "enquiries", "payments", "coupons", "users", "banners", "announcements", "faqs"]
    .flatMap((section) => {
      const actions = {
        products: ["view", "add", "edit", "delete"],
        categories: ["view", "add", "edit", "delete"],
        orders: ["view", "edit"],
        enquiries: ["view", "edit"],
        payments: ["view"],
        coupons: ["view", "add", "edit", "delete"],
        users: ["view", "add", "edit", "delete"],
        banners: ["view", "add", "edit", "delete"],
        announcements: ["view", "add", "edit", "delete"],
        faqs: ["view", "add", "edit", "delete"],
      };
      return actions[section].map((action) => `${section}:${action}`);
    }),
]);

// Getting all Customer to list on admin dashboard
const getCustomers = async (req, res) => {
  try {
    const {
      status,
      search,
      startingDate,
      endingDate,
    } = req.query;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));

  let filter = {};
  // allow client to request specific roles or all roles via ?role=<role>|all
  const { role } = req.query;

    if (status) {
      if (status === "active") {
        filter.isActive = true;
      } else {
        filter.isActive = false;
      }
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
    // Date
    if (startingDate) {
      const date = new Date(startingDate);
      filter.createdAt = { $gte: date };
    }
    if (endingDate) {
      const date = new Date(endingDate);
      filter.createdAt = { ...filter.createdAt, $lte: date };
    }

    const skip = (page - 1) * limit;

    // Staff with customer permissions may only inspect customer accounts.
    // Super administrators can explicitly filter staff accounts as well.
    if (req.user.role !== "superAdmin" && role && role !== "all" && role !== "user") {
      return res.status(403).json({ error: "Only a super administrator can view staff accounts" });
    }
    const roleFilter = req.user.role === "superAdmin"
      ? (role && role !== "all" ? { role } : {})
      : { role: "user" };

    // Getting all users (include role in response so UI can display it)
    const customers = await User.find(
      { ...roleFilter, ...filter },
      {
        password: 0,
        dateOfBirth: 0,
        // include role intentionally
        walletBalance: 0,
        isEmailVerified: 0,
      }
    )
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const totalAvailableUsers = await User.countDocuments({
      ...roleFilter,
      ...filter,
    });

    res.status(200).json({ customers, totalAvailableUsers });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Getting all Customer to list on admin dashboard
const getManagers = async (req, res) => {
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

    if (status) {
      if (status === "active") {
        filter.isActive = true;
      } else {
        filter.isActive = false;
      }
    }

    if (search) {
      const safeSearch = escapeRegex(search);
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
    // Date
    if (startingDate) {
      const date = new Date(startingDate);
      filter.createdAt = { $gte: date };
    }
    if (endingDate) {
      const date = new Date(endingDate);
      filter.createdAt = { ...filter.createdAt, $lte: date };
    }

    const skip = (page - 1) * limit;

    // Getting all managers (now mapped to superAdmin role so UI can display it if needed)
    const customers = await User.find(
      { role: "superAdmin", ...filter },
      {
        password: 0,
        dateOfBirth: 0,
        // include role intentionally
        walletBalance: 0,
        isEmailVerified: 0,
      }
    )
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const totalAvailableUsers = await User.countDocuments({
      role: "superAdmin",
      ...filter,
    });

    res.status(200).json({ customers, totalAvailableUsers });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Not completed
const getCustomer = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid customer ID" });
    }
    const customer = await User.findById(req.params.id).select("-password");
    if (!customer || customer.role === "superAdmin") return res.status(404).json({ error: "Customer not found" });
    if (req.user.role !== "superAdmin" && customer.role !== "user") {
      return res.status(403).json({ error: "Only a super administrator can view staff accounts" });
    }
    return res.status(200).json({ customer });
  } catch (error) {
    return res.status(500).json({ error: "Could not load customer" });
  }
};

// Creating new Customer if needed for admin
const addCustomer = async (req, res) => {
  try {
    // Will be update later
    let formData = { ...req.body, isActive: true };
    const files = req?.files;

    if (files && files.length > 0) {
      formData.moreImageURL = [];
      formData.imageURL = "";
      files.map((file) => {
        if (file.fieldname === "imageURL") {
          formData.imageURL = file.path || file.filename;
        } else {
          formData.moreImageURL.push(file.path || file.filename);
        }
      });
    }

  const roleToUse = formData.role || "user";
  if (!["user", "admin"].includes(roleToUse)) {
    return res.status(400).json({ error: "Choose a customer or staff administrator role" });
  }
  if (roleToUse === "admin" && req.user.role !== "superAdmin") {
    return res.status(403).json({ error: "Only a super administrator can create staff accounts" });
  }
  if (roleToUse === "admin") {
    const permissions = Array.isArray(formData.permissions)
      ? formData.permissions
      : formData.permissions ? [formData.permissions] : [];
    formData.permissions = [...new Set(permissions.map((value) => String(value).trim()).filter(Boolean))];
    if (!formData.permissions.length || formData.permissions.some((permission) => !VALID_ADMIN_PERMISSIONS.has(permission))) {
      return res.status(400).json({ error: "Select valid permissions for this staff account" });
    }
  }
  const customer = await User.signup(formData, roleToUse, true);

  res.status(200).json({ customer });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Update customer fields such as role or isActive
const updateCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, isActive } = req.body;

    if (String(id) === String(req.user._id) && typeof isActive !== "undefined" && !isActive) {
      return res.status(400).json({ error: "You cannot disable your own account" });
    }

    const target = await User.findById(id).select("role");
    if (!target) return res.status(404).json({ error: "No such customer" });
    if (target.role === "superAdmin") return res.status(403).json({ error: "Super administrator accounts cannot be edited here" });
    if (req.user.role !== "superAdmin" && target.role !== "user") {
      return res.status(403).json({ error: "Only a super administrator can manage staff accounts" });
    }

    const update = {};
    if (typeof isActive !== "undefined") update.isActive = !!isActive;
    if (role !== undefined) {
      if (req.user.role !== "superAdmin") {
        return res.status(403).json({ error: "Only a super administrator can change roles" });
      }
      if (!["user", "admin"].includes(role)) {
        return res.status(400).json({ error: "Choose a customer or staff administrator role" });
      }
      update.role = role;
      if (role === "user") update.permissions = [];
      else if (Array.isArray(req.body.permissions)) update.permissions = req.body.permissions;
      else if (typeof req.body.permissions === "string") update.permissions = [req.body.permissions];
    }

    if (update.permissions) {
      update.permissions = [...new Set(update.permissions.map((value) => String(value).trim()).filter(Boolean))];
      if (update.permissions.some((permission) => !VALID_ADMIN_PERMISSIONS.has(permission))) {
        return res.status(400).json({ error: "One or more selected permissions are invalid" });
      }
      if (update.role === "admin" && !update.permissions.length) {
        return res.status(400).json({ error: "Select at least one permission for this staff account" });
      }
    }

    if (Object.keys(update).length === 0) {
      return res.status(400).json({ error: "No updatable fields provided" });
    }

    const customer = await User.findByIdAndUpdate(id, { $set: update }, { new: true });

    if (!customer) {
      throw Error("No Such Customer");
    }

    res.status(200).json({ customer });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Delete a user
const deleteCustomer = async (req, res) => {
  try {
    const { id } = req.params;

    if (String(id) === String(req.user._id)) {
      return res.status(400).json({ error: "You cannot delete your own account" });
    }
    const target = await User.findById(id).select("role");
    if (!target) return res.status(404).json({ error: "No such customer" });
    if (target.role === "superAdmin") return res.status(403).json({ error: "Super administrator accounts cannot be deleted here" });
    if (req.user.role !== "superAdmin" && target.role !== "user") {
      return res.status(403).json({ error: "Only a super administrator can delete staff accounts" });
    }
    const customer = await User.findOneAndDelete({ _id: id });

    if (!customer) {
      throw Error("No Such Customer");
    }

    res.status(200).json({ customer });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Block or unblock user
const blockOrUnBlockCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") return res.status(400).json({ error: "isActive must be a boolean" });

    if (String(id) === String(req.user._id) && !isActive) {
      return res.status(400).json({ error: "You cannot disable your own account" });
    }
    const target = await User.findById(id).select("role");
    if (!target) return res.status(404).json({ error: "No such customer" });
    if (target.role === "superAdmin") return res.status(403).json({ error: "Super administrator accounts cannot be changed here" });
    if (req.user.role !== "superAdmin" && target.role !== "user") {
      return res.status(403).json({ error: "Only a super administrator can manage staff accounts" });
    }
    const customer = await User.findByIdAndUpdate(
      id,
      { $set: { isActive } },
      { new: true }
    );
    res.status(200).json({ customer });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  getCustomers,
  getCustomer,
  addCustomer,
  deleteCustomer,
  updateCustomer,
  blockOrUnBlockCustomer,
  getManagers,
};
