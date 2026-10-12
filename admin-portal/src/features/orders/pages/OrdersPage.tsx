import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { DataTable, Column } from '../../../components/common/DataTable';
import { EmptyState } from '../../../components/common/EmptyState';
import { ordersApi } from '../services/ordersApi';
import { AdminOrder, OrderStatus } from '../types';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { AcceptOrderModal } from '../components/AcceptOrderModal';
import { RejectOrderModal } from '../components/RejectOrderModal';
import { ROUTES } from '../../../app/config';

export const OrdersPage: React.FC = () => {
  const navigate = useNavigate();

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');

  // Debounce search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Action Modals State (ADM-203)
  const [acceptingOrder, setAcceptingOrder] = useState<AdminOrder | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<AdminOrder | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await ordersApi.getAll({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: debouncedSearch.trim() || undefined,
      });
      setOrders(data);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to fetch orders. Please check your connection.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, debouncedSearch]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Status counts for filter pills
  const counts = useMemo(() => {
    const total = orders.length;
    const received = orders.filter((o) => o.status === 'received').length;
    const accepted = orders.filter((o) => o.status === 'accepted').length;
    const rejected = orders.filter((o) => o.status === 'rejected').length;
    const cancelled = orders.filter((o) => o.status === 'cancelled').length;
    return { total, received, accepted, rejected, cancelled };
  }, [orders]);

  // Client-side filtering fallback for search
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
          String(o.company_id).includes(q) ||
          (o.company_name && o.company_name.toLowerCase().includes(q)) ||
          o.pickup_location.toLowerCase().includes(q) ||
          o.drop_location.toLowerCase().includes(q) ||
          (o.vehicle_type && o.vehicle_type.toLowerCase().includes(q))
      );
    }

    return result;
  }, [orders, statusFilter, debouncedSearch]);

  const handleAcceptSuccess = (updatedOrder: AdminOrder) => {
    showToast(`Order #${updatedOrder.id} accepted successfully! Trip created.`);
    fetchOrders();
  };

  const handleRejectSuccess = (updatedOrder: AdminOrder) => {
    showToast(`Order #${updatedOrder.id} has been rejected.`);
    fetchOrders();
  };

  const columns: Column<AdminOrder>[] = [
    {
      key: 'id',
      header: 'Order #',
      render: (order) => (
        <button
          type="button"
          onClick={() => navigate(ROUTES.ADMIN.ORDER_DETAILS ? ROUTES.ADMIN.ORDER_DETAILS(order.id) : `/admin/orders/${order.id}`)}
          className="font-bold text-primary hover:underline flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[16px]">receipt_long</span>
          #{order.id}
        </button>
      ),
    },
    {
      key: 'company',
      header: 'Client Company',
      render: (order) => (
        <div>
          <p className="font-semibold text-on-surface">
            {order.company_name || `Company #${order.company_id}`}
          </p>
          {order.company_email && (
            <p className="text-[11px] text-on-surface-variant">{order.company_email}</p>
          )}
        </div>
      ),
    },
    {
      key: 'route',
      header: 'Route (Pickup → Drop)',
      render: (order) => (
        <div className="max-w-[260px] truncate space-y-0.5">
          <div className="flex items-center gap-1 text-[12px] text-on-surface truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate" title={order.pickup_location}>{order.pickup_location}</span>
          </div>
          <div className="flex items-center gap-1 text-[12px] text-on-surface-variant truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
            <span className="truncate" title={order.drop_location}>{order.drop_location}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule',
      render: (order) => (
        <div className="text-[12px]">
          <p className="font-medium text-on-surface">
            {order.requested_date ? String(order.requested_date).slice(0, 10) : '—'}
          </p>
          <p className="text-[11px] text-on-surface-variant">
            {order.requested_time ? String(order.requested_time).slice(0, 5) : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'specs',
      header: 'Vehicle / Pass.',
      render: (order) => (
        <div className="text-[12px]">
          <span className="capitalize font-medium text-on-surface">
            {order.vehicle_type || 'Any'}
          </span>
          <span className="text-on-surface-variant ml-1.5">
            ({order.passenger_count || 1} pax)
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (order) => <OrderStatusBadge status={order.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (order) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => navigate(ROUTES.ADMIN.ORDER_DETAILS ? ROUTES.ADMIN.ORDER_DETAILS(order.id) : `/admin/orders/${order.id}`)}
            title="Inspect Order Details"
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
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Accept
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setRejectingOrder(order)}
                title="Reject Order"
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
    <PageContainer>
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 p-4 bg-surface-container rounded-2xl border border-border shadow-xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5">
          <span className="material-symbols-outlined text-[20px] text-primary">info</span>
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
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">
            Orders Inbox
          </h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Review client freight and transport requests, approve bookings, and dispatch trips
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={fetchOrders}
            disabled={isLoading}
            leftIcon={<span className={`material-symbols-outlined text-[18px] ${isLoading ? 'animate-spin' : ''}`}>refresh</span>}
          >
            Refresh
          </Button>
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
                ? 'bg-primary-container text-on-primary-container border-primary'
                : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            Received (Pending)
            {counts.received > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-primary text-white text-[10px]">
                {counts.received}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('accepted')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'accepted'
                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Accepted
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('rejected')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'rejected'
                ? 'bg-rose-500/20 text-rose-700 dark:text-rose-400 border-rose-500/30'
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
                ? 'bg-slate-500/20 text-slate-700 dark:text-slate-400 border-slate-500/30'
                : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
            }`}
          >
            Cancelled
          </button>
        </div>

        {/* Search Input */}
        <div className="w-full md:w-72 shrink-0">
          <Input
            placeholder="Search Order #, Company, Route..."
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

      {/* Error Banner */}
      {error && (
        <div className="p-4 bg-error-container text-on-error-container border border-error/20 rounded-2xl flex items-center justify-between gap-3" role="alert">
          <div className="flex items-center gap-2 text-xs">
            <span className="material-symbols-outlined text-[20px]">error</span>
            <span>{error}</span>
          </div>
          <Button size="sm" variant="secondary" onClick={fetchOrders}>
            Try again
          </Button>
        </div>
      )}

      {/* Orders Table Container */}
      <div className="bg-surface-container rounded-2xl border border-border shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center p-16 text-on-surface-variant" role="status" aria-label="Loading orders">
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
                  }}
                >
                  Reset filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <DataTable
            columns={columns}
            data={filteredOrders}
            keyExtractor={(order) => String(order.id)}
            onRowClick={(order) => navigate(ROUTES.ADMIN.ORDER_DETAILS ? ROUTES.ADMIN.ORDER_DETAILS(order.id) : `/admin/orders/${order.id}`)}
            minWidth="min-w-[850px]"
          />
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
    </PageContainer>
  );
};
