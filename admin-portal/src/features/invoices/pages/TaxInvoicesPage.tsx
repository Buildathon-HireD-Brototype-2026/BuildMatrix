import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { EmptyState } from '../../../components/common/EmptyState';
import { taxInvoicesApi } from '../services/taxInvoicesApi';
import { TaxInvoice, TaxInvoiceMetrics } from '../types';
import { TaxInvoicesMetrics } from '../components/TaxInvoicesMetrics';
import { InvoiceStatusBadge } from '../components/InvoiceStatusBadge';
import { InvoicePaymentVerifyModal } from '../components/InvoicePaymentVerifyModal';
import { ADMIN_ROUTES } from '../../../utils/constants';

export const TaxInvoicesPage: React.FC = () => {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<TaxInvoice[]>([]);
  const [metrics, setMetrics] = useState<TaxInvoiceMetrics>({
    total_invoiced_amount: 0,
    total_invoices_count: 0,
    pending_verification_count: 0,
    paid_count: 0,
    pending_count: 0,
    overdue_count: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Verify Modal
  const [selectedInvoiceForVerify, setSelectedInvoiceForVerify] = useState<TaxInvoice | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await taxInvoicesApi.getAllTaxInvoices({
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        search: searchQuery.trim() || undefined,
      });
      setInvoices(res.invoices);
      setMetrics(res.metrics);
    } catch (err: any) {
      console.error('Failed to load tax invoices:', err);
      setError(err?.message || 'Failed to retrieve tax invoices ledger from backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [selectedStatus]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const handleVerifySuccess = (updated: TaxInvoice) => {
    const isPaid = updated.payment_status === 'paid';
    showToast(
      isPaid
        ? `Invoice ${updated.invoice_number} successfully verified and marked as Paid!`
        : `Payment proof for ${updated.invoice_number} was rejected and returned to pending.`
    );
    fetchInvoices();
  };

  const formatCurrency = (val: number | string | undefined | null) =>
    `₹${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return '—';
    try {
      return new Date(isoString).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return isoString;
    }
  };

  // Client-side search filtering (if not using debounced backend search)
  const filteredInvoices = useMemo(() => {
    if (!searchQuery.trim()) return invoices;
    const q = searchQuery.toLowerCase().trim();
    return invoices.filter(
      (inv) =>
        inv.invoice_number.toLowerCase().includes(q) ||
        (inv.company_name || '').toLowerCase().includes(q) ||
        (inv.company_email || '').toLowerCase().includes(q) ||
        (inv.payment_reference || '').toLowerCase().includes(q) ||
        (inv.payment_bank_name || '').toLowerCase().includes(q)
    );
  }, [invoices, searchQuery]);

  return (
    <PageContainer>
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-tertiary text-on-tertiary px-4 py-3 rounded-xl shadow-xl font-body-md text-sm font-semibold flex items-center gap-2.5 animate-slide-in">
          <span className="material-symbols-outlined text-[20px]">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl lg:text-[28px] font-headline-xl font-bold text-on-surface">
              Tax Invoices Ledger
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-semibold px-2.5 py-0.5 rounded-full">
              INV-...
            </span>
          </div>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px] mt-0.5">
            Audit itemized freight tax invoices, verify offline bank remittances, and inspect GST reconciliation
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            size="md"
            onClick={fetchInvoices}
            leftIcon={<span className="material-symbols-outlined text-[18px]">refresh</span>}
            disabled={loading}
          >
            Refresh
          </Button>

          <Button
            variant="secondary"
            size="md"
            onClick={() => navigate(ADMIN_ROUTES.MONTHLY_STATEMENTS)}
            leftIcon={<span className="material-symbols-outlined text-[18px]">table_chart</span>}
          >
            Monthly Statements
          </Button>
        </div>
      </div>

      {/* Pending Verifications Urgent Banner */}
      {metrics.pending_verification_count > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">notification_important</span>
            </div>
            <div>
              <p className="font-bold text-sm text-amber-900 dark:text-amber-200">
                Action Required: {metrics.pending_verification_count} Payment(s) Awaiting Bank Audit
              </p>
              <p className="text-amber-800 dark:text-amber-300/90 mt-0.5">
                Corporate clients have uploaded bank transfer receipts (NEFT/RTGS/IMPS). Audit the transaction references and verify payments.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setSelectedStatus('in_progress')}
            className="bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap shrink-0"
            leftIcon={<span className="material-symbols-outlined text-[16px]">verified_user</span>}
          >
            Filter Pending Audit ({metrics.pending_verification_count})
          </Button>
        </div>
      )}

      {/* KPI Cards */}
      <TaxInvoicesMetrics
        metrics={metrics}
        onFilterClick={(status) => setSelectedStatus(status)}
      />

      {/* Filter and Search Bar */}
      <div className="bg-surface rounded-xl p-4 border border-border shadow-xs mb-6 space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">
          {/* Search Box */}
          <div className="w-full md:flex-1">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by invoice number (INV-...), company name, or transaction ID..."
              leftIcon={<span className="material-symbols-outlined text-[18px]">search</span>}
              className="text-xs"
            />
          </div>

          {/* Status Tabs Filter */}
          <div className="w-full md:w-64">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
            >
              <option value="all">All Payment Statuses</option>
              <option value="in_progress">
                Payment Submitted ({metrics.pending_verification_count})
              </option>
              <option value="pending">Pending Payment ({metrics.pending_count})</option>
              <option value="paid">Paid & Reconciled ({metrics.paid_count})</option>
              <option value="overdue">Overdue ({metrics.overdue_count})</option>
            </select>
          </div>

          {/* Clear Filters */}
          {(searchQuery || selectedStatus !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedStatus('all');
              }}
              className="text-xs text-on-surface-variant hover:text-on-surface font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap px-2"
            >
              <span className="material-symbols-outlined text-[16px]">clear</span>
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Invoices Ledger Table / UI States */}
      {loading ? (
        <div className="bg-surface rounded-xl border border-border p-12 text-center shadow-xs">
          <span className="w-9 h-9 border-3 border-primary border-t-transparent rounded-full animate-spin inline-block mb-3" />
          <h3 className="text-base font-bold text-on-surface">Loading Tax Invoices Ledger</h3>
          <p className="text-xs text-on-surface-variant mt-1">
            Querying corporate tax invoice items, payment submissions, and audit trails...
          </p>
        </div>
      ) : error ? (
        <div className="bg-error-container text-on-error-container rounded-xl border border-error/20 p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-error text-[24px] shrink-0 mt-0.5">
              error
            </span>
            <div>
              <h3 className="text-base font-bold">Failed to Load Invoices</h3>
              <p className="text-xs mt-1 opacity-90">{error}</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-4 text-xs"
                onClick={fetchInvoices}
              >
                Try Again
              </Button>
            </div>
          </div>
        </div>
      ) : filteredInvoices.length === 0 ? (
        <EmptyState
          icon="receipt_long"
          title="No Tax Invoices Found"
          description={
            searchQuery || selectedStatus !== 'all'
              ? 'No tax invoices match your selected search or status filters. Try clearing filters.'
              : 'No tax invoices have been generated yet. When monthly statements are finalized, invoices are published to partners.'
          }
          action={
            selectedStatus !== 'all' || searchQuery ? (
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setSelectedStatus('all');
                  setSearchQuery('');
                }}
              >
                Clear Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-surface-variant/40 border-b border-border text-on-surface-variant font-semibold select-none">
                  <th className="py-3.5 px-4">Invoice No & Date</th>
                  <th className="py-3.5 px-4">Corporate Client</th>
                  <th className="py-3.5 px-4">Statement Ref</th>
                  <th className="py-3.5 px-4">Subtotal + Expenses</th>
                  <th className="py-3.5 px-4">Total Amount</th>
                  <th className="py-3.5 px-4">Payment Status</th>
                  <th className="py-3.5 px-4">Transaction ID / Number</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredInvoices.map((inv) => {
                  const isSubmitted =
                    inv.payment_status === 'in_progress' ||
                    inv.payment_status === 'payment_submitted';
                  const isPaid = inv.payment_status === 'paid';
                  const isRejected =
                    (inv.payment_status === 'pending' || (inv.payment_status as string) === 'unpaid') &&
                    Boolean(inv.payment_notes && inv.payment_reference);

                  return (
                    <tr
                      key={`inv-${inv.id}`}
                      className={`hover:bg-surface-variant/20 transition-colors group ${
                        isSubmitted
                          ? 'bg-amber-500/5'
                          : isRejected
                          ? 'bg-red-500/5'
                          : ''
                      }`}
                    >
                      {/* Invoice No & Date */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-sm text-on-surface font-mono">
                          {inv.invoice_number}
                        </div>
                        <div className="text-[11px] text-on-surface-variant mt-0.5">
                          Issued: {formatDate(inv.created_at)}
                        </div>
                      </td>

                      {/* Corporate Client */}
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <div className="font-semibold text-on-surface truncate">
                          {inv.company_name}
                        </div>
                        {inv.company_email && (
                          <div className="text-[11px] text-on-surface-variant truncate mt-0.5">
                            {inv.company_email}
                          </div>
                        )}
                      </td>

                      {/* Statement Ref */}
                      <td className="py-3.5 px-4">
                        {inv.statement_id ? (
                          <span className="font-mono text-[11px] bg-surface-variant/60 text-on-surface px-2 py-0.5 rounded-md font-medium">
                            {inv.statement_number || `#STM-${String(inv.statement_id).padStart(4, '0')}`}
                          </span>
                        ) : (
                          <span className="text-[11px] text-on-surface-variant italic">Direct</span>
                        )}
                      </td>

                      {/* Subtotal + Expenses */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-medium text-on-surface">
                          {formatCurrency(inv.subtotal_amount)}
                        </div>
                        <div className="text-[10px] text-on-surface-variant font-mono">
                          + {formatCurrency(inv.tax_amount)} expenses
                        </div>
                      </td>

                      {/* Total Amount */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-bold text-sm text-primary">
                          {formatCurrency(inv.total_amount)}
                        </div>
                        {inv.payment_due_date && (
                          <div className="text-[10px] text-on-surface-variant">
                            Due: {formatDate(inv.payment_due_date)}
                          </div>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4">
                        <InvoiceStatusBadge status={isRejected ? 'rejected' : inv.payment_status} />
                      </td>

                      {/* Transaction ID / Number */}
                      <td className="py-3.5 px-4">
                        {inv.payment_reference ? (
                          <div>
                            <span className="font-mono font-bold text-on-surface text-[11px] block">
                              {inv.payment_reference}
                            </span>
                            <span className="text-[10px] text-on-surface-variant block">
                              {inv.payment_bank_name || 'Bank Transfer'}
                            </span>
                            {isRejected && (
                              <span
                                className="text-[10px] text-error font-medium block mt-0.5 truncate max-w-[180px]"
                                title={inv.payment_notes || undefined}
                              >
                                Reason: {inv.payment_notes}
                              </span>
                            )}
                          </div>
                        ) : isPaid ? (
                          <span className="text-[11px] text-teal-600 dark:text-teal-400 font-medium">
                            Reconciled
                          </span>
                        ) : (
                          <span className="text-[11px] text-on-surface-variant italic">
                            Awaiting Transfer
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {isSubmitted ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => setSelectedInvoiceForVerify(inv)}
                              className="bg-amber-600 hover:bg-amber-700 text-white font-bold animate-pulse"
                              leftIcon={
                                <span className="material-symbols-outlined text-[16px]">
                                  verified_user
                                </span>
                              }
                            >
                              Verify Payment
                            </Button>
                          ) : isRejected ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setSelectedInvoiceForVerify(inv)}
                              className="border-error/40 text-error hover:bg-error-container/20"
                              leftIcon={
                                <span className="material-symbols-outlined text-[16px]">
                                  history
                                </span>
                              }
                            >
                              Declined
                            </Button>
                          ) : isPaid ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setSelectedInvoiceForVerify(inv)}
                              leftIcon={
                                <span className="material-symbols-outlined text-[16px]">
                                  task_alt
                                </span>
                              }
                            >
                              Audit Record
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setSelectedInvoiceForVerify(inv)}
                              leftIcon={
                                <span className="material-symbols-outlined text-[16px]">
                                  visibility
                                </span>
                              }
                            >
                              Details
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Verify Payment Modal */}
      {selectedInvoiceForVerify && (
        <InvoicePaymentVerifyModal
          isOpen={Boolean(selectedInvoiceForVerify)}
          onClose={() => setSelectedInvoiceForVerify(null)}
          invoice={selectedInvoiceForVerify}
          onSuccess={handleVerifySuccess}
        />
      )}
    </PageContainer>
  );
};
