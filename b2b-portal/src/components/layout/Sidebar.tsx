import { Link, NavLink } from 'react-router-dom';
import {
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

interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
  badge?: string;
  end?: boolean;
}

interface NavSection {
  title?: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    items: [
      { label: 'Dashboard', path: '/', icon: LayoutDashboard, end: true },
      { label: 'Orders', path: '/orders', icon: Package },
      { label: 'Trips', path: '/trips', icon: Route },
    ],
  },
  {
    title: 'Finance & Invoicing',
    items: [
      { label: 'My Statements', path: '/billing/statements', icon: Receipt },
      { label: 'My Invoices', path: '/billing/invoices', icon: ListChecks },
    ],
  },
  {
    title: 'Account & Compliance',
    items: [
      { label: 'Company Profile', path: '/profile', icon: Building2 },
      { label: 'Company Documents', path: '/documents', icon: Files },
    ],
  },
];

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
          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
          <span>Create Order</span>
        </Link>
      </div>

      {/* ── Navigation ── */}
      <nav className="portal-navigation" aria-label="Company navigation">
        {navSections.map((section, sIdx) => (
          <div key={section.title || `section-${sIdx}`} className="portal-nav-group">
            {section.title && (
              <div className="portal-nav-section-header" role="separator">
                <span className="portal-nav-section-title">{section.title}</span>
                <span className="portal-nav-section-line" aria-hidden="true" />
              </div>
            )}
            <div className="portal-nav-items">
              {section.items.map(({ label, path, icon: Icon, end, badge }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) => `portal-nav-link${isActive ? ' is-active' : ''}`}
                >
                  <Icon size={17} className="portal-nav-icon" aria-hidden="true" />
                  <span className="portal-nav-label">{label}</span>
                  {badge && <span className="portal-nav-badge">{badge}</span>}
                </NavLink>
              ))}
            </div>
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
            <span className="portal-status-label">Fleet Radar</span>
          </div>
          <span className="portal-status-tag">Active</span>
        </div>

        {/* Theme toggle */}
        <div className="portal-sidebar-theme-row">
          <div className="portal-sidebar-theme-left">
            <span className="portal-sidebar-theme-icon" aria-hidden="true">
              {theme === 'dark' ? <Moon size={15} /> : <Sun size={15} className="text-amber-400" />}
            </span>
            <span className="portal-sidebar-theme-label">
              {theme === 'dark' ? 'Dark mode' : 'Light mode'}
            </span>
          </div>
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
              <LoaderCircle className="spinner" size={15} aria-hidden="true" />
            ) : (
              <LogOut size={15} aria-hidden="true" />
            )}
            <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
          </button>
        )}

        <p className="portal-sidebar-note">HireD B2B Logistics Console</p>
      </div>
    </div>
  );
}
