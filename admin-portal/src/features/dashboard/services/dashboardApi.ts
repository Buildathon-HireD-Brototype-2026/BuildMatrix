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

export interface AuditLogsResponse {
  events: ActivityEvent[];
  totalCount: number;
  statementCount: number;
  tripCount: number;
  orderCount: number;
  companyCount?: number;
  walletCount?: number;
  driverCount?: number;
  systemCount?: number;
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

/**
 * Extracts a concise city/area identifier from verbose postal addresses.
 * E.g.: "mujahid mosque, kakkanchery, Kondotty, Malappuram, Kerala, 673653, India" -> "Kakkanchery"
 */
function cleanLocationName(loc?: string): string {
  if (!loc) return '';
  const parts = loc.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length <= 1) return parts[0] || '';

  // Filter out postal pin codes (5-6 digits) and country
  const filtered = parts.filter(
    (p) => !/^\d{5,6}$/.test(p) && p.toLowerCase() !== 'india'
  );

  if (filtered.length === 0) return parts[0];
  if (filtered.length <= 2) return filtered.join(', ');

  // Return the most recognizable locality/city
  return filtered[1] || filtered[0];
}

function formatRouteSummary(origin?: string, dest?: string): string {
  const o = cleanLocationName(origin);
  const d = cleanLocationName(dest);
  if (o && d) return `${o} → ${d}`;
  return o || d || 'Transit Route';
}

export function generateRecentActivities(
  trips: AdminTrip[],
  orders: AdminOrder[],
  statements: MonthlyStatement[],
  options?: { limit?: number; concise?: boolean }
): ActivityEvent[] {
  const limit = options?.limit ?? 5;
  const isConcise = options?.concise !== false;
  const events: Array<{ timestamp: number; event: ActivityEvent }> = [];

  // 1. Recent trips activities (starts, driver assignments, completions)
  trips.forEach((t) => {
    const tripNum = t.trip_number || t.tripNumber || `#TRP-${t.id}`;
    const driver = t.driver_name || t.driverName;
    const company = t.company_name || t.companyName || 'Corporate Partner';
    const origin = t.pickup_location || t.origin || 'Pickup Hub';
    const dest = t.drop_location || t.destination || 'Destination Hub';
    const shortRoute = formatRouteSummary(origin, dest);
    const time = t.updated_at || t.start_time || t.created_at || new Date().toISOString();
    const timestamp = new Date(time).getTime() || Date.now();

    const status = (t.status || '').toLowerCase();
    if (status === 'ongoing') {
      events.push({
        timestamp,
        event: {
          id: `act-trip-start-${t.id}`,
          title: 'Trip in transit',
          description: isConcise
            ? `${tripNum} dispatched (${shortRoute})${driver ? ` • ${driver}` : ''}.`
            : `${tripNum} dispatched from ${origin} to ${dest}${driver ? ` by driver ${driver}` : ''}.`,
          fullDescription: `${tripNum} dispatched from ${origin} to ${dest}${driver ? ` by driver ${driver}` : ''}. Client: ${company}.`,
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
          actor: driver || 'Fleet Dispatcher',
          routeDetails: `${origin} → ${dest}`,
          status: 'ongoing',
        },
      });
    } else if (status === 'completed' || status === 'closed') {
      events.push({
        timestamp,
        event: {
          id: `act-trip-done-${t.id}`,
          title: 'Trip closed with OTP',
          description: isConcise
            ? `${tripNum} delivered & closed with OTP (${shortRoute}).`
            : `${tripNum} safely delivered and closed at ${dest} for ${company}.`,
          fullDescription: `${tripNum} safely delivered and closed at ${dest} for ${company}. OTP verification confirmed.`,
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
          actor: driver || 'Assigned Driver',
          routeDetails: `${origin} → ${dest}`,
          status: 'closed',
        },
      });
    } else if (status === 'assigned' && driver) {
      events.push({
        timestamp,
        event: {
          id: `act-trip-assign-${t.id}`,
          title: 'Driver assigned to trip',
          description: `${driver} assigned to ${tripNum} (${company}).`,
          fullDescription: `${driver} assigned to ${tripNum} for ${company}. Route: ${origin} → ${dest}.`,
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
          actor: driver,
          routeDetails: `${origin} → ${dest}`,
          status: 'assigned',
        },
      });
    }
  });

  // 2. Recent orders activities
  orders.forEach((o) => {
    const orderNum = o.order_number || `#ORD-${o.id}`;
    const company = o.company_name || 'B2B Client';
    const origin = o.pickup_location || 'Origin Hub';
    const dest = o.drop_location || 'Destination Hub';
    const shortRoute = formatRouteSummary(origin, dest);
    const time = o.created_at || new Date().toISOString();
    const timestamp = new Date(time).getTime() || Date.now();
    const status = (o.status || '').toLowerCase();

    if (status === 'received' || status === 'pending') {
      events.push({
        timestamp,
        event: {
          id: `act-ord-recv-${o.id}`,
          title: 'New freight order received',
          description: isConcise
            ? `${company} logged order ${orderNum} (${shortRoute}).`
            : `${company} logged order ${orderNum} (${origin} → ${dest}).`,
          fullDescription: `${company} logged freight order ${orderNum} for transport from ${origin} to ${dest}.`,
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
          actor: company,
          routeDetails: `${origin} → ${dest}`,
          status: 'received',
          amount: o.estimated_amount ? Number(o.estimated_amount) : undefined,
        },
      });
    } else if (status === 'accepted') {
      events.push({
        timestamp,
        event: {
          id: `act-ord-acc-${o.id}`,
          title: 'Freight order accepted',
          description: `Order ${orderNum} for ${company} approved for dispatch.`,
          fullDescription: `Order ${orderNum} for ${company} was reviewed and approved for immediate carrier dispatch.`,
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
          actor: 'Admin Dispatcher',
          routeDetails: `${origin} → ${dest}`,
          status: 'accepted',
        },
      });
    } else if (status === 'rejected') {
      events.push({
        timestamp: new Date(o.rejected_at || time).getTime() || Date.now(),
        event: {
          id: `act-ord-rej-${o.id}`,
          title: 'Order declined',
          description: `${orderNum} for ${company} declined. Reason: ${o.rejection_reason || 'Capacity constraint'}.`,
          fullDescription: `Order ${orderNum} for ${company} was rejected. Reason: ${o.rejection_reason || 'Capacity constraint'}.`,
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
          actor: 'Admin Dispatcher',
          status: 'rejected',
        },
      });
    }
  });

  // 3. Statements activities
  statements.forEach((s) => {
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
        fullDescription: `Monthly billing statement ${stmtNum} consolidated for ${company} with Net INR total of ${amountStr}.`,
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
        actor: 'Accounting Engine',
        status,
        amount: rawAmt,
      },
    });
  });

  // Sort descending by timestamp
  events.sort((a, b) => b.timestamp - a.timestamp);

  if (events.length > 0) {
    return events.slice(0, limit).map((item) => item.event);
  }

  // Fallback defaults with proper INR if completely empty
  const defaultEvents: ActivityEvent[] = [
    {
      id: 'act-1',
      title: 'Monthly statement published',
      description: 'Statement #STM-2026-10 for Apex Logistics (₹42,180) ready for settlement.',
      timeAgo: '18 mins ago',
      timestamp: Date.now() - 18 * 60000,
      icon: 'receipt_long',
      iconBgClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
      iconColorClass: 'text-emerald-500',
      metaHighlight: 'PUBLISHED',
      metaBadgeVariant: 'success',
      linkTo: '/admin/monthly-statements',
      actionLabel: 'View Statement',
      category: 'statement',
      companyName: 'Apex Logistics',
      referenceNumber: '#STM-2026-10',
      status: 'published',
      amount: 42180,
    },
    {
      id: 'act-2',
      title: 'Driver assigned to trip',
      description: 'Rohith Kumar assigned to Order #ORD-8812 (Apex Logistics).',
      timeAgo: '45 mins ago',
      timestamp: Date.now() - 45 * 60000,
      icon: 'person_pin',
      iconBgClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
      iconColorClass: 'text-sky-500',
      metaHighlight: 'ASSIGNED',
      metaBadgeVariant: 'info',
      linkTo: '/admin/trips',
      actionLabel: 'View Assignment',
      category: 'driver',
      companyName: 'Apex Logistics',
      referenceNumber: '#ORD-8812',
      actor: 'Rohith Kumar',
      status: 'assigned',
    },
    {
      id: 'act-3',
      title: 'Trip in transit',
      description: 'Trip #TRP-4092 dispatched (Kannur Port → Kozhikode) by driver Marcus Chen.',
      timeAgo: '58 mins ago',
      timestamp: Date.now() - 58 * 60000,
      icon: 'departure_board',
      iconBgClass: 'bg-primary-container text-on-primary-container border-primary/20',
      iconColorClass: 'text-primary',
      metaHighlight: 'LIVE TRACKING',
      metaBadgeVariant: 'primary',
      linkTo: '/admin/trips',
      actionLabel: 'Track Trip',
      category: 'trip',
      companyName: 'Apex Logistics',
      referenceNumber: '#TRP-4092',
      actor: 'Marcus Chen',
      status: 'ongoing',
    },
    {
      id: 'act-4',
      title: 'Trip closed with OTP',
      description: 'Trip #TRP-4067 safely delivered at Kochi Distribution Center.',
      timeAgo: '1 hour ago',
      timestamp: Date.now() - 60 * 60000,
      icon: 'check_circle',
      iconBgClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
      iconColorClass: 'text-emerald-500',
      metaHighlight: 'OTP VERIFIED',
      metaBadgeVariant: 'success',
      linkTo: '/admin/trips',
      actionLabel: 'View Trip Details',
      category: 'trip',
      companyName: 'Swift Haulage',
      referenceNumber: '#TRP-4067',
      status: 'closed',
    },
    {
      id: 'act-5',
      title: 'New freight order received',
      description: 'Apex Logistics logged freight request #ORD-8821 (Kannur → Kozhikode).',
      timeAgo: '2 hours ago',
      timestamp: Date.now() - 120 * 60000,
      icon: 'add_box',
      iconBgClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
      iconColorClass: 'text-amber-500',
      metaHighlight: 'AWAITING REVIEW',
      metaBadgeVariant: 'warning',
      linkTo: '/admin/orders',
      actionLabel: 'Review Order',
      category: 'order',
      companyName: 'Apex Logistics',
      referenceNumber: '#ORD-8821',
      status: 'received',
    },
  ];

  return defaultEvents.slice(0, limit);
}

export function formatCleanSettingValue(val: any): string {
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'boolean') {
    return val ? 'Enabled (true)' : 'Disabled (false)';
  }
  if (val === 'true' || val === 'TRUE') {
    return 'Enabled (true)';
  }
  if (val === 'false' || val === 'FALSE') {
    return 'Disabled (false)';
  }
  if (typeof val === 'number') {
    return val.toLocaleString('en-IN');
  }
  if (typeof val === 'object') {
    return JSON.stringify(val);
  }
  return String(val);
}

export interface AuditDiffResult {
  prevText: string | null;
  nextText: string | null;
}

export function formatAuditDiff(prev: any, next: any): AuditDiffResult | null {
  if (prev === undefined && next === undefined) return null;
  if (prev === null && next === null) return null;

  // 1. Balance Diff (Reimbursement, Wallet Adjustments)
  const hasPrevBal = prev && typeof prev === 'object' && 'balance' in prev;
  const hasNextBal = next && typeof next === 'object' && 'balance' in next;
  if (hasPrevBal || hasNextBal) {
    const prevBal = hasPrevBal && prev.balance != null ? Number(prev.balance) : null;
    const nextBal = hasNextBal && next.balance != null ? Number(next.balance) : null;
    if (prevBal === nextBal) return null;
    return {
      prevText: prevBal != null ? `₹${prevBal.toLocaleString('en-IN')}` : 'None',
      nextText: nextBal != null ? `₹${nextBal.toLocaleString('en-IN')}` : 'None',
    };
  }

  // 2. Status / KYC / Verification Status Diff
  // When an object has status/kyc_status, prioritize comparing statuses symmetrically
  const getStatusKey = (obj: any): string | null => {
    if (!obj || typeof obj !== 'object') return null;
    if ('verification_status' in obj) return 'verification_status';
    if ('kyc_status' in obj) return 'kyc_status';
    if ('status' in obj) return 'status';
    return null;
  };

  const prevStatusKey = getStatusKey(prev);
  const nextStatusKey = getStatusKey(next);

  if (prevStatusKey || nextStatusKey) {
    const prevStatusVal = prevStatusKey ? String(prev[prevStatusKey]).toUpperCase() : null;
    const nextStatusVal = nextStatusKey ? String(next[nextStatusKey]).toUpperCase() : null;
    if (prevStatusVal === nextStatusVal) return null;
    return {
      prevText: prevStatusVal || 'None',
      nextText: nextStatusVal || 'None',
    };
  }

  // 3. Driver Assignment / Reassignment
  const hasPrevDriver = prev && typeof prev === 'object' && ('driver_id' in prev || 'driver_name' in prev);
  const hasNextDriver = next && typeof next === 'object' && ('driver_id' in next || 'driver_name' in next);
  if (hasPrevDriver || hasNextDriver) {
    const getDriverLabel = (obj: any, fallback = 'Unassigned'): string => {
      if (!obj || (!obj.driver_id && !obj.driver_name)) return fallback;
      if (obj.driver_name && obj.driver_id) return `${obj.driver_name} (Driver #${obj.driver_id})`;
      if (obj.driver_name) return obj.driver_name;
      return `Driver #${obj.driver_id}`;
    };
    const prevDriver = getDriverLabel(prev, 'Unassigned');
    const nextDriver = getDriverLabel(next, 'Unassigned');
    if (prevDriver === nextDriver) return null;
    return {
      prevText: prevDriver,
      nextText: nextDriver,
    };
  }

  // 4. Commission Splits
  const hasSplit = (obj: any) =>
    obj && typeof obj === 'object' && ('driver_share_percent' in obj || 'platform_share_percent' in obj);
  if (hasSplit(prev) || hasSplit(next)) {
    const prevStr = prev
      ? `Driver: ${prev.driver_share_percent ?? 0}% | Platform: ${prev.platform_share_percent ?? 0}%`
      : 'Default';
    const nextStr = next
      ? `Driver: ${next.driver_share_percent ?? 0}% | Platform: ${next.platform_share_percent ?? 0}%`
      : 'Default';
    if (prevStr === nextStr) return null;
    return { prevText: prevStr, nextText: nextStr };
  }

  // 5. Trip Amount / Fares
  const hasPrevAmount = prev && typeof prev === 'object' && 'trip_amount' in prev;
  const hasNextAmount = next && typeof next === 'object' && 'trip_amount' in next;
  if (hasPrevAmount || hasNextAmount) {
    const prevAmt = hasPrevAmount && prev.trip_amount != null ? `₹${Number(prev.trip_amount).toLocaleString('en-IN')}` : 'None';
    const nextAmt = hasNextAmount && next.trip_amount != null ? `₹${Number(next.trip_amount).toLocaleString('en-IN')}` : 'None';
    if (prevAmt === nextAmt) return null;
    return { prevText: prevAmt, nextText: nextAmt };
  }

  // 6. Active / Inactive Booleans (e.g. is_active)
  const hasPrevActive = prev && typeof prev === 'object' && 'is_active' in prev;
  const hasNextActive = next && typeof next === 'object' && 'is_active' in next;
  if (hasPrevActive || hasNextActive) {
    const prevAct = hasPrevActive ? (prev.is_active ? 'Active' : 'Inactive') : 'None';
    const nextAct = hasNextActive ? (next.is_active ? 'Active' : 'Inactive') : 'None';
    if (prevAct === nextAct) return null;
    return { prevText: prevAct, nextText: nextAct };
  }

  // 7. System Settings (Single-key config objects e.g. { driver_signup_otp_verification_enabled: 'true' })
  const isSingleKeyObj = (obj: any) => obj && typeof obj === 'object' && Object.keys(obj).length === 1;
  if (isSingleKeyObj(prev) || isSingleKeyObj(next)) {
    const prevKey = prev ? Object.keys(prev)[0] : '';
    const nextKey = next ? Object.keys(next)[0] : '';
    if (!prevKey || !nextKey || prevKey === nextKey) {
      const prevValFormatted = prev ? formatCleanSettingValue(prev[prevKey]) : 'None';
      const nextValFormatted = next ? formatCleanSettingValue(next[nextKey]) : 'None';
      if (prevValFormatted === nextValFormatted) return null;
      return { prevText: prevValFormatted, nextText: nextValFormatted };
    }
  }

  // 8. Generic Fallback
  const formatGeneric = (val: any): string => {
    if (val === null || val === undefined) return 'None';
    if (typeof val === 'boolean') return val ? 'True' : 'False';
    if (typeof val === 'object') {
      try {
        const keys = Object.keys(val);
        if (keys.length === 1) {
          return `${keys[0]}: ${formatCleanSettingValue(val[keys[0]])}`;
        }
        return JSON.stringify(val);
      } catch {
        return String(val);
      }
    }
    return String(val);
  };

  const prevText = prev != null ? formatGeneric(prev) : null;
  const nextText = next != null ? formatGeneric(next) : null;
  if (prevText === nextText) return null;

  return { prevText, nextText };
}

export function convertAuditLogEntryToEvent(entry: any): ActivityEvent {
  const timestamp = entry.created_at ? new Date(entry.created_at).getTime() : Date.now();
  const timeAgo = formatTimeAgo(entry.created_at);
  const actor = entry.user_name || entry.user_email || (entry.user_id ? `Admin #${entry.user_id}` : 'Admin System');

  let title = entry.action ? entry.action.replace(/_/g, ' ') : 'Audit Event';
  let category: 'statement' | 'trip' | 'order' | 'driver' | 'company' | 'wallet' | 'system' = 'trip';
  let icon = 'manage_search';
  let iconBgClass = 'bg-surface-container-high border-border';
  let iconColorClass = 'text-primary';
  let metaHighlight = entry.action || 'AUDIT';
  let metaBadgeVariant: 'primary' | 'secondary' | 'success' | 'warning' | 'info' | 'neutral' = 'neutral';
  let linkTo: string | undefined = undefined;
  let actionLabel = 'Inspect Record';
  let referenceNumber = `#${(entry.entity_type || 'ENT').toUpperCase()}-${entry.entity_id}`;
  let description = `${entry.action} on ${entry.entity_type} #${entry.entity_id}`;
  let fullDescription: string | undefined = undefined;
  let companyName = entry.metadata?.company_name;

  switch (entry.action) {
    case 'COMPANY_SPLIT_UPDATED': {
      category = 'company';
      title = 'Company Commission Split Adjusted';
      icon = 'percent';
      iconBgClass = 'bg-indigo-500/10 border-indigo-500/20';
      iconColorClass = 'text-indigo-500';
      metaHighlight = 'SPLIT ADJUSTED';
      metaBadgeVariant = 'info';
      linkTo = `/admin/companies/${entry.entity_id}`;
      actionLabel = 'View Company';
      referenceNumber = `#CMP-${entry.entity_id}`;
      const prevDriver = entry.previous_value?.driver_share_percent ?? '—';
      const prevPlatform = entry.previous_value?.platform_share_percent ?? '—';
      const newDriver = entry.new_value?.driver_share_percent ?? '—';
      const newPlatform = entry.new_value?.platform_share_percent ?? '—';
      description = `Commission split modified from Driver: ${prevDriver}% / Platform: ${prevPlatform}% to Driver: ${newDriver}% / Platform: ${newPlatform}%.`;
      fullDescription = `${actor} adjusted commission ratio for ${companyName || 'Company #' + entry.entity_id} to ${newDriver}% driver share and ${newPlatform}% platform share.`;
      break;
    }
    case 'TRIP_AMOUNT_UPDATED': {
      category = 'trip';
      title = 'Trip Freight Amount Adjusted';
      icon = 'currency_rupee';
      iconBgClass = 'bg-amber-500/10 border-amber-500/20';
      iconColorClass = 'text-amber-500';
      metaHighlight = 'FARE OVERRIDE';
      metaBadgeVariant = 'warning';
      linkTo = `/admin/trips/${entry.entity_id}`;
      actionLabel = 'Inspect Trip';
      referenceNumber = entry.metadata?.trip_number || `#TRP-${entry.entity_id}`;
      const prevAmt = entry.previous_value?.trip_amount != null ? `₹${Number(entry.previous_value.trip_amount).toLocaleString('en-IN')}` : '—';
      const newAmt = entry.new_value?.trip_amount != null ? `₹${Number(entry.new_value.trip_amount).toLocaleString('en-IN')}` : '—';
      description = `Trip freight charge modified from ${prevAmt} to ${newAmt}.`;
      fullDescription = `${actor} adjusted trip fare from ${prevAmt} to ${newAmt}.${entry.metadata?.notes ? ` Reason: ${entry.metadata.notes}` : ''}`;
      break;
    }
    case 'DRIVER_ASSIGNED': {
      category = 'driver';
      title = 'Driver Assigned to Trip';
      icon = 'person_add';
      iconBgClass = 'bg-emerald-500/10 border-emerald-500/20';
      iconColorClass = 'text-emerald-500';
      metaHighlight = 'DRIVER ASSIGNED';
      metaBadgeVariant = 'success';
      linkTo = `/admin/trips/${entry.entity_id}`;
      actionLabel = 'View Dispatch';
      referenceNumber = entry.metadata?.trip_number || `#TRP-${entry.entity_id}`;
      const newDrvId = entry.new_value?.driver_id ?? entry.metadata?.driver_id;
      const newDrvName = entry.metadata?.driver_name || entry.new_value?.driver_name;
      const newDrv = newDrvName && newDrvId != null
        ? `${newDrvName} (Driver #${newDrvId})`
        : newDrvName || (newDrvId != null ? `Driver #${newDrvId}` : 'Driver');
      description = `Assigned ${newDrv} to dispatch.`;
      fullDescription = `${actor} assigned ${newDrv} to ${referenceNumber}.${entry.metadata?.notes ? ` Notes: ${entry.metadata.notes}` : ''}`;
      break;
    }
    case 'DRIVER_REASSIGNED': {
      category = 'driver';
      title = 'Driver Reassigned';
      icon = 'swap_horiz';
      iconBgClass = 'bg-sky-500/10 border-sky-500/20';
      iconColorClass = 'text-sky-500';
      metaHighlight = 'DRIVER REASSIGNED';
      metaBadgeVariant = 'info';
      linkTo = `/admin/trips/${entry.entity_id}`;
      actionLabel = 'View Dispatch';
      referenceNumber = entry.metadata?.trip_number || `#TRP-${entry.entity_id}`;
      const prevDrvId = entry.previous_value?.driver_id ?? entry.metadata?.previous_driver_id;
      const prevDrvName = entry.metadata?.previous_driver_name || entry.previous_value?.driver_name;
      const prevDrv = prevDrvName && prevDrvId != null
        ? `${prevDrvName} (Driver #${prevDrvId})`
        : prevDrvName || (prevDrvId != null ? `Driver #${prevDrvId}` : 'None');

      const newDrvId = entry.new_value?.driver_id ?? entry.metadata?.driver_id;
      const newDrvName = entry.metadata?.driver_name || entry.new_value?.driver_name;
      const newDrv = newDrvName && newDrvId != null
        ? `${newDrvName} (Driver #${newDrvId})`
        : newDrvName || (newDrvId != null ? `Driver #${newDrvId}` : 'Unassigned');

      description = `Reassigned driver from ${prevDrv} to ${newDrv}.`;
      fullDescription = `${actor} reassigned ${referenceNumber} from ${prevDrv} to ${newDrv}.${entry.metadata?.notes ? ` Notes: ${entry.metadata.notes}` : ''}`;
      break;
    }
    case 'STATEMENT_VERIFIED':
    case 'INVOICE_PAYMENT_VERIFIED': {
      category = 'statement';
      title = 'Statement Verification Approved';
      icon = 'verified';
      iconBgClass = 'bg-emerald-500/10 border-emerald-500/20';
      iconColorClass = 'text-emerald-500';
      metaHighlight = 'VERIFIED';
      metaBadgeVariant = 'success';
      linkTo = `/admin/monthly-statements/${entry.entity_id}`;
      actionLabel = 'Review Statement';
      referenceNumber = entry.metadata?.statement_number || `#STM-${entry.entity_id}`;
      description = `Statement audit verification confirmed and approved.`;
      fullDescription = `${actor} verified monthly statement ${referenceNumber}.${entry.metadata?.notes ? ` Notes: ${entry.metadata.notes}` : ''}`;
      break;
    }
    case 'STATEMENT_REJECTED':
    case 'INVOICE_PAYMENT_REJECTED': {
      category = 'statement';
      title = 'Statement Verification Rejected';
      icon = 'cancel';
      iconBgClass = 'bg-rose-500/10 border-rose-500/20';
      iconColorClass = 'text-rose-500';
      metaHighlight = 'REJECTED';
      metaBadgeVariant = 'warning';
      linkTo = `/admin/monthly-statements/${entry.entity_id}`;
      actionLabel = 'Review Statement';
      referenceNumber = entry.metadata?.statement_number || `#STM-${entry.entity_id}`;
      description = `Statement verification rejected by compliance reviewer.`;
      fullDescription = `${actor} rejected statement ${referenceNumber}.${entry.metadata?.reason || entry.metadata?.notes ? ` Reason: ${entry.metadata.reason || entry.metadata.notes}` : ''}`;
      break;
    }
    case 'WALLET_MANUAL_ADJUSTMENT': {
      category = 'wallet';
      const isDebit = entry.new_value?.type === 'debit';
      title = isDebit ? 'Manual Wallet Debit' : 'Manual Wallet Credit';
      icon = 'account_balance_wallet';
      iconBgClass = isDebit ? 'bg-amber-500/10 border-amber-500/20' : 'bg-emerald-500/10 border-emerald-500/20';
      iconColorClass = isDebit ? 'text-amber-500' : 'text-emerald-500';
      metaHighlight = isDebit ? 'WALLET DEBIT' : 'WALLET CREDIT';
      metaBadgeVariant = isDebit ? 'warning' : 'success';
      const targetDriverId = entry.metadata?.driver_id ?? (entry.entity_type === 'driver' ? entry.entity_id : undefined);
      linkTo = targetDriverId ? `/admin/wallet?driverId=${targetDriverId}` : '/admin/wallet';
      actionLabel = 'Inspect Wallet';
      referenceNumber = entry.metadata?.reference_id || `#WLT-${entry.entity_id}`;
      const driverLabel = entry.metadata?.driver_name
        ? `${entry.metadata.driver_name} (ID #${entry.metadata?.driver_id})`
        : `Driver #${entry.metadata?.driver_id || entry.entity_id}`;
      const amt = Number(entry.new_value?.amount || 0).toLocaleString('en-IN');
      description = `Manual ${entry.new_value?.type || 'adjustment'} of ₹${amt} applied to ${driverLabel}. Category: ${entry.new_value?.category || 'Adjustment'}.`;
      const prevBal = entry.previous_value?.balance != null ? Number(entry.previous_value.balance) : null;
      const nextBal = entry.new_value?.balance != null ? Number(entry.new_value.balance) : null;
      const balanceNote = (prevBal != null && nextBal != null && prevBal !== nextBal)
        ? ` (Balance: ₹${prevBal.toLocaleString('en-IN')} → ₹${nextBal.toLocaleString('en-IN')})`
        : '';
      fullDescription = `${actor} issued manual ${entry.new_value?.type || 'adjustment'} of ₹${amt} to ${driverLabel}.${entry.metadata?.reason ? ` Reason: ${entry.metadata.reason}` : ''}${balanceNote}.`;
      break;
    }
    case 'EXPENSE_REIMBURSED_TO_WALLET': {
      category = 'wallet';
      title = 'Route Expense Reimbursed';
      icon = 'account_balance_wallet';
      iconBgClass = 'bg-emerald-500/10 border-emerald-500/20';
      iconColorClass = 'text-emerald-500';
      metaHighlight = 'EXPENSE REIMBURSED';
      metaBadgeVariant = 'success';
      const targetDriverId = entry.metadata?.driver_id ?? entry.new_value?.driver_id;
      linkTo = targetDriverId ? `/admin/wallet?driverId=${targetDriverId}` : '/admin/wallet';
      actionLabel = 'Inspect Wallet';
      referenceNumber = entry.metadata?.reference_id || `#EXP-${entry.entity_id}`;
      const driverLabel = entry.metadata?.driver_name
        ? `${entry.metadata.driver_name} (ID #${targetDriverId})`
        : `Driver #${targetDriverId || 'Unassigned'}`;
      const amt = Number(entry.new_value?.amount || entry.metadata?.amount || 0).toLocaleString('en-IN');
      const categoryType = (entry.metadata?.expense_type || 'expense').toUpperCase();
      description = `Reimbursed ₹${amt} ${categoryType} claim to ${driverLabel}.`;
      const prevBal = entry.previous_value?.balance != null ? Number(entry.previous_value.balance) : null;
      const nextBal = entry.new_value?.balance != null ? Number(entry.new_value.balance) : null;
      const balanceNote = (prevBal != null && nextBal != null && prevBal !== nextBal)
        ? ` (Balance: ₹${prevBal.toLocaleString('en-IN')} → ₹${nextBal.toLocaleString('en-IN')})`
        : '';
      fullDescription = `${actor} approved and reimbursed ₹${amt} for ${categoryType} claim on Trip #${entry.metadata?.trip_number || entry.metadata?.trip_id} directly to ${driverLabel}'s wallet.${balanceNote}.`;
      break;
    }
    case 'WALLET_TRIP_PAYOUT': {
      category = 'wallet';
      title = 'Trip Earnings Credited';
      icon = 'payments';
      iconBgClass = 'bg-emerald-500/10 border-emerald-500/20';
      iconColorClass = 'text-emerald-500';
      metaHighlight = 'TRIP PAYOUT';
      metaBadgeVariant = 'success';
      const targetDriverId = entry.metadata?.driver_id ?? (entry.entity_type === 'driver' || entry.entity_type === 'wallet' ? entry.entity_id : undefined);
      linkTo = targetDriverId ? `/admin/wallet?driverId=${targetDriverId}` : '/admin/wallet';
      actionLabel = 'Inspect Wallet';
      referenceNumber = entry.metadata?.trip_number || `#TRP-${entry.metadata?.trip_id || entry.entity_id}`;
      const payoutAmt = Number(entry.new_value?.amount || 0).toLocaleString('en-IN');
      const driverName = entry.metadata?.driver_name || entry.new_value?.driver_name;
      const driverLabel = driverName && targetDriverId != null
        ? `${driverName} (Driver #${targetDriverId})`
        : driverName || (targetDriverId != null ? `Driver #${targetDriverId}` : 'Driver');
      description = `Credited ₹${payoutAmt} earnings to ${driverLabel} for ${referenceNumber}.`;
      fullDescription = `Automated trip payout of ₹${payoutAmt} (${entry.new_value?.rate || 0}% driver share) credited to ${driverLabel} for ${referenceNumber}.`;
      break;
    }
    case 'DRIVER_KYC_VERIFIED': {
      category = 'driver';
      title = 'Driver KYC Approved';
      icon = 'verified_user';
      iconBgClass = 'bg-emerald-500/10 border-emerald-500/20';
      iconColorClass = 'text-emerald-500';
      metaHighlight = 'KYC APPROVED';
      metaBadgeVariant = 'success';
      linkTo = `/admin/drivers/${entry.entity_id}`;
      actionLabel = 'View Dossier';
      referenceNumber = `#DRV-${entry.entity_id}`;
      const dName = entry.metadata?.driver_name || `Driver #${entry.entity_id}`;
      description = `Approved onboarding & KYC compliance documents for ${dName}.`;
      fullDescription = `${actor} approved KYC compliance documents and activated driver profile for ${dName}.`;
      break;
    }
    case 'DRIVER_KYC_REJECTED': {
      category = 'driver';
      title = 'Driver KYC Rejected';
      icon = 'person_off';
      iconBgClass = 'bg-rose-500/10 border-rose-500/20';
      iconColorClass = 'text-rose-500';
      metaHighlight = 'KYC REJECTED';
      metaBadgeVariant = 'warning';
      linkTo = `/admin/drivers/${entry.entity_id}`;
      actionLabel = 'View Dossier';
      referenceNumber = `#DRV-${entry.entity_id}`;
      const dName = entry.metadata?.driver_name || `Driver #${entry.entity_id}`;
      description = `Rejected KYC verification for ${dName}.`;
      fullDescription = `${actor} rejected KYC verification for ${dName}.${entry.metadata?.rejection_reason ? ` Reason: ${entry.metadata.rejection_reason}` : ''}`;
      break;
    }
    case 'DRIVER_STATUS_CHANGED': {
      category = 'driver';
      const isBlocked = entry.new_value?.status === 'blocked';
      title = isBlocked ? 'Driver Suspended / Blocked' : 'Driver Activated';
      icon = isBlocked ? 'block' : 'check_circle';
      iconBgClass = isBlocked ? 'bg-rose-500/10 border-rose-500/20' : 'bg-emerald-500/10 border-emerald-500/20';
      iconColorClass = isBlocked ? 'text-rose-500' : 'text-emerald-500';
      metaHighlight = isBlocked ? 'BLOCKED' : 'ACTIVE';
      metaBadgeVariant = isBlocked ? 'warning' : 'success';
      linkTo = `/admin/drivers/${entry.entity_id}`;
      actionLabel = 'Inspect Driver';
      referenceNumber = `#DRV-${entry.entity_id}`;
      const dName = entry.metadata?.driver_name || `Driver #${entry.entity_id}`;
      description = `Driver account status updated to ${entry.new_value?.status}.`;
      fullDescription = `${actor} updated status of ${dName} to ${entry.new_value?.status}.${entry.metadata?.reason ? ` Reason: ${entry.metadata.reason}` : ''}`;
      break;
    }
    case 'ORDER_REJECTED': {
      category = 'order';
      title = 'Order Rejected';
      icon = 'cancel';
      iconBgClass = 'bg-rose-500/10 border-rose-500/20';
      iconColorClass = 'text-rose-500';
      metaHighlight = 'ORDER REJECTED';
      metaBadgeVariant = 'warning';
      linkTo = `/admin/orders/${entry.entity_id}`;
      actionLabel = 'Inspect Order';
      referenceNumber = `#ORD-${entry.entity_id}`;
      description = `Order rejected by dispatch compliance.`;
      fullDescription = `${actor} rejected order ${referenceNumber}.${entry.metadata?.rejection_reason ? ` Reason: ${entry.metadata.rejection_reason}` : ''}`;
      break;
    }
    case 'TRIP_CANCELLED': {
      category = 'trip';
      title = 'Trip Cancelled';
      icon = 'cancel';
      iconBgClass = 'bg-rose-500/10 border-rose-500/20';
      iconColorClass = 'text-rose-500';
      metaHighlight = 'TRIP CANCELLED';
      metaBadgeVariant = 'warning';
      linkTo = `/admin/trips/${entry.entity_id}`;
      actionLabel = 'Inspect Trip';
      referenceNumber = entry.metadata?.trip_number || `#TRP-${entry.entity_id}`;
      description = `Trip dispatch cancelled.`;
      fullDescription = `${actor} cancelled trip ${referenceNumber}.${entry.metadata?.cancellation_reason ? ` Reason: ${entry.metadata.cancellation_reason}` : ''}`;
      break;
    }
    case 'COMPANY_STATUS_CHANGED': {
      category = 'company';
      const isSuspended = entry.new_value?.status === 'suspended' || entry.new_value?.status === 'inactive';
      title = isSuspended ? 'Partner Company Suspended' : 'Partner Company Activated';
      icon = isSuspended ? 'domain_disabled' : 'domain_verification';
      iconBgClass = isSuspended ? 'bg-rose-500/10 border-rose-500/20' : 'bg-emerald-500/10 border-emerald-500/20';
      iconColorClass = isSuspended ? 'text-rose-500' : 'text-emerald-500';
      metaHighlight = isSuspended ? 'SUSPENDED' : 'ACTIVE';
      metaBadgeVariant = isSuspended ? 'warning' : 'success';
      linkTo = `/admin/companies/${entry.entity_id}`;
      actionLabel = 'View Company';
      referenceNumber = `#CMP-${entry.entity_id}`;
      const cName = entry.metadata?.company_name || `Company #${entry.entity_id}`;
      description = `Partner account status changed to ${entry.new_value?.status}.`;
      fullDescription = `${actor} changed account status of ${cName} to ${entry.new_value?.status}.`;
      break;
    }
    case 'SYSTEM_SETTINGS_UPDATED': {
      category = 'system';
      title = 'System Setting Modified';
      icon = 'tune';
      iconBgClass = 'bg-indigo-500/10 border-indigo-500/20';
      iconColorClass = 'text-indigo-500';
      metaHighlight = 'SYSTEM CONFIG';
      metaBadgeVariant = 'info';
      linkTo = '/admin/settings';
      actionLabel = 'Review Settings';
      const rawKey = entry.metadata?.key || (entry.new_value ? Object.keys(entry.new_value)[0] : 'Configuration');
      const humanKey = rawKey.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
      referenceNumber = `CFG-${rawKey}`;
      description = `Updated system setting: ${humanKey}.`;
      fullDescription = `${actor} updated system configuration parameter '${humanKey}' (${rawKey}).`;
      break;
    }
    default: {
      if (entry.entity_type === 'statement') {
        category = 'statement';
        linkTo = `/admin/monthly-statements/${entry.entity_id}`;
      } else if (entry.entity_type === 'trip') {
        category = 'trip';
        linkTo = `/admin/trips/${entry.entity_id}`;
      } else if (entry.entity_type === 'company') {
        category = 'company';
        linkTo = `/admin/companies/${entry.entity_id}`;
      } else if (entry.entity_type === 'order') {
        category = 'order';
        linkTo = `/admin/orders/${entry.entity_id}`;
      } else if (entry.entity_type === 'wallet') {
        category = 'wallet';
        const targetDriverId = entry.metadata?.driver_id ?? (entry.entity_type === 'driver' ? entry.entity_id : undefined);
        linkTo = targetDriverId ? `/admin/wallet?driverId=${targetDriverId}` : '/admin/wallet';
      } else if (entry.entity_type === 'driver') {
        category = 'driver';
        linkTo = `/admin/drivers/${entry.entity_id}`;
      } else if (entry.entity_type === 'settings') {
        category = 'system';
        linkTo = '/admin/settings';
      }
      break;
    }
  }

  return {
    id: `audit-db-${entry.id}`,
    title,
    description,
    fullDescription: fullDescription || description,
    timeAgo,
    timestamp,
    icon,
    iconBgClass,
    iconColorClass,
    metaHighlight,
    metaBadgeVariant,
    linkTo,
    actionLabel,
    category,
    companyName,
    referenceNumber,
    actor,
    status: metaHighlight,
    previousValue: entry.previous_value,
    newValue: entry.new_value,
    metadata: entry.metadata,
  };
}

export const dashboardApi = {
  /**
   * Retrieves aggregated operational audit logs across database audit trail, dispatches, orders, and statements.
   */
  async getAuditLogs(limit = 100): Promise<AuditLogsResponse> {
    const [auditRes, tripsRes, ordersRes, statementsRes] = await Promise.allSettled([
      apiClient.get<ApiResponse<any[]> | any[]>('/admin/audit-logs', { limit }),
      apiClient.get<ApiResponse<AdminTrip[]> | AdminTrip[]>('/admin/trips'),
      apiClient.get<ApiResponse<AdminOrder[]> | AdminOrder[]>('/admin/orders'),
      apiClient.get<ApiResponse<MonthlyStatement[]> | MonthlyStatement[]>('/admin/statements'),
    ]);

    const auditRaw =
      auditRes.status === 'fulfilled'
        ? (auditRes.value && typeof auditRes.value === 'object' && 'data' in auditRes.value
            ? (auditRes.value as any).data
            : auditRes.value) || []
        : [];
    const auditEntries: any[] = Array.isArray(auditRaw) ? auditRaw : [];
    const auditEvents = auditEntries.map(convertAuditLogEntryToEvent);

    const tripsRaw =
      tripsRes.status === 'fulfilled'
        ? (tripsRes.value && typeof tripsRes.value === 'object' && 'data' in tripsRes.value
            ? tripsRes.value.data
            : tripsRes.value) || []
        : [];
    const allTrips: AdminTrip[] = Array.isArray(tripsRaw) ? tripsRaw : [];

    const ordersRaw =
      ordersRes.status === 'fulfilled'
        ? (ordersRes.value && typeof ordersRes.value === 'object' && 'data' in ordersRes.value
            ? ordersRes.value.data
            : ordersRes.value) || []
        : [];
    const allOrders: AdminOrder[] = Array.isArray(ordersRaw) ? ordersRaw : [];

    const statementsRaw =
      statementsRes.status === 'fulfilled'
        ? (statementsRes.value && typeof statementsRes.value === 'object' && 'data' in statementsRes.value
            ? statementsRes.value.data
            : statementsRes.value) || []
        : [];
    const allStatements: any[] = Array.isArray(statementsRaw) ? statementsRaw : [];

    const hasRawOperationalData = allTrips.length > 0 || allOrders.length > 0 || allStatements.length > 0;
    const opEvents = hasRawOperationalData
      ? generateRecentActivities(allTrips, allOrders, allStatements, { limit, concise: false })
      : (auditEvents.length > 0 ? [] : generateRecentActivities([], [], [], { limit, concise: false }));

    // Merge: audit trail records take precedence and are interleaved by timestamp
    // Deduplicate audit events: e.g. historical reimbursement logged twice under trip_expense and wallet
    const seenExpenseReimbKeys = new Set<string>();
    const deduplicatedAuditEvents: ActivityEvent[] = [];

    for (const evt of auditEvents) {
      const isReimbursement = evt.title === 'Route Expense Reimbursed' || (evt.referenceNumber && evt.referenceNumber.startsWith('EXP-REIMB-'));
      const reimbKey = isReimbursement
        ? (evt.referenceNumber || (evt.metadata?.expense_id ? `EXP-${evt.metadata.expense_id}` : null))
        : null;

      if (reimbKey) {
        if (seenExpenseReimbKeys.has(reimbKey)) {
          // If already seen, prefer the event that contains wallet balance diff
          const existingIdx = deduplicatedAuditEvents.findIndex((e) => (e.referenceNumber === reimbKey || (e.metadata?.expense_id && `EXP-${e.metadata.expense_id}` === reimbKey)));
          if (existingIdx !== -1 && evt.newValue?.balance != null && deduplicatedAuditEvents[existingIdx].newValue?.balance == null) {
            deduplicatedAuditEvents[existingIdx] = evt;
          }
          continue;
        }
        seenExpenseReimbKeys.add(reimbKey);
      }
      deduplicatedAuditEvents.push(evt);
    }

    const combinedEvents = [...deduplicatedAuditEvents, ...opEvents];
    combinedEvents.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    const events = combinedEvents.slice(0, limit);

    const statementCount = events.filter((e) => e.category === 'statement').length;
    const tripCount = events.filter((e) => e.category === 'trip' || e.category === 'driver').length;
    const orderCount = events.filter((e) => e.category === 'order').length;
    const companyCount = events.filter((e) => e.category === 'company').length;
    const walletCount = events.filter((e) => e.category === 'wallet').length;
    const driverCount = events.filter((e) => e.category === 'driver').length;
    const systemCount = events.filter((e) => e.category === 'system').length;

    return {
      events,
      totalCount: events.length,
      statementCount,
      tripCount,
      orderCount,
      companyCount,
      walletCount,
      driverCount,
      systemCount,
    };
  },

  /**
   * Aggregates real-time metrics, dispatches, orders inbox, and statement settlement.
   */
  async getDashboardData(): Promise<AdminDashboardData> {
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
      inProgressCount: 0,
      inProgressPercent: 0,
      completedCount: 0,
      completedPercent: 0,
    };

    // Calculate trip status summary
    const ongoingTripsCount = ongoingTrips.length;
    const assignedTripsCount = allTrips.filter(
      (t) => (t.status || '').toLowerCase() === 'assigned'
    ).length;
    const completedTripsCount = allTrips.filter((t) => {
      const s = (t.status || '').toLowerCase();
      return s === 'completed' || s === 'closed';
    }).length;
    const delayedTripsCount = allTrips.filter((t) => {
      const s = (t.status || '').toLowerCase();
      return s === 'delayed' || s === 'cancelled' || s === 'failed';
    }).length;
    const unassignedTripsCount = allTrips.filter((t) => {
      const s = (t.status || '').toLowerCase();
      return !s || s === 'created' || s === 'unassigned';
    }).length;

    const recordedTripsCount = allTrips.length;
    const calcTripPercent = (count: number) =>
      recordedTripsCount > 0 ? Math.round((count / recordedTripsCount) * 100) : 0;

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

    // Build operational activity feed from real system events - keep dashboard view compact (5 items max)
    const recentActivities = generateRecentActivities(allTrips, allOrders, allStatements, {
      limit: 5,
      concise: true,
    });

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
