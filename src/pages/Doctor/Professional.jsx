import { useEffect, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import LocationPicker from '../../components/ui/LocationPicker.jsx';
import { specName } from '../../config/catalog.js';
import { Async } from '../../components/ui/States.jsx';
import { useAsync } from '../../components/ui/hooks.js';
import { useToast } from '../../components/ui/Toast.jsx';
import { useI18n } from '../../context/I18nContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { safeUrl } from '../../api/security.js';
import * as api from '../../api/doctor.js';

export default function Professional() {
  const { t, L, lang } = useI18n();
  const { user } = useAuth();
  const { act } = useToast();

  const state = useAsync(() => api.getProfessional(), []);
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (state.data) {
      setForm({
        license: state.data.license || '',
        specialty: state.data.specialty || '',
        followUpDays: state.data.followUpDays || 14,
        feeExam: state.data.fees?.exam ?? '',
        feeUrgent: state.data.fees?.urgent ?? '',
        feeFollow: state.data.fees?.followUp ?? '',
        clinic: L(state.data.clinic || ''),
        address: L(state.data.address || ''),
      });
    }
  }, [state.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key) => (e) => {
    setForm((prev) => ({
      ...prev,
      [key]: e.target.value,
    }));
  };

  const save = async () => {
    const result = await act(
      () => api.saveProfessional({ license: form.license, followUpDays: form.followUpDays, clinic: form.clinic, address: form.address, fees: { exam: form.feeExam, urgent: form.feeUrgent, followUp: form.feeFollow } }),
      'saved_prof'
    );

    if (result) {
      const num = (v) => (v === '' || v === null || v === undefined ? undefined : Number(v));
      const fees = result.fees || {
        exam: num(form.feeExam), urgent: num(form.feeUrgent), followUp: num(form.feeFollow),
      };
      state.setData((prev) => ({
        ...prev,
        ...form,
        fees,
      }));
    }
  };

  return (
    <section>
      <h1>{t('prof_title')}</h1>
      <p className="sub">{t('prof_sub')}</p>

      <Async state={state}>
        {(p) =>
          form && (
            <div className="grid g2">
              {/* البيانات المهنية */}
              <div className="card">
                <div className="row" style={{ border: 0 }}>
                  <div
                    className="av"
                    style={{
                      width: 56,
                      height: 56,
                      fontSize: 24,
                    }}
                  >
                    {L(user?.name || '').trim().charAt(0)}
                  </div>

                  <div className="m">
                    <b style={{ fontSize: 18 }}>
                      {L(user?.name || '')}
                    </b>
                    <small>{specName(form.specialty, lang)}</small>
                  </div>

                  <span className="badge ok">
                    <Icon name="check" size={14} />
                    {t('licensed')}
                  </span>
                </div>

                <label>{t('license_no')}</label>
                <input
                  value={form.license}
                  onChange={set('license')}
                  dir="ltr"
                />

                <label>{t('specialty')}</label>
                <input value={specName(p.specialty, lang)} disabled readOnly />
                <p className="sub" style={{ margin: '4px 0 0', fontSize: 13 }}>{t('sp_locked')}</p>

                <label>{t('vt_follow_days')}</label>
                <input type="number" min="1" max="365" dir="ltr" value={form.followUpDays} onChange={set('followUpDays')} />
                <p className="sub" style={{ margin: '4px 0 0', fontSize: 13 }}>{t('vt_follow_hint')}</p>

                <h2 style={{ marginTop: 20 }}>{t('fee_title')}</h2>
                <p className="sub" style={{ margin: '0 0 4px', fontSize: 13 }}>{t('fee_hint')}</p>
                {[['feeExam', 'fee_exam'], ['feeUrgent', 'fee_urgent'], ['feeFollow', 'fee_follow']].map(([k, l]) => (
                  <div key={k}>
                    <label>{t(l)} ({t('fee_cur')})</label>
                    <input type="number" min="0" max="1000000" step="any" inputMode="decimal" dir="ltr" placeholder={t('fee_ph')} value={form[k]} onChange={set(k)} />
                  </div>
                ))}

                <label>{t('clinic_name')}</label>
                <input
                  value={form.clinic}
                  onChange={set('clinic')}
                />

                <label>{t('address')}</label>
                <input
                  value={form.address}
                  onChange={set('address')}
                />

                <div className="btn-row">
                  <button
                    type="button"
                    className="btn"
                    onClick={save}
                  >
                    {t('save')}
                  </button>
                </div>
              </div>

              {/* الترخيص المعتمد - عرض فقط */}
              <div className="card">
                <h2>{t('license_file')}</h2>

                <p className="sub" style={{ margin: '0 0 10px' }}>
                  الترخيص الذي تم رفعه أثناء التسجيل واعتماده من الإدارة.
                  لا يمكن تغييره من هذه الصفحة.
                </p>

                {p.licenseFile &&
                safeUrl(p.licenseFile.dataUrl) ? (
                  <div className="viewer">
                    {p.licenseFile.type === 'application/pdf' ? (
                      <iframe
                        title={p.licenseFile.name || 'License'}
                        src={p.licenseFile.dataUrl}
                      />
                    ) : (
                      <img
                        src={p.licenseFile.dataUrl}
                        alt={p.licenseFile.name || 'License'}
                      />
                    )}
                  </div>
                ) : (
                  <div className="viewer state">
                    <Icon name="file" size={34} />
                    <div>لا توجد صورة ترخيص محفوظة</div>
                  </div>
                )}

                <p className="sub" style={{ marginTop: 10 }}>
                  <Icon name="info" size={15} />
                  لتحديث الترخيص، يرجى التواصل مع إدارة النظام.
                </p>

                <LocationPicker height={260} />

                <p
                  className="sub"
                  style={{ margin: '10px 0 0' }}
                >
                  <Icon name="mapPin" size={15} />
                  {t('map_note')}
                </p>
              </div>
            </div>
          )
        }
      </Async>
    </section>
  );
}