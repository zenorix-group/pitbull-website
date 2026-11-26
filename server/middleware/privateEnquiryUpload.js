const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

// Vercel functions can only write to the temp dir, and files there are not kept.
const privateDirectory = process.env.VERCEL
  ? path.join(require("os").tmpdir(), "enquiries")
  : path.resolve(__dirname, "../private/enquiries");
fs.mkdirSync(privateDirectory, { recursive: true });

const allowedTypes = new Map([
  ["application/pdf", ".pdf"],
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["text/csv", ".csv"],
  ["application/vnd.ms-excel", ".xls"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".xlsx"],
]);

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, privateDirectory),
  filename: (_req, file, callback) => {
    const extension = allowedTypes.get(file.mimetype);
    callback(null, `${crypto.randomUUID()}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) {
      return callback(new Error("Attachment must be a PDF, image, or spreadsheet file"));
    }
    return callback(null, true);
  },
});

module.exports = {
  receiveEnquiryAttachment: upload.single("attachment"),
  privateDirectory,
};
