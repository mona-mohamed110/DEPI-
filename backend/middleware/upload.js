const multer = require("multer");
const path = require("path");
const crypto = require("crypto");

const { saveFiles } = require("../utils/files");

const allowedExts = [".pdf", ".png", ".jpg", ".jpeg", ".webp", ".dcm"];
// Vercel يرفض الطلبات الأكبر من 4.5MB، لذلك الحد 4MB لكل ملف
const storage = multer.memoryStorage();

const upload = multer({
  storage: storage,
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExts.includes(ext)) {
      const err = new Error("file_type");
      err.code = "file_type";
      return cb(err);
    }
    cb(null, true);
  },
});

const single = upload.single("files");

// نعطي كل ملف اسماً عشوائياً ونحفظه في قاعدة البيانات
async function storeUploaded(req, res, next) {
  try {
    const list = req.file ? [req.file] : req.files || [];
    list.forEach((f) => {
      f.filename = crypto.randomBytes(16).toString("hex") + path.extname(f.originalname).toLowerCase();
    });
    await saveFiles(list);
    return next();
  } catch (e) {
    console.error("Store upload error:", e);
    return sendErr(res, "invalid_data");
  }
}

function sendErr(res, code) {
  return res.status(400).json({ code: code, message: code });
}

// لو الطلب فيه ملف (multipart) بيحفظه، ولو JSON عادي (المريض) بيعدّي زي ما هو
function uploadCertificate(req, res, next) {
  if (!req.is("multipart/form-data")) {
    return next();
  }
  single(req, res, function (err) {
    if (!err) {
      return storeUploaded(req, res, next);
    }
    if (err.code === "LIMIT_FILE_SIZE") {
      return sendErr(res, "file_too_big");
    }
    if (err.code === "file_type") {
      return sendErr(res, "file_type");
    }
    return sendErr(res, "invalid_data");
  });
}
function uploadMultiple(req, res, next) {
  if (!req.is("multipart/form-data")) {
    return sendErr(res, "invalid_data");
  }

  upload.array("files", 10)(req, res, function (err) {
    if (!err) {
      return storeUploaded(req, res, next);
    }

    if (err.code === "LIMIT_FILE_SIZE") {
      return sendErr(res, "file_too_big");
    }

    if (err.code === "file_type") {
      return sendErr(res, "file_type");
    }

    return sendErr(res, "invalid_data");
  });
}

module.exports = { uploadCertificate, uploadMultiple };