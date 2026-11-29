const ReceptionLog = require("../models/ReceptionLog");
const User = require("../models/User");

// تسجيل إجراء لموظف الاستقبال (لا يوقف الطلب عند الفشل)
async function logReception(req, action, patientId, detail = "") {
  try {
    let patientName = "";
    if (patientId) {
      const p = await User.findById(patientId.id || patientId._id || patientId).select("name");
      patientName = (p && p.name) || "";
    }
    await ReceptionLog.create({
      doctorId: req.doctorId,
      actorId: req.user._id,
      actorName: req.user.name || "",
      action,
      patientName,
      detail: String(detail || "").slice(0, 200),
    });
  } catch (e) {
    console.error("Reception log error:", e.message || e);
  }
}

module.exports = { logReception };
