const express = require("express");
const User = require("../models/User");
const ContactMessage = require("../models/ContactMessage");
const { placeView } = require("../utils/placeView");
const { getSchedule } = require("../utils/schedule");
const { ratingsFor } = require("../utils/ratings");
const Review = require("../models/Review");
const { specialtyView, TEST_INFO, labOfferedTests, CHRONIC } = require("../data/catalog");
const Prescription = require("../models/Prescription");
const PatientLog = require("../models/PatientLog");

// اسم الفحص بالعربية والإنجليزية (للبحث عن معمل بالتحليل المتاح فيه)
function testSearchText(user) {
  return labOfferedTests(user)
    .map((n) => {
      const i = TEST_INFO.find((t) => t.ar === n);
      return i ? `${i.ar} ${i.en}` : n;
    })
    .join(" ");
}

const router = express.Router();

// البحث عن الأطباء والمعامل
router.get("/places", async (req, res) => {
  try {
    const { type, q } = req.query;

    const filter = {
      status: "active",
      role: ["doctor", "lab"],
    };

    if (type === "doctor" || type === "lab") {
      filter.role = type;
    }

    let providers = await User.find(filter)
      .select("name role extra specialty address location labProfile fees schedule avatarAt")
      .sort({ name: 1 });

    if (q) {
      const search = String(q).trim().toLowerCase();

      providers = providers.filter((user) => {
        // البحث بالاسم وباسم التخصص بالعربية والإنجليزية (التخصص يُحفظ كمعرّف مثل sp_cardio)
        const sp = user.role === "doctor" ? specialtyView(user.specialty || user.extra) : null;
        const spText = sp && typeof sp === "object" ? `${sp.ar} ${sp.en}` : sp || "";
        const testsText = user.role === "lab" ? testSearchText(user) : "";
        return `${user.name} ${user.extra || ""} ${spText} ${testsText}`
          .toLowerCase()
          .includes(search);
      });
    }

    const rated = await ratingsFor(providers.map((u) => u._id));
    const places = providers.map((user, index) => ({
      ...placeView(user, rated),
      x: 15 + ((index * 23) % 75),
      y: 20 + ((index * 17) % 65),
    }));

    return res.json(places);
  } catch (error) {
    console.error("Search places error:", error);
    return res.status(500).json({ code: "server_error" });
  }
});


// رسالة تواصل من الصفحة الرئيسية
const contactHits = new Map();
router.post("/contact", express.json({ limit: "20kb" }), async (req, res) => {
  try {
    // حد بسيط: 5 رسائل كل ساعة لكل IP
    const ip = req.ip, now = Date.now();
    const hits = (contactHits.get(ip) || []).filter((t) => now - t < 3600000);
    if (hits.length >= 5) return res.status(429).json({ code: "too_many_requests" });

    const b = req.body || {};
    const email = String(b.email || "").trim().toLowerCase();
    const message = String(b.message || "").trim();
    const phone = String(b.phone || "").replace(/[\s-]/g, "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 5 || !/^\d{11}$/.test(phone)) {
      return res.status(400).json({ code: "invalid_data" });
    }

    hits.push(now);
    contactHits.set(ip, hits);
    await ContactMessage.create({
      kind: ["message", "complaint", "suggestion"].includes(b.kind) ? b.kind : "message",
      subject: String(b.subject || "").trim().slice(0, 120),
      name: String(b.name || "").trim().slice(0, 80),
      email,
      phone,
      message: message.slice(0, 2000),
      role: "visitor",
    });
    res.json({ ok: true });
  } catch (error) {
    console.error("Contact error:", error);
    res.status(500).json({ code: "server_error" });
  }
});

// صورة طبيب/معمل للعامة (المرضى لا تُعرض صورهم)
router.get("/avatar/:id", async (req, res) => {
  try {
    if (!require("mongoose").isValidObjectId(req.params.id)) return res.status(404).end();
    const u = await User.findOne({ _id: req.params.id, role: { $in: ["doctor", "lab"] }, status: "active" }).select("+avatar");
    if (!u || !u.avatar) return res.status(404).end();
    const buf = Buffer.from(u.avatar.replace(/^data:image\/jpeg;base64,/, ""), "base64");
    res.set({ "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600", "Cross-Origin-Resource-Policy": "cross-origin" });
    res.send(buf);
  } catch (e) {
    res.status(500).end();
  }
});

// آراء المستخدمين المختارة من الإدارة للصفحة الرئيسية (حد أقصى ٤)
router.get("/testimonials", async (req, res) => {
  try {
    const User = require("../models/User");
    const site = await require("../models/SiteSettings").findOne({ key: "site" }).lean();
    if (site && site.showTestimonials === false) return res.json({ visible: false, items: [], stats: {} });
    const [list, patients, doctors, labs, avg] = await Promise.all([
      Review.find({ type: "platform", status: "approved", featured: true }).sort({ updatedAt: -1 }).limit(4),
      User.countDocuments({ role: "patient", status: "active" }),
      User.countDocuments({ role: "doctor", status: "active" }),
      User.countDocuments({ role: "lab", status: "active" }),
      Review.aggregate([{ $match: { type: "platform", status: "approved" } }, { $group: { _id: null, avg: { $avg: "$rating" } } }]),
    ]);
    // صور أصحاب الآراء المختارة فقط (تظهر علناً لأن الأدمن اختار نشر رأيهم)
    const users = await User.find({ _id: { $in: list.map((r) => r.authorId) } }).select("+avatar");
    const photo = new Map(users.map((u) => [String(u._id), u.avatar || ""]));
    res.json({
      visible: true,
      items: list.map((r) => ({
        avatar: photo.get(String(r.authorId)) || "",
        id: String(r._id),
        name: String(r.authorName || "").split(/\s+/).slice(0, 2).join(" "),
        role: r.authorRole,
        rating: r.rating,
        comment: r.comment,
      })),
      // أرقام حقيقية من المنصة (لا أرقام ثابتة)
      stats: { patients, doctors, labs, satisfaction: avg.length ? Math.round((avg[0].avg / 5) * 100) : null },
    });
  } catch (e) {
    res.status(500).json({ code: "server_error" });
  }
});

// بطاقة الطوارئ: بدون تسجيل دخول، ولا تُرجِع إلا ما اختاره المريض. الرمز عشوائي 32 حرفًا.
router.get("/emergency/:token", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    res.set("X-Robots-Tag", "noindex, nofollow");
    const token = String(req.params.token || "");
    if (!/^[a-f0-9]{32}$/.test(token)) return res.status(404).json({ code: "not_found" });

    const u = await User.findOne({ role: "patient", status: "active", "emergency.token": token, "emergency.enabled": true })
      .select("name gender profile emergency")
      .lean();
    if (!u) return res.status(404).json({ code: "not_found" });

    const e = u.emergency || {};
    const show = { name: true, age: true, gender: true, blood: true, chronic: true, allergies: true, meds: true, contact: true, notes: true, ...(e.show || {}) };
    const p = u.profile || {};
    const out = { updatedAt: new Date().toISOString() };

    if (show.name) out.name = u.name;
    if (show.age && p.birthDate) {
      const d = new Date(p.birthDate);
      if (!Number.isNaN(d.getTime())) out.age = Math.max(0, Math.floor((Date.now() - d.getTime()) / 31557600000));
    }
    if (show.gender && (u.gender === "male" || u.gender === "female")) out.gender = u.gender;
    if (show.blood && p.blood) out.blood = p.blood;
    if (show.chronic) {
      out.chronic = [
        ...(p.chronicIds || []).map((id) => CHRONIC.find((c) => c.id === id)).filter(Boolean).map((c) => ({ ar: c.ar, en: c.en })),
        ...(p.chronicOther || []).map((x) => ({ ar: x, en: x })),
      ];
    }
    if (show.allergies) out.allergies = e.allergies || [];
    if (show.meds) {
      const rows = await Prescription.find({ patientId: u._id, current: true }).sort({ date: -1 }).select("items").lean();
      const seen = new Set();
      out.meds = [];
      for (const rx of rows) for (const it of rx.items || []) {
        const k = String(it.name || "").toLowerCase();
        if (!k || seen.has(k)) continue;
        seen.add(k);
        out.meds.push({ name: it.name, dose: it.dose || "" });
      }
    }
    if (show.contact && (e.contactName || e.contactPhone)) out.contact = { name: e.contactName || "", phone: e.contactPhone || "" };
    if (show.notes && e.notes) out.notes = e.notes;

    // المريض يرى في سجل نشاطه أن البطاقة فُتحت (بدون أي بيانات عن الفاتح)
    PatientLog.create({ patientId: u._id, action: "emergency_view", detail: "" }).catch(() => {});
    return res.json(out);
  } catch (error) {
    console.error("Emergency card error:", error);
    return res.status(500).json({ code: "server_error" });
  }
});

module.exports = router;
