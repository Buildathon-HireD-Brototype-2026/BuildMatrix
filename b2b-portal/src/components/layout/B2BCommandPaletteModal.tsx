import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  PlusCircle,
  Route,
  Receipt,
  ListChecks,
  Building2,
  Files,
  Search,
  X,
  ArrowRight,
} from 'lucide-react';

export interface B2BCommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface B2BCommandItem {
  id: string;
  title: string;
  subtitle: string;
  path: string;
  category: 'Orders' | 'Fleet & Transit' | 'Billing & Tax' | 'Account';
  icon: React.ElementType;
  badge?: string;
  keywords?: string[];
}

const B2B_COMMAND_ITEMS: B2BCommandItem[] = [
  {
    id: 'dashboard',
    title: 'Company Dashboard',
    subtitle: 'Real-time overview of active dispatches, bookings, and unbilled amounts',
    path: '/',
    category: 'Fleet & Transit',
    icon: LayoutDashboard,
    keywords: ['home', 'overview', 'kpi', 'radar', 'telemetry', 'analytics'],
  },
  {
    id: 'create-order',
    title: 'Create Transport Order',
    subtitle: 'Book a new freight shipment with pickup, drop, vehicle, and schedule',
    path: '/orders/create',
    category: 'Orders',
    icon: PlusCircle,
    badge: '1-Click Booking',
    keywords: ['new', 'create', 'order', 'book', 'shipment', 'dispatch', 'transport'],
  },
  {
    id: 'orders',
    title: 'My Orders Pipeline',
    subtitle: 'Track your transport requests, statuses, and assigned trips',
    path: '/orders',
    category: 'Orders',
    icon: Package,
    keywords: ['orders', 'bookings', 'requests', 'pipeline', 'shipments', 'status'],
  },
  {
    id: 'trips',
    title: 'Live Trips Tracking',
    subtitle: 'Monitor route execution, assigned driver details, and delivery closing OTP',
    path: '/trips',
    category: 'Fleet & Transit',
    icon: Route,
    badge: 'Live Radar',
    keywords: ['trips', 'transit', 'tracking', 'gps', 'driver', 'otp', 'route', 'fleet'],
  },
  {
    id: 'statements',
    title: 'Monthly Statements',
    subtitle: 'View consolidated month-end billing statements and dual-admin audits',
    path: '/billing/statements',
    category: 'Billing & Tax',
    icon: Receipt,
    keywords: ['statements', 'monthly', 'billing', 'audit', 'summary', 'consolidation'],
  },
  {
    id: 'invoices',
    title: 'My Tax Invoices',
    subtitle: 'Itemized commercial tax invoices, GST breakdowns, and payment proofs',
    path: '/billing/invoices',
    category: 'Billing & Tax',
    icon: ListChecks,
    badge: 'GST Invoices',
    keywords: ['invoices', 'tax', 'gst', 'payment', 'proof', 'remittance', 'settlement'],
  },
  {
    id: 'profile',
    title: 'Company Profile',
    subtitle: 'View and update company contacts, business address, and operational details',
    path: '/profile',
    category: 'Account',
    icon: Building2,
    keywords: ['company', 'profile', 'account', 'address', 'phone', 'contact'],
  },
  {
    id: 'documents',
    title: 'Company Documents',
    subtitle: 'Access and review corporate registration, GST certificates, and agreements',
    path: '/documents',
    category: 'Account',
    icon: Files,
    keywords: ['documents', 'gst', 'pan', 'registration', 'compliance', 'certificate'],
  },
];

export const B2BCommandPaletteModal: React.FC<B2BCommandPaletteModalProps> = ({ isOpen, onClose }) => {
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
    if (!searchQuery.trim()) return B2B_COMMAND_ITEMS;
    const q = searchQuery.toLowerCase().trim();
    return B2B_COMMAND_ITEMS.filter((item) => {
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

  const handleSelectItem = (item: B2BCommandItem) => {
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
      aria-label="Fast navigation command palette"
      className="b2b-command-backdrop"
      onClick={onClose}
    >
      <div
        className="b2b-command-card"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="b2b-command-search-bar">
          <Search size={20} className="b2b-command-search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Type a command or jump to... (e.g. Orders, Invoices, Trips)"
            className="b2b-command-input"
            aria-label="Search destination"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="b2b-command-clear-btn"
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
          <span className="b2b-command-esc-badge">ESC</span>
        </div>

        {/* Results List */}
        <div ref={listRef} className="b2b-command-list">
          {filteredItems.length === 0 ? (
            <div className="b2b-command-empty">
              <Search size={32} className="b2b-command-empty-icon" />
              <p className="b2b-command-empty-title">No matching destination</p>
              <p className="b2b-command-empty-sub">
                Try searching for "Orders", "Trips", "Invoices", or "Statements"
              </p>
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  data-selected={isSelected}
                  onClick={() => handleSelectItem(item)}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`b2b-command-item ${isSelected ? 'is-selected' : ''}`}
                >
                  <div className="b2b-command-item-left">
                    <div className="b2b-command-icon-box">
                      <Icon size={18} />
                    </div>
                    <div className="b2b-command-item-text">
                      <div className="b2b-command-item-headline">
                        <span className="b2b-command-item-title">{item.title}</span>
                        <span className="b2b-command-item-category">{item.category}</span>
                      </div>
                      <span className="b2b-command-item-desc">{item.subtitle}</span>
                    </div>
                  </div>

                  <div className="b2b-command-item-right">
                    {item.badge && <span className="b2b-command-item-badge">{item.badge}</span>}
                    <ArrowRight size={15} className="b2b-command-arrow" />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="b2b-command-footer">
          <div className="b2b-command-shortcuts">
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> Navigate
            </span>
            <span>
              <kbd>↵</kbd> Open
            </span>
          </div>
          <span className="b2b-command-brand-tag">HireD B2B Fast-Nav</span>
        </div>
      </div>
    </div>
  );
};
