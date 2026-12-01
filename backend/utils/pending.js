const { AsyncLocalStorage } = require("async_hooks");

// على Vercel قد يتوقف الكود بعد إرسال الرد، فنؤجّل إنهاء الرد حتى تكتمل
// عمليات التسجيل الخلفية (سجلات النشاط وآخر ظهور وإحصاءات الطلبات).
const als = new AsyncLocalStorage();

function pendingMiddleware(req, res, next) {
  const store = { pending: [], hooks: [] };
  const end = res.end;
  res.end = function (...args) {
    res.end = end;
    (async () => {
      for (const h of store.hooks) {
        try { store.pending.push(Promise.resolve(h())); } catch (e) { /* ignore */ }
      }
      await Promise.allSettled(store.pending);
    })().finally(() => end.apply(res, args));
    return res;
  };
  als.run(store, next);
}

// تتبّع وعد (promise) يجب أن يكتمل قبل إنهاء الرد
function track(p) {
  const s = als.getStore();
  const safe = Promise.resolve(p).catch(() => {});
  if (s) s.pending.push(safe);
  return p;
}

// دالة تُنفَّذ قبل إنهاء الرد مباشرة (تعرف حالة الرد النهائية)
function beforeEnd(fn) {
  const s = als.getStore();
  if (s) s.hooks.push(fn);
}

module.exports = { pendingMiddleware, track, beforeEnd };
