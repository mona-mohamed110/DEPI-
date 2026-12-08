import { useMemo, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { Async } from '../../components/ui/States.jsx';
import { useAsync } from '../../components/ui/hooks.js';
import { useI18n } from '../../context/I18nContext.jsx';
import DotCalendar, { ymd } from '../../components/ui/DotCalendar.jsx';
import * as api from '../../api/patient.js';

const ICON = {
  book: 'calendarPlus', edit_booking: 'edit', edit_request: 'edit', withdraw_edit: 'x', cancel_booking: 'x',
  add_history: 'plus', edit_history: 'edit', upload_report: 'upload', delete_report: 'x', rx_current: 'pill',
  revoke_perm: 'shield', revoke_all: 'shield', perm_decision: 'shield', update_profile: 'user', triage: 'bot',
  open_result: 'eye', open_report: 'eye', update_emergency: 'heart', regen_emergency: 'heart', emergency_view: 'eye',
};

export default function ActivityLog() {
  const { t, num, locale, fmtDateTime } = useI18n();
  const state = useAsync(() => api.getActivityLog(), []);
  const [day, setDay] = useState('');
  const [q, setQ] = useState('');
  const list = state.data || [];
  const needle = q.trim().toLowerCase();
  const label = (l) => t(`pal_${l.action}`);
  const detail = (l) => (l.action === 'perm_decision' ? t(`pal_d_${l.detail === 'approve' ? 'approve' : 'reject'}`) : l.action === 'rx_current' ? t(`pal_d_${l.detail}`) : l.detail);
  const match = (l) => !needle || `${label(l)} ${detail(l) || ''}`.toLowerCase().includes(needle);
  const days = useMemo(() => {
    const m = {};
    list.filter(match).forEach((l) => { const k = ymd(new Date(l.at)); m[k] = (m[k] || 0) + 1; });
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, needle]);
  const shown = list.filter((l) => match(l) && (!day || ymd(new Date(l.at)) === day));
  const dayLabel = day ? new Date(`${day}T00:00:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  return (
    <section>
      <h1>{t('pal_title')}</h1>
      <p className="sub">{t('pal_sub')}</p>
      <Async state={state}>{() => (
        <div className="apx">
          <aside className="apx-side">
            <div className="card">
              <DotCalendar days={days} value={day} onChange={setDay} />
              {day && (
                <div className="apx-day">
                  <span>{dayLabel}</span>
                  <button type="button" className="link-btn" onClick={() => setDay('')}>{t('apf_clear_day')}</button>
                </div>
              )}
            </div>
          </aside>
          <div className="apx-main">
            <div className="card apx-filters">
              <div className="apx-search">
                <Icon name="search" size={17} />
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('pal_search')} aria-label={t('pal_search')} />
              </div>
            </div>
            {shown.length === 0 ? <div className="card"><div className="state">{list.length === 0 ? t('pal_empty') : t('pal_none')}</div></div> : (
              <>
                <p className="apx-count">{t('pal_count', { n: num(shown.length) })}</p>
                <div className="card">
                  {shown.map((l) => (
                    <div className="row" key={l.id}>
                      <div className="res-icon"><Icon name={ICON[l.action] || 'clipboard'} size={20} /></div>
                      <div className="m"><b>{label(l)}</b>{detail(l) ? <small>{detail(l)}</small> : null}</div>
                      <small>{fmtDateTime(l.at)}</small>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}</Async>
    </section>
  );
}
