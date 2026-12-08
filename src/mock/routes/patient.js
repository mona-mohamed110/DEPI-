import { r, fail } from '../router.js';
import { save, uid, ageFrom, otherFrom, chronicOtherOf, chronicFromIds, chronicToIds, patientOf, place, hasStaff, todayKey, grantDoctor } from '../helpers.js';
import { clean } from '../../api/security.js';
import { buildMedications } from '../medications.js';

const P = ({ db, user }) => patientOf(db, user.id);
const byDate = (k) => (a, b) => new Date(b[k]) - new Date(a[k]);
const nowIso = () => new Date().toISOString();
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const validBirth = (s) => isDate(s) && new Date(s) < new Date() && new Date(s).getFullYear() > 1900;

const infoView = (p) => ({ ...p.info, age: ageFrom(p.info.birthDate) });
const sexOf = (u) => (u && (u.gender === 'female' || u.gender === 'male') ? u.gender : 'unknown');
const appt = (db, b) => {
  const pl = place(db, b.providerId);
  return { id: b.id, kind: b.kind, providerId: b.providerId, doctor: pl?.name || '', specialty: pl?.specialty || '', date: b.date, time: b.time, status: b.status, test: b.test || null };
};
const mine = (ctx) => ctx.db.bookings.filter((b) => b.patientId === ctx.user.id);

r.get('/patient/dashboard', (ctx) => {
  const p = P(ctx), today = todayKey();
  const upcoming = mine(ctx).filter((b) => ['pending', 'confirmed'].includes(b.status) && b.date >= today)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).map((b) => appt(ctx.db, b));
  const rx = [...p.prescriptions].sort(byDate('date'));
  const cur = rx.filter((x) => x.current);
  const activePerms = p.permissions.active.filter((g) => !g.until || g.until >= today);
  return {
    next: upcoming[0] || null, upcoming: upcoming.slice(0, 3),
    rxCount: cur.length, permCount: activePerms.length,
    latestRx: rx[0] ? { doctor: rx[0].doctor, date: rx[0].date, meds: rx[0].items.slice(0, 3).map((i) => i.name) } : null,
    alerts: [...p.results].sort(byDate('date')).slice(0, 2).map((x) => ({ kind: 'result', title: x.title })),
  };
});

r.get('/patient/profile', (ctx) => ({ ...infoView(P(ctx)), chronic: P(ctx).chronic, chronicIds: chronicToIds(P(ctx).chronic), chronicOther: chronicOtherOf(P(ctx).chronic) }));
r.put('/patient/profile', (ctx) => {
  const b = ctx.body, p = P(ctx);
  if (b.birthDate !== undefined) { if (!validBirth(b.birthDate)) fail(400, 'invalid_data'); p.info.birthDate = b.birthDate; }
  if (b.blood !== undefined) p.info.blood = String(b.blood).slice(0, 4);
  if (b.height !== undefined) p.info.height = Number(b.height) || 0;
  if (b.weight !== undefined) p.info.weight = Number(b.weight) || 0;
  if (Array.isArray(b.chronicIds) || b.chronicOther !== undefined) p.chronic = [...chronicFromIds(Array.isArray(b.chronicIds) ? b.chronicIds : chronicToIds(p.chronic)), ...otherFrom(b.chronicOther !== undefined ? b.chronicOther : chronicOtherOf(p.chronic))];
  save();
  return { ...infoView(p), chronic: p.chronic, chronicIds: chronicToIds(p.chronic), chronicOther: chronicOtherOf(p.chronic) };
});

r.get('/patient/medical-file', (ctx) => { const p = P(ctx); return { info: { ...infoView(p), gender: ctx.user.gender || '' }, chronic: p.chronic, history: [...p.history].sort((a, b) => String(b.date).localeCompare(String(a.date))), reports: [...p.reports].sort(byDate('date')) }; });

// ---- التاريخ المرضي: إضافة وتعديل ----
const histBody = (b) => {
  const condition = clean(b.condition, 120);
  if (condition.length < 2) fail(400, 'invalid_data');
  if (b.date && !isDate(b.date)) fail(400, 'invalid_data');
  return { condition, date: b.date || '', notes: clean(b.notes, 500) };
};
r.post('/patient/history', (ctx) => { const h = { id: uid('h'), ...histBody(ctx.body) }; P(ctx).history.unshift(h); save(); return h; });
r.put('/patient/history/:id', (ctx) => {
  const h = P(ctx).history.find((x) => x.id === ctx.params.id); if (!h) fail(404, 'not_found');
  Object.assign(h, histBody(ctx.body)); save(); return h;
});

r.post('/patient/reports', (ctx) => {
  const p = P(ctx);
  const added = (ctx.body.files || []).map((f) => ({ id: uid('r'), name: f.name, type: f.type === 'application/pdf' ? 'pdf' : 'image', size: f.size, date: nowIso(), url: f.dataUrl || '' }));
  p.reports.unshift(...added); save();
  return added;
});
r.del('/patient/reports/:id', (ctx) => { const p = P(ctx); p.reports = p.reports.filter((x) => x.id !== ctx.params.id); save(); return null; });

// ---- الروشتات ----
r.get('/patient/prescriptions', (ctx) => P(ctx).prescriptions.filter((x) => (ctx.query.current === 'false' ? !x.current : x.current)).sort(byDate('date')));
r.get('/patient/medications', (ctx) => buildMedications(P(ctx).prescriptions.filter((x) => x.current).sort(byDate('date'))));

// ---- بطاقة الطوارئ ----
const EM_SHOW = ['name', 'age', 'gender', 'blood', 'chronic', 'allergies', 'meds', 'contact', 'notes'];
const emView = (p) => { const e = p.emergency || {}; const show = Object.fromEntries(EM_SHOW.map((k) => [k, e.show?.[k] !== false])); return { enabled: !!e.enabled, token: e.token || '', show, allergies: e.allergies || [], contactName: e.contactName || '', contactPhone: e.contactPhone || '', notes: e.notes || '' }; };
const newToken = () => Array.from({ length: 32 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
r.get('/patient/emergency', (ctx) => emView(P(ctx)));
r.put('/patient/emergency', (ctx) => {
  const p = P(ctx), b = ctx.body, cur = emView(p);
  const show = { ...cur.show }; if (b.show) EM_SHOW.forEach((k) => { if (typeof b.show[k] === 'boolean') show[k] = b.show[k]; });
  let allergies = cur.allergies;
  if (b.allergies !== undefined) { if (!Array.isArray(b.allergies) || b.allergies.length > 20) fail(400, 'invalid_data'); allergies = [...new Set(b.allergies.map((x) => clean(x, 60)).filter(Boolean))]; }
  const contactPhone = b.contactPhone === undefined ? cur.contactPhone : clean(b.contactPhone, 20);
  if (contactPhone && !/^[0-9+\-\s()]{6,20}$/.test(contactPhone)) fail(400, 'invalid_data');
  const enabled = typeof b.enabled === 'boolean' ? b.enabled : cur.enabled;
  p.emergency = { enabled, token: cur.token || (enabled ? newToken() : ''), show, allergies, contactName: b.contactName === undefined ? cur.contactName : clean(b.contactName, 60), contactPhone, notes: b.notes === undefined ? cur.notes : clean(b.notes, 300) };
  save(); return emView(p);
});
r.post('/patient/emergency/regenerate', (ctx) => { const p = P(ctx); p.emergency = { ...emView(p), token: newToken() }; save(); return emView(p); });

r.patch('/patient/prescriptions/:id', (ctx) => {
  const x = P(ctx).prescriptions.find((y) => y.id === ctx.params.id); if (!x) fail(404, 'not_found');
  if (typeof ctx.body.current !== 'boolean') fail(400, 'invalid_data');
  x.current = ctx.body.current; save(); return x;
});
r.get('/patient/results', (ctx) => [...P(ctx).results].sort(byDate('date')));

// فرز الأعراض (تجريبي بالكلمات المفتاحية — استبدله بخدمة الذكاء الاصطناعي)
r.post('/patient/triage', ({ body, db }) => {
  const s = String(body.text || '').toLowerCase();
  if (s.trim().length < 2) fail(400, 'invalid_data');
  const has = (...w) => w.some((x) => s.includes(x));
  let kind = 'باطنة', severity = 'low', sp = { id: 'sp_internal', ar: 'باطنة', en: 'Internal medicine' };
  if (has('صدر', 'chest', 'قلب', 'heart')) { kind = 'قلب'; severity = 'high'; sp = { id: 'sp_cardio', ar: 'قلب وأوعية دموية', en: 'Cardiology' }; }
  else if (has('صداع', 'دوخة', 'headache', 'dizz')) { kind = 'مخ'; severity = 'medium'; sp = { id: 'sp_neuro', ar: 'مخ وأعصاب', en: 'Neurology' }; }
  const doctors = db.places.filter((p) => p.type === 'doctor').filter((p) => p.specialty.ar.includes(kind) || p.specialty.ar.includes('باطنة')).slice(0, 2).map((d) => ({ ...d, matchedSpecialty: sp.id }));
  return { severity, emergency: false, summary: { ar: 'وضع العرض التجريبي: تحليل مبسّط', en: 'Demo mode: simplified analysis' }, specialties: [{ ...sp, reason: { ar: '', en: '' }, score: 3 }], tests: [], questions: [], advice: { ar: 'احجز كشفًا خلال أيام.', en: 'Book a visit within a few days.' }, doctors, source: 'rules' };
});

// ---- المواعيد = حجوزات (دكتور: طلب لموظف الاستقبال / معمل: طلب للمعمل) ----
r.get('/patient/appointments', (ctx) => mine(ctx).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).map((b) => appt(ctx.db, b)));
r.post('/patient/appointments', (ctx) => {
  const { doctorId, date, time, test } = ctx.body, { db, user } = ctx;
  const pl = place(db, doctorId);
  if (!pl || !isDate(date) || !/^\d{2}:\d{2}$/.test(time)) fail(400, 'invalid_data');
  if (new Date(`${date}T${time}:00`) < new Date()) fail(400, 'past_date');
  if (db.bookings.some((b) => b.providerId === doctorId && b.date === date && b.time === time && ['pending', 'confirmed'].includes(b.status))) fail(409, 'slot_taken');
  const b = { id: uid('b'), kind: pl.type, providerId: doctorId, patientId: user.id, patientName: user.name, phone: user.phone || '', date, time, source: 'app', queue: 'not-arrived', createdAt: nowIso(),
    // الدكتور اللي معاه موظف استقبال: الطلب بيستنى قبوله. غير كده بيتأكد تلقائياً
    status: pl.type === 'doctor' && hasStaff(db, doctorId) ? 'pending' : 'confirmed' };
  if (pl.type === 'lab') {
    const lab = db.labs[doctorId];
    const tn = clean(test, 80);
    if (!lab || !tn) fail(400, 'invalid_data');
    b.test = tn; b.status = 'pending';
    const age = ageFrom(patientOf(db, user.id).info.birthDate);
    lab.requests.unshift({ id: Math.max(1000, ...lab.requests.map((x) => x.id)) + 1, name: typeof user.name === 'object' ? user.name.ar : user.name, patientId: user.id, age: age ?? 0, sex: sexOf(user), phone: user.phone || '', test: tn, kind: /أشعة|رنين|موجات/.test(tn) ? 'xray' : 'lab', doctor: null, status: 'new', bookingId: b.id, date, time, createdAt: nowIso() });
  } else if (b.status === 'confirmed') {
    // ربط: تأكيد تلقائي = إذن للدكتور
    grantDoctor(db, user.id, doctorId);
  }
  db.bookings.push(b); save();
  return appt(db, b);
});
r.patch('/patient/appointments/:id', (ctx) => {
  const b = mine(ctx).find((x) => x.id === ctx.params.id); if (!b) fail(404, 'not_found');
  const { date, time } = ctx.body;
  if (!isDate(date) || !/^\d{2}:\d{2}$/.test(time)) fail(400, 'invalid_data');
  if (new Date(`${date}T${time}:00`) < new Date()) fail(400, 'past_date');
  b.date = date; b.time = time;
  if (b.kind === 'doctor' && hasStaff(ctx.db, b.providerId)) b.status = 'pending'; // التعديل = طلب جديد لموظف الاستقبال
  save(); return appt(ctx.db, b);
});
r.del('/patient/appointments/:id', (ctx) => {
  const b = mine(ctx).find((x) => x.id === ctx.params.id); if (!b) fail(404, 'not_found');
  ctx.db.bookings = ctx.db.bookings.filter((x) => x.id !== b.id);
  const lab = b.kind === 'lab' && ctx.db.labs[b.providerId];
  if (lab) lab.requests = lab.requests.filter((x) => !(x.bookingId === b.id && x.status === 'new'));
  save(); return null;
});

// ---- الأذونات (النشطة + سجل الوصول) ----
r.get('/patient/permissions/active', (ctx) => P(ctx).permissions.active.filter((g) => !g.until || g.until >= todayKey()));
r.del('/patient/permissions/active/:id', (ctx) => {
  const pm = P(ctx).permissions, g = pm.active.find((x) => x.id === ctx.params.id); if (!g) fail(404, 'not_found');
  pm.active = pm.active.filter((x) => x.id !== g.id);
  pm.log.unshift({ id: uid('l'), who: g.grantee, action: { ar: 'تم سحب إذن الوصول', en: 'Access was revoked' }, at: nowIso() });
  save(); return null;
});
r.del('/patient/permissions/active', (ctx) => {
  const pm = P(ctx).permissions;
  pm.log.unshift({ id: uid('l'), who: { ar: 'أنت', en: 'You' }, action: { ar: 'سحبت كل الأذونات', en: 'Revoked all permissions' }, at: nowIso() });
  pm.active = []; save(); return null;
});
r.get('/patient/permissions/log', (ctx) => [...P(ctx).permissions.log].sort(byDate('at')));

// ===== إشعارات المريض (بيانات تجريبية) =====
const NOTIFS = [
  { id: 'n1', type: 'booking_accepted', data: { doctor: 'د. أحمد سمير', date: '2026-12-01', time: '10:30 ص' }, read: false, ago: 12 * 60000 },
  { id: 'n2', type: 'edit_approved', data: { doctor: 'د. سارة علي', date: '2026-12-02', time: '4:00 م', newDate: '2026-12-03', newTime: '5:00 م' }, read: false, ago: 3 * 3600000 },
  { id: 'n3', type: 'booking_rejected', data: { doctor: 'د. أحمد سمير', date: '2026-11-28', time: '1:00 م', reason: 'الموعد غير متاح، اختر وقتاً آخر' }, read: true, ago: 2 * 86400000 },
];
r.get('/patient/notifications', () => ({
  unread: NOTIFS.filter((n) => !n.read).length,
  items: NOTIFS.map((n) => ({ ...n, createdAt: new Date(Date.now() - n.ago).toISOString() })),
}));
r.post('/patient/notifications/read', ({ body }) => {
  NOTIFS.forEach((n) => { if (!body?.id || body.id === n.id) n.read = true; });
  return { ok: true };
});
