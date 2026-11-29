import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Async } from '../../components/ui/States.jsx';
import { useAsync } from '../../components/ui/hooks.js';
import { useToast } from '../../components/ui/Toast.jsx';
import { useI18n } from '../../context/I18nContext.jsx';
import { useReception } from './ReceptionContext.jsx';
import * as api from '../../api/reception.js';

// طلبات المرضى: تعديل المواعيد وإلغاء الحجز
export default function Requests() {
  const { t, L, num, fmtTime, fmtDay } = useI18n();
  const { act } = useToast();
  const { refresh } = useReception();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') === 'cancel' ? 'cancel' : 'edit';
  const edits = useAsync(() => api.getEditRequests(), []);
  const cancels = useAsync(() => api.getCancelRequests(), []);
  const [q, setQ] = useState('');
  const match = (x) => !q.trim() || `${L(x.name)} ${L(x.doctor)}`.toLowerCase().includes(q.trim().toLowerCase());

  const decideEdit = async (id, ok) => {
    const r = await act(() => api.decideEdit(id, ok), ok ? 'ex_approved' : 'ex_declined');
    if (!r) return;
    edits.setData((l) => l.filter((x) => x.id !== id));
    refresh();
  };
  const decideCancel = async (id, ok) => {
    const r = await act(() => api.decideCancel(id, ok), ok ? 'cx_approved' : 'cx_declined');
    if (!r) return;
    cancels.setData((l) => l.filter((x) => x.id !== id));
    refresh();
  };

  const nEdit = (edits.data || []).length;
  const nCancel = (cancels.data || []).length;

  return (
    <section>
      <h1>{t('rqp_title')}</h1>
      <p className="sub">{t('rqp_sub')}</p>

      <div className="card">
        <div className="filters"><div className="search"><Icon name="search" size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search_ph')} /></div></div>
        <div className="chips" style={{ marginBottom: 10 }}>
          <button type="button" className={`chip ${tab === 'edit' ? 'on' : ''}`} onClick={() => setSp({ tab: 'edit' })}>{t('ex_title')} ({num(nEdit)})</button>
          <button type="button" className={`chip ${tab === 'cancel' ? 'on' : ''}`} onClick={() => setSp({ tab: 'cancel' })}>{t('cx_title')} ({num(nCancel)})</button>
        </div>

        {tab === 'edit' ? (
          <Async state={edits}>{(list) => {
            const rows = list.filter(match);
            return rows.length === 0 ? <div className="state">{t('rqp_empty')}</div> : (
              <>
                <p className="sub" style={{ margin: '0 0 8px' }}>{t('ex_sub')}</p>
                {rows.map((x) => (
                  <div className="queue-row" key={x.id}>
                    <div className="av">{L(x.name).charAt(0)}</div>
                    <div className="m"><b>{L(x.name)}</b><small>{t('ex_from')}: {fmtDay(x.date)} · {fmtTime(x.time)}</small><small>{t('ex_to')}: <b>{fmtDay(x.newDate)} · {fmtTime(x.newTime)}</b></small></div>
                    <div className="act-group">
                      <button type="button" className="btn s" onClick={() => decideEdit(x.id, true)}><Icon name="check" size={15} />{t('ex_approve')}</button>
                      <button type="button" className="btn s o" onClick={() => decideEdit(x.id, false)}><Icon name="x" size={15} />{t('ex_decline')}</button>
                    </div>
                  </div>
                ))}
              </>
            );
          }}</Async>
        ) : (
          <Async state={cancels}>{(list) => {
            const rows = list.filter(match);
            return rows.length === 0 ? <div className="state">{t('rqp_empty')}</div> : (
              <>
                <p className="sub" style={{ margin: '0 0 8px' }}>{t('cx_sub')}</p>
                {rows.map((x) => (
                  <div className="queue-row" key={x.id}>
                    <div className="av">{L(x.name).charAt(0)}</div>
                    <div className="m"><b>{L(x.name)}</b><small>{t('rq_for')}: {fmtDay(x.date)} · {fmtTime(x.time)}</small></div>
                    <div className="act-group">
                      <button type="button" className="btn s" onClick={() => decideCancel(x.id, true)}><Icon name="check" size={15} />{t('cx_approve')}</button>
                      <button type="button" className="btn s o" onClick={() => decideCancel(x.id, false)}><Icon name="x" size={15} />{t('cx_decline')}</button>
                    </div>
                  </div>
                ))}
              </>
            );
          }}</Async>
        )}
      </div>
    </section>
  );
}
