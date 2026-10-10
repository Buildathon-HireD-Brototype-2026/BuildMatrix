import { useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { errorMessage } from '../../utils/errors';
import '../../assets/portal.css';

type Theme = 'light' | 'dark';
const THEME_STORAGE_KEY = 'hired-company-theme';

function getInitialTheme(): Theme {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function CompanyLayout() {
  const { logout } = useAuth();
  const drawer = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      document.documentElement.dataset.theme = savedTheme;
    } else {
      delete document.documentElement.dataset.theme;
    }
  }, [theme]);

  function openMenu() { drawer.current?.showModal(); setMenuOpen(true); }
  function closeMenu() { drawer.current?.close(); }
  function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    setTheme(nextTheme);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [menuOpen]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (desktop.matches) drawer.current?.close(); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true); setError('');
    try { await logout(); } catch (err) { setError(errorMessage(err)); } finally { setSigningOut(false); }
  }

  return <div className="portal-shell">
    <a href="#company-main" className="portal-skip-link">Skip to content</a>
    <aside className="portal-desktop-sidebar"><Sidebar /></aside>
    <dialog ref={drawer} id="company-navigation-dialog" className="portal-drawer" aria-label="Company navigation" onClose={() => setMenuOpen(false)} onClick={event => { if (event.target === event.currentTarget) closeMenu(); }}>
      <Sidebar onNavigate={closeMenu} onClose={closeMenu} />
    </dialog>
    <div className="portal-main-column">
      <Navbar onOpenMenu={openMenu} menuOpen={menuOpen} onSignOut={signOut} signingOut={signingOut} theme={theme} onToggleTheme={toggleTheme} />
      <main id="company-main" className="portal-main" tabIndex={-1}>
        {error && <div className="alert error portal-signout-error" role="alert">{error}</div>}
        <Outlet />
      </main>
    </div>
  </div>;
}
