import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../Icon.jsx';
import { useI18n } from '../../context/I18nContext.jsx';
import { getNotifications, markNotificationsRead } from '../../api/patient.js';

const ICON = { booking_accepted: 'check', edit_approved: 'check', cancel_approved: 'check', booking_rejected: 'x', edit_declined: 'x', cancel_declined: 'x' };
const OK = new Set(['booking_accepted', 'edit_approved', 'cancel_approved']);

// جرس إشعارات المريض: قبول/رفض الحجز وقرارات التعديل والإلغاء
export default function NotificationBell() {
  const { t, L, fmtDateTime, fmtDate } = useI18n();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ unread: 0, items: [] });
  const box = useRef(null);

  const load = useCallback(() => getNotifications().then((r) => setData({ unread: r.unread || 0, items: r.items || [] })).catch(() => {}), []);

  useEffect(() => {
    load();
    const id = setInterval(load, 60000);
    const vis = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('touchstart', away);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('touchstart', away); window.removeEventListener('keydown', esc); };
  }, [open]);

  const readAll = () => {
    if (!data.unread) return;
    setData((d) => ({ unread: 0, items: d.items.map((n) => ({ ...n, read: true })) }));
    markNotificationsRead().catch(() => {});
  };
  const toggle = () => { setOpen((v) => !v); };
  const openItem = (n) => {
    if (!n.read) { setData((d) => ({ unread: Math.max(0, d.unread - 1), items: d.items.map((x) => (x.id === n.id ? { ...x, read: true } : x)) })); markNotificationsRead(n.id).catch(() => {}); }
    setOpen(false);
    nav('/patient/appointments');
  };

  const line = (n) => {
    const d = n.data || {};
    const who = d.doctor ? L(d.doctor) : '';
    const fd = (x) => { try { return x ? fmtDate(x) : ''; } catch { return x || ''; } };
    const when = [fd(d.date), d.time].filter(Boolean).join(' · ');
    if (n.type === 'edit_approved') return [who, d.newDate && `${t('nf_new_time')}: ${[fd(d.newDate), d.newTime].filter(Boolean).join(' · ')}`].filter(Boolean).join(' — ');
    if (n.type === 'booking_rejected' && d.reason) return `${[who, when].filter(Boolean).join(' · ')} — ${t('nf_reason')}: ${d.reason}`;
    return [who, when].filter(Boolean).join(' · ');
  };

  return (
    <div className="notif" ref={box}>
      <button type="button" className="notif-btn" aria-label={t('nf_title')} aria-expanded={open} onClick={toggle}>
        <Icon name="bell" size={22} />
        {data.unread > 0 && <span className="notif-badge">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      {open && (
        <div className="notif-panel" role="dialog" aria-label={t('nf_title')}>
          <div className="notif-head">
            <b>{t('nf_title')}</b>
            {data.unread > 0 && <button type="button" className="link" onClick={readAll}>{t('nf_read_all')}</button>}
          </div>
          {data.items.length === 0 ? <div className="notif-empty">{t('nf_empty')}</div> : (
            <ul>
              {data.items.map((n) => (
                <li key={n.id}>
                  <button type="button" className={`notif-item${n.read ? '' : ' new'}`} onClick={() => openItem(n)}>
                    <span className={`notif-ic ${OK.has(n.type) ? 'ok' : 'no'}`}><Icon name={ICON[n.type] || 'bell'} size={16} /></span>
                    <span className="notif-tx">
                      <b>{t(`nf_${n.type}`)}</b>
                      <small>{line(n)}</small>
                      <small className="notif-time">{fmtDateTime ? fmtDateTime(n.createdAt) : ''}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
