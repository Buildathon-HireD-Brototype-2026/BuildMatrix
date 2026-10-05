import React from 'react';
import { PageContainer } from '../components/layout/PageContainer';
import { Badge } from '../components/common/Badge';
import {
  KpiCard,
  OrderOverviewCard,
  TripStatusCard,
  ActiveTripsTable,
  RecentActivityFeed,
} from '../features/dashboard';

export const DashboardPage: React.FC = () => {
  return (
    <PageContainer>
      {/* Header & Informational Reporting Period Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <h1 className="text-2xl sm:text-[28px] leading-tight font-headline-xl font-bold tracking-tight text-on-surface">
              Operations Dashboard
            </h1>
            <Badge variant="live" dot pulseDot>
              LIVE RADAR
            </Badge>
          </div>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Monitor orders, trips, drivers, and monthly statements
          </p>
        </div>

        <div className="flex items-center">
          <div className="w-full sm:w-auto inline-flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container text-on-surface-variant text-xs sm:text-[13px] font-medium border border-border shadow-sm">
            <span className="material-symbols-outlined text-[18px] text-primary">
              calendar_today
            </span>
            <span>
              Reporting Period:{' '}
              <strong className="text-on-surface font-semibold">Oct 1 – Oct 31, 2025</strong>
            </span>
            <span className="hidden sm:inline text-outline">•</span>
            <span className="flex items-center gap-1 text-tertiary">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
              Real-time telemetry synced
            </span>
          </div>
        </div>
      </div>

      {/* 4-Column Spacious KPI Cards Grid (Responsive 1 -> 2 -> 4 cols) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
        {/* KPI 1: Active Trips */}
        <KpiCard
          title="Active Trips"
          value={48}
          subtitle="Across 12 metro corridors"
          icon="local_shipping"
          iconContainerClass="bg-primary-container text-on-primary-container"
          trendBadge={
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container font-label-sm font-semibold text-[11px]">
              <span className="material-symbols-outlined text-[13px]">trending_up</span>
              +12.4%
            </span>
          }
        />

        {/* KPI 2: Pending Orders */}
        <KpiCard
          title="Pending Orders"
          value={14}
          subtitle="Awaiting dispatch review"
          icon="assignment"
          iconContainerClass="bg-secondary-container text-on-secondary-container"
          trendBadge={
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-label-sm font-semibold text-[11px] border border-border">
              3 high-priority
            </span>
          }
        />

        {/* KPI 3: Available Drivers */}
        <KpiCard
          title="Available Drivers"
          value={62}
          subtitle="89% of 70 total fleet on-duty"
          icon="airline_seat_recline_normal"
          iconContainerClass="bg-tertiary-container text-on-tertiary-container"
          trendBadge={
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container font-label-sm font-semibold text-[11px]">
              <span className="material-symbols-outlined text-[13px]">check_circle</span>
              Active
            </span>
          }
        />

        {/* KPI 4: Open Monthly Statements */}
        <KpiCard
          title="Open Monthly Statements"
          value="$128,450"
          subtitle="6 statements due for month-end"
          icon="receipt_long"
          iconContainerClass="bg-surface-container-high text-primary"
          isTelemetryNum
          trendBadge={
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface font-label-sm font-semibold text-[11px] border border-border">
              Due in 5d
            </span>
          }
        />
      </div>

      {/* Operational Overview: 2-Column Grid (1 col on mobile/tablet, 2 on lg) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 min-w-0">
        <OrderOverviewCard />
        <TripStatusCard />
      </div>

      {/* Active Trips Full Table Section */}
      <ActiveTripsTable />

      {/* Recent Activity Full Section */}
      <RecentActivityFeed />
    </PageContainer>
  );
};
