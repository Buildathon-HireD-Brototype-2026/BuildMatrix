import { Building2, ChevronDown, ChevronRight, LoaderCircle, LogOut, Menu, Moon, Plus, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';
import { getNavigationEntry } from './navigation';

interface NavbarProps {
  onOpenMenu: () => void;
  menuOpen: boolean;
  onSignOut: () => void;
  signingOut: boolean;
}

export function Navbar({ onOpenMenu, menuOpen, onSignOut, signingOut }: NavbarProps) {
  const { session } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const { group, item } = getNavigationEntry(pathname);
  const name = session?.user.name || 'Company';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();

  const isHome = pathname === '/';
  // Show group segment only when it meaningfully differs from item (e.g. Trips › Trip Reports)
  const showGroup = !isHome && group.label !== item.label;
  const pageLabel = isHome ? 'Dashboard' : item.label;

  useEffect(() => { setProfileOpen(false); }, [pathname]);

  useEffect(() => {
    if (!profileOpen) return;
    const onOutside = (e: PointerEvent) => {
      if (e.target instanceof Node && !profileRef.current?.contains(e.target)) setProfileOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setProfileOpen(false); profileButtonRef.current?.focus(); }
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [profileOpen]);

  return (
    <header className="portal-navbar">
      {/* Mobile hamburger — hidden on desktop via CSS */}
      <button
        type="button"
        className="portal-menu-button"
        aria-label="Open navigation"
        aria-expanded={menuOpen}
        aria-controls="company-navigation-dialog"
        onClick={onOpenMenu}
      >
        <Menu size={20} />
      </button>

      {/* Breadcrumb */}
      <nav className="portal-breadcrumb" aria-label="Breadcrumb">
        {showGroup && (
          <>
            <span className="portal-breadcrumb-group">{group.label}</span>
            <ChevronRight size={13} className="portal-breadcrumb-sep" aria-hidden="true" />
          </>
        )}
        <span className="portal-breadcrumb-page" aria-current="page">{pageLabel}</span>
      </nav>

      {/* Spacer */}
      <div className="portal-navbar-spacer" />

      {/* Right actions */}
      <div className="portal-navbar-actions">
        <Link to="/orders/create" className="portal-navbar-create-order">
          <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
          <span>Create Order</span>
        </Link>

        <div className="portal-profile" ref={profileRef}>
          <button
            ref={profileButtonRef}
            type="button"
            className="portal-profile-trigger"
            aria-label="Open profile settings"
            aria-expanded={profileOpen}
            aria-controls="portal-profile-panel"
            onClick={() => setProfileOpen(o => !o)}
          >
            <span className="portal-avatar" aria-hidden="true">{initials}</span>
            <span className="portal-account-label">
              <strong title={name}>{name}</strong>
              <span>Company account</span>
            </span>
            <ChevronDown className="portal-profile-chevron" size={14} aria-hidden="true" />
          </button>

          {profileOpen && (
            <section id="portal-profile-panel" className="portal-profile-panel" aria-label="Profile settings">
              <div className="portal-profile-summary">
                <span className="portal-avatar portal-avatar-lg" aria-hidden="true">{initials}</span>
                <div className="portal-profile-summary-text">
                  <strong title={name}>{name}</strong>
                  <span>Company account</span>
                </div>
              </div>

              <div style={{ padding: '8px 14px', borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <Link
                  to="/profile"
                  className="portal-profile-link"
                  onClick={() => setProfileOpen(false)}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--on-surface)', textDecoration: 'none', fontSize: '13px', fontWeight: 500, padding: '4px 0' }}
                >
                  <Building2 size={15} aria-hidden="true" />
                  <span>Company Profile</span>
                </Link>
                <Link
                  to="/profile"
                  className="portal-profile-link"
                  onClick={() => setProfileOpen(false)}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--on-surface)', textDecoration: 'none', fontSize: '13px', fontWeight: 500, padding: '4px 0' }}
                >
                  <Building2 size={15} aria-hidden="true" />
                  <span>Profile Settings</span>
                </Link>
              </div>

              <div className="portal-profile-theme">
                <span className="portal-profile-theme-icon" aria-hidden="true">
                  {theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
                </span>
                <span className="portal-profile-theme-label">
                  <strong>Appearance</strong>
                  <span>{theme === 'dark' ? 'Dark theme' : 'Light theme'}</span>
                </span>
                <button
                  type="button"
                  className="portal-theme-switch"
                  role="switch"
                  aria-label="Dark theme"
                  aria-checked={theme === 'dark'}
                  onClick={toggleTheme}
                >
                  <span className="portal-theme-switch-thumb" />
                </button>
              </div>

              <button
                type="button"
                className="portal-sign-out"
                disabled={signingOut}
                onClick={() => { setProfileOpen(false); onSignOut(); }}
              >
                {signingOut
                  ? <LoaderCircle className="spinner" size={15} aria-hidden="true" />
                  : <LogOut size={15} aria-hidden="true" />}
                <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
              </button>
            </section>
          )}
        </div>
      </div>
    </header>
  );
}
