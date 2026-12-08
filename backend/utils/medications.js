// تجميع الأدوية الحالية للمريض من كل الأطباء، واكتشاف تكرار نفس المادة الفعالة
const drugs = require("../data/egyptian-drugs.json");

// المادة الفعالة من اسم الدواء التجاري (الإنجليزي أو العربي) — للروشتات القديمة التي لم تحفظ المادة الفعالة
let byName = null;
function nameIndex() {
  if (byName) return byName;
  byName = new Map();
  for (const d of drugs) {
    const sci = String(d.scientific_name || "").trim();
    if (!sci) continue;
    for (const k of [d.commercial_name_en, d.commercial_name_ar]) {
      const key = String(k || "").trim().toLowerCase();
      if (key && !byName.has(key)) byName.set(key, sci);
    }
  }
  return byName;
}

const NOISE = new Set(["tab", "tabs", "tablet", "tablets", "cap", "caps", "capsule", "capsules", "fc", "f", "c", "susp", "syrup", "cream", "oint", "amp", "ampoule", "inj", "drops", "gel", "sachet", "sachets", "spray", "mg", "mcg", "g", "ml", "iu", "قرص", "أقراص", "كبسولة", "شراب"]);

// الكلمة الأولى المميّزة من الاسم التجاري (احتياطي لو لم تُعرف المادة الفعالة)
function brandKey(name) {
  const toks = String(name || "")
    .toLowerCase()
    .replace(/[0-9]+(\.[0-9]+)?/g, " ")
    .replace(/[^a-z؀-ۿ]+/g, " ")
    .split(" ")
    .filter((t) => t && !NOISE.has(t));
  return toks[0] || "";
}

// مكوّنات المادة الفعالة: "A+B(C)" → ["a", "b"]
function components(sci) {
  return String(sci || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(/[+/,]/)
    .map((x) => x.replace(/[^a-z؀-ۿ ]+/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function resolveSci(item) {
  const own = String(item.sci || "").trim();
  if (own) return own;
  return nameIndex().get(String(item.name || "").trim().toLowerCase()) || "";
}

// prescriptions: روشتات حالية (lean + doctorId populated)
function buildMedications(prescriptions) {
  const items = [];
  for (const rx of prescriptions) {
    const doc = rx.doctorId && rx.doctorId._id ? rx.doctorId : null;
    for (const it of rx.items || []) {
      const sci = resolveSci(it);
      items.push({
        rxId: String(rx._id),
        drug: it.name,
        sci,
        dose: it.dose || "",
        duration: it.duration || "",
        doctorId: doc ? String(doc._id) : "",
        doctor: doc ? doc.name : "",
        date: rx.date,
        comps: sci ? components(sci) : [brandKey(it.name)].filter(Boolean),
      });
    }
  }

  // مكوّن مشترك بين دواءين أو أكثر عند أطباء مختلفين
  const byComp = new Map();
  items.forEach((it, i) => {
    new Set(it.comps).forEach((c) => {
      if (!byComp.has(c)) byComp.set(c, []);
      byComp.get(c).push(i);
    });
  });
  const warnings = [];
  for (const [comp, idx] of byComp) {
    const docs = new Set(idx.map((i) => items[i].doctorId || items[i].doctor));
    if (docs.size < 2) continue;
    const entries = idx.map((i) => items[i]);
    // نفس الدواء بالضبط (نفس مجموعة المواد) أم تداخل في مادة واحدة
    const sig = (it) => [...new Set(it.comps)].sort().join("+");
    const kind = new Set(entries.map(sig)).size === 1 ? "same" : "overlap";
    warnings.push({
      ingredient: comp,
      kind,
      entries: entries.map((e) => ({ drug: e.drug, dose: e.dose, doctorId: e.doctorId, doctor: e.doctor, date: e.date })),
    });
  }
  // نفس الدواء أولًا ثم التداخل
  warnings.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "same" ? -1 : 1));

  const flagged = new Set();
  warnings.forEach((w) => w.entries.forEach((e) => flagged.add(`${e.drug}|${e.doctorId}|${e.dose}`)));
  const out = items.map((it) => ({
    rxId: it.rxId,
    drug: it.drug,
    sci: it.sci,
    dose: it.dose,
    duration: it.duration,
    doctorId: it.doctorId,
    doctor: it.doctor,
    date: it.date,
    flagged: flagged.has(`${it.drug}|${it.doctorId}|${it.dose}`),
  }));
  return { items: out, warnings, doctors: new Set(out.map((i) => i.doctorId || i.doctor)).size };
}

module.exports = { buildMedications, components, brandKey };
