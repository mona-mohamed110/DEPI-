const mongoose = require("mongoose");

// سجل نشاط الطبيب: كل ما يفعله في صفحاته
const doctorLogSchema = new mongoose.Schema(
  {
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    action: { type: String, required: true },
    patientName: { type: String, default: "" },
    detail: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DoctorLog", doctorLogSchema);
