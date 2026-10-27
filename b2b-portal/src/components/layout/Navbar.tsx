import {
  ChevronDown,
  LoaderCircle,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  Home,
  Building2,
  FileText,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';
import { B2BCommandPaletteModal } from './B2BCommandPaletteModal';

interface NavbarProps {
  onOpenMenu: () => void;
  menuOpen: boolean;
  onSignOut: () => void;
  signingOut: boolean;
}

export function Navbar({ onOpenMenu, menuOpen, onSignOut, signingOut }: NavbarProps) {
  const { session } = useAuth();
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();

  const [profileOpen, setProfileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const name = session?.user.name || 'Company';
  const initials = name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

  useEffect(() => {
    setProfileOpen(false);
  }, [pathname]);

  // Global Ctrl+K / Cmd+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!profileOpen) return;
    const onOutside = (e: PointerEvent) => {
      if (e.target instanceof Node && !profileRef.current?.contains(e.target)) setProfileOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        profileButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [profileOpen]);

  // Resolve dynamic breadcrumb
  let breadcrumb = { section: 'Operations', page: 'Dashboard' };
  if (pathname.startsWith('/orders/create')) {
    breadcrumb = { section: 'Orders', page: 'New Transport Order' };
  } else if (pathname.includes('/edit')) {
    breadcrumb = { section: 'Orders', page: 'Edit Order' };
  } else if (pathname.startsWith('/orders/')) {
    breadcrumb = { section: 'Orders', page: 'Order Details' };
  } else if (pathname.startsWith('/orders')) {
    breadcrumb = { section: 'Orders', page: 'My Orders' };
  } else if (pathname.startsWith('/trips/')) {
    breadcrumb = { section: 'Fleet', page: 'Trip Tracking' };
  } else if (pathname.startsWith('/trips')) {
    breadcrumb = { section: 'Fleet', page: 'My Trips' };
  } else if (pathname.startsWith('/billing/statements/')) {
    breadcrumb = { section: 'Billing', page: 'Statement Dossier' };
  } else if (pathname.startsWith('/billing/statements')) {
    breadcrumb = { section: 'Billing', page: 'Statements' };
  } else if (pathname.startsWith('/billing/invoices/')) {
    breadcrumb = { section: 'Billing', page: 'Tax Invoice Details' };
  } else if (pathname.startsWith('/billing/invoices')) {
    breadcrumb = { section: 'Billing', page: 'Tax Invoices' };
  } else if (pathname.startsWith('/profile')) {
    breadcrumb = { section: 'Account', page: 'Company Profile' };
  } else if (pathname.startsWith('/documents')) {
    breadcrumb = { section: 'Account', page: 'Company Documents' };
  }

  return (
    <>
      <header className="portal-navbar">
        {/* Left Section: Mobile Menu Button & Breadcrumb */}
        <div className="portal-navbar-left">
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

          {/* Breadcrumb Hierarchy Navigation */}
          <nav aria-label="Breadcrumb" className="portal-breadcrumb-nav">
            <Link to="/" className="portal-breadcrumb-home" title="Go to Dashboard">
              <Home size={14} aria-hidden="true" />
              <span>HireD</span>
            </Link>
            <span className="portal-breadcrumb-sep">/</span>
            <span className="portal-breadcrumb-section">{breadcrumb.section}</span>
            <span className="portal-breadcrumb-sep">/</span>
            <span className="portal-breadcrumb-current">{breadcrumb.page}</span>
          </nav>
        </div>

        {/* Center: Command Palette Fast-Search Button */}
        <div className="portal-navbar-center">
          {/* Desktop Search Pill */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="portal-search-pill"
            aria-label="Quick search or jump to (Cmd+K)"
          >
            <Search size={15} className="portal-search-pill-icon" aria-hidden="true" />
            <span className="portal-search-pill-text">Quick jump to...</span>
            <kbd className="portal-search-pill-kbd">⌘K</kbd>
          </button>

          {/* Mobile Search Icon Button */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="portal-search-mobile-btn"
            aria-label="Search destination"
          >
            <Search size={18} />
          </button>
        </div>

        {/* Right Section: Quick Order CTA, Theme Toggle, Profile */}
        <div className="portal-navbar-actions">
          {/* Quick Create Order CTA (Desktop & Tablet) */}
          <Link
            to="/orders/create"
            className="portal-navbar-create-order"
            title="Create new transport order"
          >
            <Plus size={15} strokeWidth={2.8} />
            <span>New Order</span>
          </Link>

          {/* Top Navbar Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="portal-navbar-theme-btn"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {theme === 'dark' ? <Sun size={17} className="text-amber-400" /> : <Moon size={17} />}
          </button>

          {/* Profile Dropdown */}
          <div className="portal-profile" ref={profileRef}>
            <button
              ref={profileButtonRef}
              type="button"
              className="portal-profile-trigger"
              aria-label="Open profile settings"
              aria-expanded={profileOpen}
              aria-controls="portal-profile-panel"
              onClick={() => setProfileOpen((o) => !o)}
            >
              <span className="portal-avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="portal-account-label">
                <strong title={name}>{name}</strong>
                <span>Verified Partner</span>
              </span>
              <ChevronDown className="portal-profile-chevron" size={14} aria-hidden="true" />
            </button>

            {profileOpen && (
              <section id="portal-profile-panel" className="portal-profile-panel" aria-label="Profile menu">
                <div className="portal-profile-summary">
                  <span className="portal-avatar portal-avatar-lg" aria-hidden="true">
                    {initials}
                  </span>
                  <div className="portal-profile-summary-text">
                    <strong title={name}>{name}</strong>
                    <span>Corporate Client Account</span>
                  </div>
                </div>

                <div className="portal-profile-links">
                  <Link
                    to="/profile"
                    onClick={() => setProfileOpen(false)}
                    className="portal-profile-item"
                  >
                    <Building2 size={15} />
                    <span>Company Profile</span>
                  </Link>
                  <Link
                    to="/documents"
                    onClick={() => setProfileOpen(false)}
                    className="portal-profile-item"
                  >
                    <FileText size={15} />
                    <span>Compliance Documents</span>
                  </Link>
                </div>

                <button
                  type="button"
                  className="portal-sign-out"
                  disabled={signingOut}
                  onClick={() => {
                    setProfileOpen(false);
                    onSignOut();
                  }}
                >
                  {signingOut ? (
                    <LoaderCircle className="spinner" size={15} aria-hidden="true" />
                  ) : (
                    <LogOut size={15} aria-hidden="true" />
                  )}
                  <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
                </button>
              </section>
            )}
          </div>
        </div>
      </header>

      {/* Global Command Navigator Modal */}
      <B2BCommandPaletteModal isOpen={commandOpen} onClose={() => setCommandOpen(false)} />
    </>
  );
}
