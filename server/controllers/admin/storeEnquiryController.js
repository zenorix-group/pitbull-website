const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const StoreEnquiry = require("../../model/storeEnquiryModel");
const User = require("../../model/userModel");
const { privateDirectory } = require("../../middleware/privateEnquiryUpload");

const allowedStatuses = new Set(["new", "in_progress", "quoted", "converted", "closed"]);

const getAssignableStaff = async (_req, res) => {
  try {
    const staff = await User.find({ role: { $in: ["admin", "manager"] }, isActive: true })
      .select("firstName lastName email role")
      .sort({ firstName: 1 })
      .lean();
    return res.json({ staff });
  } catch (error) {
    return res.status(500).json({ error: "Could not load staff accounts" });
  }
};

const getStoreEnquiries = async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = {};
    if (req.query.status && allowedStatuses.has(req.query.status)) filter.status = req.query.status;
    if (req.query.search) {
      const search = String(req.query.search).trim().slice(0, 100);
      filter.$or = ["name", "company", "email", "phone", "sku"].map((field) => ({
        [field]: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
      }));
    }

    const [enquiries, total, statusCounts] = await Promise.all([
      StoreEnquiry.find(filter)
        .populate("assignedTo", "firstName lastName email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      StoreEnquiry.countDocuments(filter),
      StoreEnquiry.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);
    return res.json({
      enquiries,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      statusCounts: statusCounts.reduce((counts, row) => ({ ...counts, [row._id]: row.count }), {}),
    });
  } catch (error) {
    return res.status(500).json({ error: "Could not load enquiries" });
  }
};

const updateStoreEnquiry = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid enquiry ID" });
    }
    const update = {};
    if (req.body.status !== undefined) {
      if (!allowedStatuses.has(req.body.status)) return res.status(400).json({ error: "Invalid enquiry status" });
      update.status = req.body.status;
    }
    if (req.body.staffNotes !== undefined) update.staffNotes = String(req.body.staffNotes).trim().slice(0, 5000);
    if (req.body.assignedTo !== undefined) {
      if (req.body.assignedTo && !mongoose.Types.ObjectId.isValid(req.body.assignedTo)) {
        return res.status(400).json({ error: "Invalid staff account" });
      }
      update.assignedTo = req.body.assignedTo || null;
    }

    const enquiry = await StoreEnquiry.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true })
      .populate("assignedTo", "firstName lastName email");
    if (!enquiry) return res.status(404).json({ error: "Enquiry not found" });
    return res.json({ enquiry });
  } catch (error) {
    return res.status(500).json({ error: "Could not update enquiry" });
  }
};

const downloadStoreEnquiryAttachment = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ error: "Invalid enquiry ID" });
    const enquiry = await StoreEnquiry.findById(req.params.id).select("attachment").lean();
    if (!enquiry?.attachment?.filename) return res.status(404).json({ error: "No attachment found" });
    const filePath = path.resolve(privateDirectory, path.basename(enquiry.attachment.filename));
    if (!filePath.startsWith(`${privateDirectory}${path.sep}`) || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: "Attachment not found" });
    }
    return res.download(filePath, path.basename(enquiry.attachment.originalName || "enquiry-attachment"));
  } catch (error) {
    return res.status(500).json({ error: "Could not retrieve attachment" });
  }
};

module.exports = { getStoreEnquiries, getAssignableStaff, updateStoreEnquiry, downloadStoreEnquiryAttachment };
