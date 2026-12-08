import { Fragment, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { I18nProvider, useI18n } from '../../context/I18nContext.jsx';
import { usePrefs } from '../../context/PrefsContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { ToastProvider, ToastView } from '../ui/Toast.jsx';
import SettingsMenu from './SettingsMenu.jsx';
import Icon from '../Icon.jsx';
import BrandLogo from '../BrandLogo.jsx';
import Avatar from '../ui/Avatar.jsx';
import NotificationBell from './NotificationBell.jsx';
import AlertNotifier from './AlertNotifier.jsx';

// الهيكل المشترك لكل اللوحات (lab / patient / doctor / reception / admin): سايدبار + محتوى + توست
// root: اسم الكلاس الجذري لكل جزء (مثلاً lab-app) — كل جزء له ملف CSS خاص به
function Frame({ root, items, links, badges = {}, children }) {
  const { t, L, num } = useI18n();
  const { theme, lang } = usePrefs();
  const { user, avatar } = useAuth();
  const name = L(user?.name);
  // قائمة الموبايل: مخفية افتراضياً وتُفتح بزر الثلاث شرطات
  const [open, setOpen] = useState(false);
  // الجداول على الموبايل تصبح بطاقات: نكتب اسم العمود في كل خلية (data-label) ليعرضه الـ CSS
  const mainRef = useRef(null);
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return undefined;
    let raf = 0;
    const label = () => {
      el.querySelectorAll('table').forEach((tb) => {
        const heads = [...tb.querySelectorAll('thead th')].map((h) => h.textContent.trim());
        if (!heads.length) return;
        tb.classList.add('rt');
        tb.querySelectorAll('tbody tr').forEach((tr) => {
          [...tr.children].forEach((td, i) => {
            if (td.tagName !== 'TD') return;
            if (heads[i] && td.dataset.label !== heads[i]) td.dataset.label = heads[i];
          });
        });
      });
    };
    const sched = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(label); };
    const mo = new MutationObserver(sched);
    mo.observe(el, { childList: true, subtree: true });
    label();
    return () => { mo.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);
  return (
    <div className={`app-root ${root}`} data-theme={theme} dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <button type="button" className="nav-toggle" aria-label={t('menu') !== 'menu' ? t('menu') : 'Menu'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {root === 'patient-app' ? <NotificationBell /> : <AlertNotifier />}
      <div className={`side-backdrop${open ? ' open' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside className={`side${open ? ' open' : ''}`} onClick={(e) => { if (e.target.closest && e.target.closest('a')) setOpen(false); }}>
        <div className="logo">
          <BrandLogo />
          <div className={`side-av${avatar ? '' : ' no-img'}`} style={{ display: 'flex', justifyContent: 'center', margin: '8px 0' }}><Avatar name={name} src={avatar} size={56} /></div>
          {name && <div className="user" title={name}>{name}</div>}
        </div>
        <nav className="nav" aria-label="main">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'on' : '')}>
              <Icon name={i.icon} /><span>{t(i.key)}</span>
              {badges[i.key] > 0 && <b className="tag">{num(badges[i.key])}</b>}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot"><SettingsMenu links={links} /></div>
      </aside>
      <main className="main" ref={mainRef}>{children}</main>
      <ToastView />
    </div>
  );
}

export default function DashShell({ root, dict, items, links, useBadges, Provider = Fragment, children }) {
  return (
    <I18nProvider dict={dict}>
      <ToastProvider>
        <Provider>
          <Inner root={root} items={items} links={links} useBadges={useBadges}>{children}</Inner>
        </Provider>
      </ToastProvider>
    </I18nProvider>
  );
}

function Inner({ root, items, links, useBadges, children }) {
  const badges = useBadges ? useBadges() : {};
  return <Frame root={root} items={items} links={links} badges={badges}>{children || <Outlet />}</Frame>;
}
