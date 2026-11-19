const multer = require("multer");
const path = require("path");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname || "").toLowerCase();
    if (![".csv", ".xlsx"].includes(extension)) {
      return callback(new Error("Upload a CSV or Excel (.xlsx) product sheet"));
    }
    callback(null, true);
  },
});

module.exports = upload.single("file");
