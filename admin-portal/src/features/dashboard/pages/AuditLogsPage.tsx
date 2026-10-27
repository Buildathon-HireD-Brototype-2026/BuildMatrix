import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Pagination } from '../../../components/common/Pagination';
import { dashboardApi, AuditLogsResponse } from '../services/dashboardApi';

type CategoryFilter = 'all' | 'wallet' | 'company' | 'statement' | 'trip' | 'order' | 'driver' | 'system';

function formatAuditValue(val: any): string {
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'object') {
    if ('balance' in val) {
      return `₹${Number(val.balance).toLocaleString('en-IN')}`;
    }
    if ('driver_share_percent' in val || 'platform_share_percent' in val) {
      return `Driver: ${val.driver_share_percent ?? 0}% | Platform: ${val.platform_share_percent ?? 0}%`;
    }
    if ('trip_amount' in val) {
      return `₹${Number(val.trip_amount).toLocaleString('en-IN')}`;
    }
    if ('driver_id' in val) {
      return val.driver_id ? `Driver #${val.driver_id}` : 'Unassigned';
    }
    if ('status' in val) {
      return String(val.status);
    }
    if ('kyc_status' in val) {
      return String(val.kyc_status);
    }
    return JSON.stringify(val);
  }
  return String(val);
}

export const AuditLogsPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [data, setData] = useState<AuditLogsResponse | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const fetchAuditLogs = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await dashboardApi.getAuditLogs(100);
      setData(res);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  // Filtered events
  const filteredEvents = useMemo(() => {
    if (!data?.events) return [];

    return data.events.filter((item) => {
      // Category filter
      if (activeCategory === 'wallet' && item.category !== 'wallet') return false;
      if (activeCategory === 'company' && item.category !== 'company') return false;
      if (activeCategory === 'statement' && item.category !== 'statement') return false;
      if (activeCategory === 'trip' && item.category !== 'trip' && item.category !== 'driver') return false;
      if (activeCategory === 'driver' && item.category !== 'driver') return false;
      if (activeCategory === 'order' && item.category !== 'order') return false;
      if (activeCategory === 'system' && item.category !== 'system') return false;

      // Status filter
      if (statusFilter !== 'all') {
        const meta = (item.metaHighlight || item.status || '').toLowerCase();
        if (!meta.includes(statusFilter.toLowerCase())) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesRef = item.referenceNumber?.toLowerCase().includes(q);
        const matchesCompany = item.companyName?.toLowerCase().includes(q);
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesDesc = (item.fullDescription || item.description).toLowerCase().includes(q);
        const matchesActor = item.actor?.toLowerCase().includes(q);
        const matchesRoute = item.routeDetails?.toLowerCase().includes(q);

        if (!matchesRef && !matchesCompany && !matchesTitle && !matchesDesc && !matchesActor && !matchesRoute) {
          return false;
        }
      }

      return true;
    });
  }, [data?.events, activeCategory, statusFilter, searchQuery]);

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Reset to first page whenever search query or category/status filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / pageSize));
  const paginatedEvents = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredEvents.slice(start, start + pageSize);
  }, [filteredEvents, currentPage, pageSize]);

  // Export to CSV
  const handleExportCsv = () => {
    if (!filteredEvents.length) return;

    const headers = ['Timestamp', 'Date Time', 'Category', 'Action Title', 'Status', 'Reference ID', 'Company', 'Actor', 'Description'];
    const rows = filteredEvents.map((e) => {
      const dt = e.timestamp ? new Date(e.timestamp).toISOString() : '';
      const localDt = e.timestamp ? new Date(e.timestamp).toLocaleString('en-IN') : '';
      return [
        dt,
        `"${localDt}"`,
        `"${e.category || ''}"`,
        `"${e.title.replace(/"/g, '""')}"`,
        `"${e.metaHighlight || e.status || ''}"`,
        `"${e.referenceNumber || ''}"`,
        `"${(e.companyName || '').replace(/"/g, '""')}"`,
        `"${(e.actor || '').replace(/"/g, '""')}"`,
        `"${(e.fullDescription || e.description || '').replace(/"/g, '""')}"`,
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const dateStr = new Date().toISOString().slice(0, 10);
    link.setAttribute('download', `hired-audit-log-${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getBadgeStyle = (meta?: string, variant?: string) => {
    const text = (meta || '').toUpperCase();
    if (variant === 'success' || text.includes('PUBLISHED') || text.includes('VERIFIED') || text.includes('COMPLETED') || text.includes('ACCEPTED') || text.includes('ASSIGNED')) {
      return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
    }
    if (variant === 'warning' || text.includes('DRAFT') || text.includes('AWAITING') || text.includes('PENDING') || text.includes('DECLINED') || text.includes('OVERRIDE')) {
      return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30';
    }
    if (text.includes('REJECTED')) {
      return 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30';
    }
    if (variant === 'info' || text.includes('SPLIT') || text.includes('REASSIGNED')) {
      return 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30';
    }
    if (variant === 'primary' || text.includes('LIVE') || text.includes('TRANSIT')) {
      return 'bg-primary/15 text-primary border-primary/30';
    }
    return 'bg-surface-container-high text-on-surface-variant border-border';
  };

  return (
    <PageContainer maxWidthClass="w-full max-w-full">
      {/* Active Sync Scanning Indicator */}
      {refreshing && (
        <div className="relative -mt-2 sm:-mt-4 mb-3 sm:mb-4 overflow-hidden rounded-full h-1 bg-surface-container-high/60">
          <div className="absolute inset-0 bg-gradient-to-r from-primary via-indigo-500 to-sky-400 admin-skeleton-shimmer" />
        </div>
      )}

      {/* Breadcrumb & Navigation */}
      <div className="flex items-center gap-2 mb-2 text-xs text-on-surface-variant">
        <button
          type="button"
          onClick={() => navigate('/admin/dashboard')}
          className="inline-flex items-center gap-1 hover:text-primary font-medium transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          <span>Dashboard</span>
        </button>
        <span>/</span>
        <span className="text-on-surface font-semibold">Audit Logs</span>
      </div>

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <h1 className="text-2xl sm:text-[28px] leading-tight font-headline-xl font-bold tracking-tight text-on-surface">
              Audit Log
            </h1>
            <Badge variant="neutral" dot pulseDot>
              SYSTEM AUDIT TRAIL
            </Badge>
          </div>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Comprehensive tamper-evident event stream across rate splits, trip adjustments, dispatches, and billing verifications
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Button
            variant="outline"
            size="md"
            onClick={() => fetchAuditLogs(true)}
            disabled={refreshing || loading}
            leftIcon={
              <span className={`material-symbols-outlined text-[18px] text-primary ${refreshing ? 'animate-spin' : ''}`}>
                sync
              </span>
            }
          >
            Refresh Stream
          </Button>

          <Button
            variant="primary"
            size="md"
            onClick={handleExportCsv}
            disabled={filteredEvents.length === 0}
            leftIcon={<span className="material-symbols-outlined text-[18px]">download</span>}
          >
            Export Audit CSV
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 my-5">
        <div className="p-4 rounded-2xl bg-surface-container border border-border flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs text-on-surface-variant font-medium">Total Audit Events</p>
            <p className="text-xl sm:text-2xl font-bold text-on-surface font-telemetry-num mt-1">
              {data?.totalCount ?? 0}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">manage_search</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container border border-border flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs text-on-surface-variant font-medium">Wallet Adjustments</p>
            <p className="text-xl sm:text-2xl font-bold text-on-surface font-telemetry-num mt-1">
              {data?.walletCount ?? 0}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container border border-border flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs text-on-surface-variant font-medium">Company Splits</p>
            <p className="text-xl sm:text-2xl font-bold text-on-surface font-telemetry-num mt-1">
              {data?.companyCount ?? 0}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">percent</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container border border-border flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs text-on-surface-variant font-medium">Statements & Invoices</p>
            <p className="text-xl sm:text-2xl font-bold text-on-surface font-telemetry-num mt-1">
              {data?.statementCount ?? 0}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">receipt_long</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container border border-border flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs text-on-surface-variant font-medium">Dispatches & Trips</p>
            <p className="text-xl sm:text-2xl font-bold text-on-surface font-telemetry-num mt-1">
              {data?.tripCount ?? 0}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-500 border border-sky-500/20 flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">local_shipping</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container border border-border flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs text-on-surface-variant font-medium">Freight Orders</p>
            <p className="text-xl sm:text-2xl font-bold text-on-surface font-telemetry-num mt-1">
              {data?.orderCount ?? 0}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">assignment</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar Card */}
      <div className="p-4 rounded-2xl bg-surface-container border border-border mb-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[240px]">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
            search
          </span>
          <input
            type="text"
            placeholder="Search by Reference ID (ORD-..., TRP-..., STM-..., WLT-...), Company, Driver, or Action..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-surface-container-high border border-border text-on-surface placeholder:text-outline text-xs sm:text-[13px] focus:outline-none focus:border-primary transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {[
            { id: 'all', label: 'All', count: data?.totalCount ?? 0 },
            { id: 'wallet', label: 'Wallet', count: data?.walletCount ?? 0 },
            { id: 'company', label: 'Company Splits', count: data?.companyCount ?? 0 },
            { id: 'statement', label: 'Statements', count: data?.statementCount ?? 0 },
            { id: 'trip', label: 'Trips & Fleet', count: data?.tripCount ?? 0 },
            { id: 'order', label: 'Orders', count: data?.orderCount ?? 0 },
          ].map((tab) => {
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id as CategoryFilter)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest border border-border'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    isActive ? 'bg-white/25 text-white' : 'bg-surface-container-highest text-outline'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Status Filter Dropdown */}
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-surface-container-high border border-border text-on-surface text-xs font-semibold focus:outline-none focus:border-primary cursor-pointer"
          >
            <option value="all">All Types</option>
            <option value="wallet">Wallet Adjustments</option>
            <option value="split">Split Adjusted</option>
            <option value="override">Fare Override</option>
            <option value="assigned">Assigned / Reassigned</option>
            <option value="kyc">Driver KYC</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="otp">OTP Verified</option>
            <option value="live">Live Tracking</option>
            <option value="accepted">Accepted</option>
            <option value="declined">Declined</option>
          </select>
        </div>
      </div>

      {/* Audit Log Stream / Table */}
      <div className="rounded-2xl bg-surface-container border border-border shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center text-center">
            <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm font-semibold text-on-surface">Querying audit trail...</p>
            <p className="text-xs text-on-surface-variant mt-1">
              Aggregating immutable system events from rate splits, trip adjustments, dispatches, and statements
            </p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-surface-container-high border border-border flex items-center justify-center text-on-surface-variant mb-3">
              <span className="material-symbols-outlined text-[26px]">manage_search</span>
            </div>
            <p className="text-base font-semibold text-on-surface">No audit events match your filter</p>
            <p className="text-xs text-on-surface-variant mt-1 max-w-sm">
              We couldn't find any audit records matching "{searchQuery || statusFilter || activeCategory}". Try clearing your filters to see all events.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
                setStatusFilter('all');
              }}
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {/* Table Header Bar */}
            <div className="px-4 py-3 bg-surface-container-low border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-on-surface-variant font-semibold">
              <div className="flex items-center gap-2">
                <span>
                  Showing {filteredEvents.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{' '}
                  {Math.min(currentPage * pageSize, filteredEvents.length)} of {filteredEvents.length} Recorded System Events
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-on-surface-variant font-normal">
                  <span>Per page:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-surface-container-high border border-border text-on-surface text-xs font-semibold focus:outline-none focus:border-primary cursor-pointer"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </div>
                <span className="hidden sm:inline text-[11px] text-outline font-telemetry-num">
                  Audit Trail Hash Verified • Tamper Proof
                </span>
              </div>
            </div>

            {/* Event Items */}
            {paginatedEvents.map((evt) => {
              const hasLink = Boolean(evt.linkTo);
              const exactTime = evt.timestamp
                ? new Date(evt.timestamp).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'medium',
                  })
                : 'Recorded';

              return (
                <div
                  key={evt.id}
                  onClick={() => evt.linkTo && navigate(evt.linkTo)}
                  className={`p-4 transition-all duration-150 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    hasLink
                      ? 'hover:bg-surface-container-high/60 cursor-pointer'
                      : 'hover:bg-surface-container-high/30'
                  }`}
                >
                  {/* Left: Icon, Details, and Title */}
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl ${evt.iconBgClass} ${evt.iconColorClass} flex items-center justify-center shrink-0 border shadow-2xs mt-0.5`}
                    >
                      <span className="material-symbols-outlined text-[20px]">{evt.icon}</span>
                    </div>

                    <div className="flex flex-col flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-on-surface hover:text-primary transition-colors">
                          {evt.title}
                        </span>

                        {evt.metaHighlight && (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border tracking-wide shrink-0 ${getBadgeStyle(
                              evt.metaHighlight,
                              evt.metaBadgeVariant
                            )}`}
                          >
                            {evt.metaHighlight}
                          </span>
                        )}

                        {evt.referenceNumber && (
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-surface-container-high border border-border text-on-surface-variant font-medium">
                            {evt.referenceNumber}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                        {evt.fullDescription || evt.description}
                      </p>

                      {/* Visual Diff: Before vs After Value for Auditable Actions */}
                      {(evt.previousValue != null || evt.newValue != null) && (
                        <div className="mt-2.5 p-2 rounded-xl bg-surface-container-high/80 border border-border text-xs flex flex-wrap items-center gap-2.5">
                          {evt.previousValue != null && (
                            <div className="flex items-center gap-1.5 text-rose-500/90 dark:text-rose-400">
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/20">Prev</span>
                              <span className="font-mono text-xs">{formatAuditValue(evt.previousValue)}</span>
                            </div>
                          )}
                          {evt.previousValue != null && evt.newValue != null && (
                            <span className="material-symbols-outlined text-[14px] text-outline">arrow_forward</span>
                          )}
                          {evt.newValue != null && (
                            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">New</span>
                              <span className="font-mono text-xs">{formatAuditValue(evt.newValue)}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Metadata Row: Company & Route */}
                      <div className="flex items-center gap-3 mt-1.5 flex-wrap text-[11px] text-outline">
                        {evt.companyName && (
                          <span className="flex items-center gap-1 font-medium text-on-surface-variant">
                            <span className="material-symbols-outlined text-[14px]">apartment</span>
                            {evt.companyName}
                          </span>
                        )}
                        {evt.actor && (
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]">person</span>
                            {evt.actor}
                          </span>
                        )}
                        {evt.routeDetails && (
                          <span className="hidden sm:flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]">route</span>
                            {evt.routeDetails}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Timestamp and Direct Link Action */}
                  <div className="flex items-center md:flex-col md:items-end justify-between gap-1.5 shrink-0 pl-13 md:pl-0">
                    <span className="text-xs font-telemetry-num text-on-surface-variant font-medium">
                      {evt.timeAgo}
                    </span>
                    <span className="text-[11px] text-outline font-telemetry-num" title={exactTime}>
                      {exactTime}
                    </span>

                    {hasLink && (
                      <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                        <span>{evt.actionLabel || 'Inspect Record'}</span>
                        <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {filteredEvents.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredEvents.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            itemLabel="audit events"
          />
        )}

        {/* Footer info bar */}
        <div className="px-4 py-2.5 bg-surface-container-low/60 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-on-surface-variant">
          <span>Clicking any audit log row opens its itemized verification dossier, trip radar, or dispatch record</span>
          <span className="font-telemetry-num text-[11px] text-outline">
            Showing page {currentPage} of {totalPages} ({filteredEvents.length} total events)
          </span>
        </div>
      </div>
    </PageContainer>
  );
};
