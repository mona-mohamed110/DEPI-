const mongoose = require("mongoose");

// الملفات المرفوعة تُحفظ في MongoDB (Vercel لا يحفظ ملفات على القرص)
const storedFileSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, default: "" },
    mime: { type: String, default: "application/octet-stream" },
    size: { type: Number, default: 0 },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("StoredFile", storedFileSchema);
