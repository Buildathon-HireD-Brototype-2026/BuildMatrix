import React from 'react';
import { TaxInvoiceMetrics } from '../types';

interface TaxInvoicesMetricsProps {
  metrics: TaxInvoiceMetrics;
  onFilterClick?: (status: string) => void;
}

export const TaxInvoicesMetrics: React.FC<TaxInvoicesMetricsProps> = ({ metrics, onFilterClick }) => {
  const formatCurrency = (val: number) =>
    `₹${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {/* Total Invoiced Value */}
      <div
        onClick={() => onFilterClick && onFilterClick('all')}
        className={`bg-surface rounded-xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-4 transition-all ${
          onFilterClick ? 'cursor-pointer hover:border-primary/50' : ''
        }`}
      >
        <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[24px]">receipt_long</span>
        </div>
        <div className="min-w-0">
          <p className="font-label-sm text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Total Invoiced
          </p>
          <p className="font-headline-md text-xl sm:text-2xl font-bold text-on-surface truncate font-mono mt-0.5">
            {formatCurrency(metrics.total_invoiced_amount)}
          </p>
          <p className="text-[11px] text-on-surface-variant font-medium mt-0.5">
            {metrics.total_invoices_count} Tax Invoices
          </p>
        </div>
      </div>

      {/* Awaiting Payment Verification */}
      <div
        onClick={() => onFilterClick && onFilterClick('in_progress')}
        className={`bg-surface rounded-xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-4 transition-all ${
          onFilterClick ? 'cursor-pointer hover:border-amber-500' : ''
        } ${metrics.pending_verification_count > 0 ? 'ring-2 ring-amber-500/30' : ''}`}
      >
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
            metrics.pending_verification_count > 0
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 animate-pulse'
              : 'bg-surface-variant text-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[24px]">verified_user</span>
        </div>
        <div className="min-w-0">
          <p className="font-label-sm text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Awaiting Verification
          </p>
          <p
            className={`font-headline-md text-xl sm:text-2xl font-bold truncate mt-0.5 ${
              metrics.pending_verification_count > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-on-surface'
            }`}
          >
            {metrics.pending_verification_count} Submitted
          </p>
          <p className="text-[11px] text-on-surface-variant font-medium mt-0.5">
            Requires admin bank audit
          </p>
        </div>
      </div>

      {/* Paid & Reconciled */}
      <div
        onClick={() => onFilterClick && onFilterClick('paid')}
        className={`bg-surface rounded-xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-4 transition-all ${
          onFilterClick ? 'cursor-pointer hover:border-teal-500' : ''
        }`}
      >
        <div className="w-12 h-12 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[24px]">task_alt</span>
        </div>
        <div className="min-w-0">
          <p className="font-label-sm text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Paid & Settled
          </p>
          <p className="font-headline-md text-xl sm:text-2xl font-bold text-teal-600 dark:text-teal-400 truncate mt-0.5">
            {metrics.paid_count} Invoices
          </p>
          <p className="text-[11px] text-on-surface-variant font-medium mt-0.5">
            Bank transfers verified
          </p>
        </div>
      </div>

      {/* Pending / Overdue */}
      <div
        onClick={() => onFilterClick && onFilterClick('pending')}
        className={`bg-surface rounded-xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-4 transition-all ${
          onFilterClick ? 'cursor-pointer hover:border-error/50' : ''
        }`}
      >
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
            metrics.overdue_count > 0
              ? 'bg-error-container text-on-error-container'
              : 'bg-surface-variant text-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[24px]">
            {metrics.overdue_count > 0 ? 'warning' : 'schedule'}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-label-sm text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Pending / Overdue
          </p>
          <p className="font-headline-md text-xl sm:text-2xl font-bold text-on-surface truncate mt-0.5">
            {metrics.pending_count} Pending
            {metrics.overdue_count > 0 && (
              <span className="text-xs text-error font-semibold ml-1.5">
                ({metrics.overdue_count} Overdue)
              </span>
            )}
          </p>
          <p className="text-[11px] text-on-surface-variant font-medium mt-0.5">
            Awaiting client transfer
          </p>
        </div>
      </div>
    </div>
  );
};
