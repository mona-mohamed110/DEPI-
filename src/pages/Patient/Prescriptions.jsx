
import { useMemo, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import RxCard from '../../components/shell/RxCard.jsx';
import { Async } from '../../components/ui/States.jsx';
import { useAsync } from '../../components/ui/hooks.js';
import { useToast } from '../../components/ui/Toast.jsx';
import { useI18n } from '../../context/I18nContext.jsx';
import * as api from '../../api/patient.js';

export default function Prescriptions() {
  const { t, L, num } = useI18n();
  const { act } = useToast();
  const [tab, setTab] = useState('current');
  const [spec, setSpec] = useState('');
  const [doc, setDoc] = useState('');
  const [sort, setSort] = useState('new');
  const [q, setQ] = useState('');

  const state = useAsync(async () => {
    const [cur, past] = await Promise.all([
      api.getPrescriptions(true),
      api.getPrescriptions(false),
    ]);

    return { cur, past };
  }, []);

  // نقل روشتة بين الحالية والسابقة
  const move = async (rx, toCurrent) => {
    const r = await act(
      () => api.setPrescriptionCurrent(rx.id, toCurrent),
      'rx_moved'
    );

    if (!r) return;

    state.setData((d) => {
      const all = [...d.cur, ...d.past]
        .map((x) =>
          x.id === rx.id ? { ...x, current: toCurrent } : x
        )
        .sort((a, b) => new Date(b.date) - new Date(a.date));

      return {
        cur: all.filter((x) => x.current),
        past: all.filter((x) => !x.current),
      };
    });
  };

  const specOf = (rx) => L(rx.specialty) || '—';
  const docKey = (rx) => rx.doctorId || L(rx.doctor);

  // الأحدث في كل تخصص (من كل الروشتات حالية وسابقة)
  const latestIds = useMemo(() => {
    const m = {};
    [...(state.data?.cur || []), ...(state.data?.past || [])].forEach((rx) => {
      const k = L(rx.specialty) || '—';
      if (!m[k] || new Date(rx.date) > new Date(m[k].date)) m[k] = rx;
    });
    return new Set(Object.values(m).map((x) => x.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.data]);

  const needle = q.trim().toLowerCase();
  const match = (rx) => {
    if (spec && specOf(rx) !== spec) return false;
    if (doc && docKey(rx) !== doc) return false;
    if (!needle) return true;
    const hay = [L(rx.doctor), L(rx.diagnosis), ...(rx.items || []).map((i) => i.name)].join(' ').toLowerCase();
    return hay.includes(needle);
  };
  const order = (a, b) => (sort === 'old' ? 1 : -1) * (new Date(a.date) - new Date(b.date));
  const filtering = !!(spec || doc || needle);
  const clear = () => { setSpec(''); setDoc(''); setQ(''); };

  return (
    <section>
      <h1>{t('rx_title')}</h1>
      <p className="sub">{t('rx_sub')}</p>

      <Async state={state}>
        {(d) => {
          const all = [...d.cur, ...d.past];
          const specs = [];
          all.forEach((rx) => { const k = specOf(rx); const e = specs.find((x) => x.k === k); if (e) e.n += 1; else specs.push({ k, n: 1 }); });
          const docs = [];
          all.filter((rx) => !spec || specOf(rx) === spec).forEach((rx) => { const k = docKey(rx); if (!docs.some((x) => x.k === k)) docs.push({ k, name: L(rx.doctor) }); });
          const curF = d.cur.filter(match).sort(order);
          const pastF = d.past.filter(match).sort(order);
          const list = tab === 'current' ? curF : pastF;

          return (
            <>
              <div className="rxf">
                {specs.length > 1 && (
                  <div className="chips">
                    <button type="button" className={`chip ${spec === '' ? 'on' : ''}`} onClick={() => { setSpec(''); setDoc(''); }}>{t('rxf_all')}<small>{num(all.length)}</small></button>
                    {specs.map((s) => (
                      <button type="button" key={s.k} className={`chip ${spec === s.k ? 'on' : ''}`} onClick={() => { setSpec(s.k); setDoc(''); }}>{s.k}<small>{num(s.n)}</small></button>
                    ))}
                  </div>
                )}
                <div className="rxf-row">
                  <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('rxf_search')} maxLength={80} aria-label={t('rxf_search')} />
                  {docs.length > 1 && (
                    <select value={doc} onChange={(e) => setDoc(e.target.value)} aria-label={t('rxf_doc')}>
                      <option value="">{t('rxf_all_docs')}</option>
                      {docs.map((x) => <option key={x.k} value={x.k}>{x.name}</option>)}
                    </select>
                  )}
                  <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t('rxf_sort')}>
                    <option value="new">{t('rxf_new')}</option>
                    <option value="old">{t('rxf_old')}</option>
                  </select>
                </div>
              </div>

              <div className="tabs">
                <button
                  type="button"
                  className={tab === 'current' ? 'on' : ''}
                  onClick={() => setTab('current')}
                >
                  {t('rx_current')} ({num(curF.length)})
                </button>

                <button
                  type="button"
                  className={tab === 'past' ? 'on' : ''}
                  onClick={() => setTab('past')}
                >
                  {t('rx_past')} ({num(pastF.length)})
                </button>
              </div>

              {list.length === 0 ? (
                <div className="card state">
                  {filtering ? (
                    <>
                      {t('rxf_none')}
                      <div style={{ marginTop: 10 }}><button type="button" className="btn s o" onClick={clear}>{t('rxf_clear')}</button></div>
                    </>
                  ) : t(tab === 'current' ? 'rx_empty_current' : 'rx_empty_past')}
                </div>
              ) : (
                <div className="rx-grid">
                  {list.map((rx) => (
                    <RxCard key={rx.id} rx={rx}>
                      {latestIds.has(rx.id) && specs.length > 0 && <span className="rx-latest"><Icon name="check" size={13} />{t('rxf_latest')}</span>}
                      <button
                        type="button"
                        className="btn s o"
                        onClick={() => move(rx, tab !== 'current')}
                      >
                        <Icon
                          name={tab === 'current' ? 'clock' : 'check'}
                          size={15}
                        />
                        {t(
                          tab === 'current'
                            ? 'rx_move_past'
                            : 'rx_move_current'
                        )}
                      </button>
                    </RxCard>
                  ))}
                </div>
              )}
            </>
          );
        }}
      </Async>
    </section>
  );
}
