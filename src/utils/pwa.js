// تثبيت التطبيق (PWA) وإشعارات النظام — بدون أي مكتبة خارجية
const KEY = 'shefaa_sysnotif';
let deferred = null;
const subs = new Set();
const emit = () => subs.forEach((f) => f());

export function registerSW() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; emit(); });
}

export const isStandalone = () => {
  try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch { return false; }
};
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent || '');
export const canPromptInstall = () => !!deferred;
export async function promptInstall() {
  if (!deferred) return false;
  deferred.prompt();
  const r = await deferred.userChoice.catch(() => null);
  deferred = null; emit();
  return r?.outcome === 'accepted';
}
export const onPwaChange = (f) => { subs.add(f); return () => subs.delete(f); };

export const notifSupported = () => typeof Notification !== 'undefined';
export const notifPermission = () => (notifSupported() ? Notification.permission : 'unsupported');
export const notifEnabled = () => {
  try { return notifPermission() === 'granted' && localStorage.getItem(KEY) === '1'; } catch { return false; }
};
export async function enableNotifications() {
  if (!notifSupported()) return 'unsupported';
  const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  try { localStorage.setItem(KEY, p === 'granted' ? '1' : '0'); } catch { /* ignore */ }
  return p;
}
export function disableNotifications() { try { localStorage.setItem(KEY, '0'); } catch { /* ignore */ } }

export async function showSystemNotification(title, body, url = '/patient/appointments', tag) {
  if (!notifEnabled()) return false;
  const opts = { body, icon: '/icon-192.png', badge: '/icon-192.png', tag, data: { url }, dir: document.documentElement.dir || 'auto', lang: document.documentElement.lang || undefined };
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg?.showNotification) { await reg.showNotification(title, opts); return true; }
    new Notification(title, opts); return true;
  } catch { return false; }
}
