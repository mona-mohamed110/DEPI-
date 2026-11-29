const LabLog = require("../models/LabLog");

// تسجيل إجراء للمعمل (لا يوقف الطلب عند الفشل)
async function logLab(req, action, info = {}) {
  try {
    await LabLog.create({
      labId: req.user._id,
      actorName: req.user.name || "",
      action,
      patientName: String(info.patientName || "").slice(0, 120),
      test: String(info.test || "").slice(0, 120),
      detail: String(info.detail || "").slice(0, 200),
    });
  } catch (e) {
    console.error("Lab log error:", e.message || e);
  }
}

module.exports = { logLab };
