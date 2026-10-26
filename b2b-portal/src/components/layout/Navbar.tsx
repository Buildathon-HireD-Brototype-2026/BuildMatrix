import { ChevronDown, LoaderCircle, LogOut, Menu } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';

interface NavbarProps {
  onOpenMenu: () => void;
  menuOpen: boolean;
  onSignOut: () => void;
  signingOut: boolean;
}

export function Navbar({ onOpenMenu, menuOpen, onSignOut, signingOut }: NavbarProps) {
  const { session } = useAuth();
  const { pathname } = useLocation();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const name = session?.user.name || 'Company';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();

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

      {/* Spacer */}
      <div className="portal-navbar-spacer" />

      {/* Right actions */}
      <div className="portal-navbar-actions">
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
            <section id="portal-profile-panel" className="portal-profile-panel" aria-label="Profile menu">
              <div className="portal-profile-summary">
                <span className="portal-avatar portal-avatar-lg" aria-hidden="true">{initials}</span>
                <div className="portal-profile-summary-text">
                  <strong title={name}>{name}</strong>
                  <span>Company account</span>
                </div>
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
