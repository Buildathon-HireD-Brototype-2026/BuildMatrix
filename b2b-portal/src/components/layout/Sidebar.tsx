import { Link, NavLink } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  Files,
  LayoutDashboard,
  ListChecks,
  LoaderCircle,
  LogOut,
  Moon,
  Package,
  Plus,
  Receipt,
  Route,
  Sun,
  X,
} from 'lucide-react';
import { HireDLogo } from '../common/HireDLogo';
import { useTheme } from '../../hooks/useTheme';

interface SidebarProps {
  onNavigate?: () => void;
  onClose?: () => void;
  onSignOut?: () => void;
  signingOut?: boolean;
}

interface FlatNavItem {
  label: string;
  path: string;
  icon: React.ElementType;
  accentIcon: string;
  badge?: string;
  end?: boolean;
}

const flatNav: FlatNavItem[] = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard, accentIcon: 'nav-icon-dashboard', end: true },
  { label: 'Orders', path: '/orders', icon: Package, accentIcon: 'nav-icon-orders' },
  { label: 'Trips', path: '/trips', icon: Route, accentIcon: 'nav-icon-trips' },
  { label: 'My Statements', path: '/billing/statements', icon: Receipt, accentIcon: 'nav-icon-billing' },
  { label: 'My Invoices', path: '/billing/invoices', icon: ListChecks, accentIcon: 'nav-icon-invoices' },
  { label: 'Company Profile', path: '/profile', icon: Building2, accentIcon: 'nav-icon-profile' },
  { label: 'Company Documents', path: '/documents', icon: Files, accentIcon: 'nav-icon-docs' },
];

const DIVIDERS_BEFORE = new Set(['My Statements', 'Company Profile']);

export function Sidebar({ onNavigate, onClose, onSignOut, signingOut }: SidebarProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="portal-sidebar-content">
      {/* Top Brand Accent Line */}
      <div className="portal-sidebar-top-accent" />

      {/* ── Brand Header ── */}
      <div className="portal-sidebar-brand">
        <Link to="/" className="portal-brand" onClick={onNavigate} aria-label="HireD Company Portal home">
          <HireDLogo size="md" badge="B2B" showBadge />
        </Link>
        {onClose && (
          <button type="button" className="portal-icon-button" onClick={onClose} aria-label="Close navigation">
            <X size={19} />
          </button>
        )}
      </div>

      {/* ── Primary Action CTA ── */}
      <div className="portal-sidebar-action">
        <Link
          to="/orders/create"
          onClick={onNavigate}
          className="portal-sidebar-create-btn"
          aria-label="Create transport order"
        >
          <span className="portal-sidebar-create-icon-badge" aria-hidden="true">
            <Plus size={16} strokeWidth={2.8} />
          </span>
          <span className="portal-sidebar-create-text">
            <span className="portal-sidebar-create-title">Create Order</span>
            <span className="portal-sidebar-create-sub">Book Transport Dispatch</span>
          </span>
          <span className="portal-sidebar-create-arrow" aria-hidden="true">
            <ArrowUpRight size={15} strokeWidth={2.4} />
          </span>
        </Link>
      </div>

      {/* ── Navigation ── */}
      <nav className="portal-navigation" aria-label="Company navigation">
        {flatNav.map(({ label, path, icon: Icon, accentIcon, end, badge }) => (
          <div key={path} className="portal-nav-flat-item">
            {DIVIDERS_BEFORE.has(label) && (
              <div className="portal-nav-divider" role="separator">
                <span className="portal-nav-divider-label">
                  {label === 'My Statements' ? 'Finance & Tax' : 'Account & Compliance'}
                </span>
              </div>
            )}
            <NavLink
              to={path}
              end={end}
              onClick={onNavigate}
              className={({ isActive }) => `portal-nav-flat-link${isActive ? ' is-active' : ''}`}
            >
              <span className={`portal-nav-flat-icon ${accentIcon}`} aria-hidden="true">
                <Icon size={16} />
              </span>
              <span className="portal-nav-flat-label">{label}</span>
              {badge && <span className="portal-nav-flat-badge">{badge}</span>}
            </NavLink>
          </div>
        ))}
      </nav>

      {/* ── Bottom Utility Bar & Live Telemetry ── */}
      <div className="portal-sidebar-utils">
        {/* Live System Status Pill */}
        <div className="portal-sidebar-status-card">
          <div className="portal-sidebar-status-row">
            <span className="portal-status-beacon">
              <span className="portal-status-beacon-ping" />
              <span className="portal-status-beacon-core" />
            </span>
            <span className="portal-status-label">Fleet Radar Active</span>
          </div>
          <span className="portal-status-meta">GPS Telemetry Live</span>
        </div>

        {/* Theme toggle */}
        <div className="portal-sidebar-theme-row">
          <span className="portal-sidebar-theme-icon" aria-hidden="true">
            {theme === 'dark' ? <Moon size={15} /> : <Sun size={15} className="text-amber-400" />}
          </span>
          <span className="portal-sidebar-theme-label">
            {theme === 'dark' ? 'Dark mode' : 'Light mode'}
          </span>
          <button
            type="button"
            className="portal-theme-switch"
            role="switch"
            aria-label="Toggle dark mode"
            aria-checked={theme === 'dark'}
            onClick={toggleTheme}
          >
            <span className="portal-theme-switch-thumb" />
          </button>
        </div>

        {/* Sign out */}
        {onSignOut && (
          <button
            type="button"
            className="portal-sidebar-signout"
            disabled={signingOut}
            onClick={onSignOut}
          >
            {signingOut ? (
              <LoaderCircle className="spinner" size={16} aria-hidden="true" />
            ) : (
              <LogOut size={16} aria-hidden="true" />
            )}
            <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
          </button>
        )}

        <p className="portal-sidebar-note">HireD B2B Logistics Console</p>
      </div>
    </div>
  );
}
