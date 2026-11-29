import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmForm from '../../components/ui/ConfirmForm.jsx';
import Icon from '../../components/Icon.jsx';
import DotCalendar from '../../components/ui/DotCalendar.jsx';
import { Async } from '../../components/ui/States.jsx';
import { useAsync } from '../../components/ui/hooks.js';
import { useToast } from '../../components/ui/Toast.jsx';
import { useI18n } from '../../context/I18nContext.jsx';
import { useReception } from './ReceptionContext.jsx';
import * as api from '../../api/reception.js';

const FILTERS = ['all', 'not-arrived', 'arrived', 'in-exam', 'ended'];
const ACTIONS = [['arrived', 'arrived'], ['in-exam', 'inExam'], ['ended', 'ended']];

export default function Dashboard() {
  const { t, L, num, fmtTime, fmtDay } = useI18n();
  const { act } = useToast();
  const [date, setDate] = useState('');   // فارغ = اليوم الحالي
  const [calOpen, setCalOpen] = useState(false);
  const calRef = useRef(null);
  const state = useAsync(() => api.getQueue(date), [date]);
  const days = useAsync(() => api.getQueueDays(), []);
  const readOnly = !!state.data?.readOnly;
  const shownDate = state.data?.date || date;
  useEffect(() => {
    if (!calOpen) return undefined;
    const off = (e) => { if (calRef.current && !calRef.current.contains(e.target)) setCalOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [calOpen]);
  const reqs = useAsync(() => api.getRequests(), []);
  const { refresh, edits: nEdits, cancels: nCancels } = useReception();
  const [f, setF] = useState('all');
  const [rej, setRej] = useState(null); // { id, reason } — رفض طلب مع سبب اختياري
  const [q, setQ] = useState('');

  const change = async (id, status) => {
    const r = await act(() => api.setQueueStatus(id, status));
    if (r) state.setData((d) => ({ ...d, rows: d.rows.map((x) => (x.id === r.id ? { ...x, ...r, missed: false } : x)) }));
  };
  // قبول/رفض طلب حجز جاي من مريض (القبول بيضيفه للطابور وعند الدكتور)
  const decide = async (id, ok, reason) => {
    const r = await act(() => (ok ? api.acceptRequest(id) : api.rejectRequest(id, reason)), ok ? 'rq_accepted' : 'rq_rejected');
    if (!r) return;
    setRej(null);
    reqs.setData((l) => l.filter((x) => x.id !== id));
    refresh();
    if (ok) { state.reload(); days.reload(); }
  };
  const rowsAll = state.data?.rows || [];
  const list = useMemo(() => rowsAll.filter((i) => (f === 'all' || i.status === f) && `${L(i.name)} ${L(i.doctor)}`.toLowerCase().includes(q.trim().toLowerCase())), [state.data, f, q, L]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = (s) => rowsAll.filter((i) => i.status === s).length;

  return (
    <section>
      <h1>{t('title')}</h1>
      <p className="sub">{t('subtitle')}</p>
      <Async state={reqs}>{(rq) => rq.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2>{t('rq_title')} ({num(rq.length)})</h2>
          <p className="sub" style={{ margin: '0 0 8px' }}>{t('rq_sub')}</p>
          {rq.map((x) => (
            <div key={x.id}>
            <div className="queue-row">
              <div className="av">{L(x.name).charAt(0)}</div>
              <div className="m"><b>{L(x.name)}</b><small>{t('rq_for')}: {fmtDay(x.date)} · {fmtTime(x.time)}</small></div>
              {x.visitType && <span className={`vt-badge ${x.visitType}`}>{t(`visit_${x.visitType}`)}</span>}
              <div className="act-group">
                <button type="button" className="btn s" onClick={() => decide(x.id, true)}><Icon name="check" size={15} />{t('rq_accept')}</button>
                <button type="button" className="btn s o dg" onClick={() => setRej({ id: x.id, reason: '' })}><Icon name="x" size={15} />{t('rq_reject')}</button>
              </div>
            </div>
            {rej?.id === x.id && (
              <ConfirmForm message={t('rq_reject_ask')} confirmLabel={t('rq_reject')} onConfirm={() => decide(x.id, false, rej.reason)} onCancel={() => setRej(null)}>
                <input value={rej.reason} maxLength={200} onChange={(e) => setRej({ ...rej, reason: e.target.value })} placeholder={t('rq_reject_reason')} aria-label={t('rq_reject_reason')} style={{ flex: 1, minWidth: 180 }} />
              </ConfirmForm>
            )}
            </div>
          ))}
        </div>
      )}</Async>
      <Async state={state}>{(res) => (
        <>
          <div className="grid g6">
            {[['total', res.rows.length, 'layers', 'mu'], ['arrived', c('arrived'), 'inbox', 'wn'], ['inExam', c('in-exam'), 'stethoscope', ''], ['ended', c('ended'), 'checkc', 'ok']].map(([k, v, ic, tone]) => (
              <div className="card stat" key={k}><div className={`tile ${tone}`}><Icon name={ic} size={22} /></div><span>{t(k)}</span><b>{num(v)}</b></div>
            ))}
            {[['rq_edit_stat', nEdits, 'edit', 'wn', 'edit'], ['rq_cancel_stat', nCancels, 'x', 'dg', 'cancel']].map(([k, v, ic, tone, tab]) => (
              <Link className="card stat stat-link" key={k} to={`/reception/requests?tab=${tab}`}><div className={`tile ${tone}`}><Icon name={ic} size={22} /></div><span>{t(k)}</span><b>{num(v)}</b></Link>
            ))}
          </div>
          <div className="card" style={{ marginTop: 16 }}>
            <div className="filters" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <div className="search" style={{ flex: '1 1 240px' }}><Icon name="search" size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search_ph')} /></div>
              <div className="qcal" ref={calRef}>
                <button type="button" className="btn o" onClick={() => setCalOpen((o) => !o)} aria-expanded={calOpen}>
                  <Icon name="calendar" size={16} />{shownDate ? fmtDay(shownDate) : ''}
                  {date && <span className="qcal-x" role="button" tabIndex={0} aria-label={t('qc_today')} onClick={(e) => { e.stopPropagation(); setDate(''); setCalOpen(false); }}>×</span>}
                </button>
                {calOpen && (
                  <div className="qcal-pop card">
                    <DotCalendar days={days.data || {}} value={date} onChange={(v) => { setDate(v); setCalOpen(false); }} />
                    <button type="button" className="btn s o" style={{ marginTop: 8, width: '100%' }} onClick={() => { setDate(''); setCalOpen(false); }}>{t('qc_today')}</button>
                  </div>
                )}
              </div>
            </div>
            {readOnly && <div className="note" style={{ margin: '10px 0' }}><Icon name="lock" size={16} /><span>{t('qc_readonly')}</span></div>}
            <div className="chips" style={{ marginBottom: 10 }}>{FILTERS.map((k) => <button type="button" key={k} className={`chip ${f === k ? 'on' : ''}`} onClick={() => setF(k)}>{k === 'all' ? t('f_all') : t(`st_${k}`)}</button>)}</div>
            {list.length === 0 ? <div className="state">{t('no_data')}</div> : list.map((i) => (
              <div className="queue-row" key={i.id}>
                <div className="av">{L(i.name).charAt(0)}</div>
                <div className="m"><b>{L(i.name)}</b><small>{L(i.doctor)}</small></div>
                {i.visitType && <span className={`vt-badge ${i.visitType}`}>{t(`visit_${i.visitType}`)}</span>}
                <span className="time-tag">{i.date ? `${fmtDay(i.date)} · ` : ''}{fmtTime(i.time)}</span>
                {i.missed ? <span className="st missed">{t('qc_missed')}</span> : <span className={`st ${i.status}`}>{t(`st_${i.status}`)}</span>}
                {!readOnly && <div className="act-group">
                  {ACTIONS.map(([s, k]) => <button type="button" key={s} className={`btn s ${i.status === s ? '' : 'o'}`} onClick={() => change(i.id, s)}>{t(k)}</button>)}
                </div>}
              </div>
            ))}
          </div>
        </>
      )}</Async>
    </section>
  );
}
