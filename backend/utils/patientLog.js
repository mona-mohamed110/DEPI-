const PatientLog = require("../models/PatientLog");
const { beforeEnd } = require("./pending");

// الإجراء المسجَّل لكل مسار ("METHOD path" كما هو معرّف في patient.js)
const ACTIONS = {
  "POST /appointments": "book",
  "PATCH /appointments/:id": "edit_booking",
  "POST /appointments/:id/edit-request": "edit_request",
  "DELETE /appointments/:id/edit-request": "withdraw_edit",
  "DELETE /appointments/:id": "cancel_booking",
  "POST /history": "add_history",
  "PUT /history/:id": "edit_history",
  "POST /reports": "upload_report",
  "DELETE /reports/:id": "delete_report",
  "PATCH /prescriptions/:id": "rx_current",
  "DELETE /permissions/active/:id": "revoke_perm",
  "DELETE /permissions/active": "revoke_all",
  "POST /permissions/requests/:id/:decision": "perm_decision",
  "PUT /profile": "update_profile",
  "POST /triage": "triage",
  "PUT /emergency": "update_emergency",
  "POST /emergency/regenerate": "regen_emergency",
  "GET /results/:id/file": "open_result",
  "GET /reports/:id/file": "open_report",
  "POST /rejections/seen": null,
  "POST /notifications/read": null,
};

function detailFor(req, key) {
  const b = req.body || {};
  if (key === "POST /appointments" || key === "POST /appointments/:id/edit-request") return [b.date, b.time].filter(Boolean).join(" ");
  if (key === "POST /permissions/requests/:id/:decision") return String(req.params.decision || "");
  if (key === "PATCH /prescriptions/:id") return b.current ? "on" : "off";
  return "";
}

// يسجّل بعد نجاح الطلب فقط، ولا يوقف الطلب عند الفشل
function patientActivity(req, res, next) {
  beforeEnd(() => {
    try {
      if (res.statusCode >= 400 || !req.route || !req.user) return;
      const key = `${req.method} ${req.route.path}`;
      const action = ACTIONS[key];
      if (!action) return;
      return PatientLog.create({ patientId: req.user._id, action, detail: detailFor(req, key).slice(0, 120) })
        .catch((e) => console.error("Patient log error:", e.message || e));
    } catch (e) {
      console.error("Patient log error:", e.message || e);
    }
  });
  next();
}

module.exports = { patientActivity };
