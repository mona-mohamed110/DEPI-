import { Link } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Async } from '../../components/ui/States.jsx';
import { useAsync } from '../../components/ui/hooks.js';
import { useI18n } from '../../context/I18nContext.jsx';
import { getMedications } from '../../api/patient.js';
import '../../styles/safety.css';

// كل الأدوية الحالية من كل الأطباء + تنبيه عند تكرار المادة الفعّالة
export default function Medications() {
  const { t, L, num, fmtDate } = useI18n();
  const state = useAsync(() => getMedications(), []);

  return (
    <section>
      <h1>{t('md_title')}</h1>
      <p className="sub">{t('md_sub')}</p>
      <Async state={state}>{(d) => {
        const items = d.items || [];
        const warnings = d.warnings || [];
        return (
          <>
            {items.length > 0 && (
              <div className="md-meta">
                <span>{t('md_count', { n: num(items.length) })}</span>
                {(d.doctors || 0) > 1 && <span>{t('md_docs', { n: num(d.doctors) })}</span>}
              </div>
            )}

            {warnings.length > 0 && (
              <div className="md-warn" role="alert">
                <h2><Icon name="alert" size={20} /> {t('md_warn_title')}</h2>
                {warnings.map((w) => (
                  <div className="md-warn-item" key={`${w.kind}-${w.ingredient}`}>
                    <b>{t(w.kind === 'same' ? 'md_warn_same' : 'md_warn_overlap', { x: w.ingredient })}</b>
                    <ul>
                      {w.entries.map((e, i) => (
                        <li key={i}>
                          <span>{L(e.drug)}{e.dose ? ` — ${L(e.dose)}` : ''}</span>
                          <small>{t('md_by', { name: L(e.doctor) })} · {fmtDate(e.date)}</small>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <p>{t('md_warn_note')}</p>
              </div>
            )}

            {items.length === 0 ? (
              <div className="card state">
                {t('md_empty')}
                <div style={{ marginTop: 10 }}><Link className="btn s o" to="/patient/prescriptions">{t('md_go_rx')}</Link></div>
              </div>
            ) : (
              <div className="md-grid">
                {items.map((m, i) => (
                  <div className={`card md-card${m.flagged ? ' flag' : ''}`} key={`${m.rxId}-${i}`}>
                    <div className="md-top">
                      <span className="md-ic"><Icon name="pill" size={20} /></span>
                      <b>{L(m.drug)}</b>
                      {m.flagged && <span className="md-tag">{t('md_flag')}</span>}
                    </div>
                    {m.sci && <div className="md-sci" dir="ltr">{m.sci}</div>}
                    <dl>
                      {m.dose ? <><dt>{t('md_dose')}</dt><dd>{L(m.dose)}</dd></> : null}
                      {m.duration ? <><dt>{t('md_duration')}</dt><dd>{L(m.duration)}</dd></> : null}
                    </dl>
                    <small className="md-by">{t('md_by', { name: L(m.doctor) })} · {fmtDate(m.date)}</small>
                  </div>
                ))}
              </div>
            )}
          </>
        );
      }}</Async>
    </section>
  );
}
