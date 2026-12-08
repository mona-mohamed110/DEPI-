import { useEffect, useRef } from 'react';
import { api } from '../../api/http.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useI18n } from '../../context/I18nContext.jsx';
import { showSystemNotification } from '../../utils/pwa.js';

// إشعارات الجهاز لغير المريض: نسأل الخادم كل دقيقة عن عدد العناصر المنتظرة،
// وإذا زاد العدد عن آخر مرة نُظهر إشعارًا. لا يظهر شيء عند أول تحميل.
export default function AlertNotifier() {
  const { user } = useAuth();
  const { t, num } = useI18n();
  const last = useRef(null);
  const tRef = useRef(t);
  tRef.current = t;
  const role = user?.role;

  useEffect(() => {
    if (!role || role === 'patient') return undefined;
    let dead = false;
    const check = async () => {
      try {
        const r = await api.get('/me/alerts');
        if (dead) return;
        const n = Number(r?.count) || 0;
        if (last.current !== null && n > last.current) {
          showSystemNotification(tRef.current('pwa_test_title'), tRef.current(`pwa_al_${role}`, { n: num(n) }), `/${role}`, `alert-${role}`);
        }
        last.current = n;
      } catch { /* ignore */ }
    };
    check();
    const id = setInterval(check, 60000);
    const vis = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', vis);
    return () => { dead = true; clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [role, num]);
  return null;
}
