const mongoose = require("mongoose");

// سجل نشاط المعمل: كل إجراء ينفذه في صفحاته
const labLogSchema = new mongoose.Schema(
  {
    labId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actorName: { type: String, default: "" },
    action: { type: String, required: true },
    patientName: { type: String, default: "" },
    test: { type: String, default: "" },
    detail: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("LabLog", labLogSchema);
