import React, { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ADMIN_ROUTES, APP_NAME } from '../../../utils/constants';
import { NavSection } from '../../../types/navigation.types';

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
    ],
  },
  {
    title: 'Management',
    items: [
      {
        title: 'Drivers',
        path: ADMIN_ROUTES.DRIVERS,
        icon: 'badge',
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
        icon: 'receipt_long',
      },
    ],
  },
  {
    title: 'Analytics',
    items: [
      {
        title: 'Reports',
        path: ADMIN_ROUTES.REPORTS,
        icon: 'bar_chart',
      },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  navSections = DEFAULT_NAV_SECTIONS,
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
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed left-0 top-0 h-full w-64 bg-surface-container-low z-50 flex flex-col justify-between p-space-md shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-r border-border overflow-y-auto transform transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${className}`}
        aria-label="Main Navigation Sidebar"
      >
        <div className="flex flex-col gap-space-md">
          {/* Brand / Logo + Mobile Close Button */}
          <div className="flex items-center justify-between px-space-xs py-1">
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white font-bold text-sm shadow-md">
                H
              </div>
              <span className="font-headline-sm text-headline-sm text-on-surface font-semibold tracking-tight">
                {APP_NAME}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm text-[11px] tracking-wider uppercase font-semibold">
                OPS
              </span>
            </div>

            {/* Mobile Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden w-8 h-8 rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close sidebar"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex flex-col gap-3">
            {navSections.map((section, sIndex) => (
              <div key={section.title || `section-${sIndex}`} className="flex flex-col gap-1">
                {section.title && (
                  <span className="px-space-md py-1 font-label-sm text-[10px] uppercase tracking-wider text-outline font-semibold">
                    {section.title}
                  </span>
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
                      className={`flex items-center justify-between px-space-md py-2.5 rounded-xl font-label-md text-label-md transition-colors ${
                        isActive
                          ? 'bg-inverse-primary text-white font-semibold shadow-sm'
                          : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                      }`}
                    >
                      <div className="flex items-center gap-space-sm">
                        <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                        <span>{item.title}</span>
                      </div>

                      {item.badge !== undefined && (
                        <span
                          className={`px-2 py-0.5 rounded-full font-label-sm text-[11px] font-semibold ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-primary-container text-on-primary-container'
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

        {/* Footer System Status & Settings */}
        <div className="flex flex-col gap-space-sm pt-space-md mt-auto border-t border-border">
          <div className="flex items-center gap-space-sm px-space-xs py-space-xs">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-tertiary opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-tertiary" />
            </span>
            <span className="font-label-sm text-label-sm text-on-surface-variant font-medium">
              Fleet Systems Operational
            </span>
          </div>

          <div className="flex items-center justify-between px-space-xs">
            <NavLink
              to={ADMIN_ROUTES.SETTINGS}
              onClick={handleNavClick}
              className="flex items-center gap-1.5 text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">settings</span>
              <span>Settings</span>
            </NavLink>
            <NavLink
              to={ADMIN_ROUTES.HELP}
              onClick={handleNavClick}
              className="flex items-center gap-1.5 text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">help</span>
              <span>Help</span>
            </NavLink>
          </div>
        </div>
      </aside>
    </>
  );
};
