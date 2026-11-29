import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import * as api from '../../api/reception.js';

// عدّادات الاستقبال: طلبات الحجز الجديدة، وطلبات تعديل المواعيد، وطلبات الإلغاء
const Ctx = createContext({ pending: 0, edits: 0, cancels: 0, refresh: () => {} });
export const useReception = () => useContext(Ctx);
export const useReceptionBadges = () => {
  const { pending, edits, cancels } = useReception();
  return { nav_dash: pending, nav_reqs: edits + cancels };
};

export function ReceptionProvider({ children }) {
  const { pathname } = useLocation();
  const [counts, setCounts] = useState({ pending: 0, edits: 0, cancels: 0 });
  const refresh = useCallback(async () => {
    try {
      const [a, b, c] = await Promise.all([api.getRequests(), api.getEditRequests(), api.getCancelRequests()]);
      setCounts({ pending: a.length, edits: b.length, cancels: c.length });
    } catch { /* ignore */ }
  }, []);
  useEffect(() => { refresh(); }, [pathname, refresh]);
  const value = useMemo(() => ({ ...counts, refresh }), [counts, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
