// نسخة الـ mock من backend/utils/medications.js (بدون قاعدة الأدوية؛ تعتمد على sci المحفوظ مع الدواء)
const NOISE = new Set(['tab', 'tabs', 'tablet', 'tablets', 'cap', 'caps', 'capsule', 'capsules', 'fc', 'f', 'c', 'susp', 'syrup', 'cream', 'oint', 'amp', 'ampoule', 'inj', 'drops', 'gel', 'sachet', 'sachets', 'spray', 'mg', 'mcg', 'g', 'ml', 'iu']);
const brandKey = (name) => String(name || '').toLowerCase().replace(/[0-9]+(\.[0-9]+)?/g, ' ').replace(/[^a-z؀-ۿ]+/g, ' ').split(' ').filter((t) => t && !NOISE.has(t))[0] || '';
const components = (sci) => String(sci || '').toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[+/,]/).map((x) => x.replace(/[^a-z؀-ۿ ]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);

export function buildMedications(prescriptions) {
  const items = [];
  for (const rx of prescriptions) {
    for (const it of rx.items || []) {
      const sci = String(it.sci || '').trim();
      items.push({ rxId: rx.id, drug: it.name, sci, dose: it.dose, duration: it.duration, doctorId: rx.doctorId || '', doctor: rx.doctor, date: rx.date, comps: sci ? components(sci) : [brandKey(it.name)].filter(Boolean) });
    }
  }
  const byComp = new Map();
  items.forEach((it, i) => new Set(it.comps).forEach((c) => { if (!byComp.has(c)) byComp.set(c, []); byComp.get(c).push(i); }));
  const warnings = [];
  for (const [comp, idx] of byComp) {
    if (new Set(idx.map((i) => items[i].doctorId)).size < 2) continue;
    const entries = idx.map((i) => items[i]);
    const sig = (it) => [...new Set(it.comps)].sort().join('+');
    warnings.push({ ingredient: comp, kind: new Set(entries.map(sig)).size === 1 ? 'same' : 'overlap', entries: entries.map((e) => ({ drug: e.drug, dose: e.dose, doctorId: e.doctorId, doctor: e.doctor, date: e.date })) });
  }
  warnings.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'same' ? -1 : 1));
  const flagged = new Set();
  warnings.forEach((w) => w.entries.forEach((e) => flagged.add(`${e.drug}|${e.doctorId}`)));
  const out = items.map(({ comps, ...it }) => ({ ...it, flagged: flagged.has(`${it.drug}|${it.doctorId}`) }));
  return { items: out, warnings, doctors: new Set(out.map((i) => i.doctorId)).size };
}
