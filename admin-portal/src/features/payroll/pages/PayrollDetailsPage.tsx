import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { PayoutStatusBadge, PaymentStatusBadge } from '../components/PayrollStatusBadge';
import { payrollApi } from '../services/payrollApi';
import { PayrollRecord } from '../types';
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
      return `${day} ${month} ${year} at ${hours}:${mins}`;
    }
  } catch {
    // fallback
  }
  return String(dateStr);
}

function getInitials(name?: string | null): string {
  if (!name) return 'DR';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export const PayrollDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [record, setRecord] = useState<PayrollRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);

  const loadRecord = useCallback(async () => {
    if (!id || !id.trim()) {
      setIsNotFound(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsNotFound(false);

    try {
      const data = await payrollApi.getById(id);
      if (!data) {
        setIsNotFound(true);
      } else {
        setRecord(data);
      }
    } catch (err: any) {
      console.error('Failed to load payroll record:', err);
      const msg = err?.message || 'Failed to load payroll record.';
      if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
        setIsNotFound(true);
      } else {
        setError(msg);
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRecord();
  }, [loadRecord]);

  // Loading State
  if (isLoading) {
    return (
      <PageContainer>
        <div className="flex flex-col items-center justify-center min-h-[400px] text-on-surface-variant">
          <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mb-4" />
          <p className="font-medium text-sm">Loading payroll record #{id}...</p>
        </div>
      </PageContainer>
    );
  }

  // Not Found State
  if (isNotFound || !record) {
    return (
      <PageContainer>
        <div className="max-w-xl mx-auto my-12 p-8 rounded-2xl bg-surface-container border border-border text-center shadow-xs">
          <div className="w-16 h-16 rounded-full bg-error/10 text-error flex items-center justify-center mx-auto mb-4 border border-error/20">
            <span className="material-symbols-outlined text-[32px]">payments</span>
          </div>
          <h2 className="text-xl font-bold text-on-surface mb-2">Payroll Record Not Found</h2>
          <p className="text-sm text-on-surface-variant mb-6">
            We couldn't locate a driver payroll settlement record matching ID #{id}. It may have been removed or the ID is incorrect.
          </p>
          <Button variant="primary" onClick={() => navigate(ROUTES.ADMIN.PAYROLL)}>
            Back to Payroll List
          </Button>
        </div>
      </PageContainer>
    );
  }

  // Calculation variables
  const tripFare = Number(record.trip_amount) || 0;
  const driverAmount = Number(record.driver_amount) || 0;
  const platformAmount = Number(record.platform_amount ?? record.company_amount ?? 0);
  const driverRate = Number(record.applied_rate) || (tripFare > 0 ? Math.round((driverAmount / tripFare) * 100) : 0);
  const platformRate = Math.max(0, 100 - driverRate);

  return (
    <PageContainer>
      {/* Top Header & Breadcrumbs */}
      <div className="pb-4 border-b border-border">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-1.5 text-xs text-on-surface-variant mb-2.5">
          <Link to={ROUTES.ADMIN.DASHBOARD} className="hover:text-primary transition-colors">
            Dashboard
          </Link>
          <span className="material-symbols-outlined text-[14px]">chevron_right</span>
          <Link to={ROUTES.ADMIN.PAYROLL} className="hover:text-primary transition-colors">
            Payroll
          </Link>
          <span className="material-symbols-outlined text-[14px]">chevron_right</span>
          <span className="text-on-surface font-semibold">Record #PR-{record.id}</span>
        </div>

        {/* Title and Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(ROUTES.ADMIN.PAYROLL)}
              className="p-2"
              title="Back to Payroll Records"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            </Button>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-[26px] font-headline-xl font-bold text-on-surface">
                  Payroll Record #{record.id}
                </h1>
                <PayoutStatusBadge status={record.payout_status} />
                <PaymentStatusBadge status={record.payment_status} />
              </div>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Calculated on {formatDate(record.created_at)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={loadRecord}
              leftIcon={<span className="material-symbols-outlined text-[16px]">refresh</span>}
            >
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {/* Error state if any */}
      {error && (
        <div className="my-4 p-4 rounded-xl bg-error/10 border border-error/20 flex items-center justify-between text-error text-xs">
          <span>{error}</span>
          <Button variant="secondary" size="sm" onClick={loadRecord}>
            Retry
          </Button>
        </div>
      )}

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-5">
        {/* Left Column (2 Cols): Financial Split & Breakdown */}
        <div className="lg:col-span-2 space-y-5">
          {/* Revenue Split Card */}
          <div className="p-5 bg-surface-container rounded-2xl border border-border shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">pie_chart</span>
                <h2 className="text-base font-bold text-on-surface">Payout Split Breakdown</h2>
              </div>
              <span className="text-xs font-semibold text-on-surface-variant">
                Trip Total: {formatCurrency(tripFare)}
              </span>
            </div>

            {/* Split Visual Meter */}
            <div className="my-5">
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                  Driver Payout ({driverRate}%)
                </span>
                <span className="text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" />
                  HireD Platform Share ({platformRate}%)
                </span>
              </div>
              
              {/* Dual Color Progress Bar */}
              <div className="w-full h-3.5 bg-surface-container-high rounded-full overflow-hidden flex shadow-inner">
                <div
                  className="bg-emerald-500 h-full transition-all duration-500"
                  style={{ width: `${driverRate}%` }}
                  title={`Driver Share: ${driverRate}% (${formatCurrency(driverAmount)})`}
                />
                <div
                  className="bg-indigo-500 h-full transition-all duration-500"
                  style={{ width: `${platformRate}%` }}
                  title={`Platform Share: ${platformRate}% (${formatCurrency(platformAmount)})`}
                />
              </div>
            </div>

            {/* Financial Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="p-3.5 rounded-xl bg-surface border border-border">
                <div className="text-[11px] font-medium text-on-surface-variant uppercase">Gross Trip Fare</div>
                <div className="text-lg font-bold text-on-surface mt-1">{formatCurrency(tripFare)}</div>
                <div className="text-[10px] text-on-surface-variant mt-0.5">Base order fare</div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
                <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 uppercase">Driver Payout</div>
                <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-1">{formatCurrency(driverAmount)}</div>
                <div className="text-[10px] text-on-surface-variant mt-0.5">{driverRate}% allocated rate</div>
              </div>

              <div className="p-3.5 rounded-xl bg-indigo-500/5 border border-indigo-500/20">
                <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 uppercase">Platform Margin</div>
                <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400 mt-1">{formatCurrency(platformAmount)}</div>
                <div className="text-[10px] text-on-surface-variant mt-0.5">{platformRate}% retained commission</div>
              </div>
            </div>
          </div>

          {/* Audit Ledger & Calculation Table */}
          <div className="p-5 bg-surface-container rounded-2xl border border-border shadow-xs">
            <div className="flex items-center gap-2 pb-3 border-b border-border">
              <span className="material-symbols-outlined text-primary text-[20px]">receipt_long</span>
              <h2 className="text-base font-bold text-on-surface">Settlement Ledger & Calculation</h2>
            </div>

            <div className="divide-y divide-border text-xs mt-2">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-on-surface-variant font-medium">Calculation Algorithm</span>
                <span className="font-semibold text-on-surface">Proportional Revenue Share (Snapshot)</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-on-surface-variant font-medium">Applied Driver Rate</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{driverRate}.00%</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-on-surface-variant font-medium">Driver Net Earnings</span>
                <span className="font-bold text-on-surface">{formatCurrency(driverAmount)}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-on-surface-variant font-medium">Applied Platform Margin</span>
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">{platformRate}.00%</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-on-surface-variant font-medium">HireD Retained Amount</span>
                <span className="font-bold text-on-surface">{formatCurrency(platformAmount)}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-on-surface-variant font-medium">Total Balance Accounting</span>
                <span className="font-bold text-on-surface">{formatCurrency(driverAmount + platformAmount)}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-on-surface-variant font-medium">Driver Wallet Payout Status</span>
                <PayoutStatusBadge status={record.payout_status} />
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-on-surface-variant font-medium">Invoice Settlement Status</span>
                <PaymentStatusBadge status={record.payment_status} />
              </div>
            </div>

            {/* Immutability Note */}
            <div className="mt-4 p-3 rounded-xl bg-surface border border-border/80 flex items-start gap-2.5 text-[11px] text-on-surface-variant">
              <span className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.5">lock</span>
              <div>
                <span className="font-semibold text-on-surface">Historical Snapshot Protection: </span>
                This calculation is locked. Even if the company's agreed revenue split is altered for future trips, this historical payout record remains unchanged.
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Associated Trip & Driver Details */}
        <div className="space-y-5">
          {/* Driver Card */}
          <div className="p-5 bg-surface-container rounded-2xl border border-border shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">badge</span>
                <h2 className="text-base font-bold text-on-surface">Driver Information</h2>
              </div>
              <Link
                to={ROUTES.ADMIN.DRIVERS}
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-0.5"
              >
                <span>Drivers</span>
                <span className="material-symbols-outlined text-[13px]">open_in_new</span>
              </Link>
            </div>

            <div className="flex items-center gap-3.5 my-4">
              <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-base shrink-0 border border-primary/20">
                {getInitials(record.driver_name)}
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-on-surface text-sm truncate">
                  {record.driver_name || `Driver #${record.driver_id}`}
                </h3>
                <p className="text-xs text-on-surface-variant truncate">
                  {record.driver_phone || `Driver ID: ${record.driver_id}`}
                </p>
                {record.driver_email && (
                  <p className="text-[11px] text-on-surface-variant truncate">
                    {record.driver_email}
                  </p>
                )}
              </div>
            </div>

            <div className="divide-y divide-border text-xs">
              <div className="py-2 flex items-center justify-between">
                <span className="text-on-surface-variant">Driver ID</span>
                <span className="font-medium text-on-surface">#{record.driver_id}</span>
              </div>
              {record.driver_license_number && (
                <div className="py-2 flex items-center justify-between">
                  <span className="text-on-surface-variant">License No.</span>
                  <span className="font-medium text-on-surface font-mono">{record.driver_license_number}</span>
                </div>
              )}
              <div className="py-2 flex items-center justify-between">
                <span className="text-on-surface-variant">Disbursement</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(record.driver_amount)}
                </span>
              </div>
            </div>
          </div>

          {/* Related Trip Card */}
          <div className="p-5 bg-surface-container rounded-2xl border border-border shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">local_shipping</span>
                <h2 className="text-base font-bold text-on-surface">Related Trip</h2>
              </div>
              <Link
                to={ROUTES.ADMIN.TRIP_DETAILS(record.trip_id)}
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-0.5"
              >
                <span>View Trip</span>
                <span className="material-symbols-outlined text-[13px]">open_in_new</span>
              </Link>
            </div>

            <div className="divide-y divide-border text-xs mt-3">
              <div className="py-2 flex items-center justify-between">
                <span className="text-on-surface-variant">Trip Number</span>
                <Link
                  to={ROUTES.ADMIN.TRIP_DETAILS(record.trip_id)}
                  className="font-bold text-primary hover:underline"
                >
                  {record.trip_number || `TRP-${record.trip_id}`}
                </Link>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-on-surface-variant">Trip ID</span>
                <span className="font-medium text-on-surface">#{record.trip_id}</span>
              </div>
              {record.order_id && (
                <div className="py-2 flex items-center justify-between">
                  <span className="text-on-surface-variant">Order Reference</span>
                  <Link
                    to={ROUTES.ADMIN.ORDER_DETAILS(record.order_id)}
                    className="font-semibold text-primary hover:underline"
                  >
                    {record.order_number || `#ORD-${record.order_id}`}
                  </Link>
                </div>
              )}
              <div className="py-2 flex items-center justify-between">
                <span className="text-on-surface-variant">Company</span>
                <span className="font-medium text-on-surface truncate max-w-[150px]">
                  {record.company_name || `Company #${record.company_id}`}
                </span>
              </div>
              {record.pickup_location && (
                <div className="py-2">
                  <span className="text-on-surface-variant block mb-0.5">Pickup Location</span>
                  <span className="font-medium text-on-surface truncate block">
                    {record.pickup_location}
                  </span>
                </div>
              )}
              {record.drop_location && (
                <div className="py-2">
                  <span className="text-on-surface-variant block mb-0.5">Drop Location</span>
                  <span className="font-medium text-on-surface truncate block">
                    {record.drop_location}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-border">
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-center text-xs"
                onClick={() => navigate(ROUTES.ADMIN.TRIP_DETAILS(record.trip_id))}
                leftIcon={<span className="material-symbols-outlined text-[16px]">visibility</span>}
              >
                Inspect Trip Execution
              </Button>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
};
