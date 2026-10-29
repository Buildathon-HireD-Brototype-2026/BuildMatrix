import React from 'react';
import { MonthlyStatement } from '../types';

interface StatementsMetricsProps {
  statements: MonthlyStatement[];
}

export const StatementsMetrics: React.FC<StatementsMetricsProps> = ({ statements }) => {
  const totalBilled = statements.reduce((sum, s) => sum + Number(s.net_amount || 0), 0);
  const totalTrips = statements.reduce((sum, s) => sum + Number(s.total_trips || 0), 0);
  const verifiedCount = statements.filter(
    (s) => s.status === 'verified' || s.status === 'published' || s.status === 'sent'
  ).length;
  const pendingCount = statements.filter(
    (s) => s.status === 'draft' || s.status === 'pending_verification' || s.status === 'pending_second_verification'
  ).length;

  const formatCurrency = (val: number) =>
    `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 mb-6">
      {/* Total Billed */}
      <div className="bg-surface-container rounded-2xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-4 hover-lift transition-all select-none">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20 shadow-xs">
          <span className="material-symbols-outlined text-[24px]">account_balance</span>
        </div>
        <div className="min-w-0">
          <p className="font-label-sm text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            Total Billed
          </p>
          <p className="font-headline-md text-xl sm:text-2xl font-bold text-on-surface truncate font-mono mt-0.5">
            {formatCurrency(totalBilled)}
          </p>
          <p className="text-[11px] text-on-surface-variant font-medium mt-0.5">
            Statements gross revenue
          </p>
        </div>
      </div>

      {/* Consolidated Dispatches */}
      <div className="bg-surface-container rounded-2xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-4 hover-lift transition-all select-none">
        <div className="w-12 h-12 rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 border border-sky-500/30 shadow-xs">
          <span className="material-symbols-outlined text-[24px]">local_shipping</span>
        </div>
        <div className="min-w-0">
          <p className="font-label-sm text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            Consolidated Trips
          </p>
          <p className="font-headline-md text-xl sm:text-2xl font-bold text-on-surface truncate mt-0.5">
            {totalTrips} Dispatches
          </p>
          <p className="text-[11px] text-on-surface-variant font-medium mt-0.5">
            Across {statements.length} billing statements
          </p>
        </div>
      </div>

      {/* Dual-Verified Statements */}
      <div className="bg-surface-container rounded-2xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-4 hover-lift transition-all select-none">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30 shadow-xs">
          <span className="material-symbols-outlined text-[24px]">verified</span>
        </div>
        <div className="min-w-0">
          <p className="font-label-sm text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            Dual-Verified
          </p>
          <p className="font-headline-md text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 truncate mt-0.5">
            {verifiedCount} of {statements.length}
          </p>
          <p className="text-[11px] text-on-surface-variant font-medium mt-0.5">
            Ready or published to clients
          </p>
        </div>
      </div>

      {/* Pending Approval */}
      <div className="bg-surface-container rounded-2xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-4 hover-lift transition-all select-none">
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border shadow-xs ${
            pendingCount > 0
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
              : 'bg-surface-container-high text-on-surface-variant border-border/60'
          }`}
        >
          <span className="material-symbols-outlined text-[24px]">pending_actions</span>
        </div>
        <div className="min-w-0">
          <p className="font-label-sm text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            Pending Audit
          </p>
          <p
            className={`font-headline-md text-xl sm:text-2xl font-bold truncate mt-0.5 ${
              pendingCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-on-surface'
            }`}
          >
            {pendingCount} Pending
          </p>
          <p className="text-[11px] text-on-surface-variant font-medium mt-0.5">
            Awaiting creator or 2nd admin
          </p>
        </div>
      </div>
    </div>
  );
};
