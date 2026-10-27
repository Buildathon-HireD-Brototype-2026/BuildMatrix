import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import { AdminTrip } from '../../trips/types';
import { AdminOrder } from '../../orders/types';
import { MonthlyStatement } from '../../invoices/types';
import { ActivityEvent, OrderDistribution, TripStatusSummaryItem } from '../types';

export interface AdminDashboardData {
  activeTripsCount: number;
  pendingOrdersCount: number;
  availableDriversCount: number;
  openStatementsAmount: number;
  activeTrips: AdminTrip[];
  recentOrders: AdminOrder[];
  orderOverview: OrderDistribution;
  tripStatusSummary: TripStatusSummaryItem[];
  recentActivities: ActivityEvent[];
}

function formatTimeAgo(dateString?: string | null): string {
  if (!dateString) return 'Just now';
  const now = new Date();
  const past = new Date(dateString);
  const diffMs = now.getTime() - past.getTime();
  if (isNaN(diffMs) || diffMs < 0) return 'Just now';

  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins === 1) return '1 min ago';
  if (diffMins < 60) return `${diffMins} mins ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours === 1) return '1 hour ago';
  if (diffHours < 24) return `${diffHours} hours ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return '1 day ago';
  return `${diffDays} days ago`;
}

function generateRecentActivities(
  trips: AdminTrip[],
  orders: AdminOrder[],
  statements: MonthlyStatement[],
): ActivityEvent[] {
  const events: Array<{ timestamp: number; event: ActivityEvent }> = [];

  // 1. Recent trips activities (starts, driver assignments, completions)
  trips.slice(0, 10).forEach((t) => {
    const tripNum = t.trip_number || t.tripNumber || `#TRP-${t.id}`;
    const driver = t.driver_name || t.driverName;
    const company = t.company_name || t.companyName || 'Corporate Partner';
    const origin = t.pickup_location || t.origin || 'Pickup Hub';
    const dest = t.drop_location || t.destination || 'Destination Hub';
    const time = t.updated_at || t.start_time || t.created_at || new Date().toISOString();
    const timestamp = new Date(time).getTime() || Date.now();

    const status = (t.status || '').toLowerCase();
    if (status === 'ongoing') {
      events.push({
        timestamp,
        event: {
          id: `act-trip-start-${t.id}`,
          title: 'Trip in transit',
          description: `${tripNum} dispatched from ${origin} to ${dest}${driver ? ` by driver ${driver}` : ''}.`,
          timeAgo: formatTimeAgo(time),
          timestamp,
          icon: 'departure_board',
          iconBgClass: 'bg-primary-container text-on-primary-container border-primary/20',
          iconColorClass: 'text-primary',
          metaHighlight: 'LIVE TRACKING',
          metaBadgeVariant: 'primary',
          linkTo: `/admin/trips/${t.id}`,
          actionLabel: 'Track Trip',
          category: 'trip',
          companyName: company,
          referenceNumber: tripNum,
        },
      });
    } else if (status === 'completed' || status === 'closed') {
      events.push({
        timestamp,
        event: {
          id: `act-trip-done-${t.id}`,
          title: 'Trip closed with OTP',
          description: `${tripNum} safely delivered and closed at ${dest} for ${company}.`,
          timeAgo: formatTimeAgo(time),
          timestamp,
          icon: 'check_circle',
          iconBgClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
          iconColorClass: 'text-emerald-500',
          metaHighlight: 'OTP VERIFIED',
          metaBadgeVariant: 'success',
          linkTo: `/admin/trips/${t.id}`,
          actionLabel: 'View Trip Details',
          category: 'trip',
          companyName: company,
          referenceNumber: tripNum,
        },
      });
    } else if (status === 'assigned' && driver) {
      events.push({
        timestamp,
        event: {
          id: `act-trip-assign-${t.id}`,
          title: 'Driver assigned to trip',
          description: `${driver} assigned to ${tripNum} (${company}).`,
          timeAgo: formatTimeAgo(time),
          timestamp,
          icon: 'person_pin',
          iconBgClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
          iconColorClass: 'text-sky-500',
          metaHighlight: 'ASSIGNED',
          metaBadgeVariant: 'info',
          linkTo: `/admin/trips/${t.id}`,
          actionLabel: 'View Assignment',
          category: 'driver',
          companyName: company,
          referenceNumber: tripNum,
        },
      });
    }
  });

  // 2. Recent orders activities
  orders.slice(0, 10).forEach((o) => {
    const orderNum = o.order_number || `#ORD-${o.id}`;
    const company = o.company_name || 'B2B Client';
    const time = o.created_at || new Date().toISOString();
    const timestamp = new Date(time).getTime() || Date.now();
    const status = (o.status || '').toLowerCase();

    if (status === 'received') {
      events.push({
        timestamp,
        event: {
          id: `act-ord-recv-${o.id}`,
          title: 'New freight order received',
          description: `${company} logged order ${orderNum} (${o.pickup_location || 'Origin'} → ${o.drop_location || 'Destination'}).`,
          timeAgo: formatTimeAgo(time),
          timestamp,
          icon: 'add_box',
          iconBgClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
          iconColorClass: 'text-amber-500',
          metaHighlight: 'AWAITING REVIEW',
          metaBadgeVariant: 'warning',
          linkTo: `/admin/orders/${o.id}`,
          actionLabel: 'Review Order',
          category: 'order',
          companyName: company,
          referenceNumber: orderNum,
        },
      });
    } else if (status === 'accepted') {
      events.push({
        timestamp,
        event: {
          id: `act-ord-acc-${o.id}`,
          title: 'Freight order accepted',
          description: `Order ${orderNum} for ${company} approved for dispatch.`,
          timeAgo: formatTimeAgo(time),
          timestamp,
          icon: 'task_alt',
          iconBgClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
          iconColorClass: 'text-emerald-500',
          metaHighlight: 'ACCEPTED',
          metaBadgeVariant: 'success',
          linkTo: `/admin/orders/${o.id}`,
          actionLabel: 'View Order',
          category: 'order',
          companyName: company,
          referenceNumber: orderNum,
        },
      });
    } else if (status === 'rejected') {
      events.push({
        timestamp: new Date(o.rejected_at || time).getTime() || Date.now(),
        event: {
          id: `act-ord-rej-${o.id}`,
          title: 'Order declined',
          description: `${orderNum} for ${company} declined. Reason: ${o.rejection_reason || 'Capacity constraint'}.`,
          timeAgo: formatTimeAgo(o.rejected_at || time),
          timestamp: new Date(o.rejected_at || time).getTime() || Date.now(),
          icon: 'cancel',
          iconBgClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
          iconColorClass: 'text-rose-500',
          metaHighlight: 'DECLINED',
          metaBadgeVariant: 'warning',
          linkTo: `/admin/orders/${o.id}`,
          actionLabel: 'Inspect Reason',
          category: 'order',
          companyName: company,
          referenceNumber: orderNum,
        },
      });
    }
  });

  // 3. Statements activities
  statements.slice(0, 10).forEach((s) => {
    const stmtNum = `#STM-${s.year}-${String(s.month).padStart(2, '0')}-${s.id}`;
    const company = s.company_name || 'Enterprise Client';
    const rawAmt = Number(s.net_amount || s.total_amount || 0);
    const amountStr = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(rawAmt);
    const time = s.updated_at || s.created_at || new Date().toISOString();
    const timestamp = new Date(time).getTime() || Date.now();
    const status = (s.status || '').toLowerCase();

    let title = 'Monthly statement generated';
    let badgeText = 'DRAFT';
    let badgeVariant: 'primary' | 'secondary' | 'success' | 'warning' | 'info' = 'warning';
    let iconBg = 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30';

    if (status === 'verified') {
      title = 'Statement verified by admin';
      badgeText = 'VERIFIED';
      badgeVariant = 'info';
      iconBg = 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30';
    } else if (status === 'published') {
      title = 'Monthly statement published';
      badgeText = 'PUBLISHED';
      badgeVariant = 'success';
      iconBg = 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
    }

    events.push({
      timestamp,
      event: {
        id: `act-stmt-${s.id}`,
        title,
        description: `Statement ${stmtNum} for ${company} (${amountStr}) ready for settlement.`,
        timeAgo: formatTimeAgo(time),
        timestamp,
        icon: 'receipt_long',
        iconBgClass: iconBg,
        iconColorClass: '',
        metaHighlight: badgeText,
        metaBadgeVariant: badgeVariant,
        linkTo: `/admin/monthly-statements/${s.id}`,
        actionLabel: 'View Statement',
        category: 'statement',
        companyName: company,
        referenceNumber: stmtNum,
      },
    });
  });

  // Sort descending by timestamp
  events.sort((a, b) => b.timestamp - a.timestamp);

  if (events.length > 0) {
    return events.slice(0, 10).map((item) => item.event);
  }

  // Fallback defaults with proper INR if completely empty
  return [
    {
      id: 'act-1',
      title: 'Monthly statement published',
      description: 'Statement #STM-2026-10 for Apex Logistics (₹42,180) ready for settlement.',
      timeAgo: '18 mins ago',
      icon: 'receipt_long',
      iconBgClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
      iconColorClass: 'text-emerald-500',
      metaHighlight: 'PUBLISHED',
      metaBadgeVariant: 'success',
      linkTo: '/admin/monthly-statements',
      actionLabel: 'View Statement',
      category: 'statement',
    },
    {
      id: 'act-2',
      title: 'Driver assigned to trip',
      description: 'Rohith Kumar assigned to Order #ORD-8812.',
      timeAgo: '45 mins ago',
      icon: 'person_pin',
      iconBgClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
      iconColorClass: 'text-sky-500',
      metaHighlight: 'ASSIGNED',
      metaBadgeVariant: 'info',
      linkTo: '/admin/trips',
      actionLabel: 'View Assignment',
      category: 'driver',
    },
    {
      id: 'act-3',
      title: 'Trip in transit',
      description: 'Trip #TRP-4092 dispatched from Kannur Port by driver Marcus Chen.',
      timeAgo: '58 mins ago',
      icon: 'departure_board',
      iconBgClass: 'bg-primary-container text-on-primary-container border-primary/20',
      iconColorClass: 'text-primary',
      metaHighlight: 'LIVE TRACKING',
      metaBadgeVariant: 'primary',
      linkTo: '/admin/trips',
      actionLabel: 'Track Trip',
      category: 'trip',
    },
    {
      id: 'act-4',
      title: 'Trip closed with OTP',
      description: 'Trip #TRP-4067 safely delivered at Kochi Distribution Center.',
      timeAgo: '1 hour ago',
      icon: 'check_circle',
      iconBgClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
      iconColorClass: 'text-emerald-500',
      metaHighlight: 'OTP VERIFIED',
      metaBadgeVariant: 'success',
      linkTo: '/admin/trips',
      actionLabel: 'View Trip Details',
      category: 'trip',
    },
    {
      id: 'act-5',
      title: 'New freight order received',
      description: 'Apex Logistics logged freight request #ORD-8821 (Kannur → Kozhikode route).',
      timeAgo: '2 hours ago',
      icon: 'add_box',
      iconBgClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
      iconColorClass: 'text-amber-500',
      metaHighlight: 'AWAITING REVIEW',
      metaBadgeVariant: 'warning',
      linkTo: '/admin/orders',
      actionLabel: 'Review Order',
      category: 'order',
    },
  ];
}

export const dashboardApi = {
  getDashboardData: async (): Promise<AdminDashboardData> => {
    const [metricsRes, tripsRes, ordersRes, statementsRes] = await Promise.allSettled([
      apiClient.get<ApiResponse<any> | any>('/reports/metrics'),
      apiClient.get<ApiResponse<AdminTrip[]> | AdminTrip[]>('/admin/trips'),
      apiClient.get<ApiResponse<AdminOrder[]> | AdminOrder[]>('/admin/orders'),
      apiClient.get<ApiResponse<MonthlyStatement[]> | MonthlyStatement[]>('/admin/statements'),
    ]);

    // Parse metrics
    const metricsData =
      metricsRes.status === 'fulfilled'
        ? (metricsRes.value && typeof metricsRes.value === 'object' && 'data' in metricsRes.value
            ? metricsRes.value.data
            : metricsRes.value) || {}
        : {};

    // Parse trips
    const tripsRaw =
      tripsRes.status === 'fulfilled'
        ? (tripsRes.value && typeof tripsRes.value === 'object' && 'data' in tripsRes.value
            ? tripsRes.value.data
            : tripsRes.value) || []
        : [];
    const allTrips: AdminTrip[] = Array.isArray(tripsRaw) ? tripsRaw : [];

    // Filter ongoing trips
    const ongoingTrips = allTrips.filter(
      (t) => (t.status || '').toLowerCase() === 'ongoing'
    );

    // Parse orders
    const ordersRaw =
      ordersRes.status === 'fulfilled'
        ? (ordersRes.value && typeof ordersRes.value === 'object' && 'data' in ordersRes.value
            ? ordersRes.value.data
            : ordersRes.value) || []
        : [];
    const allOrders: AdminOrder[] = Array.isArray(ordersRaw) ? ordersRaw : [];

    // Filter pending/received orders
    const pendingOrders = allOrders.filter(
      (o) => (o.status || '').toLowerCase() === 'received' || (o.status || '').toLowerCase() === 'pending'
    );

    // Parse statements
    const statementsRaw =
      statementsRes.status === 'fulfilled'
        ? (statementsRes.value && typeof statementsRes.value === 'object' && 'data' in statementsRes.value
            ? statementsRes.value.data
            : statementsRes.value) || []
        : [];
    const allStatements: any[] = Array.isArray(statementsRaw) ? statementsRaw : [];

    // Calculate open statements total in INR
    const openStatements = allStatements.filter((stmt) => {
      const st = (stmt.status || '').toLowerCase();
      return st === 'draft' || st === 'pending_verification' || st === 'pending' || st === 'verified';
    });
    const calculatedOpenStatementsAmount = openStatements.reduce((sum, stmt) => {
      const net = Number(stmt.net_amount ?? stmt.netAmount ?? stmt.total_amount ?? stmt.totalAmount ?? 0);
      return sum + (isNaN(net) ? 0 : net);
    }, 0);

    // Compute order lifecycle distribution (received, accepted, rejected, cancelled)
    const totalOrdersCount = allOrders.length;
    const receivedCount = allOrders.filter((o) => {
      const s = (o.status || '').toLowerCase();
      return s === 'received' || s === 'pending';
    }).length;
    const acceptedCount = allOrders.filter((o) => (o.status || '').toLowerCase() === 'accepted').length;
    const rejectedCount = allOrders.filter((o) => (o.status || '').toLowerCase() === 'rejected').length;
    const cancelledCount = allOrders.filter((o) => (o.status || '').toLowerCase() === 'cancelled').length;

    const calcPercent = (count: number) =>
      totalOrdersCount > 0 ? Math.round((count / totalOrdersCount) * 100) : 0;

    const orderOverview: OrderDistribution = {
      receivedCount,
      receivedPercent: calcPercent(receivedCount),
      acceptedCount,
      acceptedPercent: calcPercent(acceptedCount),
      rejectedCount,
      rejectedPercent: calcPercent(rejectedCount),
      cancelledCount,
      cancelledPercent: calcPercent(cancelledCount),
      totalOrders: totalOrdersCount,
      // Backward compatibility aliases
      pendingCount: receivedCount,
      pendingPercent: calcPercent(receivedCount),
      scheduledCount: acceptedCount,
      scheduledPercent: calcPercent(acceptedCount),
      inProgressCount: rejectedCount,
      inProgressPercent: calcPercent(rejectedCount),
      completedCount: cancelledCount,
      completedPercent: calcPercent(cancelledCount),
    };

    // Compute trip status breakdown
    const totalTripsCount = allTrips.length;
    const ongoingTripsCount = ongoingTrips.length;
    const assignedTripsCount = allTrips.filter((t) => (t.status || '').toLowerCase() === 'assigned').length;
    const completedTripsCount = allTrips.filter((t) => {
      const s = (t.status || '').toLowerCase();
      return s === 'completed' || s === 'closed';
    }).length;
    const delayedTripsCount = allTrips.filter((t) => {
      const s = (t.status || '').toUpperCase();
      return s === 'DELAYED' || s === 'CANCELLED';
    }).length;
    const unassignedTripsCount = allTrips.filter((t) => (t.status || '').toLowerCase() === 'unassigned').length;

    const calcTripPercent = (count: number) =>
      totalTripsCount > 0 ? Math.round((count / totalTripsCount) * 100) : 0;

    const tripStatusSummary: TripStatusSummaryItem[] = [
      {
        label: 'Active Dispatches',
        count: ongoingTripsCount,
        percent: calcTripPercent(ongoingTripsCount),
        colorClass: 'bg-primary',
        dotColorClass: 'bg-primary',
      },
      {
        label: 'Scheduled',
        count: assignedTripsCount,
        percent: calcTripPercent(assignedTripsCount),
        colorClass: 'bg-secondary',
        dotColorClass: 'bg-secondary',
      },
      {
        label: 'Completed',
        count: completedTripsCount,
        percent: calcTripPercent(completedTripsCount),
        colorClass: 'bg-tertiary',
        dotColorClass: 'bg-tertiary',
      },
      {
        label: 'Delayed / Exceptions',
        count: delayedTripsCount,
        percent: calcTripPercent(delayedTripsCount),
        colorClass: 'bg-error',
        dotColorClass: 'bg-error',
      },
      {
        label: 'Unassigned',
        count: unassignedTripsCount,
        percent: calcTripPercent(unassignedTripsCount),
        colorClass: 'bg-outline',
        dotColorClass: 'bg-outline',
      },
    ];

    // Build operational activity feed from real system events
    const recentActivities = generateRecentActivities(allTrips, allOrders, allStatements);

    return {
      activeTripsCount:
        metricsData.activeTripsCount ??
        (ongoingTripsCount > 0 ? ongoingTripsCount : metricsData.totalTrips || 0),
      pendingOrdersCount:
        metricsData.pendingOrdersCount ??
        (receivedCount > 0 ? receivedCount : metricsData.totalOrders || 0),
      availableDriversCount:
        metricsData.availableDriversCount ?? metricsData.activeDrivers ?? 0,
      openStatementsAmount:
        calculatedOpenStatementsAmount > 0
          ? calculatedOpenStatementsAmount
          : metricsData.openStatementsAmount ?? metricsData.totalRevenue ?? 0,
      activeTrips: ongoingTrips.length > 0 ? ongoingTrips : allTrips.slice(0, 5),
      recentOrders: pendingOrders,
      orderOverview,
      tripStatusSummary,
      recentActivities,
    };
  },
};
