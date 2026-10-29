import axios from 'axios';
import {
  ArrowRight,
  CalendarDays,
  CarFront,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Clock,
  Copy,
  FileText,
  IndianRupee,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SearchX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile } from '../../profile/services/companyProfile.service';
import { companyOrdersService } from '../services/companyOrders.service';
import type { CompanyOrder, CompanyOrderList } from '../types';
import { errorMessage } from '../../../utils/errors';
import '../../../assets/orders-list.css';

type OrdersState =
  | { status: 'loading' }
  | { status: 'ready'; result: CompanyOrderList }
  | { status: 'error'; message: string };

type OrderStatusFilter = 'all' | 'received' | 'accepted' | 'rejected' | 'cancelled';

const STATUS_OPTIONS: { id: OrderStatusFilter; label: string; colorClass?: string }[] = [
  { id: 'all', label: 'All Orders' },
  { id: 'received', label: 'Received', colorClass: 'is-received' },
  { id: 'accepted', label: 'Accepted', colorClass: 'is-accepted' },
  { id: 'rejected', label: 'Rejected', colorClass: 'is-rejected' },
  { id: 'cancelled', label: 'Cancelled', colorClass: 'is-cancelled' },
];

function Heading() {
  return (
    <div className="portal-page-heading">
      <div>
        <p className="portal-eyebrow">Company orders</p>
        <h1>My Orders</h1>
        <p className="portal-page-description">Keep track of your transport requests and their latest status.</p>
      </div>
    </div>
  );
}

export function OrdersPage() {
  const { session } = useAuth();
  if (!session || !canAccessCompanyProfile(session.user)) {
    return (
      <>
        <Heading />
        <section className="company-orders-state" aria-labelledby="orders-unavailable">
          <CircleAlert size={32} aria-hidden="true" />
          <h2 id="orders-unavailable">Company orders unavailable</h2>
          <p>Sign in with a company account linked to a company to view your orders.</p>
        </section>
      </>
    );
  }
  return (
    <OrdersContent
      key={`${session.user.id}:${session.user.company_id}:${session.accessToken}`}
      companyId={session.user.company_id}
    />
  );
}

function getPageNumbers(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis', totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [1, 'ellipsis', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages];
}

function OrdersContent({ companyId }: { companyId: number }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [state, setState] = useState<OrdersState>({ status: 'loading' });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [attempt, setAttempt] = useState(0);

  // Filters state
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const createdOrderId = readCreatedOrderId(location.state, companyId);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });

    const fetchParams: { page: number; limit: number; status?: string } = {
      page,
      limit,
    };
    if (statusFilter !== 'all') {
      fetchParams.status = statusFilter;
    }

    companyOrdersService
      .list(fetchParams, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result.orders.some((order) => order.company_id !== companyId)) {
          throw new Error('The server returned orders for a different company. Please sign in again.');
        }
        const lastPage = Math.max(1, result.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setState({ status: 'ready', result });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const isUnauthorized =
          (axios.isAxiosError(error) && error.response?.status === 401) ||
          (error instanceof Error &&
            (error.message.includes('Session expired') || error.message.toLowerCase().includes('unauthorized')));
        if (isUnauthorized) return;
        setState({ status: 'error', message: ordersError(error) });
      });

    return () => controller.abort();
  }, [page, limit, attempt, companyId, statusFilter]);

  function refresh() {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  }

  function handleStatusChange(nextStatus: OrderStatusFilter) {
    if (nextStatus === statusFilter) return;
    setStatusFilter(nextStatus);
    setPage(1);
  }

  function changePage(nextPage: number) {
    setState({ status: 'loading' });
    setPage(nextPage);
  }

  function changeLimit(nextLimit: number) {
    setState({ status: 'loading' });
    setLimit(nextLimit);
    setPage(1);
  }

  function dismissNotice() {
    const nextState = { ...(location.state as any) };
    delete nextState.createdOrderId;
    delete nextState.createdCompanyId;
    delete nextState.checkSubmitted;
    navigate(`${location.pathname}${location.search}${location.hash}`, { replace: true, state: nextState });
  }

  function resetAllFilters() {
    setStatusFilter('all');
    setSearchQuery('');
    setPage(1);
  }

  const checkSubmitted = Boolean((location.state as any)?.checkSubmitted);

  // Client-side search filtering across loaded orders
  const displayedOrders = useMemo(() => {
    if (state.status !== 'ready') return [];
    if (!searchQuery.trim()) return state.result.orders;

    const q = searchQuery.trim().toLowerCase();
    return state.result.orders.filter((order) => {
      const orderRef = String(order.order_number || order.id).toLowerCase();
      const pickup = (order.pickup_location || '').toLowerCase();
      const drop = (order.drop_location || '').toLowerCase();
      const vehicle = (order.vehicle_type || '').toLowerCase();
      const contact = (order.contact_person || '').toLowerCase();
      const status = (order.status || '').toLowerCase();

      return (
        orderRef.includes(q) ||
        pickup.includes(q) ||
        drop.includes(q) ||
        vehicle.includes(q) ||
        contact.includes(q) ||
        status.includes(q)
      );
    });
  }, [state, searchQuery]);

  const createdOrderVisible =
    state.status === 'ready' &&
    state.result.orders.some(
      (order) => order.id === createdOrderId || (order.order_number && order.order_number === createdOrderId),
    );

  const hasActiveFilters = statusFilter !== 'all' || searchQuery.trim() !== '';

  return (
    <>
      <Heading />

      {createdOrderId !== null && (
        <div className="alert success company-orders-notice">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div role="status">
            <strong>Order #{createdOrderId} created successfully.</strong>
            {createdOrderVisible && <p>Your new order is listed below.</p>}
          </div>
          <button
            type="button"
            className="company-orders-dismiss"
            aria-label="Dismiss order confirmation"
            onClick={dismissNotice}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {checkSubmitted && (
        <div className="alert info company-orders-notice" role="status">
          <CircleAlert size={20} aria-hidden="true" />
          <div role="status">
            <strong>Please verify your latest order.</strong>
            <p>Your order was sent to the server. Check your orders list below before submitting again.</p>
          </div>
          <button
            type="button"
            className="company-orders-dismiss"
            aria-label="Dismiss notice"
            onClick={dismissNotice}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Modern Orders Filter & Search Controls */}
      <div className="company-orders-controls-bar">
        <div className="company-orders-search-box">
          <Search size={18} className="search-icon" aria-hidden="true" />
          <input
            type="text"
            className="company-orders-search-input"
            placeholder="Search by Order #, pickup, destination..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search orders"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="company-orders-filter-tabs" role="tablist" aria-label="Filter orders by status">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === opt.id}
              className={`filter-tab-btn ${statusFilter === opt.id ? 'is-active' : ''}`}
              onClick={() => handleStatusChange(opt.id)}
            >
              {opt.colorClass && <span className={`tab-dot ${opt.colorClass}`} aria-hidden="true" />}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {state.status === 'loading' && (
        <section className="company-orders-state" aria-busy="true" aria-label="Company orders">
          <LoaderCircle className="spinner" size={28} aria-hidden="true" />
          <p role="status">Loading orders...</p>
          <div className="company-orders-skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </section>
      )}

      {state.status === 'error' && (
        <section className="company-orders-state" aria-labelledby="orders-error-heading">
          <CircleAlert size={32} aria-hidden="true" />
          <h2 id="orders-error-heading">Couldn't load your orders</h2>
          <p role="alert">{state.message}</p>
          <button type="button" className="company-orders-button" onClick={refresh}>
            <RefreshCw size={16} aria-hidden="true" />
            Try again
          </button>
        </section>
      )}

      {state.status === 'ready' && (
        <>
          {createdOrderId !== null && !createdOrderVisible && page === 1 && (
            <div className="alert info company-orders-pending" role="status">
              Your order was saved, but it is not in this page of results yet. Refresh the list to check again.
            </div>
          )}

          <div className="company-orders-toolbar">
            <div className="orders-summary-wrap">
              <p role="status">
                {searchQuery.trim()
                  ? `${displayedOrders.length} of ${state.result.total} orders`
                  : `${state.result.total} ${state.result.total === 1 ? 'order' : 'orders'}`}
                <span>Latest first</span>
              </p>
              {hasActiveFilters && (
                <button type="button" className="orders-reset-filters-btn" onClick={resetAllFilters}>
                  Clear filters
                </button>
              )}
            </div>
            <button type="button" className="company-orders-button" onClick={refresh}>
              <RefreshCw size={16} aria-hidden="true" />
              Refresh orders
            </button>
          </div>

          {state.result.total === 0 && !hasActiveFilters ? (
            <section className="company-orders-state" aria-labelledby="orders-empty-heading">
              <ClipboardList size={36} aria-hidden="true" />
              <h2 id="orders-empty-heading">No orders yet</h2>
              <p>Create your first transport order. Once submitted, it will appear here with its current status.</p>
              <Link to="/orders/create" className="portal-create-order">
                <Plus size={17} aria-hidden="true" />
                Create Order
              </Link>
            </section>
          ) : displayedOrders.length === 0 ? (
            <section className="company-orders-state is-empty-filter" aria-labelledby="orders-filter-empty-heading">
              <SearchX size={36} aria-hidden="true" />
              <h2 id="orders-filter-empty-heading">No orders match your filter</h2>
              <p>
                No transport orders were found for the selected status or search term. Try adjusting your search query
                or filters.
              </p>
              <button type="button" className="company-orders-button" onClick={resetAllFilters}>
                Clear all filters
              </button>
            </section>
          ) : (
            <ul className="company-orders-list" aria-label="Your company orders">
              {displayedOrders.map((order) => (
                <li key={order.id}>
                  <OrderCard order={order} isNew={order.id === createdOrderId} />
                </li>
              ))}
            </ul>
          )}

          {state.result.total > 0 && !searchQuery.trim() && (
            <nav className="company-orders-pagination" aria-label="Order list pagination">
              <p className="company-orders-pagination-info">
                Showing <strong>{(page - 1) * limit + 1}</strong>–
                <strong>{Math.min(page * limit, state.result.total)}</strong> of <strong>{state.result.total}</strong>{' '}
                {state.result.total === 1 ? 'order' : 'orders'}
              </p>

              <div className="company-orders-pagination-controls">
                <button
                  type="button"
                  className="company-orders-button"
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  <span>Previous</span>
                </button>

                <div className="company-orders-pagination-pages">
                  {getPageNumbers(page, Math.max(1, state.result.totalPages)).map((item, idx) =>
                    item === 'ellipsis' ? (
                      <span key={`ellipsis-${idx}`} className="company-orders-page-num is-ellipsis">
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        className={`company-orders-page-num${item === page ? ' is-active' : ''}`}
                        onClick={() => item !== page && changePage(item)}
                        aria-current={item === page ? 'page' : undefined}
                      >
                        {item}
                      </button>
                    ),
                  )}
                </div>

                <button
                  type="button"
                  className="company-orders-button"
                  disabled={page >= state.result.totalPages}
                  onClick={() => changePage(page + 1)}
                  aria-label="Next page"
                >
                  <span>Next</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>

                <label className="company-orders-per-page">
                  <span>Per page:</span>
                  <select
                    value={limit}
                    onChange={(e) => changeLimit(Number(e.target.value))}
                    aria-label="Orders per page"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                </label>
              </div>
            </nav>
          )}
        </>
      )}
    </>
  );
}

function OrderCard({ order, isNew }: { order: CompanyOrder; isNew: boolean }) {
  const [copied, setCopied] = useState(false);
  const statusLabels: Record<CompanyOrder['status'], string> = {
    received: 'Received',
    accepted: 'Accepted',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
  };
  const orderRef = order.order_number || order.id;

  function copyOrderRef(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard?.writeText(String(orderRef));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <article
      className={`company-order-card is-${order.status}${isNew ? ' is-new' : ''}`}
      aria-labelledby={`order-${order.id}-heading`}
    >
      {/* Card Header */}
      <div className="company-order-heading">
        <div className="order-heading-primary">
          <div className="order-id-badge-wrap">
            <span className="order-icon-badge" aria-hidden="true">
              <FileText size={18} />
            </span>
            <h2 id={`order-${order.id}-heading`}>
              <Link to={`/orders/${orderRef}`} className="company-order-title-link">
                Order #{orderRef}
              </Link>
            </h2>
            <button
              type="button"
              className="order-copy-chip"
              onClick={copyOrderRef}
              title="Copy Order ID"
              aria-label={`Copy order ID ${orderRef}`}
            >
              {copied ? (
                <>
                  <Check size={12} className="text-success" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy size={12} aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          {isNew && <span className="company-order-new">Just created</span>}
        </div>

        <div className="company-order-heading-actions">
          <span className={`company-order-status is-${order.status}`}>
            <span className="status-dot" aria-hidden="true" />
            {statusLabels[order.status]}
          </span>
          {order.status === 'received' && (
            <Link
              to={`/orders/${orderRef}/edit`}
              className="company-orders-button company-order-edit-btn"
              aria-label={`Edit Order #${orderRef}`}
            >
              <Pencil size={14} aria-hidden="true" />
              <span>Edit Order</span>
            </Link>
          )}
          <Link
            to={`/orders/${orderRef}`}
            className="company-orders-button company-order-view-btn"
            aria-label={`View details for Order #${orderRef}`}
          >
            <span>View Details</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Visual Journey Route */}
      <div className="company-order-journey-track">
        <div className="journey-stop is-pickup">
          <div className="journey-node">
            <span className="journey-dot is-pickup" aria-hidden="true" />
            <span className="journey-connector" aria-hidden="true" />
          </div>
          <div className="journey-info">
            <span className="journey-label">
              <MapPin size={13} aria-hidden="true" />
              Pickup address
            </span>
            <p className="journey-address">{order.pickup_location}</p>
          </div>
        </div>

        <div className="journey-stop is-drop">
          <div className="journey-node">
            <span className="journey-dot is-drop" aria-hidden="true" />
          </div>
          <div className="journey-info">
            <span className="journey-label">
              <MapPin size={13} aria-hidden="true" />
              Drop location
            </span>
            <p className="journey-address">{order.drop_location}</p>
          </div>
        </div>
      </div>

      {/* Logistics & Vehicle Specifications Tiles */}
      <div className="company-order-meta-grid">
        <div className="order-spec-card">
          <CalendarDays size={16} className="order-spec-icon" aria-hidden="true" />
          <div>
            <span className="order-spec-label">Requested pickup</span>
            <span className="order-spec-value">{formatSchedule(order)}</span>
          </div>
        </div>

        <div className="order-spec-card">
          <CarFront size={16} className="order-spec-icon" aria-hidden="true" />
          <div>
            <span className="order-spec-label">Vehicle model</span>
            <span className="order-spec-value">
              {order.vehicle_type ? capitalize(order.vehicle_type) : 'Standard Vehicle'}
              {order.passenger_count ? ` · ${order.passenger_count} pass.` : ''}
            </span>
          </div>
        </div>

        <div className="order-spec-card">
          <Clock size={16} className="order-spec-icon" aria-hidden="true" />
          <div>
            <span className="order-spec-label">Est. Duration / ETA</span>
            <span className="order-spec-value">
              {order.estimated_duration_minutes
                ? `${formatDuration(order.estimated_duration_minutes)}${
                    order.estimated_distance_km ? ` (${order.estimated_distance_km} km)` : ''
                  }`
                : order.estimated_distance_km
                ? `${order.estimated_distance_km} km`
                : 'Pending route estimate'}
            </span>
          </div>
        </div>

        {order.estimated_amount != null && (
          <div className="order-spec-card is-fare">
            <IndianRupee size={16} className="order-spec-icon" aria-hidden="true" />
            <div>
              <span className="order-spec-label">Estimated Fare</span>
              <span className="order-spec-value">₹{Number(order.estimated_amount).toFixed(2)}</span>
            </div>
          </div>
        )}
      </div>

      {order.notes && (
        <details className="company-order-notes">
          <summary>Order notes</summary>
          <p>{order.notes}</p>
        </details>
      )}
    </article>
  );
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h > 0) {
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${m} mins`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatSchedule(order: CompanyOrder) {
  if (order.scheduled_at) {
    const scheduled = new Date(order.scheduled_at);
    if (!Number.isNaN(scheduled.getTime())) {
      return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(scheduled);
    }
  }
  const date = new Date(`${order.requested_date.slice(0, 10)}T00:00:00`);
  const dateLabel = Number.isNaN(date.getTime())
    ? order.requested_date
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
  return `${dateLabel}, ${order.requested_time.slice(0, 5)}`;
}

function readCreatedOrderId(state: unknown, companyId: number): number | string | null {
  if (!state || typeof state !== 'object' || !('createdOrderId' in state)) return null;
  if ('createdCompanyId' in state && state.createdCompanyId !== companyId) return null;
  const val = (state as { createdOrderId?: unknown }).createdOrderId;
  if (typeof val === 'string' && val.trim().length > 0) return val.trim();
  return typeof val === 'number' && Number.isSafeInteger(val) && val > 0 ? val : null;
}

function ordersError(error: unknown) {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) return 'Your session has expired. Sign out and sign in again to continue.';
    if (error.response?.status === 403) return 'Your account does not have permission to view company orders.';
  }
  return errorMessage(error);
}
