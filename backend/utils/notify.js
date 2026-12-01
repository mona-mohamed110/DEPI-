const Notification = require("../models/Notification");

// ينشئ إشعاراً للمريض. لا يوقف العملية الأصلية عند الفشل.
async function notifyPatient(userId, type, bookingId, data = {}) {
  try {
    const d = {};
    for (const k of ["doctor", "date", "time", "newDate", "newTime", "reason"]) {
      if (data[k]) d[k] = String(data[k]).slice(0, 200);
    }
    await Notification.create({ userId, type, bookingId, data: d });
  } catch (e) {
    console.error("Notify error:", e.message || e);
  }
}

module.exports = { notifyPatient };
