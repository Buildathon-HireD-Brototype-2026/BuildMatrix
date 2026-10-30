import React, { useState, useRef, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { useTheme } from '../../../hooks/useTheme';
import { CommandPaletteModal } from './CommandPaletteModal';
import { ADMIN_ROUTES } from '../../../utils/constants';

export interface NavbarProps {
  onSearch?: (query: string) => void;
  onMenuToggle?: () => void;
  isSidebarOpen?: boolean;
  className?: string;
}

const ROUTE_LABELS: Record<string, { category: string; label: string }> = {
  [ADMIN_ROUTES.DASHBOARD]: { category: 'System', label: 'Dashboard' },
  [ADMIN_ROUTES.ORDERS]: { category: 'Operations', label: 'Orders' },
  [ADMIN_ROUTES.TRIPS]: { category: 'Operations', label: 'Trips Radar' },
  [ADMIN_ROUTES.ROSTER]: { category: 'Operations', label: 'Driver Roster' },
  [ADMIN_ROUTES.DRIVERS]: { category: 'Management', label: 'Driver KYC' },
  [ADMIN_ROUTES.COMPANIES]: { category: 'Management', label: 'Companies' },
  [ADMIN_ROUTES.USERS]: { category: 'Management', label: 'Users' },
  [ADMIN_ROUTES.INVOICES]: { category: 'Finance', label: 'Tax Invoices' },
  [ADMIN_ROUTES.MONTHLY_STATEMENTS]: { category: 'Finance', label: 'Monthly Statements' },
  [ADMIN_ROUTES.EXPENSES]: { category: 'Finance', label: 'Expenses' },
  [ADMIN_ROUTES.PAYROLL]: { category: 'Finance', label: 'Payroll' },
  [ADMIN_ROUTES.WALLET]: { category: 'Finance', label: 'Driver Wallets' },
  [ADMIN_ROUTES.REPORTS]: { category: 'Analytics', label: 'Reports' },
  [ADMIN_ROUTES.SETTINGS]: { category: 'System', label: 'Settings' },
  [ADMIN_ROUTES.HELP]: { category: 'Support', label: 'Help & Docs' },
};

export const Navbar: React.FC<NavbarProps> = ({
  onMenuToggle,
  className = '',
}) => {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [unreadCount, setUnreadCount] = useState(3);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Global Ctrl+K / Cmd+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Resolve current breadcrumb info
  const path = location.pathname;
  let breadcrumb = ROUTE_LABELS[path];
  if (!breadcrumb) {
    if (path.startsWith('/admin/orders/')) {
      breadcrumb = { category: 'Orders', label: `Order Details` };
    } else if (path.startsWith('/admin/trips/')) {
      breadcrumb = { category: 'Trips', label: `Trip Details` };
    } else if (path.startsWith('/admin/companies/')) {
      breadcrumb = { category: 'Companies', label: `Company Details` };
    } else if (path.startsWith('/admin/monthly-statements/')) {
      breadcrumb = { category: 'Statements', label: `Statement Details` };
    } else if (path.startsWith('/admin/expenses/')) {
      breadcrumb = { category: 'Expenses', label: `Expense Audit` };
    } else if (path.startsWith('/admin/payroll/')) {
      breadcrumb = { category: 'Payroll', label: `Payroll Record` };
    } else {
      breadcrumb = { category: 'Admin', label: 'Command Center' };
    }
  }

  return (
    <>
      <header
        className={`fixed top-0 left-0 lg:left-64 right-0 h-16 bg-surface-container-low/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-border z-30 flex items-center justify-between px-3.5 sm:px-6 lg:px-space-lg transition-[left] duration-200 ${className}`}
      >
        {/* Left section: Hamburger button for mobile & Dynamic Breadcrumbs */}
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label="Toggle navigation menu"
            className="lg:hidden flex items-center justify-center w-9 h-9 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer shrink-0 border border-border shadow-xs"
          >
            <span className="material-symbols-outlined text-[22px]">menu</span>
          </button>

          {/* Breadcrumb Path Navigation */}
          <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-outline min-w-0">
            <Link
              to={ADMIN_ROUTES.DASHBOARD}
              className="flex items-center text-on-surface-variant hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-[17px] mr-1">home</span>
              <span>HireD</span>
            </Link>
            <span className="text-outline/60 text-[11px]">/</span>
            <span className="text-on-surface-variant/80">{breadcrumb.category}</span>
            <span className="text-outline/60 text-[11px]">/</span>
            <span className="font-semibold text-on-surface truncate max-w-[140px] md:max-w-[200px]">
              {breadcrumb.label}
            </span>
          </nav>
        </div>

        {/* Center / Search: Command Palette trigger */}
        <div className="flex items-center justify-center px-2">
          {/* Desktop Search Button Pill */}
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-border text-on-surface-variant text-xs font-medium transition-all duration-150 cursor-pointer shadow-xs hover:border-primary/40 group w-44 lg:w-64"
          >
            <span className="material-symbols-outlined text-[18px] text-outline group-hover:text-primary transition-colors">
              search
            </span>
            <span className="text-outline truncate">Quick find or jump to...</span>
            <kbd className="ml-auto flex items-center gap-0.5 shrink-0">
              <span className="px-1.5 py-0.5 rounded bg-surface-container-highest border border-border text-[10px] font-mono text-outline font-semibold select-none">Ctrl</span>
              <span className="px-1.5 py-0.5 rounded bg-surface-container-highest border border-border text-[10px] font-mono text-outline font-semibold select-none">K</span>
            </kbd>
          </button>

          {/* Mobile Search Button Icon */}
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            aria-label="Open fast search"
            className="md:hidden flex items-center justify-center w-9 h-9 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer border border-border shadow-xs"
          >
            <span className="material-symbols-outlined text-[20px]">search</span>
          </button>
        </div>

        {/* Right controls: Theme Toggle, Notifications, Profile */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 ml-auto">
          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="flex items-center justify-center w-9 h-9 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-all cursor-pointer border border-border shadow-xs hover:scale-105 active:scale-95"
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {theme === 'dark' ? (
              <span className="material-symbols-outlined text-[20px] text-sky-400">dark_mode</span>
            ) : (
              <span className="material-symbols-outlined text-[20px] text-amber-500">light_mode</span>
            )}
          </button>

          {/* Notifications Center */}
          <div className="relative" ref={notificationsRef}>
            <button
              type="button"
              onClick={() => setIsNotificationsOpen((prev) => !prev)}
              aria-label="Notifications"
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-all relative cursor-pointer border border-border shadow-xs hover:scale-105 active:scale-95"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-rose-600 dark:bg-rose-500 text-white font-bold text-[10px] leading-none ring-2 ring-surface-container-low select-none shadow-xs">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Notifications Dropdown */}
            {isNotificationsOpen && (
              <div className="absolute right-0 mt-2.5 w-76 sm:w-84 bg-surface-container/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-border p-4 flex flex-col gap-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2.5 border-b border-border">
                  <div className="flex items-center gap-2">
                    <span className="font-headline-sm text-sm font-semibold text-on-surface">
                      Fleet Alerts
                    </span>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setUnreadCount(0)}
                      className="text-[11px] font-label-sm text-primary cursor-pointer hover:underline bg-transparent border-0 p-0 font-medium"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-2 text-xs">
                  <Link
                    to={ADMIN_ROUTES.EXPENSES}
                    onClick={() => setIsNotificationsOpen(false)}
                    className="p-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container-high transition-colors border border-border/80 flex items-start gap-2.5"
                  >
                    <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-on-surface font-semibold truncate">New route expense claimed</p>
                      <p className="text-on-surface-variant text-[11px] truncate">#EXP-3 Toll ₹150 awaiting review</p>
                      <span className="text-outline text-[10px] mt-0.5 block">5 mins ago</span>
                    </div>
                  </Link>

                  <Link
                    to={ADMIN_ROUTES.ORDERS}
                    onClick={() => setIsNotificationsOpen(false)}
                    className="p-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container-high transition-colors border border-border/80 flex items-start gap-2.5"
                  >
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-[16px]">local_shipping</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-on-surface font-semibold truncate">New freight booking placed</p>
                      <p className="text-on-surface-variant text-[11px] truncate">#ORD-8821 via Corporate Portal</p>
                      <span className="text-outline text-[10px] mt-0.5 block">2 hours ago</span>
                    </div>
                  </Link>

                  <Link
                    to={ADMIN_ROUTES.MONTHLY_STATEMENTS}
                    onClick={() => setIsNotificationsOpen(false)}
                    className="p-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container-high transition-colors border border-border/80 flex items-start gap-2.5"
                  >
                    <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-[16px]">verified</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-on-surface font-semibold truncate">Statement ready for verification</p>
                      <p className="text-on-surface-variant text-[11px] truncate">October 2026 Monthly Statement</p>
                      <span className="text-outline text-[10px] mt-0.5 block">18 mins ago</span>
                    </div>
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Admin Profile Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setIsProfileOpen((prev) => !prev)}
              aria-label="User profile menu"
              className="flex items-center gap-2 pl-1 sm:pl-1.5 py-1 px-1.5 sm:px-2 rounded-xl hover:bg-surface-container transition-colors cursor-pointer border border-transparent hover:border-border"
            >
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user?.name || 'Profile'}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                    if (fallback) fallback.style.display = 'flex';
                  }}
                  className="w-8 h-8 rounded-full object-cover border border-border"
                />
              ) : null}
              <div
                style={{ display: user?.avatarUrl ? 'none' : 'flex' }}
                className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-indigo-600 text-white font-bold text-xs items-center justify-center shadow-xs shrink-0 select-none border border-primary/20"
              >
                {(() => {
                  const name = user?.name?.trim() || 'Admin';
                  const parts = name.split(/\s+/).filter(Boolean);
                  if (parts.length >= 2) {
                    return (parts[0][0] + parts[1][0]).toUpperCase();
                  }
                  return name.substring(0, 2).toUpperCase();
                })()}
              </div>

              <div className="hidden sm:flex flex-col text-left">
                <span className="font-headline-sm text-xs font-bold text-on-surface leading-tight">
                  {user?.name || 'Admin'}
                </span>
                <span className="font-label-sm text-[11px] text-on-surface-variant leading-tight">
                  {user?.role === 'OPS_LEAD' ? 'Fleet Ops Lead' : user?.role || 'Admin'}
                </span>
              </div>
              <span className="material-symbols-outlined text-outline text-[18px]">expand_more</span>
            </button>

            {/* Profile Menu */}
            {isProfileOpen && (
              <div className="absolute right-0 mt-2.5 w-64 bg-surface-container/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-border py-2 flex flex-col z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-4 py-3 border-b border-border flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-indigo-600 text-white font-bold text-sm flex items-center justify-center shadow-xs shrink-0 select-none border border-primary/20">
                    {(() => {
                      const name = user?.name?.trim() || 'Admin';
                      const parts = name.split(/\s+/).filter(Boolean);
                      if (parts.length >= 2) {
                        return (parts[0][0] + parts[1][0]).toUpperCase();
                      }
                      return name.substring(0, 2).toUpperCase();
                    })()}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <p className="font-headline-sm text-sm font-semibold text-on-surface truncate">
                      {user?.name || 'Admin'}
                    </p>
                    <p className="text-xs text-on-surface-variant truncate">{user?.email}</p>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-[10px] font-semibold uppercase w-max">
                      {user?.role === 'OPS_LEAD' ? 'Fleet Ops Lead' : user?.role || 'Admin'}
                    </span>
                  </div>
                </div>

                <div className="py-1">
                  <Link
                    to={ADMIN_ROUTES.SETTINGS}
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs text-on-surface hover:bg-surface-container-high transition-colors font-medium"
                  >
                    <span className="material-symbols-outlined text-[18px] text-outline">settings</span>
                    <span>System Settings</span>
                  </Link>
                  <Link
                    to={ADMIN_ROUTES.HELP}
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs text-on-surface hover:bg-surface-container-high transition-colors font-medium"
                  >
                    <span className="material-symbols-outlined text-[18px] text-outline">help</span>
                    <span>Documentation & Help</span>
                  </Link>
                </div>

                <div className="pt-1 border-t border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-error hover:bg-error-container/30 transition-colors text-left font-medium cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">logout</span>
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Global Command Palette Modal */}
      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
      />
    </>
  );
};
