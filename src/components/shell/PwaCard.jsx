import { useEffect, useState } from 'react';
import { useI18n } from '../../context/I18nContext.jsx';
import { useToast } from '../ui/Toast.jsx';
import * as pwa from '../../utils/pwa.js';

// تثبيت التطبيق + إشعارات الجهاز (للمريض)
export default function PwaCard() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [, tick] = useState(0);
  const [on, setOn] = useState(pwa.notifEnabled());
  useEffect(() => pwa.onPwaChange(() => tick((n) => n + 1)), []);

  const standalone = pwa.isStandalone();
  const perm = pwa.notifPermission();

  const install = async () => { await pwa.promptInstall(); tick((n) => n + 1); };
  const enable = async () => { const p = await pwa.enableNotifications(); setOn(p === 'granted'); if (p === 'granted') pwa.showSystemNotification(t('pwa_test_title'), t('pwa_test_body'), '/', 'test'); else tick((n) => n + 1); };
  const disable = () => { pwa.disableNotifications(); setOn(false); toast(t('pwa_notif_off')); };

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2>{t('pwa_title')}</h2>
      <p className="pwa-note">{t('pwa_sub')}</p>

      <div className="pwa-row">
        <div className="m">{standalone ? <span className="pwa-ok">{t('pwa_installed')}</span> : t('pwa_install')}</div>
        {!standalone && pwa.canPromptInstall() && <button type="button" className="btn s" onClick={install}>{t('pwa_install')}</button>}
      </div>
      {!standalone && !pwa.canPromptInstall() && <p className="pwa-note">{pwa.isIOS() ? t('pwa_ios') : t('pwa_unavail')}</p>}

      <div className="pwa-row">
        <div className="m">{t('pwa_notif')}: {on ? <span className="pwa-ok">{t('pwa_notif_on')}</span> : t('pwa_notif_off')}</div>
        {perm !== 'unsupported' && perm !== 'denied' && (on
          ? <button type="button" className="btn s o" onClick={disable}>{t('pwa_notif_disable')}</button>
          : <button type="button" className="btn s" onClick={enable}>{t('pwa_notif_enable')}</button>)}
      </div>
      {perm === 'denied' && <p className="pwa-note">{t('pwa_notif_blocked')}</p>}
      {perm === 'unsupported' && <p className="pwa-note">{t('pwa_notif_unsupported')}</p>}
      <p className="pwa-note">{t('pwa_notif_note')}</p>
    </div>
  );
}
