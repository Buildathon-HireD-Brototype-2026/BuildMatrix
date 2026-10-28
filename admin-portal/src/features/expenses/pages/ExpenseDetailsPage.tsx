import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { ExpenseCategoryBadge } from '../components/ExpenseCategoryBadge';
import { expensesApi } from '../services/expensesApi';
import { AdminExpense } from '../types';
import { ROUTES } from '../../../app/config';

function formatExpenseDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const date = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${date} at ${hours}:${mins}`;
    }
  } catch {
    // fallback
  }
  return String(dateStr);
}

function getInitials(name?: string): string {
  if (!name) return 'DR';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function isImageDocument(url?: string | null): boolean {
  if (!url) return false;
  const cleanUrl = url.split('?')[0].toLowerCase();
  return (
    cleanUrl.endsWith('.jpg') ||
    cleanUrl.endsWith('.jpeg') ||
    cleanUrl.endsWith('.png') ||
    cleanUrl.endsWith('.webp') ||
    cleanUrl.endsWith('.gif')
  );
}

export const ExpenseDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [expense, setExpense] = useState<AdminExpense | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Reimbursement Modal State
  const [isReimburseModalOpen, setIsReimburseModalOpen] = useState(false);
  const [isReimbursing, setIsReimbursing] = useState(false);
  const [reimburseSuccessMsg, setReimburseSuccessMsg] = useState<string | null>(null);
  const [reimburseError, setReimburseError] = useState<string | null>(null);

  const loadExpense = useCallback(async () => {
    if (!id || !id.trim()) {
      setIsNotFound(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsNotFound(false);
    setImageError(false);

    try {
      const data = await expensesApi.getById(id);
      if (!data) {
        setIsNotFound(true);
      } else {
        setExpense(data);
      }
    } catch (err: any) {
      console.error('Failed to load expense details:', err);
      const msg = err?.message || 'Failed to fetch expense details.';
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
    loadExpense();
  }, [loadExpense]);

  const handleReimburseConfirm = async () => {
    if (!expense) return;
    setIsReimbursing(true);
    setReimburseError(null);
    try {
      const res = await expensesApi.reimburse(expense.id);
      const updatedExpense = res.expense || {
        ...expense,
        status: 'reimbursed' as const,
        reimbursed_at: new Date().toISOString(),
        wallet_transaction_id: res.transaction?.id,
      };
      setExpense(updatedExpense);
      setIsReimburseModalOpen(false);
      setReimburseSuccessMsg(
        `Successfully credited ₹${Number(expense.amount).toFixed(2)} to ${expense.driver_name || 'Driver'}'s wallet!`
      );
    } catch (err: any) {
      console.error('Failed to reimburse expense claim:', err);
      setReimburseError(
        err?.response?.data?.message || err?.message || 'Failed to process driver wallet reimbursement.'
      );
    } finally {
      setIsReimbursing(false);
    }
  };

  if (isLoading) {
    return (
      <PageContainer>
        <div className="flex flex-col items-center justify-center p-20 text-on-surface-variant gap-3">
          <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium">Loading expense disbursement details and receipt verification...</span>
        </div>
      </PageContainer>
    );
  }

  if (isNotFound) {
    return (
      <PageContainer>
        <div className="p-12 text-center flex flex-col items-center justify-center gap-4 max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant">
            <span className="material-symbols-outlined text-[32px]">account_balance_wallet</span>
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-on-surface">Expense Not Found</h2>
            <p className="text-sm text-on-surface-variant">
              The expense reference <span className="font-mono font-semibold text-on-surface">#EXP-{id}</span> does not exist or has been removed.
            </p>
          </div>
          <Button variant="primary" onClick={() => navigate(ROUTES.ADMIN.EXPENSES)}>
            Back to Expenses List
          </Button>
        </div>
      </PageContainer>
    );
  }

  if (error || !expense) {
    return (
      <PageContainer>
        <div className="p-8 rounded-xl border border-error/30 bg-error/10 text-error flex flex-col items-center justify-center gap-3 max-w-lg mx-auto text-center mt-6">
          <span className="material-symbols-outlined text-4xl">warning</span>
          <div className="space-y-1">
            <h3 className="font-bold text-base">Unable to load expense</h3>
            <p className="text-xs sm:text-sm text-error/90">{error || 'An unexpected error occurred while loading this expense.'}</p>
          </div>
          <div className="flex items-center gap-2 pt-2">
            <Button variant="primary" size="sm" onClick={loadExpense}>
              Retry Loading
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate(ROUTES.ADMIN.EXPENSES)}>
              Back to Expenses List
            </Button>
          </div>
        </div>
      </PageContainer>
    );
  }

  const tripRef = expense.trip_number || `TRP-${expense.trip_id}`;
  const orderRef = expense.order_number || (expense.order_id ? `ORD-${expense.order_id}` : null);
  const amount = Number(expense.amount) || 0;
  const isImage = isImageDocument(expense.receipt_url);
  const isDirectWebUrl = Boolean(
    expense.receipt_url &&
      (expense.receipt_url.startsWith('http://') ||
        expense.receipt_url.startsWith('https://') ||
        expense.receipt_url.startsWith('blob:') ||
        expense.receipt_url.startsWith('data:'))
  );
  const isReimbursed = expense.status === 'reimbursed';

  return (
    <PageContainer>
      {/* Top Breadcrumb & Navigation */}
      <div className="flex flex-col gap-3 pb-3 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-on-surface-variant">
            <Link to={ROUTES.ADMIN.EXPENSES} className="hover:text-primary transition-colors flex items-center gap-1 font-medium">
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Expenses</span>
            </Link>
            <span>/</span>
            <span className="font-mono font-semibold text-on-surface">#EXP-{expense.id}</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadExpense}
              leftIcon={<span className="material-symbols-outlined text-[16px]">refresh</span>}
            >
              Refresh
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold font-mono text-on-surface">
              #EXP-{expense.id}
            </h1>
            <ExpenseCategoryBadge category={expense.expense_type} />
            <span className="font-mono font-bold text-xl sm:text-2xl text-on-surface">
              ₹{amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            {isReimbursed ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                <span>Reimbursed</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                <span className="material-symbols-outlined text-[16px]">pending</span>
                <span>Pending Review</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {!isReimbursed ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setReimburseError(null);
                  setIsReimburseModalOpen(true);
                }}
                leftIcon={<span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-sm"
              >
                Reimburse ₹{amount.toFixed(2)} to Driver Wallet
              </Button>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                <span className="material-symbols-outlined text-[18px]">verified</span>
                <span>Reimbursed to Driver Wallet</span>
              </div>
            )}

            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(ROUTES.ADMIN.EXPENSES)}
              leftIcon={<span className="material-symbols-outlined text-[16px]">format_list_bulleted</span>}
            >
              Back to List
            </Button>
          </div>
        </div>
      </div>

      {/* Success Notification Alert */}
      {reimburseSuccessMsg && (
        <div className="mt-4 p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-xl">check_circle</span>
            <span className="text-sm font-semibold">{reimburseSuccessMsg}</span>
          </div>
          <button
            onClick={() => setReimburseSuccessMsg(null)}
            className="text-emerald-600 dark:text-emerald-400 hover:opacity-75"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Main Grid: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4 pb-10">
        {/* Left Column: Expense Breakdown & Supporting Receipt (2 cols span) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Claim Breakdown Card */}
          <div className="p-5 rounded-2xl bg-surface border border-border shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">payments</span>
                <h3 className="font-title-md font-bold text-on-surface">Disbursement Details</h3>
              </div>
              <span className="text-xs text-on-surface-variant font-medium">
                Claim Logged: {formatExpenseDate(expense.created_at)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-surface-container/60 dark:bg-surface-container/30 border border-border">
                <span className="text-xs text-on-surface-variant block mb-1">Claim Amount</span>
                <div className="font-mono font-bold text-2xl text-on-surface">
                  ₹{amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                  Route expense claim
                </div>
              </div>

              <div className="p-4 rounded-xl bg-surface-container/60 dark:bg-surface-container/30 border border-border">
                <span className="text-xs text-on-surface-variant block mb-1">Classification</span>
                <div className="mt-1">
                  <ExpenseCategoryBadge category={expense.expense_type} />
                </div>
                <div className="text-[11px] text-on-surface-variant mt-1.5 capitalize">
                  {expense.expense_type} disbursement
                </div>
              </div>

              <div className="p-4 rounded-xl bg-surface-container/60 dark:bg-surface-container/30 border border-border">
                <span className="text-xs text-on-surface-variant block mb-1">Wallet Settlement</span>
                {isReimbursed ? (
                  <div>
                    <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <span className="material-symbols-outlined text-[16px]">check_circle</span>
                      <span>Credited to Wallet</span>
                    </div>
                    <div className="text-[11px] text-on-surface-variant mt-0.5">
                      {formatExpenseDate(expense.reimbursed_at)}
                    </div>
                    {expense.wallet_transaction_id && (
                      <div className="text-[10px] font-mono text-on-surface-variant/80 mt-0.5">
                        Tx #{expense.wallet_transaction_id}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-400">
                      <span className="material-symbols-outlined text-[16px]">hourglass_top</span>
                      <span>Pending Disbursement</span>
                    </div>
                    <div className="text-[11px] text-on-surface-variant mt-0.5">
                      Ready for 1-click credit
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Description note */}
            <div>
              <span className="text-xs font-semibold text-on-surface-variant block mb-1">
                Description / Driver Note:
              </span>
              <div className="p-3.5 rounded-xl bg-surface-container/40 border border-border text-xs sm:text-sm text-on-surface">
                {expense.description ? (
                  <span>"{expense.description}"</span>
                ) : (
                  <span className="text-on-surface-variant italic">No description provided for this expense claim.</span>
                )}
              </div>
            </div>
          </div>

          {/* Supporting Receipt Document Card */}
          <div className="p-5 rounded-2xl bg-surface border border-border shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">receipt_long</span>
                <h3 className="font-title-md font-bold text-on-surface">Receipt Document Proof</h3>
              </div>
              {expense.receipt_url && isDirectWebUrl && (
                <a
                  href={expense.receipt_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-semibold"
                >
                  <span>Open Full Document</span>
                  <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                </a>
              )}
            </div>

            {expense.receipt_url ? (
              <div className="space-y-3">
                {isImage && !imageError && isDirectWebUrl ? (
                  <div className="border border-border rounded-xl overflow-hidden bg-surface-container/30 p-2 flex items-center justify-center max-h-[480px]">
                    <img
                      src={expense.receipt_url}
                      alt={`Receipt proof for expense #${expense.id}`}
                      onError={() => setImageError(true)}
                      className="max-h-[460px] object-contain rounded-lg shadow-sm"
                    />
                  </div>
                ) : (
                  <div className="p-6 rounded-xl bg-surface-container/50 border border-border flex flex-col items-center justify-center gap-3 text-center">
                    <span className="material-symbols-outlined text-5xl text-primary">
                      {isImage ? 'image' : 'description'}
                    </span>
                    <div>
                      <div className="font-semibold text-sm text-on-surface">
                        {isImage ? 'Receipt Image Proof Available' : 'Supporting Invoice / Document Attached'}
                      </div>
                      <div className="text-xs text-on-surface-variant mt-0.5">
                        {isDirectWebUrl
                          ? 'Click below to securely view or download the attached document proof'
                          : 'Document proof key registered in system records'}
                      </div>
                    </div>
                    {isDirectWebUrl ? (
                      <a
                        href={expense.receipt_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1"
                      >
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon={<span className="material-symbols-outlined text-[16px]">file_download</span>}
                        >
                          Download / View Document
                        </Button>
                      </a>
                    ) : (
                      <div className="mt-1 font-mono text-xs text-on-surface-variant bg-surface-container px-3 py-1.5 rounded-lg border border-border max-w-sm truncate">
                        {expense.receipt_url}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-amber-500/10 border border-amber-500/30 text-center space-y-1">
                <span className="material-symbols-outlined text-[32px] text-amber-600">receipt</span>
                <div className="text-sm font-bold text-amber-800 dark:text-amber-300">
                  No Receipt Document Attached
                </div>
                <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
                  This expense record does not contain an uploaded receipt image or PDF invoice.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Associated Trip, Driver, and Order Cards (1 col) */}
        <div className="space-y-6">
          {/* Quick Reimbursement Callout Card (if pending) */}
          {!isReimbursed && (
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/30 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <span className="material-symbols-outlined text-[22px]">account_balance_wallet</span>
                <h4 className="font-bold text-sm">Disbursement Action</h4>
              </div>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Reimburse ₹{amount.toFixed(2)} to driver {expense.driver_name || 'account'} immediately. Amount will be credited to the driver's wallet with an audited transaction record.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setReimburseError(null);
                  setIsReimburseModalOpen(true);
                }}
                leftIcon={<span className="material-symbols-outlined text-[16px]">payments</span>}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Reimburse ₹{amount.toFixed(2)} Now
              </Button>
            </div>
          )}

          {/* Associated Transit Trip Card */}
          <div className="p-5 rounded-2xl bg-surface border border-border shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">route</span>
                <h3 className="font-title-md font-bold text-on-surface">Associated Trip</h3>
              </div>
              <Link
                to={`/admin/trips/${expense.trip_id}`}
                className="text-xs text-primary hover:underline font-semibold"
              >
                View Trip
              </Link>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-on-surface-variant block text-[11px]">Trip Identifier</span>
                <Link
                  to={`/admin/trips/${expense.trip_id}`}
                  className="font-mono font-bold text-primary hover:underline text-sm flex items-center gap-1"
                >
                  #{tripRef}
                  <span className="material-symbols-outlined text-[13px]">arrow_forward</span>
                </Link>
              </div>

              {(expense.pickup_location || expense.drop_location) && (
                <div className="space-y-2 pt-1 border-t border-border">
                  <div>
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 block">
                      Pickup:
                    </span>
                    <span className="text-on-surface line-clamp-1" title={expense.pickup_location || ''}>
                      {expense.pickup_location || 'Address not specified'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-rose-500 dark:text-rose-400 block">
                      Drop-off:
                    </span>
                    <span className="text-on-surface line-clamp-1" title={expense.drop_location || ''}>
                      {expense.drop_location || 'Address not specified'}
                    </span>
                  </div>
                </div>
              )}

              {expense.trip_status && (
                <div className="pt-2 border-t border-border flex items-center justify-between">
                  <span className="text-on-surface-variant">Trip Execution Status</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-surface-container font-mono text-on-surface">
                    {expense.trip_status}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Assigned Driver Card */}
          <div className="p-5 rounded-2xl bg-surface border border-border shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <span className="material-symbols-outlined text-primary text-[20px]">badge</span>
              <h3 className="font-title-md font-bold text-on-surface">Assigned Driver</h3>
            </div>

            {expense.driver_name || expense.driver_id ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/20 text-primary font-bold text-sm flex items-center justify-center shrink-0">
                    {getInitials(expense.driver_name || undefined)}
                  </div>
                  <div>
                    <div className="font-bold text-on-surface text-sm">
                      {expense.driver_name || `Driver #${expense.driver_id}`}
                    </div>
                    {expense.driver_phone && (
                      <div className="text-[11px] text-on-surface-variant font-mono">
                        {expense.driver_phone}
                      </div>
                    )}
                  </div>
                </div>

                {expense.driver_license_number && (
                  <div className="p-2.5 rounded-lg bg-surface-container/50 border border-border font-mono text-[11px]">
                    <span className="text-on-surface-variant block text-[10px] uppercase">License #</span>
                    <span className="font-semibold text-on-surface">{expense.driver_license_number}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-on-surface-variant italic">
                No driver information associated with this trip.
              </div>
            )}
          </div>

          {/* Corporate Client & Order Card */}
          <div className="p-5 rounded-2xl bg-surface border border-border shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">inventory_2</span>
                <h3 className="font-title-md font-bold text-on-surface">Corporate Account & Order</h3>
              </div>
              {orderRef && (
                <Link
                  to={`/admin/orders/${expense.order_id || orderRef}`}
                  className="text-xs text-primary hover:underline font-semibold"
                >
                  View Order
                </Link>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-on-surface-variant block text-[11px]">Corporate Client</span>
                <span className="font-semibold text-on-surface text-sm">
                  {expense.company_name || 'Standard Client'}
                </span>
                {expense.company_email && (
                  <span className="text-[11px] text-on-surface-variant block mt-0.5">
                    {expense.company_email}
                  </span>
                )}
                {expense.company_phone && (
                  <span className="text-[11px] text-on-surface-variant font-mono block">
                    {expense.company_phone}
                  </span>
                )}
              </div>

              {orderRef && (
                <div className="pt-2 border-t border-border">
                  <span className="text-on-surface-variant block text-[11px]">Order Reference</span>
                  <Link
                    to={`/admin/orders/${expense.order_id || orderRef}`}
                    className="font-mono font-bold text-primary hover:underline flex items-center gap-1"
                  >
                    #{orderRef}
                    <span className="material-symbols-outlined text-[13px]">open_in_new</span>
                  </Link>
                </div>
              )}

              {expense.vehicle_type && (
                <div className="pt-2 border-t border-border flex items-center justify-between">
                  <span className="text-on-surface-variant">Vehicle Class</span>
                  <span className="font-semibold text-on-surface">{expense.vehicle_type}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reimbursement Confirmation Modal */}
      {isReimburseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-surface border border-border rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-scaleUp">
            {/* Modal Header */}
            <div className="p-5 border-b border-border flex items-center justify-between bg-surface-container/30">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]">account_balance_wallet</span>
                </div>
                <div>
                  <h3 className="font-bold text-base text-on-surface">Confirm Reimbursement</h3>
                  <span className="text-xs text-on-surface-variant">Disbursement to Driver Wallet</span>
                </div>
              </div>
              <button
                onClick={() => !isReimbursing && setIsReimburseModalOpen(false)}
                disabled={isReimbursing}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-lg"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {reimburseError && (
                <div className="p-3 rounded-xl bg-error/10 border border-error/20 text-error text-xs flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{reimburseError}</span>
                </div>
              )}

              <div className="p-4 rounded-xl bg-surface-container/60 border border-border space-y-2.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-on-surface-variant">Beneficiary Driver:</span>
                  <span className="font-bold text-on-surface">{expense.driver_name || `Driver #${expense.driver_id}`}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-on-surface-variant">Associated Trip:</span>
                  <span className="font-mono font-semibold text-primary">#{tripRef}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-on-surface-variant">Expense Category:</span>
                  <span className="font-semibold text-on-surface capitalize">{expense.expense_type}</span>
                </div>
                <div className="pt-2 border-t border-border flex justify-between items-center">
                  <span className="text-xs font-semibold text-on-surface">Reimbursement Total:</span>
                  <span className="font-mono font-bold text-xl text-emerald-600 dark:text-emerald-400">
                    ₹{amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <p className="text-xs text-on-surface-variant leading-relaxed">
                By confirming, this amount will be immediately credited into the driver's balance and logged as an official <span className="font-medium text-on-surface">Toll / Fuel Reimbursement</span> ledger credit.
              </p>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-border bg-surface-container/20 flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsReimburseModalOpen(false)}
                disabled={isReimbursing}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleReimburseConfirm}
                disabled={isReimbursing}
                leftIcon={
                  isReimbursing ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span className="material-symbols-outlined text-[16px]">check</span>
                  )
                }
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {isReimbursing ? 'Processing Credit...' : `Confirm & Reimburse ₹${amount.toFixed(2)}`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
};
