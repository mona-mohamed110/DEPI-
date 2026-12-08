import { useEffect, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import Switch from '../../components/ui/Switch.jsx';
import EmergencyQR from '../../components/shell/EmergencyQR.jsx';
import { Async } from '../../components/ui/States.jsx';
import { useAsync } from '../../components/ui/hooks.js';
import { useToast } from '../../components/ui/Toast.jsx';
import { useI18n } from '../../context/I18nContext.jsx';
import * as api from '../../api/patient.js';
import '../../styles/safety.css';

const FIELDS = ['name', 'age', 'gender', 'blood', 'chronic', 'allergies', 'meds', 'contact', 'notes'];

export default function Emergency() {
  const { t } = useI18n();
  const state = useAsync(() => api.getEmergency(), []);
  return (
    <section>
      <h1>{t('em_title')}</h1>
      <p className="sub">{t('em_sub')}</p>
      <Async state={state}>{(d) => <Body d={d} setData={state.setData} />}</Async>
    </section>
  );
}

function Body({ d, setData }) {
  const { t } = useI18n();
  const { act, toast } = useToast();
  const [allergies, setAllergies] = useState(d.allergies || []);
  const [aIn, setAIn] = useState('');
  const [cName, setCName] = useState(d.contactName || '');
  const [cPhone, setCPhone] = useState(d.contactPhone || '');
  const [notes, setNotes] = useState(d.notes || '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setAllergies(d.allergies || []); }, [d.allergies]);

  const url = d.token ? `${window.location.origin}/e/${d.token}` : '';

  const toggle = async (key, v) => {
    const prev = d;
    setData({ ...d, show: { ...d.show, [key]: v } });
    const r = await act(() => api.updateEmergency({ show: { [key]: v } }));
    if (!r) setData(prev); else setData(r);
  };
  const enable = async (v) => {
    const r = await act(() => api.updateEmergency({ enabled: v }), v ? 'em_enabled' : 'em_disabled');
    if (r) setData(r);
  };
  const addAllergy = () => {
    const v = aIn.trim();
    if (v && !allergies.includes(v) && allergies.length < 20) setAllergies([...allergies, v]);
    setAIn('');
  };
  const save = async () => {
    if (cPhone && !/^[0-9+\-\s()]{6,20}$/.test(cPhone)) return setErr(t('em_phone_bad'));
    setErr(''); setBusy(true);
    const pend = aIn.trim();
    const list = pend && !allergies.includes(pend) ? [...allergies, pend] : allergies;
    const r = await act(() => api.updateEmergency({ allergies: list, contactName: cName, contactPhone: cPhone, notes }), 'em_saved');
    setBusy(false);
    if (r) { setData(r); setAIn(''); }
  };
  const regen = async () => {
    if (!window.confirm(t('em_regen_q'))) return;
    const r = await act(() => api.regenerateEmergency(), 'em_regen_done');
    if (r) setData(r);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast(t('em_copied')); } catch { window.prompt('', url); }
  };
  const png = () => {
    const svg = document.getElementById('em-qr-main');
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 1024;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 1024); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, 1024, 1024);
      c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'shefaa-emergency-qr.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  };

  return (
    <div className="em-wrap">
      <div className="card em-qrcard">
        <div className="row">
          <div className="m"><b>{t('em_enable')}</b><small>{t('em_enable_hint')}</small></div>
          <Switch on={!!d.enabled} onChange={enable} label={t('em_enable')} />
        </div>
        {d.enabled && url ? (
          <div className="em-qrbox em-sheet">
            <h2>{t('em_qr')}</h2>
            <EmergencyQR text={url} id="em-qr-main" size={220} />
            <p className="em-scan">{t('em_scan')}</p>
            <div className="btn-row em-actions">
              <a className="btn s o" href={url} target="_blank" rel="noreferrer"><Icon name="eye" size={16} /> {t('em_open')}</a>
              <button type="button" className="btn s o" onClick={copy}><Icon name="clip" size={16} /> {t('em_copy')}</button>
              <button type="button" className="btn s o" onClick={png}><Icon name="download" size={16} /> {t('em_png')}</button>
              <button type="button" className="btn s o" onClick={() => window.print()}><Icon name="file" size={16} /> {t('em_print')}</button>
            </div>
            <p className="em-tip">{t('em_tip')}</p>
            <div className="em-regen"><button type="button" className="btn s o dng" onClick={regen}><Icon name="x" size={16} /> {t('em_regen')}</button><small>{t('em_regen_hint')}</small></div>
          </div>
        ) : <p className="em-off">{t('em_off_note')}</p>}
      </div>

      <div>
        <div className="card">
          <h2>{t('em_show')}</h2>
          <p className="hint">{t('em_show_hint')}</p>
          {FIELDS.map((k) => (
            <div className="row" key={k}>
              <div className="m">{t(`em_f_${k}`)}</div>
              <Switch on={!!d.show?.[k]} onChange={(v) => toggle(k, v)} label={t(`em_f_${k}`)} />
            </div>
          ))}
          <p className="hint">{t('em_blood_note')}</p>
        </div>

        <div className="card" style={{ marginTop: 16 }}>
          <h2>{t('em_data')}</h2>
          <label className="first">{t('em_allergies')}</label>
          <div className="em-tags">
            {allergies.map((a) => (
              <span className="em-tag" key={a}>{a}<button type="button" aria-label="x" onClick={() => setAllergies(allergies.filter((x) => x !== a))}>×</button></span>
            ))}
          </div>
          <div className="em-add">
            <input value={aIn} maxLength={60} placeholder={t('em_allergy_ph')} onChange={(e) => setAIn(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addAllergy(); } }} />
            <button type="button" className="btn s o" onClick={addAllergy}>{t('em_allergy_add')}</button>
          </div>
          <label>{t('em_contact_name')}</label>
          <input value={cName} maxLength={60} onChange={(e) => setCName(e.target.value)} />
          <label>{t('em_contact_phone')}</label>
          <input dir="ltr" inputMode="tel" value={cPhone} maxLength={20} onChange={(e) => setCPhone(e.target.value)} />
          <label>{t('em_notes')}</label>
          <textarea rows={3} maxLength={300} value={notes} placeholder={t('em_notes_ph')} onChange={(e) => setNotes(e.target.value)} />
          {err && <div className="err">{err}</div>}
          <div className="btn-row"><button type="button" className="btn" disabled={busy} onClick={save}>{busy ? t('loading') : t('em_save')}</button></div>
        </div>
      </div>
    </div>
  );
}
