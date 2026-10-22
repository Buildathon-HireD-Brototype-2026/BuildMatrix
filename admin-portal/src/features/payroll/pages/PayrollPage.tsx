import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { DataTable, Column } from '../../../components/common/DataTable';
import { Pagination } from '../../../components/common/Pagination';
import { EmptyState } from '../../../components/common/EmptyState';
import { PayoutStatusBadge, PaymentStatusBadge } from '../components/PayrollStatusBadge';
import { payrollApi } from '../services/payrollApi';
import { PayrollRecord, PayrollPayoutStatus, PayrollPaymentStatus } from '../types';
import { ROUTES } from '../../../app/config';

function formatCurrency(amount?: number | string | null): string {
  const val = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val);
}

function formatDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const day = d.getDate();
      const month = months[d.getMonth()];
      const year = d.getFullYear();
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${day} ${month} ${year}, ${hours}:${mins}`;
    }
  } catch {
    // fallback
  }
  return String(dateStr).slice(0, 10);
}

function getInitials(name?: string | null): string {
  if (!name) return 'DR';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export const PayrollPage: React.FC = () => {
  const navigate = useNavigate();

  const [records, setRecords] = useState<PayrollRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [payoutStatusFilter, setPayoutStatusFilter] = useState<'all' | PayrollPayoutStatus>('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'all' | PayrollPaymentStatus>('all');

  // Pagination
  const PAGE_SIZE = 8;
  const [currentPage, setCurrentPage] = useState(1);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [payoutStatusFilter, paymentStatusFilter, debouncedSearch]);

  const loadPayroll = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await payrollApi.getAll();
      setRecords(data);
    } catch (err: any) {
      console.error('Failed to load payroll records:', err);
      setError(err?.message || 'Failed to load driver payroll records from server.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayroll();
  }, [loadPayroll]);

  // Metrics calculation
  const metrics = useMemo(() => {
    let totalGross = 0;
    let totalDriver = 0;
    let totalPlatform = 0;
    let creditedCount = 0;
    let pendingCount = 0;

    records.forEach((r) => {
      const gross = Number(r.trip_amount) || 0;
      const driver = Number(r.driver_amount) || 0;
      const platform = Number(r.platform_amount ?? r.company_amount ?? 0);

      totalGross += gross;
      totalDriver += driver;
      totalPlatform += platform;

      if (r.payout_status === 'credited') creditedCount++;
      if (r.payout_status === 'pending') pendingCount++;
    });

    return {
      totalRecords: records.length,
      totalGross,
      totalDriver,
      totalPlatform,
      creditedCount,
      pendingCount,
    };
  }, [records]);

  // Filter records
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      // Payout status filter
      if (payoutStatusFilter !== 'all' && r.payout_status !== payoutStatusFilter) {
        return false;
      }
      // Payment status filter
      if (paymentStatusFilter !== 'all' && r.payment_status !== paymentStatusFilter) {
        return false;
      }
      // Search query filter (matches driver, trip number, company, or record ID)
      if (debouncedSearch.trim()) {
        const query = debouncedSearch.toLowerCase().trim();
        const driverName = (r.driver_name || '').toLowerCase();
        const tripNum = (r.trip_number || '').toLowerCase();
        const compName = (r.company_name || '').toLowerCase();
        const recId = String(r.id);
        const tripId = String(r.trip_id);
        const driverId = String(r.driver_id);

        const match =
          driverName.includes(query) ||
          tripNum.includes(query) ||
          compName.includes(query) ||
          recId.includes(query) ||
          tripId.includes(query) ||
          driverId.includes(query);

        if (!match) return false;
      }
      return true;
    });
  }, [records, payoutStatusFilter, paymentStatusFilter, debouncedSearch]);

  // Paginated records
  const totalPages = Math.ceil(filteredRecords.length / PAGE_SIZE) || 1;
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, currentPage]);

  const hasActiveFilters = payoutStatusFilter !== 'all' || paymentStatusFilter !== 'all' || searchQuery.trim().length > 0;

  const handleClearFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setPayoutStatusFilter('all');
    setPaymentStatusFilter('all');
  };

  // Table columns definition
  const columns: Column<PayrollRecord>[] = [
    {
      key: 'id',
      header: 'Record & Date',
      render: (item) => (
        <div className="flex flex-col">
          <span className="font-semibold text-on-surface hover:text-primary transition-colors">
            #PR-{item.id}
          </span>
          <span className="text-[11px] text-on-surface-variant">
            {formatDate(item.created_at)}
          </span>
        </div>
      ),
    },
    {
      key: 'driver',
      header: 'Driver',
      render: (item) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0 border border-primary/20">
            {getInitials(item.driver_name)}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-medium text-on-surface truncate">
              {item.driver_name || `Driver #${item.driver_id}`}
            </span>
            <span className="text-[11px] text-on-surface-variant truncate">
              {item.driver_phone ? item.driver_phone : `ID: ${item.driver_id}`}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'trip',
      header: 'Trip / Company',
      render: (item) => (
        <div className="flex flex-col">
          <Link
            to={ROUTES.ADMIN.TRIP_DETAILS(item.trip_id)}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            <span className="material-symbols-outlined text-[14px]">route</span>
            <span>{item.trip_number || `TRP-${item.trip_id}`}</span>
          </Link>
          <span className="text-[11px] text-on-surface-variant truncate max-w-[140px]">
            {item.company_name || `Company #${item.company_id}`}
          </span>
        </div>
      ),
    },
    {
      key: 'trip_amount',
      header: 'Trip Fare',
      align: 'right',
      render: (item) => (
        <div className="text-right">
          <span className="font-semibold text-on-surface text-[13px]">
            {formatCurrency(item.trip_amount)}
          </span>
          <div className="text-[10px] text-on-surface-variant">Gross Fare</div>
        </div>
      ),
    },
    {
      key: 'driver_amount',
      header: 'Driver Payout',
      align: 'right',
      render: (item) => (
        <div className="text-right">
          <div className="font-bold text-emerald-600 dark:text-emerald-400 text-[13px]">
            {formatCurrency(item.driver_amount)}
          </div>
          <div className="inline-flex items-center gap-1 text-[10px] text-on-surface-variant">
            <span className="px-1 py-0.2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded text-[9px] font-bold">
              {Number(item.applied_rate)}%
            </span>
            <span>driver rate</span>
          </div>
        </div>
      ),
    },
    {
      key: 'platform_amount',
      header: 'Platform Share',
      align: 'right',
      render: (item) => {
        const pShare = Number(item.platform_amount ?? item.company_amount ?? 0);
        const pRate = Math.max(0, 100 - Number(item.applied_rate));
        return (
          <div className="text-right">
            <div className="font-bold text-indigo-600 dark:text-indigo-400 text-[13px]">
              {formatCurrency(pShare)}
            </div>
            <div className="inline-flex items-center gap-1 text-[10px] text-on-surface-variant">
              <span className="px-1 py-0.2 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded text-[9px] font-bold">
                {pRate}%
              </span>
              <span>HireD margin</span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'payout_status',
      header: 'Payout Status',
      render: (item) => (
        <div className="flex flex-col gap-1 items-start">
          <PayoutStatusBadge status={item.payout_status} />
          <PaymentStatusBadge status={item.payment_status} />
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => (
        <Button
          variant="secondary"
          size="sm"
          className="text-xs py-1 px-2.5 inline-flex items-center gap-1 hover:bg-primary hover:text-on-primary transition-all shadow-xs"
          onClick={(e) => {
            e.stopPropagation();
            navigate(ROUTES.ADMIN.PAYROLL_DETAILS(item.id));
          }}
        >
          <span>Details</span>
          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[28px]">payments</span>
            <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">
              Driver Payroll & Settlements
            </h1>
          </div>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px] mt-0.5">
            Audit automatic trip payout calculations, driver wallet disbursements, and HireD platform margins
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={loadPayroll}
            disabled={isLoading}
            leftIcon={
              <span className={`material-symbols-outlined text-[16px] ${isLoading ? 'animate-spin' : ''}`}>
                refresh
              </span>
            }
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Metrics Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 my-5">
        {/* Metric 1: Total Driver Payouts */}
        <div className="p-4 rounded-xl bg-surface-container border border-border flex items-center justify-between shadow-xs">
          <div>
            <div className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
              Total Driver Earnings
            </div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {formatCurrency(metrics.totalDriver)}
            </div>
            <div className="text-[11px] text-on-surface-variant mt-0.5">
              Disbursed to driver wallets
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <span className="material-symbols-outlined text-[22px]">account_balance_wallet</span>
          </div>
        </div>

        {/* Metric 2: HireD Platform Margin */}
        <div className="p-4 rounded-xl bg-surface-container border border-border flex items-center justify-between shadow-xs">
          <div>
            <div className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
              HireD Platform Share
            </div>
            <div className="text-xl sm:text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
              {formatCurrency(metrics.totalPlatform)}
            </div>
            <div className="text-[11px] text-on-surface-variant mt-0.5">
              Retained commission margin
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-500/20">
            <span className="material-symbols-outlined text-[22px]">paid</span>
          </div>
        </div>

        {/* Metric 3: Total Gross Trip Volume */}
        <div className="p-4 rounded-xl bg-surface-container border border-border flex items-center justify-between shadow-xs">
          <div>
            <div className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
              Gross Trip Volume
            </div>
            <div className="text-xl sm:text-2xl font-bold text-on-surface mt-1">
              {formatCurrency(metrics.totalGross)}
            </div>
            <div className="text-[11px] text-on-surface-variant mt-0.5">
              Across {metrics.totalRecords} payroll records
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20">
            <span className="material-symbols-outlined text-[22px]">receipt_long</span>
          </div>
        </div>

        {/* Metric 4: Settlement Health */}
        <div className="p-4 rounded-xl bg-surface-container border border-border flex items-center justify-between shadow-xs">
          <div>
            <div className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
              Settlement Status
            </div>
            <div className="text-xl sm:text-2xl font-bold text-on-surface mt-1">
              {metrics.creditedCount} <span className="text-xs text-on-surface-variant font-normal">/ {metrics.totalRecords} Credited</span>
            </div>
            <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              <span>{metrics.pendingCount} pending reviews</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
            <span className="material-symbols-outlined text-[22px]">task_alt</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-3.5 bg-surface-container rounded-xl border border-border mb-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-xs">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
            search
          </span>
          <input
            type="text"
            placeholder="Search by driver, trip #, or company..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-surface border border-border rounded-lg text-xs sm:text-[13px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface text-xs"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Payout Status Filter */}
          <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
            <span>Payout:</span>
            <select
              value={payoutStatusFilter}
              onChange={(e) => setPayoutStatusFilter(e.target.value as any)}
              className="bg-surface border border-border rounded-lg px-2.5 py-1.5 text-xs text-on-surface focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="all">All Payouts</option>
              <option value="credited">Credited</option>
              <option value="pending">Pending</option>
              <option value="processed">Processed</option>
            </select>
          </div>

          {/* Payment Status Filter */}
          <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
            <span>Settlement:</span>
            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value as any)}
              className="bg-surface border border-border rounded-lg px-2.5 py-1.5 text-xs text-on-surface focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="all">All Settlements</option>
              <option value="paid">Settled</option>
              <option value="pending">Unsettled</option>
            </select>
          </div>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleClearFilters}
              className="text-xs py-1.5 px-2.5 text-on-surface-variant hover:text-error hover:border-error/30"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Error State Banner */}
      {error && (
        <div className="p-4 mb-4 rounded-xl bg-error/10 border border-error/20 flex items-start justify-between gap-3 text-error">
          <div className="flex items-center gap-2 text-xs sm:text-[13px]">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={loadPayroll} className="text-xs">
            Try Again
          </Button>
        </div>
      )}

      {/* Main Table Content */}
      <div className="bg-surface-container rounded-xl border border-border overflow-hidden shadow-xs">
        {!isLoading && !error && filteredRecords.length === 0 ? (
          <EmptyState
            icon="payments"
            title={hasActiveFilters ? 'No Matching Payroll Records' : 'No Payroll Records Available'}
            description={
              hasActiveFilters
                ? 'Try adjusting your search criteria or resetting the active status filters.'
                : 'Payroll records are automatically created as drivers complete trips and payout calculations are finalized.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" onClick={handleClearFilters}>
                  Clear All Filters
                </Button>
              ) : (
                <Button variant="primary" onClick={loadPayroll}>
                  Refresh Data
                </Button>
              )
            }
          />
        ) : (
          <>
            <DataTable<PayrollRecord>
              columns={columns}
              data={paginatedRecords}
              keyExtractor={(item) => String(item.id)}
              isLoading={isLoading}
              emptyMessage="No payroll records found."
              onRowClick={(item) => navigate(ROUTES.ADMIN.PAYROLL_DETAILS(item.id))}
              rowClassName={() => 'hover:bg-surface-container-high/60 cursor-pointer transition-colors'}
            />

            {/* Pagination Controls */}
            {!isLoading && filteredRecords.length > 0 && (
              <div className="p-3 border-t border-border flex items-center justify-between">
                <div className="text-xs text-on-surface-variant pl-2">
                  Showing <span className="font-semibold text-on-surface">{(currentPage - 1) * PAGE_SIZE + 1}</span> to{' '}
                  <span className="font-semibold text-on-surface">
                    {Math.min(currentPage * PAGE_SIZE, filteredRecords.length)}
                  </span>{' '}
                  of <span className="font-semibold text-on-surface">{filteredRecords.length}</span> records
                </div>
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={filteredRecords.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setCurrentPage}
                  itemLabel="records"
                />
              </div>
            )}
          </>
        )}
      </div>
    </PageContainer>
  );
};
