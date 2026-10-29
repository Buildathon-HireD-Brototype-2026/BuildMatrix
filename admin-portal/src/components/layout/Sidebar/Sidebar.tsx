import React, { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ADMIN_ROUTES, ADMIN_NAV_SECTIONS } from '../../../utils/constants';
import { NavSection } from '../../../types/navigation.types';
import { HireDLogo } from '../../../assets/logo/HireDLogo';

export interface SidebarProps {
  navSections?: NavSection[];
  isOpen?: boolean;
  onClose?: () => void;
  className?: string;
}

const DEFAULT_NAV_SECTIONS: NavSection[] = [
  {
    items: [
      {
        title: 'Dashboard',
        path: ADMIN_ROUTES.DASHBOARD,
        icon: 'grid_view',
      },
    ],
  },
  {
    title: 'Operations',
    items: [
      {
        title: 'Orders',
        path: ADMIN_ROUTES.ORDERS,
        icon: 'local_shipping',
        badge: 12,
        badgeVariant: 'primary',
      },
      {
        title: 'Trips',
        path: ADMIN_ROUTES.TRIPS,
        icon: 'route',
      },
      {
        title: 'Driver Roster',
        path: ADMIN_ROUTES.ROSTER,
        icon: 'calendar_month',
      },
    ],
  },
  {
    title: 'Management',
    items: [
      {
        title: 'Driver KYC',
        path: ADMIN_ROUTES.DRIVERS,
        icon: 'verified_user',
        badge: 'KYC',
        badgeVariant: 'warning',
      },
      {
        title: 'Companies',
        path: ADMIN_ROUTES.COMPANIES,
        icon: 'apartment',
      },
      {
        title: 'Users',
        path: ADMIN_ROUTES.USERS,
        icon: 'group',
      },
    ],
  },
  {
    title: 'Finance',
    items: [
      {
        title: 'Expenses',
        path: ADMIN_ROUTES.EXPENSES,
        icon: 'account_balance_wallet',
      },
      {
        title: 'Payroll',
        path: ADMIN_ROUTES.PAYROLL,
        icon: 'payments',
      },
      {
        title: 'Wallet',
        path: ADMIN_ROUTES.WALLET,
        icon: 'wallet',
      },
      {
        title: 'Invoices',
        path: ADMIN_ROUTES.INVOICES,
        icon: 'receipt_long',
      },
      {
        title: 'Monthly Statements',
        path: ADMIN_ROUTES.MONTHLY_STATEMENTS,
        icon: 'table_chart',
      },
    ],
  },
  {
    title: 'Analytics & Audit',
    items: [
      {
        title: 'Audit Logs',
        path: ADMIN_ROUTES.AUDIT_LOGS,
        icon: 'manage_search',
      },
      {
        title: 'Reports',
        path: ADMIN_ROUTES.REPORTS,
        icon: 'bar_chart',
      },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  navSections = ADMIN_NAV_SECTIONS || DEFAULT_NAV_SECTIONS,
  isOpen = false,
  onClose,
  className = '',
}) => {
  const location = useLocation();

  // Close sidebar on Escape key press (mobile)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Lock body scroll on mobile when sidebar is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const handleNavClick = () => {
    if (onClose) {
      onClose();
    }
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-md z-40 lg:hidden transition-opacity animate-in fade-in duration-200"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed left-0 top-0 h-screen max-h-screen w-64 bg-surface-container-low z-50 flex flex-col justify-between shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-r border-border overflow-hidden transform transition-transform duration-250 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${className}`}
        aria-label="Main Navigation Sidebar"
      >
        {/* Subtle Top Brand Accent Line */}
        <div className="h-1 w-full bg-gradient-to-r from-primary via-indigo-500 to-sky-400 shrink-0" />

        {/* Brand / Logo + Mobile Close Button — Fixed at Top */}
        <div className="shrink-0 sticky top-0 px-4 pt-3.5 pb-3 border-b border-border/40 bg-surface-container-low z-20">
          <div className="relative flex items-center justify-between py-1 px-1">
            <HireDLogo size="md" showBadge={true} badge="OPS" />

            {/* Mobile Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden w-8 h-8 rounded-xl hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer border border-border/60"
              aria-label="Close sidebar"
            >
              <span className="material-symbols-outlined text-[19px]">close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Navigation Area */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3.5 scrollbar-thin overscroll-contain">
          <nav className="flex flex-col gap-3.5">
            {navSections.map((section, sIndex) => (
              <div key={section.title || `section-${sIndex}`} className="flex flex-col gap-1">
                {section.title && (
                  <div className="flex items-center justify-between px-3 py-1">
                    <span className="font-label-sm text-[10px] uppercase tracking-wider text-outline font-bold">
                      {section.title}
                    </span>
                    <span className="h-px flex-1 ml-2.5 bg-border/40" />
                  </div>
                )}
                {section.items.map((item) => {
                  const isActive =
                    location.pathname === item.path ||
                    (item.path === ADMIN_ROUTES.DASHBOARD && location.pathname === ADMIN_ROUTES.ROOT);

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={handleNavClick}
                      className={`group relative flex items-center justify-between px-3 py-2.5 rounded-xl font-label-md text-xs sm:text-[13px] transition-all duration-150 select-none ${
                        isActive
                          ? 'bg-gradient-to-r from-primary to-indigo-600 text-white font-semibold shadow-md shadow-primary/20'
                          : 'text-on-surface-variant hover:bg-surface-container-high/80 hover:text-on-surface'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`material-symbols-outlined text-[20px] transition-transform duration-150 group-hover:scale-110 ${
                            isActive ? 'text-white' : 'text-outline group-hover:text-primary'
                          }`}
                        >
                          {item.icon}
                        </span>
                        <span className="truncate">{item.title}</span>
                      </div>

                      {item.badge !== undefined && (
                        <span
                          className={`px-2 py-0.5 rounded-full font-label-sm text-[10px] font-bold tracking-wide shrink-0 ${
                            isActive
                              ? 'bg-white/25 text-white'
                              : 'bg-primary/10 text-primary border border-primary/20'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Footer System Status & Quick Links — Fixed at Bottom */}
        <div className="shrink-0 sticky bottom-0 px-3.5 py-3 mt-auto border-t border-border bg-surface-container-low flex flex-col gap-2.5 z-20">
          <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-surface-container border border-border/60">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="font-label-sm text-[11px] text-on-surface font-semibold">
                Fleet Live
              </span>
            </div>
            <span className="text-[10px] text-outline font-mono">99.9% Uptime</span>
          </div>

          <div className="flex items-center justify-between px-1 text-xs">
            <NavLink
              to={ADMIN_ROUTES.SETTINGS}
              onClick={handleNavClick}
              className="flex items-center gap-1.5 text-on-surface-variant hover:text-primary font-medium transition-colors"
            >
              <span className="material-symbols-outlined text-[17px]">settings</span>
              <span>Settings</span>
            </NavLink>
            <NavLink
              to={ADMIN_ROUTES.HELP}
              onClick={handleNavClick}
              className="flex items-center gap-1.5 text-on-surface-variant hover:text-primary font-medium transition-colors"
            >
              <span className="material-symbols-outlined text-[17px]">help</span>
              <span>Help Docs</span>
            </NavLink>
          </div>
        </div>
      </aside>
    </>
  );
};
