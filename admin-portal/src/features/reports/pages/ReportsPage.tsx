import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { DataTable, Column } from '../../../components/common/DataTable/DataTable';
import { Pagination } from '../../../components/common/Pagination/Pagination';
import { reportsApi } from '../services/reportsApi';
import {
  ReportTab,
  DateRangePreset,
  TripFilterMode,
  BillingIssueReportItem,
  DriverDelayReportItem,
  CompanyPerformanceReportItem,
  DriverPayoutReportItem,
  TripReportItem,
  OrderReportItem,
  DriverWorkReportItem,
  ReportFilterParams,
} from '../types';
import {
  getDateRangeFromPreset,
  exportBillingIssuesCsv,
  exportDriverDelaysCsv,
  exportCompanyPerformanceCsv,
  exportDriverPayoutsCsv,
  exportTripReportCsv,
  exportOrderReportCsv,
  exportDriverWorkCsv,
} from '../utils/reportUtils';
import { formatCurrency } from '../../../utils/formatters';

const TAB_CONFIGS: Array<{
  id: ReportTab;
  label: string;
  icon: string;
  description: string;
}> = [
  {
    id: 'billing-issues',
    label: 'Billing Issues',
    icon: 'receipt_long',
    description: 'Discrepancies between trip and invoice/statement data',
  },
  {
    id: 'driver-delays',
    label: 'Driver Delays',
    icon: 'history_toggle_off',
    description: 'Drivers who delay trips most often and transit reliability',
  },
  {
    id: 'company-performance',
    label: 'Company Volume & Success',
    icon: 'corporate_fare',
    description: 'Orders per enterprise company and on-time fulfillment rates',
  },
  {
    id: 'driver-payouts',
    label: 'Driver Payouts',
    icon: 'payments',
    description: 'Per-driver revenue splits, pending and credited payouts',
  },
  {
    id: 'trips',
    label: 'Trip Report',
    icon: 'local_shipping',
    description: 'Filterable operational trip registry (Live / Daily / Monthly)',
  },
  {
    id: 'orders',
    label: 'Order Report',
    icon: 'inventory_2',
    description: 'Booking channel origins (portal/admin), lifecycles, and outcomes',
  },
  {
    id: 'driver-work',
    label: 'Driver (Staff) Work',
    icon: 'badge',
    description: 'Trips, online hours, duty days, and distance telemetry per driver',
  },
];

export const ReportsPage: React.FC = () => {
  // Navigation
  const [activeTab, setActiveTab] = useState<ReportTab>('billing-issues');

  // Filters
  const [datePreset, setDatePreset] = useState<DateRangePreset>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [tripFilterMode, setTripFilterMode] = useState<TripFilterMode>('all');
  const [orderSourceFilter, setOrderSourceFilter] = useState<'all' | 'portal' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 10;

  // Data states
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [billingIssues, setBillingIssues] = useState<BillingIssueReportItem[]>([]);
  const [driverDelays, setDriverDelays] = useState<DriverDelayReportItem[]>([]);
  const [companyPerformance, setCompanyPerformance] = useState<CompanyPerformanceReportItem[]>([]);
  const [driverPayouts, setDriverPayouts] = useState<DriverPayoutReportItem[]>([]);
  const [tripReport, setTripReport] = useState<TripReportItem[]>([]);
  const [orderReport, setOrderReport] = useState<OrderReportItem[]>([]);
  const [driverWork, setDriverWork] = useState<DriverWorkReportItem[]>([]);

  // Build API parameters based on active filters
  const getFilterParams = useCallback((): ReportFilterParams => {
    let startDate: string | undefined;
    let endDate: string | undefined;

    if (datePreset === 'custom') {
      startDate = customStartDate || undefined;
      endDate = customEndDate || undefined;
    } else {
      const presetRange = getDateRangeFromPreset(datePreset);
      startDate = presetRange.startDate;
      endDate = presetRange.endDate;
    }

    const params: ReportFilterParams = {
      startDate,
      endDate,
    };

    if (statusFilter !== 'all') {
      params.status = statusFilter;
    }

    if (activeTab === 'trips' && tripFilterMode !== 'all') {
      params.filter = tripFilterMode;
    }

    if (activeTab === 'orders' && orderSourceFilter !== 'all') {
      params.source = orderSourceFilter;
    }

    return params;
  }, [datePreset, customStartDate, customEndDate, statusFilter, activeTab, tripFilterMode, orderSourceFilter]);

  // Fetch data for the active tab
  const fetchReportData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setCurrentPage(1);

    const params = getFilterParams();

    try {
      switch (activeTab) {
        case 'billing-issues': {
          const data = await reportsApi.getBillingIssues(params);
          setBillingIssues(data);
          break;
        }
        case 'driver-delays': {
          const data = await reportsApi.getDriverDelays(params);
          setDriverDelays(data);
          break;
        }
        case 'company-performance': {
          const data = await reportsApi.getCompanyPerformance(params);
          setCompanyPerformance(data);
          break;
        }
        case 'driver-payouts': {
          const data = await reportsApi.getDriverPayouts(params);
          setDriverPayouts(data);
          break;
        }
        case 'trips': {
          const data = await reportsApi.getTripReport(params);
          setTripReport(data);
          break;
        }
        case 'orders': {
          const data = await reportsApi.getOrderReport(params);
          setOrderReport(data);
          break;
        }
        case 'driver-work': {
          const data = await reportsApi.getDriverWork(params);
          setDriverWork(data);
          break;
        }
      }
    } catch (err: any) {
      console.error(`Failed to fetch report [${activeTab}]:`, err);
      setError(err?.message || 'Failed to retrieve report data from backend server.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, getFilterParams]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  // Reset tab-specific filters when switching tabs
  const handleTabChange = (tab: ReportTab) => {
    setActiveTab(tab);
    setSearchQuery('');
    setStatusFilter('all');
    setCurrentPage(1);
  };

  // CSV Export handler
  const handleExportCsv = () => {
    switch (activeTab) {
      case 'billing-issues':
        exportBillingIssuesCsv(filteredData as BillingIssueReportItem[]);
        break;
      case 'driver-delays':
        exportDriverDelaysCsv(filteredData as DriverDelayReportItem[]);
        break;
      case 'company-performance':
        exportCompanyPerformanceCsv(filteredData as CompanyPerformanceReportItem[]);
        break;
      case 'driver-payouts':
        exportDriverPayoutsCsv(filteredData as DriverPayoutReportItem[]);
        break;
      case 'trips':
        exportTripReportCsv(filteredData as TripReportItem[]);
        break;
      case 'orders':
        exportOrderReportCsv(filteredData as OrderReportItem[]);
        break;
      case 'driver-work':
        exportDriverWorkCsv(filteredData as DriverWorkReportItem[]);
        break;
    }
  };

  // Print Report Handler
  const handlePrint = () => {
    window.print();
  };

  // Filter dataset by search query
  const filteredData = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    switch (activeTab) {
      case 'billing-issues':
        if (!q) return billingIssues;
        return billingIssues.filter(
          (item) =>
            item.trip_number?.toLowerCase().includes(q) ||
            item.company_name?.toLowerCase().includes(q) ||
            item.discrepancy_reason?.toLowerCase().includes(q) ||
            item.status?.toLowerCase().includes(q) ||
            item.invoice_number?.toLowerCase().includes(q) ||
            item.trip_numbers?.some((t) => t.toLowerCase().includes(q)),
        );

      case 'driver-delays':
        if (!q) return driverDelays;
        return driverDelays.filter(
          (item) =>
            item.driver_name?.toLowerCase().includes(q) ||
            item.driver_phone?.toLowerCase().includes(q) ||
            String(item.driver_id).includes(q),
        );

      case 'company-performance':
        if (!q) return companyPerformance;
        return companyPerformance.filter((item) => item.company_name?.toLowerCase().includes(q));

      case 'driver-payouts':
        if (!q) return driverPayouts;
        return driverPayouts.filter(
          (item) =>
            item.driver_name?.toLowerCase().includes(q) ||
            item.driver_phone?.toLowerCase().includes(q) ||
            String(item.driver_id).includes(q),
        );

      case 'trips':
        if (!q) return tripReport;
        return tripReport.filter(
          (item) =>
            item.trip_number?.toLowerCase().includes(q) ||
            item.company_name?.toLowerCase().includes(q) ||
            item.driver_name?.toLowerCase().includes(q) ||
            item.pickup_location?.toLowerCase().includes(q) ||
            item.drop_location?.toLowerCase().includes(q) ||
            item.status?.toLowerCase().includes(q),
        );

      case 'orders':
        if (!q) return orderReport;
        return orderReport.filter(
          (item) =>
            item.order_number?.toLowerCase().includes(q) ||
            item.company_name?.toLowerCase().includes(q) ||
            item.pickup_location?.toLowerCase().includes(q) ||
            item.drop_location?.toLowerCase().includes(q) ||
            item.status?.toLowerCase().includes(q) ||
            item.trip_number?.toLowerCase().includes(q),
        );

      case 'driver-work':
        if (!q) return driverWork;
        return driverWork.filter(
          (item) =>
            item.driver_name?.toLowerCase().includes(q) ||
            item.driver_phone?.toLowerCase().includes(q) ||
            String(item.driver_id).includes(q),
        );

      default:
        return [];
    }
  }, [
    activeTab,
    searchQuery,
    billingIssues,
    driverDelays,
    companyPerformance,
    driverPayouts,
    tripReport,
    orderReport,
    driverWork,
  ]);

  // Paginated records
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredData.length / pageSize) || 1;

  // Render KPI Metrics Cards for the active tab
  const renderTabMetrics = () => {
    switch (activeTab) {
      case 'billing-issues': {
        const totalDiscrepancies = billingIssues.length;
        const totalAmount = billingIssues.reduce((sum, item) => sum + item.discrepancy_amount, 0);
        const unbilledCount = billingIssues.filter((i) => i.discrepancy_reason.includes('Unbilled')).length;
        const declinedOrOverdueCount = billingIssues.filter(
          (i) =>
            i.discrepancy_reason.toLowerCase().includes('declined') ||
            i.discrepancy_reason.toLowerCase().includes('overdue'),
        ).length;

        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Flagged Issues
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">{totalDiscrepancies}</div>
              <span className="text-xs text-error font-medium flex items-center gap-1 mt-1">
                <span className="material-symbols-outlined text-[14px]">warning</span>
                Requires Audit
              </span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Discrepancy (INR)
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">{formatCurrency(totalAmount)}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Variance from invoices</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Unbilled Closed Trips
              </span>
              <div className="text-2xl font-bold text-amber-600 mt-1">{unbilledCount}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Missing statements</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Declined / Overdue
              </span>
              <div className="text-2xl font-bold text-rose-600 mt-1">{declinedOrOverdueCount}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Payment action required</span>
            </div>
          </div>
        );
      }

      case 'driver-delays': {
        const totalDrivers = driverDelays.length;
        const totalDelayedTrips = driverDelays.reduce((sum, d) => sum + d.delayed_trips, 0);
        const avgDelay =
          totalDrivers > 0
            ? Math.round((driverDelays.reduce((sum, d) => sum + d.avg_delay_minutes, 0) / totalDrivers) * 10) / 10
            : 0;
        const fleetOnTime =
          totalDrivers > 0
            ? Math.round((driverDelays.reduce((sum, d) => sum + d.on_time_percentage, 0) / totalDrivers) * 10) / 10
            : 100;

        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Drivers Monitored
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">{totalDrivers}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Active on roster</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Delayed Trips
              </span>
              <div className="text-2xl font-bold text-error mt-1">{totalDelayedTrips}</div>
              <span className="text-xs text-error font-medium mt-1 block">Exceeded estimated transit</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Avg Fleet Delay
              </span>
              <div className="text-2xl font-bold text-amber-600 mt-1">{avgDelay} mins</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Per delayed dispatch</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Fleet On-Time %
              </span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{fleetOnTime}%</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Delivery SLA score</span>
            </div>
          </div>
        );
      }

      case 'company-performance': {
        const totalCompanies = companyPerformance.length;
        const totalOrders = companyPerformance.reduce((sum, c) => sum + c.total_orders, 0);
        const totalSpend = companyPerformance.reduce((sum, c) => sum + c.total_spend, 0);
        const avgOnTime =
          totalCompanies > 0
            ? Math.round(
                (companyPerformance.reduce((sum, c) => sum + c.on_time_fulfillment_percentage, 0) / totalCompanies) * 10,
              ) / 10
            : 100;

        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Corporate Partners
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">{totalCompanies}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Active B2B accounts</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Orders
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">{totalOrders}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Placed across portal</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Spend
              </span>
              <div className="text-2xl font-bold text-primary mt-1">{formatCurrency(totalSpend)}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Gross completed revenue</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Avg Partner SLA
              </span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{avgOnTime}%</div>
              <span className="text-xs text-on-surface-variant mt-1 block">On-time fulfillment</span>
            </div>
          </div>
        );
      }

      case 'driver-payouts': {
        const totalEarned = driverPayouts.reduce((sum, d) => sum + d.total_earned, 0);
        const totalPending = driverPayouts.reduce((sum, d) => sum + d.pending_payouts, 0);
        const totalCredited = driverPayouts.reduce((sum, d) => sum + d.credited_payouts, 0);
        const totalWallets = driverPayouts.reduce((sum, d) => sum + d.wallet_balance, 0);

        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Driver Earnings
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">{formatCurrency(totalEarned)}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Gross driver shares</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Pending Settlements
              </span>
              <div className="text-2xl font-bold text-amber-600 mt-1">{formatCurrency(totalPending)}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Awaiting payment verification</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Credited Payouts
              </span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{formatCurrency(totalCredited)}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Disbursed to wallets</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Wallet Balances
              </span>
              <div className="text-2xl font-bold text-indigo-600 mt-1">{formatCurrency(totalWallets)}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Current driver liquidity</span>
            </div>
          </div>
        );
      }

      case 'trips': {
        const totalTrips = tripReport.length;
        const ongoingCount = tripReport.filter((t) => t.status === 'ongoing').length;
        const closedCount = tripReport.filter((t) => t.status === 'closed' || t.status === 'completed').length;
        const grossFares = tripReport.reduce((sum, t) => sum + t.trip_amount, 0);

        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Trips in Window
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">{totalTrips}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Matching operational filters</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Active Live Dispatches
              </span>
              <div className="text-2xl font-bold text-primary mt-1">{ongoingCount}</div>
              <span className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live on road
              </span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Closed Deliveries
              </span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{closedCount}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">OTP verified & settled</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Trip Fares
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">{formatCurrency(grossFares)}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Reported trip volume</span>
            </div>
          </div>
        );
      }

      case 'orders': {
        const total = orderReport.length;
        const portalOrders = orderReport.filter((o) => o.source === 'portal').length;
        const adminOrders = orderReport.filter((o) => o.source === 'admin').length;
        const acceptedCount = orderReport.filter((o) => o.status === 'accepted').length;

        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Orders Logged
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">{total}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">All origin channels</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                B2B Portal Bookings
              </span>
              <div className="text-2xl font-bold text-primary mt-1">{portalOrders}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Client self-service</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Admin Manual Bookings
              </span>
              <div className="text-2xl font-bold text-secondary mt-1">{adminOrders}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Phone / WhatsApp entries</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Dispatched & Accepted
              </span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{acceptedCount}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Converted to active trips</span>
            </div>
          </div>
        );
      }

      case 'driver-work': {
        const totalDrivers = driverWork.length;
        const completedTrips = driverWork.reduce((sum, d) => sum + d.trips_completed, 0);
        const totalDistance = driverWork.reduce((sum, d) => sum + d.total_distance_km, 0);
        const totalHours = driverWork.reduce((sum, d) => sum + d.total_hours_online, 0);

        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Active Staff Drivers
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">{totalDrivers}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">With logged activity</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Completed Deliveries
              </span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{completedTrips}</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Safely closed trips</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Transit Distance
              </span>
              <div className="text-2xl font-bold text-on-surface mt-1">
                {new Intl.NumberFormat('en-IN').format(Math.round(totalDistance))} km
              </div>
              <span className="text-xs text-on-surface-variant mt-1 block">Logged road mileage</span>
            </div>
            <div className="bg-surface-container rounded-xl p-4 border border-border">
              <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                Total Duty Hours
              </span>
              <div className="text-2xl font-bold text-indigo-600 mt-1">{Math.round(totalHours)} hrs</div>
              <span className="text-xs text-on-surface-variant mt-1 block">Cumulative transit time</span>
            </div>
          </div>
        );
      }
    }
  };

  // Render Columns for the active tab's DataTable
  const getColumns = (): Column<any>[] => {
    switch (activeTab) {
      case 'billing-issues':
        return [
          {
            key: 'trip_number',
            header: 'Trip Reference',
            render: (item: BillingIssueReportItem) => {
              const tripCount = item.trip_count || (item.trip_numbers ? item.trip_numbers.length : 1);
              if (tripCount > 1) {
                return (
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-primary">{tripCount} Trips</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary uppercase">
                        Consolidated
                      </span>
                    </div>
                    <span
                      className="text-[11px] text-on-surface-variant block mt-0.5 font-mono"
                      title={item.trip_numbers?.join(', ') || item.trip_number}
                    >
                      {item.trip_numbers?.join(', ') || item.trip_number}
                    </span>
                  </div>
                );
              }
              return (
                <div>
                  <span className="font-semibold text-primary">{item.trip_number}</span>
                  <span className="text-[11px] text-on-surface-variant block">ID #{item.trip_id}</span>
                </div>
              );
            },
          },
          {
            key: 'company_name',
            header: 'Corporate Company',
            render: (item: BillingIssueReportItem) => (
              <span className="font-medium text-on-surface">{item.company_name}</span>
            ),
          },
          {
            key: 'trip_amount',
            header: 'Trip Fare',
            align: 'right',
            render: (item: BillingIssueReportItem) => (
              <span className="font-semibold">{formatCurrency(item.trip_amount)}</span>
            ),
          },
          {
            key: 'billed_amount',
            header: 'Billed Amount',
            align: 'right',
            render: (item: BillingIssueReportItem) => (
              <span className="font-semibold text-on-surface-variant">{formatCurrency(item.billed_amount)}</span>
            ),
          },
          {
            key: 'discrepancy_amount',
            header: 'Variance',
            align: 'right',
            render: (item: BillingIssueReportItem) => (
              <span className="font-bold text-error">{formatCurrency(item.discrepancy_amount)}</span>
            ),
          },
          {
            key: 'discrepancy_reason',
            header: 'Discrepancy Reason',
            render: (item: BillingIssueReportItem) => (
              <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300">
                {item.discrepancy_reason}
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (item: BillingIssueReportItem) => (
              <span className="px-2 py-0.5 rounded text-[11px] uppercase font-bold tracking-wider bg-surface-container text-on-surface-variant">
                {item.status}
              </span>
            ),
          },
          {
            key: 'invoice_number',
            header: 'Invoice #',
            render: (item: BillingIssueReportItem) => (
              <span className="text-xs text-on-surface-variant font-mono">{item.invoice_number || 'Uninvoiced'}</span>
            ),
          },
        ];

      case 'driver-delays':
        return [
          {
            key: 'driver_name',
            header: 'Driver Name',
            render: (item: DriverDelayReportItem) => (
              <div>
                <span className="font-semibold text-on-surface">{item.driver_name}</span>
                <span className="text-[11px] text-on-surface-variant block">{item.driver_phone}</span>
              </div>
            ),
          },
          {
            key: 'assigned_trips',
            header: 'Assigned Trips',
            align: 'center',
            render: (item: DriverDelayReportItem) => (
              <span className="font-medium text-on-surface">{item.assigned_trips}</span>
            ),
          },
          {
            key: 'delayed_trips',
            header: 'Delayed Trips',
            align: 'center',
            render: (item: DriverDelayReportItem) => (
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  item.delayed_trips > 0
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {item.delayed_trips}
              </span>
            ),
          },
          {
            key: 'avg_delay_minutes',
            header: 'Avg Delay (Minutes)',
            align: 'right',
            render: (item: DriverDelayReportItem) => (
              <span className="font-semibold text-amber-600">{item.avg_delay_minutes} min</span>
            ),
          },
          {
            key: 'on_time_percentage',
            header: 'On-Time Delivery %',
            align: 'right',
            render: (item: DriverDelayReportItem) => {
              const pct = item.on_time_percentage;
              const colorClass =
                pct >= 90
                  ? 'text-emerald-600 bg-emerald-500/10'
                  : pct >= 75
                  ? 'text-amber-600 bg-amber-500/10'
                  : 'text-rose-600 bg-rose-500/10';
              return <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${colorClass}`}>{pct}%</span>;
            },
          },
        ];

      case 'company-performance':
        return [
          {
            key: 'company_name',
            header: 'Company Name',
            render: (item: CompanyPerformanceReportItem) => (
              <span className="font-semibold text-on-surface">{item.company_name}</span>
            ),
          },
          {
            key: 'total_orders',
            header: 'Total Orders',
            align: 'center',
            render: (item: CompanyPerformanceReportItem) => (
              <span className="font-medium">{item.total_orders}</span>
            ),
          },
          {
            key: 'accepted_percentage',
            header: 'Accepted %',
            align: 'center',
            render: (item: CompanyPerformanceReportItem) => (
              <span className="font-semibold text-primary">{item.accepted_percentage}%</span>
            ),
          },
          {
            key: 'closed_trips',
            header: 'Closed Trips',
            align: 'center',
            render: (item: CompanyPerformanceReportItem) => (
              <span className="font-semibold text-emerald-600">{item.closed_trips}</span>
            ),
          },
          {
            key: 'on_time_fulfillment_percentage',
            header: 'On-Time Fulfillment %',
            align: 'right',
            render: (item: CompanyPerformanceReportItem) => (
              <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-500/10 text-emerald-600">
                {item.on_time_fulfillment_percentage}%
              </span>
            ),
          },
          {
            key: 'total_spend',
            header: 'Total Spend',
            align: 'right',
            render: (item: CompanyPerformanceReportItem) => (
              <span className="font-bold text-on-surface">{formatCurrency(item.total_spend)}</span>
            ),
          },
        ];

      case 'driver-payouts':
        return [
          {
            key: 'driver_name',
            header: 'Driver Name',
            render: (item: DriverPayoutReportItem) => (
              <div>
                <span className="font-semibold text-on-surface">{item.driver_name}</span>
                <span className="text-[11px] text-on-surface-variant block">{item.driver_phone}</span>
              </div>
            ),
          },
          {
            key: 'closed_trips',
            header: 'Closed Trips',
            align: 'center',
            render: (item: DriverPayoutReportItem) => <span className="font-medium">{item.closed_trips}</span>,
          },
          {
            key: 'total_earned',
            header: 'Total Earned (INR)',
            align: 'right',
            render: (item: DriverPayoutReportItem) => (
              <span className="font-bold text-on-surface">{formatCurrency(item.total_earned)}</span>
            ),
          },
          {
            key: 'pending_payouts',
            header: 'Pending Payouts',
            align: 'right',
            render: (item: DriverPayoutReportItem) => (
              <span className="font-semibold text-amber-600">{formatCurrency(item.pending_payouts)}</span>
            ),
          },
          {
            key: 'credited_payouts',
            header: 'Credited Payouts',
            align: 'right',
            render: (item: DriverPayoutReportItem) => (
              <span className="font-semibold text-emerald-600">{formatCurrency(item.credited_payouts)}</span>
            ),
          },
          {
            key: 'wallet_balance',
            header: 'Wallet Balance',
            align: 'right',
            render: (item: DriverPayoutReportItem) => (
              <span className="font-bold text-indigo-600">{formatCurrency(item.wallet_balance)}</span>
            ),
          },
        ];

      case 'trips':
        return [
          {
            key: 'trip_number',
            header: 'Trip #',
            render: (item: TripReportItem) => (
              <span className="font-semibold text-primary">{item.trip_number}</span>
            ),
          },
          {
            key: 'company_name',
            header: 'Company',
            render: (item: TripReportItem) => (
              <span className="font-medium text-on-surface">{item.company_name}</span>
            ),
          },
          {
            key: 'driver_name',
            header: 'Driver',
            render: (item: TripReportItem) => (
              <span className="text-on-surface-variant">{item.driver_name}</span>
            ),
          },
          {
            key: 'route',
            header: 'Route (Pickup → Drop)',
            render: (item: TripReportItem) => (
              <span className="text-xs text-on-surface max-w-[200px] truncate block" title={item.route}>
                {item.route}
              </span>
            ),
          },
          {
            key: 'trip_amount',
            header: 'Amount',
            align: 'right',
            render: (item: TripReportItem) => (
              <span className="font-semibold">{formatCurrency(item.trip_amount)}</span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (item: TripReportItem) => {
              const s = (item.status || '').toLowerCase();
              const isLive = s === 'ongoing';
              const isClosed = s === 'closed' || s === 'completed';
              return (
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 w-fit ${
                    isLive
                      ? 'bg-primary-container text-on-primary-container animate-pulse'
                      : isClosed
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  {isLive && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                  {item.status}
                </span>
              );
            },
          },
          {
            key: 'timestamps',
            header: 'Timings',
            render: (item: TripReportItem) => (
              <div className="text-[11px] text-on-surface-variant">
                <div>Start: {item.start_time ? new Date(item.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</div>
                <div>End: {item.end_time ? new Date(item.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (item.status === 'ongoing' ? 'Live' : '—')}</div>
              </div>
            ),
          },
        ];

      case 'orders':
        return [
          {
            key: 'order_number',
            header: 'Order #',
            render: (item: OrderReportItem) => (
              <span className="font-semibold text-primary">{item.order_number}</span>
            ),
          },
          {
            key: 'company_name',
            header: 'Company',
            render: (item: OrderReportItem) => (
              <span className="font-medium text-on-surface">{item.company_name}</span>
            ),
          },
          {
            key: 'source',
            header: 'Channel Source',
            render: (item: OrderReportItem) => (
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                  item.source === 'portal'
                    ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                {item.source === 'portal' ? 'B2B Client (Portal)' : 'Admin Manual'}
              </span>
            ),
          },
          {
            key: 'route',
            header: 'Pickup → Drop',
            render: (item: OrderReportItem) => (
              <div className="text-xs">
                <span className="text-on-surface block truncate max-w-[160px]">{item.pickup_location}</span>
                <span className="text-on-surface-variant block truncate max-w-[160px]">→ {item.drop_location}</span>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (item: OrderReportItem) => {
              const s = (item.status || '').toLowerCase();
              const badgeClass =
                s === 'accepted'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : s === 'rejected'
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  : 'bg-surface-container text-on-surface-variant';
              return (
                <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${badgeClass}`}>
                  {item.status}
                </span>
              );
            },
          },
          {
            key: 'estimated_amount',
            header: 'Est. Fare',
            align: 'right',
            render: (item: OrderReportItem) => (
              <span className="font-semibold">{formatCurrency(item.estimated_amount)}</span>
            ),
          },
          {
            key: 'outcome',
            header: 'Outcome / Trip #',
            render: (item: OrderReportItem) => (
              <div className="text-xs">
                {item.trip_number ? (
                  <span className="font-mono text-primary font-medium">{item.trip_number}</span>
                ) : item.rejection_reason ? (
                  <span className="text-rose-600 block text-[11px]">{item.rejection_reason}</span>
                ) : (
                  <span className="text-on-surface-variant italic">Pending dispatch</span>
                )}
              </div>
            ),
          },
        ];

      case 'driver-work':
        return [
          {
            key: 'driver_name',
            header: 'Driver Name',
            render: (item: DriverWorkReportItem) => (
              <div>
                <span className="font-semibold text-on-surface">{item.driver_name}</span>
                <span className="text-[11px] text-on-surface-variant block">{item.driver_phone}</span>
              </div>
            ),
          },
          {
            key: 'total_hours_online',
            header: 'Hours Online',
            align: 'right',
            render: (item: DriverWorkReportItem) => (
              <span className="font-bold text-indigo-600">{item.total_hours_online} hrs</span>
            ),
          },
          {
            key: 'active_days',
            header: 'Active Days',
            align: 'center',
            render: (item: DriverWorkReportItem) => <span className="font-medium">{item.active_days} days</span>,
          },
          {
            key: 'trips_completed',
            header: 'Trips Completed',
            align: 'center',
            render: (item: DriverWorkReportItem) => (
              <span className="font-bold text-emerald-600">{item.trips_completed}</span>
            ),
          },
          {
            key: 'total_distance_km',
            header: 'Distance (km)',
            align: 'right',
            render: (item: DriverWorkReportItem) => (
              <span className="font-medium">{new Intl.NumberFormat('en-IN').format(Math.round(item.total_distance_km))} km</span>
            ),
          },
          {
            key: 'total_fares',
            header: 'Gross Fares',
            align: 'right',
            render: (item: DriverWorkReportItem) => (
              <span className="font-semibold">{formatCurrency(item.total_fares)}</span>
            ),
          },
          {
            key: 'total_driver_earnings',
            header: 'Driver Earnings',
            align: 'right',
            render: (item: DriverWorkReportItem) => (
              <span className="font-bold text-primary">{formatCurrency(item.total_driver_earnings)}</span>
            ),
          },
        ];

      default:
        return [];
    }
  };

  const activeTabMeta = TAB_CONFIGS.find((t) => t.id === activeTab) || TAB_CONFIGS[0];

  return (
    <PageContainer>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-[28px] font-headline-xl font-bold text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-[28px] text-primary">analytics</span>
            Operational Reports & BI Telemetry
          </h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            PRD Section 5.5 platform analytics: SLA tracking, billing discrepancy audits, and driver performance
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={handleExportCsv}
            disabled={filteredData.length === 0}
            leftIcon={<span className="material-symbols-outlined text-[18px]">download</span>}
          >
            Export CSV
          </Button>
          <Button
            variant="secondary"
            onClick={handlePrint}
            leftIcon={<span className="material-symbols-outlined text-[18px]">print</span>}
          >
            Print
          </Button>
          <Button
            variant="secondary"
            onClick={fetchReportData}
            leftIcon={<span className="material-symbols-outlined text-[18px]">refresh</span>}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* 7 Report Category Tabs */}
      <div className="overflow-x-auto scrollbar-none border-b border-border -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="flex items-center gap-2 min-w-max py-2">
          {TAB_CONFIGS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer ${
                  isActive
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-variant'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Info Banner */}
      <div className="bg-surface-container-low rounded-lg p-3 text-xs text-on-surface-variant flex items-center gap-2 border border-border/50">
        <span className="material-symbols-outlined text-[16px] text-primary">{activeTabMeta.icon}</span>
        <span className="font-semibold text-on-surface">{activeTabMeta.label}:</span>
        <span>{activeTabMeta.description}</span>
      </div>

      {/* Aggregate KPI Metric Cards */}
      {renderTabMetrics()}

      {/* Filter and Search Toolbar */}
      <div className="bg-surface-container rounded-xl p-4 border border-border space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Universal Search */}
          <div className="w-full lg:w-72">
            <Input
              type="text"
              placeholder={`Search in ${activeTabMeta.label.toLowerCase()}...`}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              leftIcon={<span className="material-symbols-outlined text-[18px] text-outline">search</span>}
            />
          </div>

          {/* Date Range Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-on-surface-variant">Timeframe:</span>
            {(['all', 'today', 'this_week', 'this_month', 'custom'] as DateRangePreset[]).map((preset) => {
              const labelMap: Record<DateRangePreset, string> = {
                all: 'All Time',
                today: 'Today',
                this_week: 'This Week',
                this_month: 'This Month',
                custom: 'Custom Range',
              };
              return (
                <button
                  key={preset}
                  onClick={() => {
                    setDatePreset(preset);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    datePreset === preset
                      ? 'bg-primary text-white shadow-xs'
                      : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {labelMap[preset]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Date Range Picker */}
        {datePreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border/50">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-on-surface-variant font-medium">From:</span>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="bg-surface border border-border rounded-lg px-2.5 py-1 text-xs text-on-surface"
              />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-on-surface-variant font-medium">To:</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="bg-surface border border-border rounded-lg px-2.5 py-1 text-xs text-on-surface"
              />
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                fetchReportData();
              }}
            >
              Apply Filter
            </Button>
          </div>
        )}

        {/* Tab-Specific Operational Sub-Filters */}
        {activeTab === 'trips' && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
            <span className="text-xs font-semibold text-on-surface-variant">Trip Filter:</span>
            {(['all', 'live', 'daily', 'monthly'] as TripFilterMode[]).map((mode) => {
              const labels: Record<TripFilterMode, string> = {
                all: 'All Trips',
                live: 'Live (Ongoing)',
                daily: 'Daily (Today)',
                monthly: 'Monthly (This Month)',
              };
              return (
                <button
                  key={mode}
                  onClick={() => {
                    setTripFilterMode(mode);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    tripFilterMode === mode
                      ? 'bg-primary-container text-on-primary-container font-bold ring-1 ring-primary'
                      : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {labels[mode]}
                </button>
              );
            })}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border/50 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-on-surface-variant">Source Channel:</span>
              <select
                value={orderSourceFilter}
                onChange={(e) => {
                  setOrderSourceFilter(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="bg-surface border border-border rounded-lg px-2.5 py-1 text-xs text-on-surface"
              >
                <option value="all">All Sources</option>
                <option value="portal">B2B Client (Portal)</option>
                <option value="admin">Admin Manual Booking</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-on-surface-variant">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-surface border border-border rounded-lg px-2.5 py-1 text-xs text-on-surface"
              >
                <option value="all">All Statuses</option>
                <option value="received">Received</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        )}

        {activeTab === 'billing-issues' && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50 text-xs">
            <span className="font-semibold text-on-surface-variant">Discrepancy Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-surface border border-border rounded-lg px-2.5 py-1 text-xs text-on-surface"
            >
              <option value="all">All Discrepancy Types</option>
              <option value="declined">Payment Proof Declined</option>
              <option value="overdue">Overdue Invoices</option>
              <option value="closed">Unbilled Closed Trips</option>
              <option value="draft">Statement Rate Mismatches</option>
              <option value="cancelled">Cancelled Trips</option>
            </select>
          </div>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-error-container text-on-error-container border border-error/20 flex items-center gap-3">
          <span className="material-symbols-outlined text-[20px]">error</span>
          <span className="text-xs sm:text-sm font-medium">{error}</span>
          <Button variant="secondary" size="sm" onClick={fetchReportData} className="ml-auto">
            Retry
          </Button>
        </div>
      )}

      {/* Data Table */}
      <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
        <DataTable
          columns={getColumns()}
          data={paginatedData}
          keyExtractor={(item: any, idx: number) =>
            item.invoice_number
              ? `inv-${item.invoice_number}`
              : item.trip_id
              ? `trip-${item.trip_id}`
              : item.driver_id
              ? `driver-${item.driver_id}-${idx}`
              : item.company_id
              ? `comp-${item.company_id}`
              : item.order_id
              ? `order-${item.order_id}`
              : `row-${idx}`
          }
          isLoading={loading}
          emptyMessage={`No ${activeTabMeta.label.toLowerCase()} found matching the current timeframe or query.`}
        />

        {/* Pagination Footer */}
        {filteredData.length > 0 && (
          <div className="p-4 border-t border-border">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredData.length}
              pageSize={pageSize}
              onPageChange={(page) => setCurrentPage(page)}
              itemLabel="records"
            />
          </div>
        )}
      </div>
    </PageContainer>
  );
};
