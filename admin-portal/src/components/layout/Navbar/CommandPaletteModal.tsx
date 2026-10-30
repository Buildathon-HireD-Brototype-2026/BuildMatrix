import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ADMIN_ROUTES } from '../../../utils/constants';

export interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  path: string;
  category: 'Operations' | 'Management' | 'Finance' | 'System';
  icon: string;
  badge?: string;
  keywords?: string[];
}

const COMMAND_ITEMS: CommandItem[] = [
  {
    id: 'dashboard',
    title: 'Operations Dashboard',
    subtitle: 'Real-time fleet overview, telemetry & live KPI radar',
    path: ADMIN_ROUTES.DASHBOARD,
    category: 'System',
    icon: 'grid_view',
    keywords: ['home', 'kpi', 'radar', 'overview', 'telemetry', 'analytics'],
  },
  {
    id: 'orders',
    title: 'Orders Inbox',
    subtitle: 'Active customer freight orders, dispatching & pricing',
    path: ADMIN_ROUTES.ORDERS,
    category: 'Operations',
    icon: 'local_shipping',
    badge: '12 Active',
    keywords: ['order', 'booking', 'shipment', 'dispatch', 'customer'],
  },
  {
    id: 'create-order',
    title: 'Create Manual Order',
    subtitle: 'Manually raise a new transport order on behalf of a company',
    path: `${ADMIN_ROUTES.ORDERS}?create=true`,
    category: 'Operations',
    icon: 'add_box',
    badge: 'Quick Action',
    keywords: ['create order', 'new order', 'manual order', 'raise order', 'add order', 'dispatch', 'booking'],
  },
  {
    id: 'trips',
    title: 'Live Trips Radar',
    subtitle: 'Ongoing fleet trips, live GPS telemetry & ETA updates',
    path: ADMIN_ROUTES.TRIPS,
    category: 'Operations',
    icon: 'route',
    keywords: ['trip', 'transit', 'route', 'driver', 'eta', 'tracking'],
  },
  {
    id: 'roster',
    title: 'Driver Roster & Schedule',
    subtitle: 'Driver calendar duty shifts & monthly availability roster',
    path: ADMIN_ROUTES.ROSTER,
    category: 'Operations',
    icon: 'calendar_month',
    keywords: ['driver', 'roster', 'schedule', 'calendar', 'duty', 'availability'],
  },
  {
    id: 'drivers',
    title: 'Driver KYC & Directory',
    subtitle: 'Driver verification queue, Aadhaar, License & RC audits',
    path: ADMIN_ROUTES.DRIVERS,
    category: 'Management',
    icon: 'verified_user',
    badge: 'KYC Queue',
    keywords: ['kyc', 'driver', 'onboarding', 'license', 'aadhaar', 'verification'],
  },
  {
    id: 'companies',
    title: 'Companies Directory',
    subtitle: 'Corporate B2B partner accounts, contacts & commission split',
    path: ADMIN_ROUTES.COMPANIES,
    category: 'Management',
    icon: 'apartment',
    keywords: ['company', 'corporate', 'partner', 'client', 'split', 'b2b'],
  },
  {
    id: 'users',
    title: 'Admin Users & Roles',
    subtitle: 'Command center access control, roles & permissions',
    path: ADMIN_ROUTES.USERS,
    category: 'Management',
    icon: 'group',
    keywords: ['user', 'admin', 'permissions', 'role', 'team', 'access'],
  },
  {
    id: 'invoices',
    title: 'Tax Invoices Ledger',
    subtitle: 'Itemized commercial tax invoices & bank remittance approvals',
    path: ADMIN_ROUTES.INVOICES,
    category: 'Finance',
    icon: 'receipt_long',
    badge: 'Tax / GST',
    keywords: ['invoice', 'tax', 'gst', 'payment', 'proof', 'remittance', 'bill'],
  },
  {
    id: 'statements',
    title: 'Monthly Statements',
    subtitle: 'Corporate month-end billing consolidation & dual audits',
    path: ADMIN_ROUTES.MONTHLY_STATEMENTS,
    category: 'Finance',
    icon: 'table_chart',
    keywords: ['statement', 'monthly', 'audit', 'verification', 'consolidation'],
  },
  {
    id: 'expenses',
    title: 'Route Expenses Audit',
    subtitle: 'Driver reimbursed fuel, toll & parking claims review',
    path: ADMIN_ROUTES.EXPENSES,
    category: 'Finance',
    icon: 'account_balance_wallet',
    keywords: ['expense', 'toll', 'fuel', 'diesel', 'parking', 'reimbursement'],
  },
  {
    id: 'payroll',
    title: 'Driver Payroll & Earnings',
    subtitle: 'Driver share calculations, net payouts & bank disbursement',
    path: ADMIN_ROUTES.PAYROLL,
    category: 'Finance',
    icon: 'payments',
    keywords: ['payroll', 'driver pay', 'salary', 'earnings', 'payout', 'settlement'],
  },
  {
    id: 'wallet',
    title: 'Driver Digital Wallets',
    subtitle: 'Driver wallet balances, ledger entries & transactions history',
    path: ADMIN_ROUTES.WALLET,
    category: 'Finance',
    icon: 'wallet',
    keywords: ['wallet', 'balance', 'credit', 'debit', 'transaction', 'recharge'],
  },
  {
    id: 'audit-logs',
    title: 'Audit Log',
    subtitle: 'Immutable event stream, dispatch transitions & administrative logs',
    path: ADMIN_ROUTES.AUDIT_LOGS,
    category: 'System',
    icon: 'manage_search',
    keywords: ['audit', 'logs', 'history', 'trail', 'telemetry', 'events'],
  },
  {
    id: 'reports',
    title: 'Executive Reports & Analytics',
    subtitle: 'Comprehensive financial, operations & tax performance reports',
    path: ADMIN_ROUTES.REPORTS,
    category: 'System',
    icon: 'bar_chart',
    keywords: ['report', 'analytics', 'statistics', 'export', 'performance'],
  },
  {
    id: 'settings',
    title: 'System Settings',
    subtitle: 'Platform parameters, billing due days & system configuration',
    path: ADMIN_ROUTES.SETTINGS,
    category: 'System',
    icon: 'settings',
    keywords: ['settings', 'configuration', 'billing cycle', 'rules', 'due days'],
  },
];

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return COMMAND_ITEMS;
    const q = searchQuery.toLowerCase().trim();
    return COMMAND_ITEMS.filter((item) => {
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchSubtitle = item.subtitle.toLowerCase().includes(q);
      const matchCategory = item.category.toLowerCase().includes(q);
      const matchKeywords = item.keywords?.some((k) => k.toLowerCase().includes(q));
      return matchTitle || matchSubtitle || matchCategory || matchKeywords;
    });
  }, [searchQuery]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredItems]);

  const handleSelectItem = (item: CommandItem) => {
    onClose();
    navigate(item.path);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < filteredItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : Math.max(0, filteredItems.length - 1)));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        handleSelectItem(filteredItems[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  // Scroll active item into view
  useEffect(() => {
    if (listRef.current) {
      const activeEl = listRef.current.querySelector('[data-selected="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 p-3 sm:p-4 animate-in fade-in duration-150"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog Card */}
      <div
        className="relative w-full max-w-xl bg-surface-container/95 dark:bg-surface-container-high/95 backdrop-blur-xl rounded-2xl border border-border shadow-2xl flex flex-col overflow-hidden z-10 animate-modal-in"
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-border gap-3 bg-surface-container-low/60">
          <span className="material-symbols-outlined text-primary text-[22px] shrink-0">
            search
          </span>
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Type a command or jump to page... (e.g. Invoices, Trips, Orders)"
            className="w-full bg-transparent text-on-surface placeholder:text-outline font-body-md text-sm sm:text-base focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="p-1 rounded-md text-outline hover:text-on-surface transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          )}
          <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-surface-container-highest border border-border text-[10px] font-mono text-outline font-semibold select-none">
            ESC
          </span>
        </div>

        {/* Results List */}
        <div
          ref={listRef}
          className="max-h-[380px] overflow-y-auto p-2 flex flex-col gap-1 overscroll-contain scrollbar-thin"
        >
          {filteredItems.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center justify-center text-on-surface-variant">
              <span className="material-symbols-outlined text-[32px] text-outline mb-2">
                search_off
              </span>
              <p className="font-headline-sm text-sm font-semibold text-on-surface">
                No matching destination
              </p>
              <p className="font-body-sm text-xs text-outline mt-0.5">
                Try searching for "Orders", "KYC", "Payroll", or "Statements"
              </p>
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              return (
                <div
                  key={item.id}
                  data-selected={isSelected}
                  onClick={() => handleSelectItem(item)}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-150 ${
                    isSelected
                      ? 'bg-primary text-white shadow-sm'
                      : 'hover:bg-surface-container-high text-on-surface'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-surface-container-high text-primary border border-border/60'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-headline-sm text-[13px] font-semibold truncate ${
                            isSelected ? 'text-white' : 'text-on-surface'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.2 rounded ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-surface-container-highest text-outline'
                          }`}
                        >
                          {item.category}
                        </span>
                      </div>
                      <span
                        className={`font-body-sm text-xs truncate ${
                          isSelected ? 'text-white/80' : 'text-on-surface-variant'
                        }`}
                      >
                        {item.subtitle}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    {item.badge && (
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-white/25 text-white'
                            : 'bg-primary/10 text-primary border border-primary/20'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    <span
                      className={`material-symbols-outlined text-[16px] transition-transform ${
                        isSelected ? 'text-white translate-x-0.5' : 'text-outline opacity-0'
                      }`}
                    >
                      arrow_forward
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer Keyboard Shortcuts Hint */}
        <div className="px-4 py-2.5 bg-surface-container-low/80 border-t border-border flex items-center justify-between text-[11px] text-outline font-medium">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-surface-container border border-border font-mono text-[10px]">
                ↑
              </kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-surface-container border border-border font-mono text-[10px]">
                ↓
              </kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-surface-container border border-border font-mono text-[10px]">
                ↵
              </kbd>
              Select
            </span>
          </div>
          <span className="text-outline">HireD Operations Fast-Nav</span>
        </div>
      </div>
    </div>
  );
};
