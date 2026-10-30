import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { DataTable, Column } from '../../../components/common/DataTable';
import { EmptyState } from '../../../components/common/EmptyState';
import { Pagination } from '../../../components/common/Pagination';
import { useAdminOrders } from '../../../hooks/queries/useAdminQueries';
import { AdminOrder, OrderStatus } from '../types';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { OrderSourceBadge } from '../components/OrderSourceBadge';
import { AcceptOrderModal } from '../components/AcceptOrderModal';
import { RejectOrderModal } from '../components/RejectOrderModal';
import { CreateOrderModal } from '../components/CreateOrderModal';
import { ROUTES } from '../../../app/config';

function formatDuration(mins?: number | null): string | null {
  if (!mins || mins <= 0) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function formatRequestedDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    if (dateStr instanceof Date) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${dateStr.getDate()} ${months[dateStr.getMonth()]} ${dateStr.getFullYear()}`;
    }
    const str = String(dateStr).trim();
    // If it's a plain date-only string YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const [y, m, d] = str.split('-').map(Number);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      if (months[m - 1]) return `${d} ${months[m - 1]} ${y}`;
    }
    // If it has ISO time (e.g. 2026-10-14T18:30:00.000Z), parse with Date to convert to local browser time
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
    }
  } catch {
    // fallback
  }
  return String(dateStr).slice(0, 10);
}

/**
 * Formats 24-hour hour and minute numbers/strings to a clean 12-hour AM/PM string.
 * Example: (23, 13) -> "11:13 PM", (9, 5) -> "9:05 AM", (0, 0) -> "12:00 AM"
 */
export function format12HourTime(hours: number, minutes: number | string): string {
  const h = Number(hours);
  const m = String(minutes).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${ampm}`;
}

/**
 * Parses any time string ("HH:MM", "HH:MM:SS", "H:MM", or 12h) into 12-hour AM/PM format.
 */
export function parseTimeTo12Hour(timeStr?: string | null): string {
  if (!timeStr) return '';
  const trimmed = String(timeStr).trim();
  const timeMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (timeMatch) {
    return format12HourTime(parseInt(timeMatch[1], 10), timeMatch[2]);
  }
  if (/^\d{1,2}:\d{2}\s*(?:AM|PM)$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return trimmed;
}

/**
 * Extracts a local timestamp (epoch ms) representing the exact scheduled pickup.
 * Prioritizes requested_date + requested_time as the canonical user input,
 * avoiding UTC-induced timezone shifts from TIMESTAMP WITHOUT TIME ZONE columns.
 */
export function getOrderPickupTimestamp(order: AdminOrder): number | null {
  if (order.requested_date && order.requested_time) {
    const rawDate = String(order.requested_date).trim();
    const rawTime = String(order.requested_time).trim();

    let year: number | null = null;
    let month: number | null = null;
    let day: number | null = null;

    if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
      const parts = rawDate.slice(0, 10).split('-').map(Number);
      year = parts[0];
      month = parts[1];
      day = parts[2];
    } else {
      const parsedDate = new Date(rawDate);
      if (!isNaN(parsedDate.getTime())) {
        year = parsedDate.getFullYear();
        month = parsedDate.getMonth() + 1;
        day = parsedDate.getDate();
      }
    }

    const timeParts = rawTime.match(/^(\d{1,2}):(\d{2})/);
    if (year && month && day && timeParts) {
      const hour = parseInt(timeParts[1], 10);
      const minute = parseInt(timeParts[2], 10);
      const localDate = new Date(year, month - 1, day, hour, minute);
      if (!isNaN(localDate.getTime())) {
        return localDate.getTime();
      }
    }
  }

  if (order.scheduled_at) {
    const d = new Date(order.scheduled_at);
    if (!isNaN(d.getTime())) {
      return d.getTime();
    }
  }

  return null;
}

/**
 * Returns formatted { date, time } in 12-hour format for an order.
 */
export function getOrderScheduleDisplay(order: AdminOrder): { date: string; time: string } {
  // If requested_date is present, format it
  const date = formatRequestedDate(order.requested_date || (order.scheduled_at ? String(order.scheduled_at) : null));

  // Determine time in 12-hour format
  if (order.requested_time) {
    const parsed = parseTimeTo12Hour(order.requested_time);
    if (parsed) {
      return { date, time: parsed };
    }
  }

  if (order.scheduled_at) {
    const d = new Date(order.scheduled_at);
    if (!isNaN(d.getTime())) {
      const time = format12HourTime(d.getHours(), d.getMinutes());
      return { date, time };
    }
  }

  return { date, time: 'Anytime' };
}


export const OrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('received');

  // Sort mode — backend-driven
  const [sortBy, setSortBy] = useState<'pickup_time' | 'recently_created'>('pickup_time');

  // Pagination (5 orders per page)
  const PAGE_SIZE = 5;
  const [currentPage, setCurrentPage] = useState(1);

  const {
    data: fetchedOrders,
    isLoading,
    error: queryError,
    refetch: fetchOrders,
  } = useAdminOrders({
    search: debouncedSearch.trim() || undefined,
    sort: sortBy,
  });

  const orders = fetchedOrders || [];
  const error = queryError
    ? queryError instanceof Error
      ? queryError.message
      : 'Failed to fetch orders. Please check your connection.'
    : null;

  // Debounce search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Reset to page 1 whenever filters, search, or sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, debouncedSearch, sortBy]);

  // Action Modals State (ADM-203 & Manual Order)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [acceptingOrder, setAcceptingOrder] = useState<AdminOrder | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<AdminOrder | null>(null);

  // Auto-open CreateOrderModal when navigated from the command palette (?create=true)
  useEffect(() => {
    if (searchParams.get('create') === 'true') {
      setIsCreateModalOpen(true);
      // Clean the param from the URL without adding a history entry
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('create');
        return next;
      }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);


  // Status counts for filter pills & metric cards
  const counts = useMemo(() => {
    const total = orders.length;
    const received = orders.filter((o) => o.status === 'received').length;
    const accepted = orders.filter((o) => o.status === 'accepted').length;
    const rejected = orders.filter((o) => o.status === 'rejected').length;
    const cancelled = orders.filter((o) => o.status === 'cancelled').length;
    return { total, received, accepted, rejected, cancelled };
  }, [orders]);

  // Overdue order detection (received + past scheduled pickup)
  const overdueIds = useMemo(() => {
    const now = Date.now();
    return new Set(
      orders
        .filter((o) => {
          if (o.status !== 'received') return false;
          const ts = getOrderPickupTimestamp(o);
          return ts !== null && ts < now;
        })
        .map((o) => o.id),
    );
  }, [orders]);

  // Client-side fallback filtering (search/status) — backend handles sorting
  const filteredOrders = useMemo(() => {
    let result = orders;

    if (statusFilter !== 'all') {
      result = result.filter((o) => o.status === statusFilter);
    }

    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase().trim();
      result = result.filter(
        (o) =>
          String(o.id).includes(q) ||
          (o.order_number && o.order_number.toLowerCase().includes(q)) ||
          String(o.company_id).includes(q) ||
          (o.company_name && o.company_name.toLowerCase().includes(q)) ||
          o.pickup_location.toLowerCase().includes(q) ||
          o.drop_location.toLowerCase().includes(q) ||
          (o.vehicle_type && o.vehicle_type.toLowerCase().includes(q)) ||
          (o.source && o.source.toLowerCase().includes(q)) ||
          (o.source === 'admin' && (q.includes('phone') || q.includes('whatsapp') || q.includes('admin'))) ||
          (o.source === 'portal' && q.includes('portal'))
      );
    }

    // Backend already applied the sort — preserve its order
    return result;
  }, [orders, statusFilter, debouncedSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, currentPage, PAGE_SIZE]);

  const handleAcceptSuccess = (updatedOrder: AdminOrder) => {
    showToast(`Order #${updatedOrder.order_number || updatedOrder.id} accepted successfully! Trip created and scheduled.`);
    fetchOrders();
  };

  const handleRejectSuccess = (updatedOrder: AdminOrder) => {
    showToast(`Order #${updatedOrder.order_number || updatedOrder.id} has been declined.`);
    fetchOrders();
  };

  const columns: Column<AdminOrder>[] = [
    {
      key: 'id',
      header: 'Order #',
      headerClassName: 'w-[90px]',
      className: 'w-[90px] whitespace-nowrap',
      render: (order, index) => {
        const globalRank = (currentPage - 1) * PAGE_SIZE + index + 1;
        const overdue = overdueIds.has(order.id);
        return (
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <button
              type="button"
              onClick={() =>
                navigate(
                  ROUTES.ADMIN.ORDER_DETAILS
                    ? ROUTES.ADMIN.ORDER_DETAILS(order.order_number || order.id)
                    : `/admin/orders/${order.order_number || order.id}`
                )
              }
              className="font-bold text-primary hover:underline flex items-center gap-1 text-xs text-left"
            >
              <span className="material-symbols-outlined text-[15px]">receipt_long</span>
              #{order.order_number || order.id}
            </button>
            {overdue ? (
              <span
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 shrink-0 flex items-center gap-0.5"
                title="Overdue — scheduled pickup time has passed"
              >
                <span className="material-symbols-outlined text-[10px]">warning</span>
                OVERDUE
              </span>
            ) : order.status === 'received' ? (
              <span
                className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-primary/10 text-primary border border-primary/20 shrink-0"
                title={`Priority #${globalRank} in pickup queue`}
              >
                P{globalRank}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'company',
      header: 'Client Company',
      headerClassName: 'w-[150px]',
      className: 'w-[150px]',
      render: (order) => (
        <div className="max-w-[145px]">
          <p className="font-semibold text-on-surface truncate text-xs" title={order.company_name || `Company #${order.company_id}`}>
            {order.company_name || `Company #${order.company_id}`}
          </p>
          {order.company_email && (
            <p className="text-[11px] text-on-surface-variant truncate" title={order.company_email}>
              {order.company_email}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'route',
      header: 'Route (Pickup → Drop)',
      headerClassName: 'w-[280px] min-w-[220px] max-w-[320px]',
      className: 'w-[280px] min-w-[220px] max-w-[320px]',
      render: (order) => {
        const durationText = formatDuration(order.estimated_duration_minutes);
        return (
          <div className="space-y-1 py-0.5 max-w-[320px]">
            {/* Pickup */}
            <div className="flex items-start gap-1.5 text-xs text-on-surface">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 mt-1" />
              <span
                className="font-medium text-[12px] leading-snug line-clamp-2 break-words"
                title={order.pickup_location}
              >
                {order.pickup_location}
              </span>
            </div>
            {/* Drop-off */}
            <div className="flex items-start gap-1.5 text-xs text-on-surface-variant">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 mt-1" />
              <span
                className="text-[12px] leading-snug line-clamp-2 break-words"
                title={order.drop_location}
              >
                {order.drop_location}
              </span>
            </div>
            {/* Metrics Chips */}
            {(order.estimated_distance_km || durationText) && (
              <div className="flex items-center gap-1.5 text-[10px] text-on-surface-variant pt-0.5 pl-3">
                {order.estimated_distance_km && (
                  <span className="inline-flex items-center gap-0.5">
                    <span className="material-symbols-outlined text-[11px] text-primary">route</span>
                    <span>{order.estimated_distance_km} km</span>
                  </span>
                )}
                {order.estimated_distance_km && durationText && <span>·</span>}
                {durationText && (
                  <span className="inline-flex items-center gap-0.5">
                    <span className="material-symbols-outlined text-[11px] text-secondary">schedule</span>
                    <span>{durationText}</span>
                  </span>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'schedule',
      header: 'Schedule',
      headerClassName: 'w-[130px]',
      className: 'w-[130px] whitespace-nowrap',
      render: (order) => {
        const schedule = getOrderScheduleDisplay(order);
        return (
          <div className="whitespace-nowrap text-xs">
            <p className="font-semibold text-on-surface flex items-center gap-1">
              <span className="material-symbols-outlined text-[13px] text-tertiary shrink-0">calendar_today</span>
              <span>{schedule.date}</span>
            </p>
            <p className="text-[11px] text-on-surface-variant pl-4">
              {schedule.time}
            </p>
          </div>
        );
      },
    },
    {
      key: 'specs',
      header: 'Vehicle',
      headerClassName: 'w-[85px]',
      className: 'w-[85px] whitespace-nowrap',
      render: (order) => (
        <div className="whitespace-nowrap">
          <span className="capitalize font-medium text-on-surface px-2 py-0.5 rounded-md bg-surface-container border border-border/60 inline-block text-[11px]">
            {order.vehicle_type || 'Any'}
          </span>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Origin',
      headerClassName: 'w-[140px]',
      className: 'w-[140px] whitespace-nowrap',
      render: (order) => <OrderSourceBadge source={order.source} />,
    },
    {
      key: 'status',
      header: 'Status',
      headerClassName: 'w-[95px]',
      className: 'w-[95px] whitespace-nowrap',
      render: (order) => <OrderStatusBadge status={order.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      headerClassName: 'w-[160px]',
      className: 'w-[160px] whitespace-nowrap',
      render: (order) => (
        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              navigate(
                ROUTES.ADMIN.ORDER_DETAILS
                  ? ROUTES.ADMIN.ORDER_DETAILS(order.order_number || order.id)
                  : `/admin/orders/${order.order_number || order.id}`
              )
            }
            title="Inspect Order Details"
            className="h-7 px-2 text-xs"
          >
            View
          </Button>
          {order.status === 'received' && (
            <>
              <Button
                size="sm"
                variant="primary"
                onClick={() => setAcceptingOrder(order)}
                title="Accept Order & Create Trip"
                className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs"
                leftIcon={<span className="material-symbols-outlined text-[15px]">check_circle</span>}
              >
                Accept
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setRejectingOrder(order)}
                title="Reject Order"
                className="h-7 px-2 text-xs font-medium"
              >
                Reject
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageContainer maxWidthClass="w-full max-w-full">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 p-4 bg-surface-container rounded-2xl border border-border shadow-xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5">
          <span className="material-symbols-outlined text-[20px] text-tertiary">check_circle</span>
          <span className="text-xs font-semibold text-on-surface">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-on-surface-variant hover:text-on-surface p-1"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface flex items-center gap-2">
            <span>Orders Inbox</span>
          </h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Review incoming requests, validate agreed pricing, and dispatch accepted orders
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            onClick={() => setIsCreateModalOpen(true)}
            leftIcon={<span className="material-symbols-outlined text-[18px]">add_circle</span>}
          >
            Create Order
          </Button>
          <Button
            variant="secondary"
            onClick={() => fetchOrders()}
            disabled={isLoading}
            leftIcon={<span className={`material-symbols-outlined text-[18px] ${isLoading ? 'animate-spin' : ''}`}>refresh</span>}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* ─── Top Executive Summary Metric Cards ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Pending Review Card */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'received' ? 'all' : 'received')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-center justify-between ${
            statusFilter === 'received'
              ? 'bg-primary-container/40 border-primary shadow-sm ring-2 ring-primary/20'
              : 'bg-surface-container hover:bg-surface-container-high border-border'
          }`}
        >
          <div>
            <span className="text-xs font-semibold text-on-surface-variant block">Pending review</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-headline-xl font-bold text-on-surface">
                {counts.received}
              </span>
              <span className="text-[11px] text-primary font-medium">Awaiting action</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[24px]">pending_actions</span>
          </div>
        </div>

        {/* Accepted Card */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'accepted' ? 'all' : 'accepted')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-center justify-between ${
            statusFilter === 'accepted'
              ? 'bg-emerald-500/15 border-emerald-500 shadow-sm ring-2 ring-emerald-500/20'
              : 'bg-surface-container hover:bg-surface-container-high border-border'
          }`}
        >
          <div>
            <span className="text-xs font-semibold text-on-surface-variant block">Accepted &amp; Dispatched</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-headline-xl font-bold text-on-surface">
                {counts.accepted || '—'}
              </span>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">Trips linked</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[24px]">verified</span>
          </div>
        </div>

        {/* Total Orders Card */}
        <div
          onClick={() => setStatusFilter('all')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-center justify-between ${
            statusFilter === 'all'
              ? 'bg-surface-container-high border-primary/40 shadow-sm ring-1 ring-primary/20'
              : 'bg-surface-container hover:bg-surface-container-high border-border'
          }`}
        >
          <div>
            <span className="text-xs font-semibold text-on-surface-variant block">Total requests</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-headline-xl font-bold text-on-surface">
                {counts.total}
              </span>
              <span className="text-[11px] text-on-surface-variant font-medium">All logged orders</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-surface-container-highest text-on-surface-variant flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[24px]">receipt_long</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Status Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'all'
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
            }`}
          >
            All Orders
            <span className="px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10 text-[10px]">
              {counts.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('received')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'received'
                ? 'bg-primary-container text-on-primary-container border-primary font-bold'
                : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            Received (Pending)
            {counts.received > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-primary text-white text-[10px] font-bold">
                {counts.received}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('accepted')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'accepted'
                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-bold'
                : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Accepted
            {counts.accepted > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[10px]">
                {counts.accepted}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('rejected')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'rejected'
                ? 'bg-rose-500/20 text-rose-700 dark:text-rose-400 border-rose-500/30 font-bold'
                : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Rejected
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('cancelled')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'cancelled'
                ? 'bg-slate-500/20 text-slate-700 dark:text-slate-400 border-slate-500/30 font-bold'
                : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
            }`}
          >
            Cancelled
          </button>
        </div>

        {/* Sort Toggle + Search Input */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Sort control */}
          <div className="flex items-center rounded-xl border border-border bg-surface-container overflow-hidden shrink-0" role="group" aria-label="Sort orders by">
            <button
              type="button"
              id="sort-pickup-time"
              onClick={() => setSortBy('pickup_time')}
              className={`flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold transition-all ${
                sortBy === 'pickup_time'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-[13px]">schedule</span>
              Pickup time
            </button>
            <button
              type="button"
              id="sort-recently-created"
              onClick={() => setSortBy('recently_created')}
              className={`flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold transition-all border-l border-border ${
                sortBy === 'recently_created'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-[13px]">history</span>
              Recently created
            </button>
          </div>

          {/* Search Input */}
          <div className="w-full md:w-72">
            <Input
              placeholder="Search order #, company or route…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<span className="material-symbols-outlined text-[18px]">search</span>}
              rightIcon={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-on-surface-variant hover:text-on-surface"
                  >
                    <span className="material-symbols-outlined text-[16px]">close</span>
                  </button>
                ) : undefined
              }
            />
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && !error.toLowerCase().includes('unauthorized') && !error.toLowerCase().includes('session expired') && (
        <div
          className="p-4 bg-error-container text-on-error-container border border-error/20 rounded-2xl flex items-center justify-between gap-3"
          role="alert"
        >
          <div className="flex items-center gap-2 text-xs">
            <span className="material-symbols-outlined text-[20px]">error</span>
            <span>{error}</span>
          </div>
          <Button size="sm" variant="secondary" onClick={() => fetchOrders()}>
            Try again
          </Button>
        </div>
      )}

      {/* Orders Table Container */}
      <div className="bg-surface-container rounded-2xl border border-border shadow-sm overflow-hidden">
        {isLoading ? (
          <div
            className="flex flex-col items-center justify-center p-16 text-on-surface-variant"
            role="status"
            aria-label="Loading orders"
          >
            <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mb-3" />
            <span className="text-xs font-semibold">Fetching transport orders...</span>
          </div>
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            icon="receipt_long"
            title={debouncedSearch || statusFilter !== 'all' ? 'No matching orders' : 'No orders in inbox'}
            description={
              debouncedSearch || statusFilter !== 'all'
                ? 'Try adjusting your search query or switching the status filter.'
                : 'Incoming company transport orders will appear here automatically.'
            }
            action={
              debouncedSearch || statusFilter !== 'all' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setCurrentPage(1);
                  }}
                >
                  Reset filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={paginatedOrders}
              keyExtractor={(order) => String(order.id)}
              onRowClick={(order) =>
                navigate(
                  ROUTES.ADMIN.ORDER_DETAILS
                    ? ROUTES.ADMIN.ORDER_DETAILS(order.order_number || order.id)
                    : `/admin/orders/${order.order_number || order.id}`
                )
              }
              rowClassName={(order) =>
                overdueIds.has(order.id)
                  ? 'border-l-2 border-l-amber-500 bg-amber-500/5 hover:bg-amber-500/10'
                  : ''
              }
              minWidth="w-full"
            />
            {filteredOrders.length > 0 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredOrders.length}
                pageSize={PAGE_SIZE}
                onPageChange={setCurrentPage}
                itemLabel="orders"
              />
            )}
          </>
        )}
      </div>

      {/* Accept & Reject Action Modals (ADM-203) */}
      <AcceptOrderModal
        isOpen={Boolean(acceptingOrder)}
        order={acceptingOrder}
        onClose={() => setAcceptingOrder(null)}
        onSuccess={handleAcceptSuccess}
      />

      <RejectOrderModal
        isOpen={Boolean(rejectingOrder)}
        order={rejectingOrder}
        onClose={() => setRejectingOrder(null)}
        onSuccess={handleRejectSuccess}
      />

      {/* Manual Order Intake Modal (Admin Booking) */}
      <CreateOrderModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={(created) => {
          fetchOrders();
          showToast(`Order #${created.order_number || created.id} created successfully!`);
        }}
      />
    </PageContainer>
  );
};
