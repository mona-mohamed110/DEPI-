const mongoose = require("mongoose");

// سجل نشاط المريض: كل ما يفعله في صفحاته
const patientLogSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    action: { type: String, required: true },
    detail: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PatientLog", patientLogSchema);
