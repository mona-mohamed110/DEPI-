const User = require("../models/User");
const Prescription = require("../models/Prescription");

// ===== نوع الزيارة (كشف جديد / إعادة / استشارة) =====
const DEFAULT_FOLLOWUP_DAYS = 14;

function cairoDay(d) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(d));
}

function dayDiff(from, to) {
  const a = from.split("-").map(Number);
  const b = to.split("-").map(Number);
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
}

async function followUpWindow(doctorId) {
  const doc = await User.findById(doctorId).select("followUpDays");
  return Number.isFinite(doc && doc.followUpDays) ? doc.followUpDays : DEFAULT_FOLLOWUP_DAYS;
}

// يحسب النوع من آخر روشتة كتبها هذا الطبيب لهذا المريض قبل يوم الموعد:
// لا توجد روشتة، أو فات الوقت المسموح  => كشف جديد. غير ذلك => إعادة كشف.
async function visitInfo(doctorId, patientId, date, defaultDays) {
  const fallback = defaultDays || (await followUpWindow(doctorId));
  const rxs = await Prescription.find({ patientId, doctorId })
    .sort({ date: -1 })
    .limit(30)
    .select("date followUpDays graceDays visit");

  // آخر روشتة قبل يوم الموعد
  // نعتمد آخر كشف جديد كمرجع، فروشتة الإعادة لا تمدّد فترة الإعادة
  const last = rxs.find((x) => cairoDay(x.date) < date && x.visit !== "followup") || null;

  if (!last) {
    return { type: "new", lastDate: null, daysSince: null, windowDays: fallback, graceDays: 0, inGrace: false };
  }

  // المدة وفترة السماح يحددهما الطبيب عند كتابة الروشتة
  const windowDays = last.followUpDays || fallback;
  const graceDays = last.graceDays || 0;
  const lastDate = cairoDay(last.date);
  const daysSince = dayDiff(lastDate, date);

  return {
    type: daysSince <= windowDays + graceDays ? "followup" : "new",
    lastDate,
    daysSince,
    windowDays,
    graceDays,
    inGrace: daysSince > windowDays && daysSince <= windowDays + graceDays,
  };
}


module.exports = { cairoDay, dayDiff, followUpWindow, visitInfo };
