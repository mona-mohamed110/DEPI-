const AccessLog = require("../models/AccessLog");
const { track } = require("./pending");

const ACTION_LABELS = {
  viewed_file: { ar: "اطلع على الملف الطبي", en: "Viewed the medical file" },
  updated_prescription: { ar: "عدّل آخر روشتة", en: "Edited the latest prescription" },
  added_prescription: { ar: "أضاف روشتة جديدة", en: "Added a new prescription" },
  uploaded_result: { ar: "رفع نتيجة تحليل", en: "Uploaded a lab result" },
  granted_access: { ar: "مُنح إذن الاطلاع", en: "Was granted access" },
  updated_profile: { ar: "عدّل البيانات الصحية", en: "Updated health data" },
  revoked_access: { ar: "أُلغي إذن الاطلاع", en: "Access was revoked" },
};

// التسجيل لا يجب أن يكسر الطلب الأساسي أبداً
function logAccess(patientId, actor, action, refId) {
  return track(logAccessNow(patientId, actor, action, refId));
}

async function logAccessNow(patientId, actor, action, refId) {
  try {
    if (!patientId || !ACTION_LABELS[action]) return;
    await AccessLog.create({
      patientId,
      actorId: actor && actor._id ? actor._id : null,
      actorName: (actor && actor.name) || "",
      action,
      refId: refId || null,
    });
  } catch (error) {
    console.error("Access log error:", error.message);
  }
}

module.exports = { logAccess, ACTION_LABELS };
