const path = require("path");
const fs = require("fs");
const StoredFile = require("../models/StoredFile");
const { track } = require("./pending");

const UPLOADS_DIR = path.resolve(__dirname, "..", "uploads");

// المفتاح هو اسم الملف فقط (يعمل مع المسارات القديمة "uploads/xxx" أيضاً)
const keyOf = (rel) => path.basename(String(rel || ""));

async function saveFiles(files) {
  for (const f of files) {
    await StoredFile.create({ key: f.filename, name: f.originalname, mime: f.mimetype, size: f.size, data: f.buffer });
  }
}

// يرجع { data, mime } أو null. الملفات القديمة على القرص (التشغيل المحلي) تُقرأ كبديل.
async function getFile(rel) {
  const key = keyOf(rel);
  if (!key) return null;
  const doc = await StoredFile.findOne({ key }).select("data mime");
  if (doc) return { data: doc.data, mime: doc.mime };
  try {
    const full = path.resolve(UPLOADS_DIR, key);
    if (full.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(full)) return { data: fs.readFileSync(full), mime: null };
  } catch (e) { /* ignore */ }
  return null;
}

// إرسال الملف للمتصفح. يرجع false لو الملف غير موجود.
async function sendStored(res, rel, mimeOverride) {
  const f = await getFile(rel);
  if (!f) return false;
  const type = mimeOverride || f.mime;
  if (type) res.type(type);
  res.send(f.data);
  return true;
}

// حذف الملف (لا يرمي خطأ أبداً)
function removeStored(rel) {
  const key = keyOf(rel);
  if (!key) return Promise.resolve();
  const p = (async () => {
    try {
      await StoredFile.deleteOne({ key });
      const full = path.resolve(UPLOADS_DIR, key);
      if (full.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(full)) fs.unlinkSync(full);
    } catch (e) { /* ignore */ }
  })();
  track(p);
  return p;
}

module.exports = { saveFiles, getFile, sendStored, removeStored, keyOf };
