const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();
const { pendingMiddleware } = require("./utils/pending");
const labRoutes = require("./routes/lab");
const authRoutes = require("./routes/auth");
const meRoutes = require("./routes/me");
const supportRoutes = require("./routes/support");
const adminRoutes = require("./routes/admin");
const patientRoutes = require("./routes/patient");
const { trackApiRequests } = require("./middleware/apiStats");
const publicRoutes = require("./routes/public");
const doctorRoutes = require("./routes/doctor");
const drugsRoutes = require("./routes/drugs");
const receptionRoutes = require("./routes/reception");

// اتصال واحد مُعاد استخدامه (مهم على Vercel حيث يُستدعى الكود لكل طلب)
function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!global.__mongoConn) {
    global.__mongoConn = mongoose
      .connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 })
      .catch((e) => {
        global.__mongoConn = null;
        throw e;
      });
  }
  return global.__mongoConn;
}

const app = express();
// خلف Vercel: نثق ببروكسي المنصة لقراءة عنوان IP الحقيقي
app.set("trust proxy", true);

app.use(pendingMiddleware);
app.use(cors());
// فحص سريع للتشخيص: يعرض هل الخادم يعمل وهل قاعدة البيانات متصلة (بدون أي أسرار)
app.get("/api/health", async (req, res) => {
  const out = { server: "ok", hasMongoUri: !!process.env.MONGO_URI, hasJwtSecret: !!process.env.JWT_SECRET, db: "unknown" };
  try {
    await connectDB();
    out.db = "connected";
  } catch (e) {
    out.db = "failed";
    out.error = e.name;
  }
  res.status(out.db === "connected" ? 200 : 503).json(out);
});
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (e) {
    console.error("Mongo connect error:", e.message);
    res.status(503).json({ code: "server_error", message: "database_unavailable" });
  }
});
app.use("/api/public", publicRoutes);
app.use(express.json());

// تسجيل طلبات API قبل تشغيل الـ Routes
app.use("/api", trackApiRequests);
app.use("/api/auth", authRoutes);
app.use("/api", meRoutes);
app.use("/api/patient", patientRoutes);
app.use("/api/lab", labRoutes);
app.use("/api/reception", receptionRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/reviews", require("./routes/reviews"));
app.use("/api/doctor", doctorRoutes);
app.use("/api/drugs", drugsRoutes);
app.get(["/", "/api", "/api/"], function (req, res) {
  res.send("Shifa backend is working");
});

module.exports = app;
module.exports.connectDB = connectDB;
