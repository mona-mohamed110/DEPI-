import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import BrandLogo from '../../components/BrandLogo.jsx';
import HomeShell from '../../components/home/HomeShell.jsx';
import { useI18n } from '../../context/I18nContext.jsx';
import { usePrefs } from '../../context/PrefsContext.jsx';
import { safety } from '../../i18n/safety.js';
import { getPublicEmergency } from '../../api/public.js';
import '../../styles/safety.css';

// صفحة عامة بدون تسجيل دخول يفتحها المسعف من رمز QR
function Card() {
  const { token } = useParams();
  const { t, L, num } = useI18n();
  const { lang, setLang } = usePrefs();
  const [d, setD] = useState(null);
  const [st, setSt] = useState('loading');
  const load = useCallback(() => {
    setSt('loading');
    getPublicEmergency(token).then((r) => { setD(r); setSt('ok'); }).catch((e) => setSt(e?.status === 404 || e?.code === 'not_found' ? 'nf' : 'err'));
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const has = d && (d.name || d.age != null || d.gender || d.blood || d.chronic?.length || d.allergies?.length || d.meds?.length || d.contact || d.notes);
  return (
    <main className="ec-main">
      <div className="ec-card">
        <div className="ec-head">
          <BrandLogo className="ec-logo" alt="SHEFAA" />
          <h1>{t('ep_title')}</h1>
          <button type="button" className="ec-lang" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'EN' : 'عربي'}</button>
        </div>
        {st === 'loading' && <p className="ec-msg">{t('ep_loading')}</p>}
        {st === 'nf' && <div className="ec-msg"><b>{t('ep_notfound')}</b><p>{t('ep_notfound_sub')}</p></div>}
        {st === 'err' && <div className="ec-msg"><p>{t('ep_notfound_sub')}</p><button type="button" className="btn" onClick={load}>{t('ep_retry')}</button></div>}
        {st === 'ok' && d && (
          <>
            {d.name && <h2 className="ec-name">{L(d.name)}</h2>}
            <div className="ec-top">
              {d.blood && <div className="ec-blood"><small>{t('ep_blood')}</small><b dir="ltr">{d.blood}</b></div>}
              {d.age != null && <div><small>{t('ep_age')}</small><b>{t('ep_years', { n: num(d.age) })}</b></div>}
              {d.gender && <div><small>{t('ep_gender')}</small><b>{t(d.gender === 'male' ? 'ep_male' : 'ep_female')}</b></div>}
            </div>
            {d.allergies?.length > 0 && <div className="ec-sec ec-danger"><h3>{t('ep_allergies')}</h3><div className="em-tags">{d.allergies.map((a) => <span className="em-tag" key={a}>{a}</span>)}</div></div>}
            {d.chronic?.length > 0 && <div className="ec-sec"><h3>{t('ep_chronic')}</h3><ul>{d.chronic.map((c, i) => <li key={i}>{L(c)}</li>)}</ul></div>}
            {d.meds?.length > 0 && <div className="ec-sec"><h3>{t('ep_meds')}</h3><ul>{d.meds.map((m, i) => <li key={i}>{L(m.name)}{m.dose ? <small> — {L(m.dose)}</small> : null}</li>)}</ul></div>}
            {d.notes && <div className="ec-sec"><h3>{t('ep_notes')}</h3><p>{d.notes}</p></div>}
            {d.contact && <div className="ec-sec"><h3>{t('ep_contact')}</h3><p>{d.contact.name}</p>{d.contact.phone && <a className="btn ec-call" dir="ltr" href={`tel:${d.contact.phone.replace(/[^0-9+]/g, '')}`}>{t('ep_call')} {d.contact.phone}</a>}</div>}
            {!has && <p className="ec-msg">{t('ep_none')}</p>}
            <p className="ec-foot">{t('ep_foot')}</p>
          </>
        )}
        <div className="ec-brand"><BrandLogo className="ec-logo-s" alt="" /><span>{t('ep_by')}</span></div>
      </div>
    </main>
  );
}

export default function EmergencyCard() {
  return <HomeShell dict={safety} className="ec-app"><Card /></HomeShell>;
}
