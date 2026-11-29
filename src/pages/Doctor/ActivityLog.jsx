import { useMemo, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { Async } from '../../components/ui/States.jsx';
import { useAsync } from '../../components/ui/hooks.js';
import { useI18n } from '../../context/I18nContext.jsx';
import DotCalendar, { ymd } from '../../components/ui/DotCalendar.jsx';
import * as api from '../../api/doctor.js';

const ICON = {
  add_test: 'plus', delete_test: 'x', edit_profile: 'edit', add_history: 'plus', edit_history: 'edit', delete_history: 'x',
  add_report: 'upload', delete_report: 'x', add_result: 'upload', edit_result: 'edit', delete_result: 'x', edit_rx: 'pill',
  open_file: 'eye', save_exam: 'clipboardPlus', update_professional: 'badge', upload_license: 'upload', delete_license: 'x',
  add_staff: 'users', edit_staff: 'users', remove_staff: 'users', update_schedule: 'calendar',
};

export default function ActivityLog() {
  const { t, num, locale, fmtDateTime } = useI18n();
  const state = useAsync(() => api.getActivityLog(), []);
  const [day, setDay] = useState('');
  const [q, setQ] = useState('');
  const list = state.data || [];
  const needle = q.trim().toLowerCase();
  const label = (l) => t(`dal_${l.action}`);
  const detail = (l) => [l.patient ? `${t('dal_patient')}: ${l.patient}` : '', l.detail].filter(Boolean).join(' · ');
  const match = (l) => !needle || `${label(l)} ${l.patient || ''} ${l.detail || ''}`.toLowerCase().includes(needle);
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
      <h1>{t('dal_title')}</h1>
      <p className="sub">{t('dal_sub')}</p>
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
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('dal_search')} aria-label={t('dal_search')} />
              </div>
            </div>
            {shown.length === 0 ? <div className="card"><div className="state">{list.length === 0 ? t('dal_empty') : t('dal_none')}</div></div> : (
              <>
                <p className="apx-count">{t('dal_count', { n: num(shown.length) })}</p>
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
