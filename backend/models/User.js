
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: undefined,
    },

    password: {
      type: String,
      default: "",
    },

    phone: { type: String, default: "" },

    role: {
      type: String,
      enum: ["patient", "doctor", "lab", "reception", "admin"],
      default: "patient",
    },

    status: {
      type: String,
      enum: ["active", "pending", "disabled"],
      default: "active",
    },

    lastActiveAt: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0 },

    // صورة البروفايل (JPEG مصغّرة كـ data URL) — لا تُحمّل مع الاستعلامات العادية
    avatar: { type: String, default: "", select: false },
    avatarAt: { type: Date, default: null },

    // مستخدمو لوحة التحكم الفرعيون (يضيفهم الأدمن الرئيسي)
    subAdmin: { type: Boolean, default: false },
    adminPerms: { type: [String], default: [] },
    createdByAdmin: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    extra: { type: String, default: "" },

    // بيانات الطبيب المهنية
    specialty: { type: String, default: "" },
    clinic: { type: String, default: "" },
    address: { type: String, default: "" },

    // بيانات الترخيص والشهادة
    license: { type: String, default: "" },
    certificate: { type: String, default: "" },

    licenseStatus: {
      type: String,
      enum: ["pend", "ok", "no"],
      default: "pend",
    },

    licenseReason: { type: String, default: "" },
    // ملاحظة يكتبها الطبيب/المعمل للأدمن عند إعادة إرسال البيانات بعد الرفض
    licenseNote: { type: String, default: "" },
    licenseBy: { type: String, default: "" },
    licenseSentAt: { type: Date },

    certificateName: { type: String, default: "" },
    certificateType: { type: String, default: "" },

    resetCode: { type: String, default: "" },
    resetToken: { type: String, default: "" },
    resetExpires: { type: Date },
    resetAttempts: { type: Number, default: 0 },

    profile: {
      birthDate: String,
      blood: String,
      height: Number,
      weight: Number,
      chronicIds: [String],
      chronicOther: [String],
    },

    // بطاقة الطوارئ للمريض (رابط/QR عام بما يختاره المريض فقط)
    emergency: {
      enabled: { type: Boolean, default: false },
      token: { type: String, default: "", index: true },
      show: { type: Object, default: undefined },
      allergies: { type: [String], default: [] },
      contactName: { type: String, default: "" },
      contactPhone: { type: String, default: "" },
      notes: { type: String, default: "" },
    },

    // موقع العيادة/المعمل على الخريطة
    location: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
    },

    // مواعيد عمل الطبيب (7 أيام، الأحد = 0)
    schedule: {
      type: [{ _id: false, on: Boolean, from: String, to: String }],
      default: undefined,
    },

    // أسعار الكشف عند الطبيب (اختيارية، للعلم فقط وليست للدفع)
    fees: {
      exam: { type: Number, min: 0, max: 1000000, default: undefined },
      urgent: { type: Number, min: 0, max: 1000000, default: undefined },
      followUp: { type: Number, min: 0, max: 1000000, default: undefined },
    },

    // بيانات المعمل
    labProfile: {
      phone: { type: String, default: "" },
      hours: {
        type: [{ _id: false, on: Boolean, from: String, to: String }],
        default: undefined,
      },
      tests: {
        type: [{ _id: false, name: String, on: Boolean, price: { type: Number, min: 0, max: 1000000, default: undefined } }],
        default: undefined,
      },
    },

    // التحقق بخطوتين (كود على الإيميل عند كل تسجيل دخول): غير مفعّل افتراضياً، والمستخدم يفعّله من إعداداته إن أراد
    twoFactor: { type: Boolean, default: false },
    loginCode: { type: String, default: "" },
    loginCodeExpires: { type: Date },
    loginAttempts: { type: Number, default: 0 },

    // عدد الأيام بعد آخر روشتة التي تُعتبر فيها الزيارة "إعادة كشف" (للطبيب)
    followUpDays: { type: Number, default: 14, min: 1, max: 365 },

    // النوع: male | female (فارغ للحسابات القديمة قبل إضافة الحقل)
    gender: { type: String, enum: ["male", "female", ""], default: "" },

    // بيانات موظف الاستقبال
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // مريض أضافه موظف الاستقبال (بدون حساب دخول) يتبع هذا الطبيب
    // الطبيب: يعرض فقط المريض اللي موظف الاستقبال أدخله الكشف (اختياري، الافتراضي مغلق)
    queueOnly: { type: Boolean, default: false },

    createdByDoctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    perms: {
      type: [Boolean],
      default: [true, true, true],
    },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ doctorId: 1 });
userSchema.index({ phone: 1 });

// الإيميل فريد للحسابات التي لديها إيميل فقط
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      email: { $type: "string" },
    },
  }
);

module.exports =
  mongoose.models.User || mongoose.model("User", userSchema);
