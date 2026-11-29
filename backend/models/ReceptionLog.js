const mongoose = require("mongoose");

// سجل نشاط موظف الاستقبال: كل إجراء ينفذه في صفحاته
const receptionLogSchema = new mongoose.Schema(
  {
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    actorName: { type: String, default: "" },
    action: { type: String, required: true },
    patientName: { type: String, default: "" },
    detail: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ReceptionLog", receptionLogSchema);
