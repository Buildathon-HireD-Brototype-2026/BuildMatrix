import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Badge } from '../../../components/common/Badge';

export interface DashboardSkeletonProps {
  currentPeriod?: string;
}

export const DashboardSkeleton: React.FC<DashboardSkeletonProps> = ({ currentPeriod }) => {
  return (
    <PageContainer maxWidthClass="w-full max-w-full">
      {/* Subtle Top Radar Syncing Accent Bar */}
      <div className="relative -mt-2 sm:-mt-4 mb-4 sm:mb-6 overflow-hidden rounded-full h-1 bg-surface-container-high/60">
        <div className="absolute inset-0 bg-gradient-to-r from-primary via-indigo-500 to-sky-400 admin-skeleton-shimmer" />
      </div>

      {/* Header & Dynamic Reporting Period Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <h1 className="text-2xl sm:text-[28px] leading-tight font-headline-xl font-bold tracking-tight text-on-surface">
              Operations Dashboard
            </h1>
            <Badge variant="live" dot pulseDot>
              LIVE RADAR
            </Badge>
          </div>
          <div className="h-4 w-72 sm:w-96 rounded-md admin-skeleton-shimmer" />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="w-full sm:w-auto inline-flex items-center gap-2 px-3.5 h-10 rounded-xl bg-surface-container text-on-surface-variant text-xs sm:text-[13px] font-medium border border-border shadow-xs shrink-0">
            <span className="material-symbols-outlined text-[18px] text-primary">
              calendar_today
            </span>
            <span>
              Reporting Period:{' '}
              <strong className="text-on-surface font-semibold">
                {currentPeriod || 'Current Month'}
              </strong>
            </span>
            <span className="hidden sm:inline text-outline">•</span>
            <span className="flex items-center gap-1.5 text-primary">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
              <span>Connecting Telemetry…</span>
            </span>
          </div>

          <div className="h-10 w-28 rounded-xl bg-surface-container border border-border flex items-center justify-center gap-2 px-3 shadow-xs shrink-0">
            <span className="material-symbols-outlined text-[18px] text-primary animate-spin">
              sync
            </span>
            <div className="h-3 w-12 rounded admin-skeleton-shimmer" />
          </div>
        </div>
      </div>

      {/* 4-Column Live KPI Metric Cards Grid Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
        {[
          { title: 'Active In-Transit Trips', icon: 'local_shipping', iconBg: 'bg-primary-container text-on-primary-container', badgeText: 'EN ROUTE' },
          { title: 'Pending Orders Inbox', icon: 'assignment', iconBg: 'bg-secondary-container text-on-secondary-container', badgeText: 'Awaiting Action' },
          { title: 'Available On-Duty Drivers', icon: 'airline_seat_recline_normal', iconBg: 'bg-tertiary-container text-on-tertiary-container', badgeText: 'Online Fleet' },
          { title: 'Open Monthly Statements', icon: 'receipt_long', iconBg: 'bg-surface-container-high text-primary', badgeText: 'Current Month' },
        ].map((kpi, idx) => (
          <div
            key={idx}
            className="bg-surface-container rounded-2xl p-4 sm:p-5 shadow-xs border border-border flex flex-col justify-between relative overflow-hidden"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="font-label-md text-on-surface-variant font-semibold text-xs sm:text-[13px] leading-tight">
                  {kpi.title}
                </span>
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs border border-border/40 ${kpi.iconBg}`}
                >
                  <span className="material-symbols-outlined text-[19px] sm:text-[22px] opacity-70">
                    {kpi.icon}
                  </span>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-2.5 mt-3">
                <div className="h-9 w-20 sm:w-24 rounded-lg admin-skeleton-shimmer" />
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-container-high text-outline text-[11px] font-semibold border border-border/40">
                  {kpi.badgeText}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-2.5 border-t border-border/50">
              <div className="h-3 w-40 rounded admin-skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>

      {/* Pending Orders 1-Click Action Queue Widget Skeleton */}
      <div className="bg-surface-container rounded-2xl shadow-xs border border-border overflow-hidden flex flex-col min-w-0">
        <div className="p-5 sm:p-6 pb-4 flex items-center justify-between border-b border-border gap-2 flex-wrap sm:flex-nowrap">
          <div className="flex flex-col min-w-0 gap-1">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
                Pending Orders Inbox
              </h2>
              <div className="h-5 w-24 rounded-full admin-skeleton-shimmer" />
            </div>
            <p className="text-xs sm:text-[13px] text-on-surface-variant">
              Incoming dispatch requests from B2B portal awaiting fare confirmation and driver assignment
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high border border-border text-on-surface-variant text-[11px] sm:text-[12px] font-medium shrink-0">
            <span className="material-symbols-outlined text-[15px] text-secondary">
              pending_actions
            </span>
            <span>1-Click Dispatch Queue</span>
          </div>
        </div>

        <div className="overflow-x-auto w-full min-w-0 p-4">
          <div className="space-y-3 min-w-[760px]">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="p-4 rounded-xl bg-surface-container-low border border-border/70 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 w-1/4">
                  <div className="w-10 h-10 rounded-xl admin-skeleton-shimmer shrink-0" />
                  <div className="flex flex-col gap-1.5 w-full">
                    <div className="h-3.5 w-24 rounded admin-skeleton-shimmer" />
                    <div className="h-3 w-32 rounded admin-skeleton-shimmer" />
                  </div>
                </div>

                <div className="flex items-center gap-2 w-1/3">
                  <div className="h-7 w-28 rounded-lg admin-skeleton-shimmer" />
                  <span className="text-outline text-xs">→</span>
                  <div className="h-7 w-28 rounded-lg admin-skeleton-shimmer" />
                </div>

                <div className="flex flex-col gap-1.5 w-1/6">
                  <div className="h-3.5 w-20 rounded admin-skeleton-shimmer" />
                  <div className="h-3 w-16 rounded admin-skeleton-shimmer" />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="h-8 w-20 rounded-lg admin-skeleton-shimmer" />
                  <div className="h-8 w-16 rounded-lg admin-skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Active Trips Radar Widget / Table Skeleton */}
      <div className="bg-surface-container rounded-2xl shadow-xs border border-border overflow-hidden flex flex-col min-w-0">
        <div className="p-5 sm:p-6 pb-4 flex items-center justify-between border-b border-border gap-2 flex-wrap sm:flex-nowrap">
          <div className="flex flex-col min-w-0 gap-1">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
                Active Trips Radar
              </h2>
              <Badge variant="live" dot pulseDot>
                LIVE
              </Badge>
            </div>
            <p className="text-xs sm:text-[13px] text-on-surface-variant">
              Real-time fleet transit, route telemetry, and ETA progression
            </p>
          </div>
          <div className="h-7 w-36 rounded-full admin-skeleton-shimmer shrink-0" />
        </div>

        <div className="overflow-x-auto w-full min-w-0 p-4">
          <div className="space-y-3 min-w-[800px]">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="p-4 rounded-xl bg-surface-container-low border border-border/70 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 w-1/5">
                  <div className="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[18px] text-primary/60">
                      local_shipping
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 w-full">
                    <div className="h-3.5 w-20 rounded admin-skeleton-shimmer" />
                    <div className="h-3 w-28 rounded admin-skeleton-shimmer" />
                  </div>
                </div>

                <div className="flex items-center gap-2 w-1/3">
                  <div className="h-6 w-24 rounded-lg admin-skeleton-shimmer" />
                  <span className="text-outline text-xs">→</span>
                  <div className="h-6 w-24 rounded-lg admin-skeleton-shimmer" />
                </div>

                <div className="flex items-center gap-2 w-1/5">
                  <div className="w-8 h-8 rounded-full admin-skeleton-shimmer shrink-0" />
                  <div className="flex flex-col gap-1 w-full">
                    <div className="h-3 w-20 rounded admin-skeleton-shimmer" />
                    <div className="h-2.5 w-16 rounded admin-skeleton-shimmer" />
                  </div>
                </div>

                <div className="h-7 w-20 rounded-lg admin-skeleton-shimmer shrink-0" />
                <div className="h-8 w-24 rounded-lg admin-skeleton-shimmer shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Operational Overview: 2-Column Grid Skeletons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 min-w-0">
        {/* Order Lifecycle Overview Skeleton */}
        <div className="bg-surface-container rounded-2xl p-5 sm:p-6 shadow-xs border border-border flex flex-col justify-between gap-5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col gap-1">
              <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
                Order Lifecycle Overview
              </h2>
              <div className="h-3.5 w-60 rounded admin-skeleton-shimmer" />
            </div>
            <div className="h-7 w-20 rounded-lg admin-skeleton-shimmer shrink-0" />
          </div>

          <div className="flex flex-col gap-3">
            <div className="w-full h-3 rounded-full admin-skeleton-shimmer" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-2">
              {[1, 2, 3, 4].map((j) => (
                <div key={j} className="p-3 rounded-xl bg-surface-container-high/60 flex flex-col gap-1.5">
                  <div className="h-3 w-16 rounded admin-skeleton-shimmer" />
                  <div className="h-5 w-10 rounded admin-skeleton-shimmer" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Fleet Trip Status Meter Skeleton */}
        <div className="bg-surface-container rounded-2xl p-5 sm:p-6 shadow-xs border border-border flex flex-col justify-between gap-5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col gap-1">
              <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
                Fleet Trip Status Meter
              </h2>
              <div className="h-3.5 w-52 rounded admin-skeleton-shimmer" />
            </div>
            <div className="h-7 w-24 rounded-lg admin-skeleton-shimmer shrink-0" />
          </div>

          <div className="space-y-3">
            {[1, 2, 3].map((j) => (
              <div key={j} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <div className="h-3 w-24 rounded admin-skeleton-shimmer" />
                  <div className="h-3 w-12 rounded admin-skeleton-shimmer" />
                </div>
                <div className="w-full h-2 rounded-full admin-skeleton-shimmer" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Operations Activity Feed Skeleton */}
      <div className="bg-surface-container rounded-2xl p-5 sm:p-6 shadow-xs border border-border flex flex-col gap-4 min-w-0">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-primary">
              history
            </span>
            <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
              Recent Operations Activity
            </h2>
          </div>
          <div className="h-6 w-20 rounded-full admin-skeleton-shimmer" />
        </div>

        <div className="space-y-3.5">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="flex items-start gap-3 p-2 rounded-xl bg-surface-container-low/50">
              <div className="w-8 h-8 rounded-lg admin-skeleton-shimmer shrink-0 mt-0.5" />
              <div className="flex flex-col gap-1.5 w-full">
                <div className="h-3.5 w-48 rounded admin-skeleton-shimmer" />
                <div className="h-3 w-full max-w-md rounded admin-skeleton-shimmer" />
              </div>
              <div className="h-3 w-16 rounded admin-skeleton-shimmer shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </PageContainer>
  );
};
