import { useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { errorMessage } from '../../utils/errors';
import '../../assets/portal.css';

export function CompanyLayout() {
  const { logout } = useAuth();
  const drawer = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  function openMenu() { drawer.current?.showModal(); setMenuOpen(true); }
  function closeMenu() { drawer.current?.close(); }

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
    <aside className="portal-desktop-sidebar"><Sidebar onSignOut={signOut} signingOut={signingOut} /></aside>
    <dialog ref={drawer} id="company-navigation-dialog" className="portal-drawer" aria-label="Company navigation" onClose={() => setMenuOpen(false)} onClick={event => { if (event.target === event.currentTarget) closeMenu(); }}>
      <Sidebar onNavigate={closeMenu} onClose={closeMenu} onSignOut={signOut} signingOut={signingOut} />
    </dialog>
    <div className="portal-main-column">
      <Navbar onOpenMenu={openMenu} menuOpen={menuOpen} onSignOut={signOut} signingOut={signingOut} />
      <main id="company-main" className="portal-main" tabIndex={-1}>
        {error && <div className="alert error portal-signout-error" role="alert">{error}</div>}
        <Outlet />
      </main>
    </div>
  </div>;
}
