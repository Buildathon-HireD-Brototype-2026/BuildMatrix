import React, { useState, useEffect, useCallback } from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import {
  KpiCard,
  OrderOverviewCard,
  TripStatusCard,
  ActiveTripsTable,
  RecentActivityFeed,
  PendingOrdersQueueCard,
  DashboardSkeleton,
  dashboardApi,
  AdminDashboardData,
} from '../index';
import { formatCurrency } from '../../../utils/formatters';

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date>(new Date());

  const loadDashboard = useCallback(async (showRefreshingSpinner = false) => {
    if (showRefreshingSpinner) setIsRefreshing(true);
    try {
      const dashboardData = await dashboardApi.getDashboardData();
      setData(dashboardData);
      setLastSynced(new Date());
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Dynamically calculate current reporting period (e.g. Oct 1 – Oct 31, 2026)
  const now = new Date();
  const monthName = now.toLocaleString('en-US', { month: 'short' });
  const year = now.getFullYear();
  const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
  const currentPeriod = `${monthName} 1 – ${monthName} ${lastDay}, ${year}`;

  // World-class Shimmering Skeleton on Initial Loading
  if (isLoading) {
    return <DashboardSkeleton currentPeriod={currentPeriod} />;
  }

  return (
    <PageContainer maxWidthClass="w-full max-w-full">
      {/* Active Sync Scanning Indicator */}
      {isRefreshing && (
        <div className="relative -mt-2 sm:-mt-4 mb-3 sm:mb-4 overflow-hidden rounded-full h-1 bg-surface-container-high/60">
          <div className="absolute inset-0 bg-gradient-to-r from-primary via-indigo-500 to-sky-400 admin-skeleton-shimmer" />
        </div>
      )}

      {/* Header & Dynamic Reporting Period Badge */}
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
            Real-time fleet telemetry, dispatches, orders inbox, and INR statement settlement
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="w-full sm:w-auto inline-flex items-center gap-2 px-3.5 h-10 rounded-xl bg-surface-container text-on-surface-variant text-xs sm:text-[13px] font-medium border border-border shadow-xs shrink-0">
            <span className="material-symbols-outlined text-[18px] text-primary">
              calendar_today
            </span>
            <span>
              Reporting Period:{' '}
              <strong className="text-on-surface font-semibold">{currentPeriod}</strong>
            </span>
            <span className="hidden sm:inline text-outline">•</span>
            <span className="flex items-center gap-1.5 text-tertiary">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
              Synced {lastSynced.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          </div>

          <Button
            variant="outline"
            size="md"
            className="h-10 px-3 sm:px-3.5 rounded-xl text-xs font-semibold border-border hover:bg-surface-container-high shadow-xs shrink-0"
            leftIcon={
              <span
                className={`material-symbols-outlined text-[18px] ${
                  isRefreshing ? 'animate-spin text-primary' : 'text-on-surface-variant'
                }`}
              >
                sync
              </span>
            }
            onClick={() => loadDashboard(true)}
            disabled={isRefreshing}
            title="Refresh live telemetry"
          >
            <span className="hidden sm:inline">{isRefreshing ? 'Syncing...' : 'Sync Radar'}</span>
          </Button>
        </div>
      </div>

      {/* 4-Column Live KPI Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
        {/* KPI 1: Active In-Transit Trips */}
        <KpiCard
          title="Active In-Transit Trips"
          value={data?.activeTripsCount ?? 0}
          subtitle="Real-time ongoing fleet dispatches"
          icon="local_shipping"
          iconContainerClass="bg-primary-container text-on-primary-container"
          isTelemetryNum
          trendBadge={
            <Badge variant="live" dot pulseDot>
              EN ROUTE
            </Badge>
          }
        />

        {/* KPI 2: Pending Orders Inbox */}
        <KpiCard
          title="Pending Orders Inbox"
          value={data?.pendingOrdersCount ?? 0}
          subtitle="Awaiting dispatcher review & fare"
          icon="assignment"
          iconContainerClass="bg-secondary-container text-on-secondary-container"
          isTelemetryNum
          trendBadge={
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm font-semibold text-[11px]">
              <span className="material-symbols-outlined text-[13px]">pending</span>
              Awaiting Action
            </span>
          }
        />

        {/* KPI 3: Available On-Duty Drivers */}
        <KpiCard
          title="Available On-Duty Drivers"
          value={data?.availableDriversCount ?? 0}
          subtitle="Ready for immediate assignment"
          icon="airline_seat_recline_normal"
          iconContainerClass="bg-tertiary-container text-on-tertiary-container"
          isTelemetryNum
          trendBadge={
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container font-label-sm font-semibold text-[11px]">
              <span className="material-symbols-outlined text-[13px]">check_circle</span>
              Online Fleet
            </span>
          }
        />

        {/* KPI 4: Open Monthly Statements (INR ₹) */}
        <KpiCard
          title="Open Monthly Statements"
          value={formatCurrency(data?.openStatementsAmount ?? 0)}
          subtitle="Current billing cycle unverified / draft"
          icon="receipt_long"
          iconContainerClass="bg-surface-container-high text-primary"
          isTelemetryNum
          trendBadge={
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface font-label-sm font-semibold text-[11px] border border-border">
              Current Month
            </span>
          }
        />
      </div>

      {/* Pending Orders 1-Click Action Queue Widget */}
      <PendingOrdersQueueCard
        orders={data?.recentOrders}
        onOrderActionCompleted={() => loadDashboard(true)}
      />

      {/* Live Active Trips Radar Widget / Table */}
      <ActiveTripsTable
        trips={data?.activeTrips}
        totalActiveCount={data?.activeTripsCount}
        onTripUpdated={() => loadDashboard(true)}
      />

      {/* Operational Overview: 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 min-w-0">
        <OrderOverviewCard data={data?.orderOverview} />
        <TripStatusCard items={data?.tripStatusSummary} totalRecorded={data?.activeTripsCount} />
      </div>

      {/* Recent Operations Activity Feed */}
      <RecentActivityFeed activities={data?.recentActivities} />
    </PageContainer>
  );
};
