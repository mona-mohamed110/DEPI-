import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthPage from '../../components/auth/AuthPage.jsx';
import Icon from '../../components/Icon.jsx';
import { useI18n } from '../../context/I18nContext.jsx';
import { checkFile } from '../../api/security.js';
import { resubmitInfo, resubmit } from '../../api/auth.js';
import { SPECIALTIES } from '../../config/catalog.js';

const digits = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

// صفحة تعديل البيانات بعد رفض الترخيص: يصل لها الطبيب/المعمل تلقائياً عند تسجيل الدخول
function Form() {
  const { t, lang } = useI18n();
  const loc = useLocation();
  const nav = useNavigate();
  const token = loc.state?.token;
  const certInput = useRef(null);
  const [info, setInfo] = useState(null);
  const [f, setF] = useState({ phone: '', license: '', specialty: 'sp_internal', specialtyOther: '', labName: '', note: '' });
  const [cert, setCert] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    resubmitInfo(token).then((r) => {
      if (!alive) return;
      setInfo(r);
      const listed = SPECIALTIES.some((s) => s.id === r.specialty && s.id !== 'sp_other');
      setF((x) => ({ ...x, phone: r.phone || '', license: r.license || '', labName: r.role === 'lab' ? r.name : '', specialty: r.role === 'doctor' ? (listed ? r.specialty : (r.specialty ? 'sp_other' : 'sp_internal')) : x.specialty, specialtyOther: r.role === 'doctor' && r.specialty && !listed ? r.specialty : '' }));
    }).catch(() => alive && setErr(t('rs_expired')));
    return () => { alive = false; };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!token) return <Navigate to="/login" replace />;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!info) return;
    if (f.license.trim().length < 4) return setErr(t('rg_err_license'));
    if (f.phone && !/^\d{11}$/.test(digits(f.phone))) return setErr(t('rg_err_phone'));
    if (cert) { const bad = checkFile(cert, { maxBytes: 4 * 1024 * 1024, exts: ['pdf', 'png', 'jpg', 'jpeg', 'webp'] }); if (bad) return setErr(t(bad === 'size' ? 'err_file_too_big' : 'err_file_type')); }
    const extra = info.role === 'lab' ? f.labName.trim() : f.specialty === 'sp_other' ? f.specialtyOther.trim() : f.specialty;
    setErr(''); setBusy(true);
    try {
      await resubmit(token, { license: f.license.trim(), phone: digits(f.phone), extra, note: f.note.trim(), certificate: cert || undefined });
      setDone(true);
    } catch (x) {
      setErr(x.code === 'session_expired' ? t('rs_expired') : t(`err_${x.code}`) !== `err_${x.code}` ? t(`err_${x.code}`) : t('error'));
      setBusy(false);
    }
  };

  if (done) {
    return (
      <>
        <h1>{t('rs_done')}</h1>
        <div className="ok-msg">{t('rs_done_sub')}</div>
        <p className="auth-foot"><Link to="/login" className="link" onClick={() => nav('/login', { replace: true })}>{t('nav_login')}</Link></p>
      </>
    );
  }

  return (
    <>
      <h1>{t('rs_title')}</h1>
      <p className="auth-sub">{t('rs_sub')}</p>
      {loc.state?.reason && <div className="err" role="alert"><b>{t('rs_reason')}</b> {loc.state.reason}</div>}
      <form onSubmit={submit} noValidate>
        <div className="auth-grid">
          {info?.role === 'lab' && <div className="full"><label htmlFor="rs-lab">{t('rg_lab_name')}</label><input id="rs-lab" value={f.labName} maxLength={80} onChange={set('labName')} /></div>}
          {info?.role === 'doctor' && <div className={f.specialty === 'sp_other' ? '' : 'full'}><label htmlFor="rs-sp">{t('rg_specialty')}</label><select id="rs-sp" value={f.specialty} onChange={set('specialty')}>{SPECIALTIES.map((s) => <option key={s.id} value={s.id}>{lang === 'ar' ? s.ar : s.en}</option>)}</select></div>}
          {info?.role === 'doctor' && f.specialty === 'sp_other' && <div><label htmlFor="rs-sp-o">{t('rg_sp_other_ph')}</label><input id="rs-sp-o" value={f.specialtyOther} maxLength={60} onChange={set('specialtyOther')} /></div>}
          <div><label htmlFor="rs-phone">{t('rg_phone')}</label><input id="rs-phone" dir="ltr" inputMode="tel" maxLength={11} value={f.phone} onChange={(e) => setF((x) => ({ ...x, phone: digits(e.target.value).replace(/\D/g, '').slice(0, 11) }))} /></div>
          <div><label htmlFor="rs-lic">{t('rg_license')}</label><input id="rs-lic" dir="ltr" value={f.license} maxLength={40} onChange={set('license')} /></div>
        </div>
        <div className="cert-box">
          <label>{t('rg_cert')}</label>
          <input ref={certInput} type="file" accept="image/*,application/pdf" hidden onChange={(e) => { setCert(e.target.files?.[0] || null); e.target.value = ''; }} />
          <button type="button" className="cert-pick" onClick={() => certInput.current?.click()}>
            <Icon name={cert || info?.certificateName ? 'file' : 'upload'} size={20} /><span dir="auto">{cert ? cert.name : info?.certificateName ? `${info.certificateName} — ${t('rs_cert_keep')}` : t('rg_cert_pick')}</span>
          </button>
          <small>{t('rg_cert_hint')}</small>
        </div>
        <label htmlFor="rs-note" style={{ marginTop: 12 }}>{t('rs_note')}</label>
        <textarea id="rs-note" rows={3} maxLength={300} value={f.note} onChange={set('note')} placeholder={t('rs_note_ph')} />
        {err && <div className="err" role="alert">{err}</div>}
        <button type="submit" className="btn lg wide" disabled={busy || !info}>{busy ? t('rg_ing') : t('rs_btn')}</button>
      </form>
      <p className="auth-foot"><Link to="/login" className="link">{t('nav_login')}</Link></p>
    </>
  );
}

export default function Resubmit() { return <AuthPage><Form /></AuthPage>; }
