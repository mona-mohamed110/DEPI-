const mongoose = require("mongoose");
const DoctorLog = require("../models/DoctorLog");
const User = require("../models/User");
const { beforeEnd } = require("./pending");

// الإجراء المسجَّل لكل مسار ("METHOD path" كما هو معرّف في doctor.js)
const ACTIONS = {
  "POST /tests": "add_test",
  "DELETE /tests/:name": "delete_test",
  "PUT /patients/:id/profile": "edit_profile",
  "POST /patients/:id/history": "add_history",
  "PUT /patients/:id/history/:hid": "edit_history",
  "DELETE /patients/:id/history/:hid": "delete_history",
  "POST /patients/:id/reports": "add_report",
  "DELETE /patients/:id/reports/:rid": "delete_report",
  "POST /patients/:id/results": "add_result",
  "PUT /patients/:id/results/:rid": "edit_result",
  "DELETE /patients/:id/results/:rid": "delete_result",
  "PUT /patients/:id/prescriptions/:rid": "edit_rx",
  "GET /patients/:id/file": "open_file",
  "POST /exams": "save_exam",
  "PUT /professional": "update_professional",
  "POST /license-file": "upload_license",
  "DELETE /license-file": "delete_license",
  "POST /team": "add_staff",
  "PATCH /team/:id": "edit_staff",
  "DELETE /team/:id": "remove_staff",
  "PUT /schedule": "update_schedule",
};

// يسجّل بعد نجاح الطلب فقط، ولا يوقف الطلب عند الفشل
function doctorActivity(req, res, next) {
  beforeEnd(async () => {
    try {
      if (res.statusCode >= 400 || !req.route || !req.user) return;
      const key = `${req.method} ${req.route.path}`;
      const action = ACTIONS[key];
      if (!action) return;
      const pid = (req.params && (req.params.id)) || (req.body && req.body.patientId);
      let patientName = "";
      if (key.includes("/patients/") || key === "POST /exams") {
        if (pid && mongoose.Types.ObjectId.isValid(pid)) {
          const p = await User.findById(pid).select("name");
          patientName = (p && p.name) || "";
        }
      }
      let detail = "";
      if (key === "POST /tests" || key === "DELETE /tests/:name") detail = String((req.body && req.body.name) || (req.params && req.params.name) || "");
      await DoctorLog.create({
        doctorId: req.user._id,
        action,
        patientName: patientName.slice(0, 120),
        detail: detail.slice(0, 120),
      });
    } catch (e) {
      console.error("Doctor log error:", e.message || e);
    }
  });
  next();
}

module.exports = { doctorActivity };
