import { useMemo, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { Async } from '../../components/ui/States.jsx';
import { useAsync } from '../../components/ui/hooks.js';
import { useI18n } from '../../context/I18nContext.jsx';
import * as api from '../../api/reception.js';

export default function Patients() {
  const { t, L, fmtTime, fmtDay, fmtDateTime } = useI18n();
  const [tab, setTab] = useState('records');
  const log = useAsync(() => api.getActivity(), []);
  const state = useAsync(() => api.getRecords(), []);
  const [q, setQ] = useState('');
  const [day, setDay] = useState('');
  const filtered = useMemo(() => {
    const k = q.trim().toLowerCase();
    return (state.data || []).filter((p) => (!day || p.date === day) && (!k || [L(p.name), p.phone, L(p.doctor)].some((x) => String(x || '').toLowerCase().includes(k))));
  }, [state.data, q, day, L]);
  return (
    <section>
      <h1>{t('rec_title')}</h1>
      <p className="sub">{t('rec_sub')}</p>
      <div className="chips" style={{ marginBottom: 12 }}>
        <button type="button" className={`chip ${tab === 'records' ? 'on' : ''}`} onClick={() => setTab('records')}>{t('rec_tab_records')}</button>
        <button type="button" className={`chip ${tab === 'activity' ? 'on' : ''}`} onClick={() => setTab('activity')}>{t('rec_tab_activity')}</button>
      </div>
      <div className="card">
        <div className="filters" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
          <div className="search" style={{ flex: '1 1 220px' }}><Icon name="search" size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('rec_search_ph')} /></div>
          <label style={{ margin: 0 }}>{t('th_date')}</label>
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} style={{ width: 'auto' }} />
          {(q || day) && <button type="button" className="btn s o" onClick={() => { setQ(''); setDay(''); }}>{t('rec_clear')}</button>}
        </div>
        {tab === 'activity' ? (
          <Async state={log}>{(rows) => {
            const k = q.trim().toLowerCase();
            const list = rows.filter((r) => (!day || String(r.at).slice(0, 10) === day || new Date(r.at).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }) === day) && (!k || [r.patient, r.actor, r.detail, t(`ral_${r.action}`)].some((x) => String(x || '').toLowerCase().includes(k))));
            return list.length === 0 ? <div className="state">{rows.length === 0 ? t('ral_empty') : t('no_data')}</div> : (
              <div className="scroll"><table>
                <thead><tr><th>{t('ral_when')}</th><th>{t('ral_action')}</th><th>{t('th_name')}</th><th>{t('ral_detail')}</th><th>{t('ral_by')}</th></tr></thead>
                <tbody>{list.map((r) => <tr key={r.id}><td>{fmtDateTime(r.at)}</td><td><b>{t(`ral_${r.action}`)}</b></td><td>{r.patient || '—'}</td><td dir="ltr" style={{ textAlign: 'start' }}>{r.detail || '—'}</td><td>{r.actor || '—'}</td></tr>)}</tbody>
              </table></div>
            );
          }}</Async>
        ) : (
        <Async state={state}>{(all) => { const list = (q || day) ? filtered : all; return list.length === 0 ? <div className="state">{q || day ? t('no_data') : t('rec_empty')}</div> : (
          <div className="scroll"><table>
            <thead><tr><th>{t('th_name')}</th><th>{t('th_phone')}</th><th>{t('th_doctor')}</th><th>{t('th_date')}</th><th>{t('th_time')}</th></tr></thead>
            <tbody>{list.map((p) => (
              <tr key={p.id}>
                <td><b>{L(p.name)}</b></td><td>{p.phone || '—'}</td><td>{L(p.doctor)}</td><td>{p.date ? fmtDay(p.date) : '—'}</td><td>{fmtTime(p.time)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ); }}</Async>
        )}
      </div>
    </section>
  );
}
