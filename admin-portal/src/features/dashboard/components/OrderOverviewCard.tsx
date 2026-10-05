import React from 'react';
import { OrderDistribution } from '../../../types/dashboard.types';

export interface OrderOverviewCardProps {
  data?: OrderDistribution;
}

const DEFAULT_ORDER_DISTRIBUTION: OrderDistribution = {
  pendingCount: 14,
  pendingPercent: 10,
  scheduledCount: 38,
  scheduledPercent: 27,
  inProgressCount: 48,
  inProgressPercent: 34,
  completedCount: 42,
  completedPercent: 29,
  totalOrders: 142,
};

export const OrderOverviewCard: React.FC<OrderOverviewCardProps> = ({
  data = DEFAULT_ORDER_DISTRIBUTION,
}) => {
  return (
    <div className="bg-surface-container rounded-2xl p-5 sm:p-6 shadow-sm border border-border flex flex-col justify-between gap-5 sm:gap-6 min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex flex-col min-w-0">
          <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
            Order Overview
          </h2>
          <p className="text-xs sm:text-[13px] text-on-surface-variant mt-0.5">
            Visual status distribution across {data.totalOrders} total orders this billing cycle
          </p>
        </div>
        <span className="font-telemetry-num font-semibold text-on-surface text-xs sm:text-[14px] bg-surface-container-high border border-border px-2.5 py-1 rounded-lg shrink-0">
          {data.totalOrders} Total
        </span>
      </div>

      {/* Stacked Multi-Segment Progress Bar */}
      <div className="flex flex-col gap-2">
        <div className="w-full h-3 rounded-full bg-surface-container-high overflow-hidden flex">
          <div className="bg-amber-400 h-full" style={{ width: `${data.pendingPercent}%` }} />
          <div className="bg-secondary h-full" style={{ width: `${data.scheduledPercent}%` }} />
          <div className="bg-primary h-full" style={{ width: `${data.inProgressPercent}%` }} />
          <div className="bg-tertiary h-full" style={{ width: `${data.completedPercent}%` }} />
        </div>
        <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-label-sm text-outline flex-wrap gap-1">
          <span>Pending ({data.pendingPercent}%)</span>
          <span>Scheduled ({data.scheduledPercent}%)</span>
          <span>In Progress ({data.inProgressPercent}%)</span>
          <span>Completed ({data.completedPercent}%)</span>
        </div>
      </div>

      {/* Breakdown Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
        {/* Pending */}
        <div className="p-3 rounded-xl bg-surface-container-low border border-border flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
            <span className="text-xs text-on-surface-variant font-medium truncate">Pending</span>
          </div>
          <span className="text-lg sm:text-[20px] font-bold font-headline-md text-on-surface mt-1">
            {data.pendingCount}
          </span>
          <span className="text-[10px] sm:text-[11px] text-outline">{data.pendingPercent}% volume</span>
        </div>

        {/* Scheduled */}
        <div className="p-3 rounded-xl bg-surface-container-low border border-border flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
            <span className="text-xs text-on-surface-variant font-medium truncate">Scheduled</span>
          </div>
          <span className="text-lg sm:text-[20px] font-bold font-headline-md text-on-surface mt-1">
            {data.scheduledCount}
          </span>
          <span className="text-[10px] sm:text-[11px] text-outline">{data.scheduledPercent}% volume</span>
        </div>

        {/* In Progress */}
        <div className="p-3 rounded-xl bg-surface-container-low border border-border flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
            <span className="text-xs text-on-surface-variant font-medium truncate">In Progress</span>
          </div>
          <span className="text-lg sm:text-[20px] font-bold font-headline-md text-on-surface mt-1">
            {data.inProgressCount}
          </span>
          <span className="text-[10px] sm:text-[11px] text-outline">{data.inProgressPercent}% volume</span>
        </div>

        {/* Completed */}
        <div className="p-3 rounded-xl bg-surface-container-low border border-border flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-tertiary shrink-0" />
            <span className="text-xs text-on-surface-variant font-medium truncate">Completed</span>
          </div>
          <span className="text-lg sm:text-[20px] font-bold font-headline-md text-on-surface mt-1">
            {data.completedCount}
          </span>
          <span className="text-[10px] sm:text-[11px] text-outline">{data.completedPercent}% volume</span>
        </div>
      </div>
    </div>
  );
};
