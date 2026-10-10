import { Building2, ChevronDown, ChevronRight, Files, LoaderCircle, LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { getNavigationEntry } from './navigation';

type Theme = 'light' | 'dark';

interface NavbarProps {
  onOpenMenu: () => void;
  menuOpen: boolean;
  onSignOut: () => void;
  signingOut: boolean;
  theme: Theme;
  onToggleTheme: () => void;
}

export function Navbar({ onOpenMenu, menuOpen, onSignOut, signingOut, theme, onToggleTheme }: NavbarProps) {
  const { session } = useAuth();
  const { pathname } = useLocation();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const { group, item } = getNavigationEntry(pathname);
  const name = session?.user.name || 'Company account';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

  useEffect(() => { setProfileOpen(false); }, [pathname]);

  useEffect(() => {
    if (!profileOpen) return;
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !profileRef.current?.contains(event.target)) setProfileOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        profileButtonRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [profileOpen]);

  function handleSignOut() {
    setProfileOpen(false);
    onSignOut();
  }

  return <header className="portal-navbar">
    <div className="portal-navbar-location">
      <button type="button" className="portal-icon-button portal-menu-button" aria-label="Open navigation" aria-expanded={menuOpen} aria-controls="company-navigation-dialog" onClick={onOpenMenu}><Menu size={21} /></button>
      <div className="portal-breadcrumb" aria-label="Current page"><span>{group.label}</span><ChevronRight size={14} aria-hidden="true" /><strong>{item.label}</strong></div>
    </div>
    <div className="portal-profile" ref={profileRef}>
      <button ref={profileButtonRef} type="button" className="portal-profile-trigger" aria-label="Open profile settings" aria-expanded={profileOpen} aria-controls="portal-profile-panel" onClick={() => setProfileOpen(open => !open)}>
        <span className="portal-avatar" aria-hidden="true">{initials}</span>
        <span className="portal-account-label"><strong title={name}>{name}</strong><span>Company account</span></span>
        <ChevronDown className="portal-profile-chevron" size={16} aria-hidden="true" />
      </button>
      {profileOpen && <section id="portal-profile-panel" className="portal-profile-panel" aria-label="Profile settings">
        <div className="portal-profile-summary">
          <span className="portal-avatar" aria-hidden="true">{initials}</span>
          <span className="portal-account-label"><strong title={name}>{name}</strong><span>Company account</span></span>
        </div>
        <Link to="/profile" className="portal-profile-link" aria-current={pathname === '/profile' ? 'page' : undefined} onClick={() => setProfileOpen(false)}>
          <Building2 size={18} aria-hidden="true" />
          <span>Company Profile</span>
        </Link>
        <Link to="/documents" className="portal-profile-link" aria-current={pathname === '/documents' ? 'page' : undefined} onClick={() => setProfileOpen(false)}>
          <Files size={18} aria-hidden="true" />
          <span>Company Documents</span>
        </Link>
        <div className="portal-profile-theme">
          <span className="portal-profile-theme-icon" aria-hidden="true">{theme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}</span>
          <span className="portal-profile-theme-label"><strong>Appearance</strong><span>{theme === 'dark' ? 'Dark theme' : 'Light theme'}</span></span>
          <button type="button" className="portal-theme-switch" role="switch" aria-label="Dark theme" aria-checked={theme === 'dark'} onClick={onToggleTheme}>
            <span className="portal-theme-switch-thumb" />
          </button>
        </div>
        <button type="button" className="portal-sign-out" disabled={signingOut} onClick={handleSignOut}>
          {signingOut ? <LoaderCircle className="spinner" size={18} aria-hidden="true" /> : <LogOut size={18} aria-hidden="true" />}
          <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
        </button>
      </section>}
    </div>
  </header>;
}
