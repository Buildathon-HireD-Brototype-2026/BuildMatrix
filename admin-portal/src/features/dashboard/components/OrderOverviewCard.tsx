import React from 'react';
import { OrderDistribution } from '../types';

export interface OrderOverviewCardProps {
  data?: OrderDistribution;
}

const DEFAULT_ORDER_DISTRIBUTION: OrderDistribution = {
  receivedCount: 14,
  receivedPercent: 10,
  acceptedCount: 92,
  acceptedPercent: 65,
  rejectedCount: 24,
  rejectedPercent: 17,
  cancelledCount: 12,
  cancelledPercent: 8,
  totalOrders: 142,
};

export const OrderOverviewCard: React.FC<OrderOverviewCardProps> = ({
  data = DEFAULT_ORDER_DISTRIBUTION,
}) => {
  const receivedCount = data.receivedCount ?? data.pendingCount ?? 0;
  const receivedPercent = data.receivedPercent ?? data.pendingPercent ?? 0;
  const acceptedCount = data.acceptedCount ?? data.scheduledCount ?? 0;
  const acceptedPercent = data.acceptedPercent ?? data.scheduledPercent ?? 0;
  const rejectedCount = data.rejectedCount ?? data.inProgressCount ?? 0;
  const rejectedPercent = data.rejectedPercent ?? data.inProgressPercent ?? 0;
  const cancelledCount = data.cancelledCount ?? data.completedCount ?? 0;
  const cancelledPercent = data.cancelledPercent ?? data.completedPercent ?? 0;
  const totalOrders = data.totalOrders ?? (receivedCount + acceptedCount + rejectedCount + cancelledCount);

  return (
    <div className="bg-surface-container rounded-2xl p-5 sm:p-6 shadow-sm border border-border flex flex-col justify-between gap-5 sm:gap-6 min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
              Order Lifecycle Overview
            </h2>
          </div>
          <p className="text-xs sm:text-[13px] text-on-surface-variant mt-0.5">
            Status distribution across {totalOrders} total orders in the operational lifecycle
          </p>
        </div>
        <span className="font-telemetry-num font-semibold text-on-surface text-xs sm:text-[14px] bg-surface-container-high border border-border px-2.5 py-1 rounded-lg shrink-0">
          {totalOrders} Total
        </span>
      </div>

      {/* Stacked Multi-Segment Progress Bar */}
      <div className="flex flex-col gap-2">
        <div className="w-full h-3 rounded-full bg-surface-container-high overflow-hidden flex">
          <div className="bg-amber-400 h-full transition-all" style={{ width: `${receivedPercent}%` }} />
          <div className="bg-emerald-500 h-full transition-all" style={{ width: `${acceptedPercent}%` }} />
          <div className="bg-rose-500 h-full transition-all" style={{ width: `${rejectedPercent}%` }} />
          <div className="bg-slate-400 h-full transition-all" style={{ width: `${cancelledPercent}%` }} />
        </div>
        <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-label-sm text-outline flex-wrap gap-1">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
            Received ({receivedPercent}%)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
            Accepted ({acceptedPercent}%)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" />
            Rejected ({rejectedPercent}%)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 inline-block" />
            Cancelled ({cancelledPercent}%)
          </span>
        </div>
      </div>

      {/* Breakdown Tiles for Order Lifecycle */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
        {/* Received (Pending Review) */}
        <div className="p-3 rounded-xl bg-surface-container-low border border-border flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
              <span className="text-xs text-on-surface font-semibold truncate">Received</span>
            </div>
            <span className="text-lg sm:text-[22px] font-bold font-telemetry-num text-on-surface mt-1 block">
              {receivedCount}
            </span>
          </div>
          <div className="mt-1 pt-1 border-t border-border/50">
            <span className="text-[10px] sm:text-[11px] text-on-surface-variant font-medium">
              {receivedPercent}% · Pending
            </span>
          </div>
        </div>

        {/* Accepted (Dispatched / Linked Trips) */}
        <div className="p-3 rounded-xl bg-surface-container-low border border-border flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-xs text-on-surface font-semibold truncate">Accepted</span>
            </div>
            <span className="text-lg sm:text-[22px] font-bold font-telemetry-num text-on-surface mt-1 block">
              {acceptedCount}
            </span>
          </div>
          <div className="mt-1 pt-1 border-t border-border/50">
            <span className="text-[10px] sm:text-[11px] text-on-surface-variant font-medium">
              {acceptedPercent}% · Dispatched
            </span>
          </div>
        </div>

        {/* Rejected */}
        <div className="p-3 rounded-xl bg-surface-container-low border border-border flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
              <span className="text-xs text-on-surface font-semibold truncate">Rejected</span>
            </div>
            <span className="text-lg sm:text-[22px] font-bold font-telemetry-num text-on-surface mt-1 block">
              {rejectedCount}
            </span>
          </div>
          <div className="mt-1 pt-1 border-t border-border/50">
            <span className="text-[10px] sm:text-[11px] text-on-surface-variant font-medium">
              {rejectedPercent}% · Declined
            </span>
          </div>
        </div>

        {/* Cancelled */}
        <div className="p-3 rounded-xl bg-surface-container-low border border-border flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
              <span className="text-xs text-on-surface font-semibold truncate">Cancelled</span>
            </div>
            <span className="text-lg sm:text-[22px] font-bold font-telemetry-num text-on-surface mt-1 block">
              {cancelledCount}
            </span>
          </div>
          <div className="mt-1 pt-1 border-t border-border/50">
            <span className="text-[10px] sm:text-[11px] text-on-surface-variant font-medium">
              {cancelledPercent}% · Withdrawn
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
