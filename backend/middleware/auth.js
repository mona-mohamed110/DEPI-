
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { track } = require("../utils/pending");

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({
        code: "unauthorized",
        message: "لازم تسجل دخول",
      });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id);
    if (!user) {
      return res.status(401).json({
        code: "unauthorized",
        message: "المستخدم مش موجود",
      });
    }
if ((payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
  return res.status(401).json({
    code: "session_expired",
    message: "انتهت صلاحية الجلسة، سجّل الدخول مرة أخرى",
  });
}

    if (user.status === "disabled") {
      return res.status(403).json({
        code: "account_disabled",
        message: "الحساب متوقف",
      });
    }

    // طبيب/معمل ترخيصه مرفوض أو قيد المراجعة لا يستخدم أي مسار (حتى لو معه توكن قديم)
    if (["doctor", "lab"].includes(user.role) && (user.status === "pending" || user.licenseStatus === "no")) {
      return res.status(403).json({
        code: user.licenseStatus === "no" ? "license_rejected" : "pending_license",
        message: "الحساب غير مفعّل",
      });
    }

    // تحديث آخر نشاط مرة كل دقيقة لتجنب الكتابة المتكررة
    const now = Date.now();
    const lastActivity = user.lastActiveAt
      ? new Date(user.lastActiveAt).getTime()
      : 0;

    if (now - lastActivity >= 60 * 1000) {
      track(User.updateOne(
        { _id: user._id },
        { $set: { lastActiveAt: new Date(now) } }
      ).catch((error) => {
        console.error("Update last activity error:", error);
      }));
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      code: "unauthorized",
      message: "التوكن غلط أو منتهي",
    });
  }
}

function requireRole(...roles) {
  return function (req, res, next) {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        code: "forbidden",
        message: "مش مسموحلك",
      });
    }

    next();
  };
}

module.exports = { requireAuth, requireRole };
