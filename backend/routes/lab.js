
const express = require("express");
const path = require("path");
const fs = require("fs");
const mongoose = require("mongoose");

const LabRequest = require("../models/LabRequest");
const LabResult = require("../models/LabResult");
const Booking = require("../models/Booking");
const User = require("../models/User");
const { TEST_CATALOG, cleanPrice } = require("../data/catalog");

const { logAccess } = require("../utils/accessLog");
const { findPatientByPhone } = require("../utils/labLink");
const { logLab } = require("../utils/labLog");
const { sendStored, removeStored } = require("../utils/files");
const LabLog = require("../models/LabLog");
const { requireAuth, requireRole } = require("../middleware/auth");
const { uploadMultiple } = require("../middleware/upload");

const router = express.Router();

router.use(requireAuth, requireRole("lab"));

// تجهيز شكل الطلب للواجهة
// التعديل على النتيجة متاح ٥ دقائق فقط بعد رفعها (مثل آخر روشتة عند الطبيب)
const RESULT_EDIT_WINDOW_MS = 5 * 60 * 1000;
const editLeftMs = (item) => {
  const t = item.uploadedAt ? new Date(item.uploadedAt).getTime() : 0;
  return t ? Math.max(0, RESULT_EDIT_WINDOW_MS - (Date.now() - t)) : 0;
};

function requestRow(item) {
  return {
    id: item._id.toString(),
    patientId: item.patientId?.toString() || null,
    linked: !!item.patientId,
    bookingId: item.bookingId?.toString() || null,
    name: item.name,
    sex: item.sex,
    age: item.age,
    phone: item.phone,
    test: item.test,
    kind: item.kind,
    doctor: item.doctor,
    status: item.status,
    files: item.files || [],
    resultStatus: item.resultStatus || "normal",
    notes: item.notes || "",
    createdAt: item.createdAt,
    uploadedAt: item.uploadedAt,
    editLeftMs: editLeftMs(item),
    editHistory: (item.editHistory || []).map((e) => ({ at: e.at, changes: e.changes || [] })),
  };
}

// عرض طلبات المعمل
router.get("/requests", async (req, res) => {
  try {
    const filter = { labId: req.user._id };

    if (req.query.status === "pending") {
      filter.status = { $ne: "done" };
    } else if (["new", "progress", "done"].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const requests = await LabRequest.find(filter).sort({ createdAt: -1 });

    return res.json(requests.map(requestRow));
  } catch (error) {
    console.error("Get lab requests error:", error);
    return res.status(500).json({ code: "server_error" });
  }
});

// إنشاء طلب تحليل جديد
router.post("/requests", async (req, res) => {
  try {
    const { name, sex, age, phone, test, kind } = req.body;

    const parsedAge = Number(age);
    const cleanPhone = String(phone || "").trim();

    if (
      !name ||
      String(name).trim().length < 3 ||
      !Number.isInteger(parsedAge) ||
      parsedAge < 0 ||
      parsedAge > 120 ||
      !cleanPhone ||
      !test
    ) {
      return res.status(400).json({ code: "invalid_data" });
    }

    const patient = await findPatientByPhone(cleanPhone);

    const request = await LabRequest.create({
      labId: req.user._id,
      patientId: patient?._id || null,
      name: String(name).trim(),
      sex: sex === "female" ? "female" : "male",
      age: parsedAge,
      phone: cleanPhone,
      test: String(test).trim(),
      kind: kind === "xray" ? "xray" : "lab",
      status: "new",
    });

    await logLab(req, "add_request", { patientName: request.name, test: request.test, detail: request.phone });
    return res.status(201).json(requestRow(request));
  } catch (error) {
    console.error("Create lab request error:", error);
    return res.status(500).json({ code: "server_error" });
  }
});

// بدء تنفيذ الطلب
router.patch("/requests/:id/start", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ code: "not_found" });
    }

    const request = await LabRequest.findOne({
      _id: req.params.id,
      labId: req.user._id,
    });

    if (!request) {
      return res.status(404).json({ code: "not_found" });
    }

    if (request.status === "done") {
      return res.status(400).json({ code: "already_completed" });
    }

    request.status = "progress";
    await request.save();
    await logLab(req, "start", { patientName: request.name, test: request.test });

    if (request.bookingId) {
      await Booking.updateOne(
        {
          _id: request.bookingId,
          providerId: req.user._id,
          kind: "lab",
        },
        { status: "confirmed" }
      );
    }

    return res.json(requestRow(request));
  } catch (error) {
    console.error("Start lab request error:", error);
    return res.status(500).json({ code: "server_error" });
  }
});

// رفع نتيجة التحليل
router.post(
  "/requests/:id/result",
  uploadMultiple,
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ code: "not_found" });
      }

      const request = await LabRequest.findOne({
        _id: req.params.id,
        labId: req.user._id,
      });

      if (!request) {
        return res.status(404).json({ code: "not_found" });
      }

      if (request.status === "done") {
        return res.status(400).json({ code: "already_completed" });
      }

      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ code: "invalid_data" });
      }



      // لو الطلب غير مربوط بمريض نحاول الربط الآن برقم الهاتف
      if (!request.patientId && request.phone) {
        const found = await findPatientByPhone(request.phone);
        if (found) request.patientId = found._id;
      }

      const uploadedAt = new Date();

      const resultDocuments = req.files.map((file) => ({
        patientId: request.patientId,
        labId: req.user._id,
        bookingId: request.bookingId,
        requestId: request._id,
        title: request.test,
        kind: ["lab", "xray", "ecg", "other"].includes(request.kind) ? request.kind : "lab",
        status: ["normal", "low", "high", "followup"].includes(req.body.status) ? req.body.status : "normal",
        fileName: file.originalname,
        filePath: `uploads/${file.filename}`,
        fileType: file.mimetype,
      }));

      if (request.patientId) {
  await LabResult.insertMany(resultDocuments);
  logAccess(request.patientId, req.user, "uploaded_result", request._id);
}

      request.status = "done";
      request.files = req.files.map((file) => file.originalname);
      request.filePaths = req.files.map((file) => `uploads/${file.filename}`);
      request.resultStatus = resultDocuments[0].status;
      request.notes = String(req.body.notes || "").trim();
      request.uploadedAt = uploadedAt;

      await request.save();
      await logLab(req, "upload", { patientName: request.name, test: request.test, detail: String(request.files.length) });

      if (request.bookingId) {
        await Booking.updateOne(
          {
            _id: request.bookingId,
            providerId: req.user._id,
            kind: "lab",
          },
          { status: "done" }
        );
      }

      return res.json(requestRow(request));
    } catch (error) {
      console.error("Upload lab result error:", error);
      return res.status(500).json({ code: "server_error" });
    }
  }
);

// ===== تعديل / حذف نتيجة مرفوعة =====
const MIME = { ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".dcm": "application/dicom" };

function removeUploaded(rel) {
  removeStored(rel);
}

// ملفات النتيجة الحالية (الطلبات القديمة قد لا يكون لها filePaths فنجيبها من سجل نتيجة المريض)
async function currentFiles(request) {
  if (request.filePaths && request.filePaths.length) {
    return request.filePaths.map((p, i) => ({ path: p, name: (request.files && request.files[i]) || path.basename(p) }));
  }
  const docs = await LabResult.find({ requestId: request._id }).sort({ createdAt: 1 });
  return docs.map((d) => ({ path: d.filePath, name: d.fileName }));
}

router.post("/requests/:id/result/edit", uploadMultiple, async (req, res) => {
  const newFiles = req.files || [];
  const dropNew = () => newFiles.forEach((f) => removeUploaded(`uploads/${f.filename}`));
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) { dropNew(); return res.status(404).json({ code: "not_found" }); }
    const request = await LabRequest.findOne({ _id: req.params.id, labId: req.user._id, status: "done" });
    if (!request) { dropNew(); return res.status(404).json({ code: "not_found" }); }
    if (editLeftMs(request) <= 0) { dropNew(); return res.status(403).json({ code: "result_edit_closed" }); }

    let remove = [];
    try { remove = JSON.parse(req.body.remove || "[]"); } catch { remove = []; }
    remove = Array.isArray(remove) ? remove.map(Number).filter(Number.isInteger) : [];

    const existing = await currentFiles(request);
    const kept = existing.filter((_, i) => !remove.includes(i));
    const removed = existing.filter((_, i) => remove.includes(i));
    const added = newFiles.map((f) => ({ path: `uploads/${f.filename}`, name: f.originalname, mime: f.mimetype }));
    const finalList = [...kept, ...added];
    if (!finalList.length) { dropNew(); return res.status(400).json({ code: "invalid_data" }); }

    const status = ["normal", "low", "high", "followup"].includes(req.body.status) ? req.body.status : request.resultStatus || "normal";
    const newNotes = String(req.body.notes || "").trim();
    // ما الذي تغيّر؟ يُسجَّل بتاريخ ووقت عند المعمل والمريض
    const changes = [];
    if (status !== (request.resultStatus || "normal")) changes.push("status");
    if (newNotes !== (request.notes || "")) changes.push("notes");
    if (added.length) changes.push("files_added");
    if (removed.length) changes.push("files_removed");
    request.files = finalList.map((f) => f.name);
    request.filePaths = finalList.map((f) => f.path);
    request.resultStatus = status;
    request.notes = newNotes;
    if (changes.length) request.editHistory.push({ at: new Date(), changes });
    await request.save();
    if (changes.length) await logLab(req, "edit_result", { patientName: request.name, test: request.test, detail: changes.join(",") });

    removed.forEach((f) => removeUploaded(f.path));

    // نسخة المريض: نعيد بناءها من القائمة الجديدة
    if (request.patientId) {
      const old = await LabResult.find({ requestId: request._id }).sort({ createdAt: 1 }).select("createdAt");
      const created = old[0] ? old[0].createdAt : undefined;
      await LabResult.deleteMany({ requestId: request._id });
      await LabResult.insertMany(finalList.map((f) => ({
        ...(created ? { createdAt: created } : {}),
        editHistory: request.editHistory.map((e) => ({ at: e.at, changes: e.changes })),
        patientId: request.patientId,
        labId: req.user._id,
        bookingId: request.bookingId,
        requestId: request._id,
        title: request.test,
        kind: ["lab", "xray", "ecg", "other"].includes(request.kind) ? request.kind : "lab",
        status,
        fileName: f.name,
        filePath: f.path,
        fileType: f.mime || MIME[path.extname(f.path).toLowerCase()] || "application/octet-stream",
      })));
    }

    return res.json(requestRow(request));
  } catch (error) {
    dropNew();
    console.error("Edit lab result error:", error);
    return res.status(500).json({ code: "server_error" });
  }
});

router.delete("/requests/:id/result", async (req, res) => {
  // حذف النتائج متوقف: النتيجة جزء من ملف المريض وكل تعديل مسجّل
  return res.status(403).json({ code: "delete_disabled" });
  // eslint-disable-next-line no-unreachable
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ code: "not_found" });
    const request = await LabRequest.findOne({ _id: req.params.id, labId: req.user._id, status: "done" });
    if (!request) return res.status(404).json({ code: "not_found" });

    const files = await currentFiles(request);
    files.forEach((f) => removeUploaded(f.path));
    await LabResult.deleteMany({ requestId: request._id });
    await LabRequest.deleteOne({ _id: request._id });
    await logLab(req, "delete_result", { patientName: request.name, test: request.test });
    return res.json({ ok: true });
  } catch (error) {
    console.error("Delete lab result error:", error);
    return res.status(500).json({ code: "server_error" });
  }
});

// سجل نشاط المعمل
router.get("/activity", async (req, res) => {
  try {
    const rows = await LabLog.find({ labId: req.user._id }).sort({ createdAt: -1 }).limit(500).lean();
    res.json(rows.map((r) => ({
      id: String(r._id), action: r.action, patient: r.patientName, test: r.test, detail: r.detail, at: r.createdAt,
    })));
  } catch (error) {
    console.error("Lab activity error:", error);
    res.status(500).json({ code: "server_error" });
  }
});

// عرض النتائج المرفوعة
router.get("/results", async (req, res) => {
  try {
    const filter = {
      labId: req.user._id,
      status: "done",
    };

    if (req.query.name) {
      filter.$or = [
        { name: { $regex: req.query.name, $options: "i" } },
        { test: { $regex: req.query.name, $options: "i" } },
      ];
    }

    if (req.query.date) {
      const start = new Date(`${req.query.date}T00:00:00`);
      const end = new Date(`${req.query.date}T23:59:59.999`);

      filter.uploadedAt = { $gte: start, $lte: end };
    }

    const results = await LabRequest.find(filter).sort({
      uploadedAt: -1,
    });

    return res.json(results.map(requestRow));
  } catch (error) {
    console.error("Get lab results error:", error);
    return res.status(500).json({ code: "server_error" });
  }
});

// فتح ملف نتيجة مرفوع (للمعمل صاحب الطلب فقط)
router.get("/requests/:id/files/:index", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ code: "not_found" });
    }
    const request = await LabRequest.findOne({ _id: req.params.id, labId: req.user._id });
    const i = Number(req.params.index);
    if (!request || !Number.isInteger(i) || i < 0) {
      return res.status(404).json({ code: "not_found" });
    }

    let rel = (request.filePaths || [])[i];
    if (!rel) {
      // طلبات قديمة: نجيب المسار من سجل نتيجة المريض
      const docs = await LabResult.find({ requestId: request._id }).sort({ createdAt: 1 });
      rel = docs[i] && docs[i].filePath;
    }
    if (!rel) return res.status(404).json({ code: "file_not_found" });

    if (!(await sendStored(res, rel))) {
      return res.status(404).json({ code: "file_not_found" });
    }
    return;
  } catch (error) {
    console.error("Open lab file error:", error);
    return res.status(500).json({ code: "server_error" });
  }
});

// تواريخ النتائج المتاحة
router.get("/results/dates", async (req, res) => {
  try {
    const dates = await LabRequest.aggregate([
      {
        $match: {
          labId: req.user._id,
          status: "done",
          uploadedAt: { $ne: null },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$uploadedAt",
            },
          },
        },
      },
      { $sort: { _id: -1 } },
    ]);

    return res.json(dates.map((item) => item._id));
  } catch (error) {
    console.error("Get result dates error:", error);
    return res.status(500).json({ code: "server_error" });
  }
});


function cleanDays(days) {
  if (!Array.isArray(days) || days.length !== 7) return null;
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  const out = [];
  for (const d of days) {
    const from = String((d && d.from) || "").slice(0, 5);
    const to = String((d && d.to) || "").slice(0, 5);
    if (!hhmm.test(from) || !hhmm.test(to)) return null;
    out.push({ on: !!(d && d.on), from, to });
  }
  return out;
}

function labProfileView(user) {
  const lp = user.labProfile || {};
  return {
    license: user.license || "",
    address: user.address || "",
    phone: lp.phone || user.phone || "",
    hours: lp.hours && lp.hours.length === 7 ? lp.hours : Array.from({ length: 7 }, (_, i) => ({ on: i < 6, from: "08:00", to: "20:00" })),
    tests: lp.tests && lp.tests.length
      ? [...lp.tests, ...TEST_CATALOG.filter((name) => !lp.tests.some((t) => t.name === name)).map((name) => ({ name, on: false }))]
      : TEST_CATALOG.map((name) => ({ name, on: true })),
  };
}

router.get("/profile", async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.json(labProfileView(user));
  } catch (error) {
    console.error("Get lab profile error:", error);
    res.status(500).json({ code: "server_error" });
  }
});

router.put("/profile", async (req, res) => {
  try {
    const b = req.body || {};
    const set = {};
    if (b.address !== undefined) set.address = String(b.address).trim().slice(0, 150);
    if (b.phone !== undefined) set["labProfile.phone"] = String(b.phone).trim().slice(0, 20);
    if (b.hours !== undefined) {
      const hours = cleanDays(b.hours);
      if (!hours) return res.status(400).json({ code: "invalid_data" });
      set["labProfile.hours"] = hours;
    }
    if (b.tests !== undefined) {
      if (!Array.isArray(b.tests) || b.tests.length > 200) return res.status(400).json({ code: "invalid_data" });
      const tests = [];
      for (const t of b.tests) {
        const name = String((t && t.name) || "").trim().slice(0, 80);
        if (!name) continue;
        const price = cleanPrice(t && t.price);
        if (price === undefined) return res.status(400).json({ code: "invalid_data" });
        const item = { name, on: !!(t && t.on) };
        if (price !== null) item.price = price;
        tests.push(item);
      }
      set["labProfile.tests"] = tests;
    }
    if (Object.keys(set).length) {
      await User.updateOne({ _id: req.user._id }, { $set: set });
      await logLab(req, "update_profile", { detail: Object.keys(set).map((k) => k.replace("labProfile.", "")).join(",") });
    }
    const user = await User.findById(req.user._id);
    res.json(labProfileView(user));
  } catch (error) {
    console.error("Update lab profile error:", error);
    res.status(500).json({ code: "server_error" });
  }
});

module.exports = router;
