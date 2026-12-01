const mongoose = require("mongoose");

// إشعارات المريض (قبول/رفض الحجز وقرارات التعديل والإلغاء)
const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: ["booking_accepted", "booking_rejected", "edit_approved", "edit_declined", "cancel_approved", "cancel_declined"],
      required: true,
    },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    data: {
      doctor: { type: String, default: "" },
      date: { type: String, default: "" },
      time: { type: String, default: "" },
      newDate: { type: String, default: "" },
      newTime: { type: String, default: "" },
      reason: { type: String, default: "" },
    },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 }, // تُحذف بعد ٩٠ يوماً
  },
  { versionKey: false }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
