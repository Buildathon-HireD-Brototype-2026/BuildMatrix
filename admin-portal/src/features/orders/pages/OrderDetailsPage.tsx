import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { ordersApi, TripInfo } from '../services/ordersApi';
import { AdminOrder } from '../types';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { OrderSourceBadge } from '../components/OrderSourceBadge';
import { AcceptOrderModal } from '../components/AcceptOrderModal';
import { RejectOrderModal } from '../components/RejectOrderModal';
import { ReassignDriverModal } from '../components/ReassignDriverModal';
import { EditTripAmountModal } from '../../trips/components/EditTripAmountModal';
import { ROUTES } from '../../../app/config';

function formatExpiryDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    const raw = String(dateStr).slice(0, 10);
    const parts = raw.split('-');
    if (parts.length === 3) {
      const year = parts[0];
      const monthIdx = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      if (months[monthIdx]) {
        return `${day} ${months[monthIdx]} ${year}`;
      }
    }
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
    }
  } catch {
    // fallback
  }
  return String(dateStr).slice(0, 10);
}

function formatScheduleDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    if (dateStr instanceof Date) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${dateStr.getDate()} ${months[dateStr.getMonth()]} ${dateStr.getFullYear()}`;
    }
    const str = String(dateStr).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const [y, m, d] = str.split('-').map(Number);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      if (months[m - 1]) return `${d} ${months[m - 1]} ${y}`;
    }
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

function formatScheduleTime(timeStr?: string | null): string {
  if (!timeStr) return '—';
  try {
    const str = String(timeStr).trim();
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(str)) {
      const parts = str.split(':');
      const hours = parseInt(parts[0], 10);
      const minutes = parts[1];
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const h12 = hours % 12 || 12;
      return `${h12}:${minutes} ${ampm}`;
    }
    if (/^\d{1,2}:\d{2}\s*(?:AM|PM)$/i.test(str)) {
      return str.toUpperCase();
    }
    return timeStr;
  } catch {
    return timeStr;
  }
}

function formatDriverAddress(addr?: string | null): string {
  if (!addr) return 'Address on file';
  if (typeof addr === 'string' && addr.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(addr);
      if (parsed.formatted) return parsed.formatted;
      const parts = [parsed.city, parsed.district, parsed.state, parsed.pincode].filter(Boolean);
      if (parts.length > 0) return parts.join(', ');
    } catch {
      // fallback
    }
  }
  return addr;
}

export const OrderDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);

  // Linked trip & driver
  const [trip, setTrip] = useState<TripInfo | null>(null);
  const [isTripLoading, setIsTripLoading] = useState(false);

  // Action Modals (ADM-203)
  const [isAcceptModalOpen, setIsAcceptModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);
  const [isEditAmountModalOpen, setIsEditAmountModalOpen] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  const handleAmountUpdated = (updatedTrip: any) => {
    setTrip((prev) => (prev ? { ...prev, trip_amount: Number(updatedTrip.trip_amount) } : prev));
    showToast('Trip amount updated successfully');
  };

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const fetchOrderDetails = useCallback(async () => {
    if (!id || !id.trim()) {
      setIsNotFound(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsNotFound(false);

    try {
      const data = await ordersApi.getById(id);
      if (!data) {
        setIsNotFound(true);
      } else {
        setOrder(data);
        // Fetch linked trip if order is accepted
        if (data.status === 'accepted') {
          setIsTripLoading(true);
          ordersApi.getOrderTrip(id)
            .then((t) => setTrip(t))
            .catch(() => setTrip(null))
            .finally(() => setIsTripLoading(false));
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch order details';
      if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
        setIsNotFound(true);
      } else {
        setError(msg);
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrderDetails();
  }, [fetchOrderDetails]);

  const handleAcceptSuccess = (updatedOrder: AdminOrder) => {
    setOrder(updatedOrder);
    showToast(`Order #${updatedOrder.order_number || updatedOrder.id} has been accepted and linked to a trip.`);
    // Re-fetch everything including the new trip
    fetchOrderDetails();
  };

  const handleRejectSuccess = (updatedOrder: AdminOrder) => {
    setOrder(updatedOrder);
    showToast(`Order #${updatedOrder.order_number || updatedOrder.id} has been rejected.`);
    fetchOrderDetails();
  };

  const handleReassignSuccess = (updatedTrip: TripInfo) => {
    setTrip(updatedTrip);
    const driverName = updatedTrip.driver_name || `Driver #${updatedTrip.driver_id}`;
    showToast(`Driver re-assigned to ${driverName} for Trip #${updatedTrip.trip_number || updatedTrip.id}.`);
  };

  if (isLoading) {
    return (
      <PageContainer maxWidthClass="w-full max-w-full">
        <div className="flex flex-col items-center justify-center p-20 text-on-surface-variant" role="status" aria-label="Loading order details">
          <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mb-3" />
          <span className="text-xs font-semibold">Loading order details...</span>
        </div>
      </PageContainer>
    );
  }

  if (isNotFound) {
    return (
      <PageContainer maxWidthClass="w-full max-w-full">
        <div className="flex flex-col items-center justify-center p-16 text-center max-w-md mx-auto">
          <span className="material-symbols-outlined text-[48px] text-outline mb-3">
            search_off
          </span>
          <h2 className="text-xl font-bold font-headline-xl text-on-surface mb-2">
            Order Not Found
          </h2>
          <p className="text-xs text-on-surface-variant font-body-md mb-6">
            We couldn't find an order with ID #{id}. The order may have been removed or the ID is invalid.
          </p>
          <Button
            variant="primary"
            onClick={() => navigate(ROUTES.ADMIN.ORDERS)}
            leftIcon={<span className="material-symbols-outlined text-[18px]">arrow_back</span>}
          >
            Back to Orders List
          </Button>
        </div>
      </PageContainer>
    );
  }

  if (error || !order) {
    return (
      <PageContainer maxWidthClass="w-full max-w-full">
        <div className="p-6 bg-error-container text-on-error-container border border-error/20 rounded-2xl flex flex-col items-center text-center max-w-lg mx-auto" role="alert">
          <span className="material-symbols-outlined text-[36px] mb-2">error</span>
          <h2 className="text-base font-bold mb-1">Couldn't Load Order Details</h2>
          <p className="text-xs mb-4">{error || 'An unexpected error occurred.'}</p>
          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={() => navigate(ROUTES.ADMIN.ORDERS)}>
              Back to Orders
            </Button>
            <Button variant="primary" onClick={fetchOrderDetails}>
              Try Again
            </Button>
          </div>
        </div>
      </PageContainer>
    );
  }

  const isReceived = order.status === 'received';
  const isAccepted = order.status === 'accepted';

  // Trip status label helpers
  const TRIP_STATUS_STYLES: Record<string, string> = {
    unassigned: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30',
    assigned: 'bg-primary/10 text-primary border-primary/30',
    ongoing: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
    closed: 'bg-surface-container-high text-on-surface-variant border-border',
    completed: 'bg-surface-container-high text-on-surface-variant border-border',
    cancelled: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30',
  };

  return (
    <PageContainer maxWidthClass="w-full max-w-full">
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

      {/* Top Breadcrumb Navigation */}
      <div>
        <Link
          to={ROUTES.ADMIN.ORDERS}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          Back to Orders List
        </Link>
      </div>

      {/* Header and Action Controls (ADM-203) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">local_shipping</span>
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">
                Order #{order.order_number || order.id}
              </h1>
              <OrderStatusBadge status={order.status} />
              <OrderSourceBadge source={order.source} />
            </div>
            <p className="font-body-md text-on-surface-variant text-xs mt-0.5">
              Submitted by <span className="font-semibold text-on-surface">{order.company_name || `Company #${order.company_id}`}</span> on{' '}
              {new Date(order.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
            </p>
          </div>
        </div>

        {/* Accept / Reject Decision Buttons (ADM-203) */}
        <div className="flex items-center gap-2.5 shrink-0">
          {isReceived ? (
            <>
              <Button
                variant="primary"
                onClick={() => setIsAcceptModalOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                leftIcon={<span className="material-symbols-outlined text-[18px]">check_circle</span>}
              >
                Accept Order
              </Button>
              <Button
                variant="destructive"
                onClick={() => setIsRejectModalOpen(true)}
                leftIcon={<span className="material-symbols-outlined text-[18px]">cancel</span>}
              >
                Reject Order
              </Button>
            </>
          ) : (
            <div className="px-3 py-1.5 rounded-xl bg-surface-container-high border border-border text-xs text-on-surface-variant flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">lock</span>
              <span>Decision finalised ({order.status})</span>
            </div>
          )}
        </div>
      </div>

      {/* Status Context Banner */}
      <div
        className={`p-4 rounded-2xl border flex items-start gap-3 text-xs leading-relaxed ${
          order.status === 'received'
            ? 'bg-primary-container/30 border-primary/20 text-on-surface'
            : order.status === 'accepted'
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800 dark:text-emerald-300'
            : order.status === 'rejected'
            ? 'bg-rose-500/10 border-rose-500/20 text-rose-800 dark:text-rose-300'
            : 'bg-surface-container-high border-border text-on-surface-variant'
        }`}
      >
        <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5">
          {order.status === 'received'
            ? 'pending_actions'
            : order.status === 'accepted'
            ? 'verified'
            : order.status === 'rejected'
            ? 'cancel'
            : 'info'}
        </span>
        <div>
          <p className="font-bold">
            {order.status === 'received'
              ? 'Pending Dispatch Review'
              : order.status === 'accepted'
              ? 'Order Accepted & Trip Linked'
              : order.status === 'rejected'
              ? 'Order Rejected'
              : 'Order Cancelled'}
          </p>
          <p className="mt-0.5 text-on-surface-variant">
            {order.status === 'received' &&
              'This transport order has been placed by the client company and is awaiting review. Click "Accept Order" to configure trip pricing and assign a driver, or "Reject Order" to decline.'}
            {order.status === 'accepted' &&
              'This order was confirmed by dispatch. A corresponding freight trip record has been created and scheduled.'}
            {order.status === 'rejected' &&
              (order.rejection_reason
                ? `Rejection reason recorded: "${order.rejection_reason}"`
                : 'This order was declined by dispatch operations.')}
            {order.status === 'cancelled' &&
              'This order was cancelled by the customer before dispatch assignment.'}
          </p>
        </div>
      </div>

      {/* Grid of Details Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

        {/* ─── TRIP & DRIVER CARD (only for accepted orders) ─── */}
        {isAccepted && (
          <div className="md:col-span-2 bg-surface-container rounded-2xl border border-border p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">directions_car</span>
                </div>
                <div>
                  <h2 className="font-headline-sm font-bold text-on-surface text-sm">Linked Trip &amp; Assigned Driver</h2>
                  <p className="text-[11px] text-on-surface-variant">
                    Driver credential snapshot recorded at time of dispatch
                  </p>
                </div>
              </div>
              {trip && ['unassigned', 'assigned'].includes(trip.status) && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setIsReassignModalOpen(true)}
                  leftIcon={<span className="material-symbols-outlined text-[16px]">swap_horiz</span>}
                  className="h-8 px-3 text-xs font-semibold self-start sm:self-auto"
                >
                  {trip.driver_id ? 'Re-assign Driver' : 'Assign Driver'}
                </Button>
              )}
              {trip && trip.status === 'ongoing' && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20" title="Trip has already started. Driver reassignment is locked unless an explicit business rule exception applies.">
                    <span className="material-symbols-outlined text-[15px]">lock</span>
                    <span>Trip in Progress (Reassignment Locked)</span>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsReassignModalOpen(true)}
                    className="h-8 px-2 text-[11px] text-on-surface-variant hover:text-error"
                    title="Emergency exception: Reassign mid-transit under business rules exception"
                  >
                    Emergency Exception
                  </Button>
                </div>
              )}
            </div>

            {isTripLoading ? (
              <div className="flex items-center gap-2 p-4 text-xs text-on-surface-variant">
                <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                Loading trip details…
              </div>
            ) : !trip ? (
              <div className="p-4 text-xs text-on-surface-variant">Trip record not found.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                {/* Column 1: Trip Status & Pricing */}
                <div className="space-y-3 bg-surface p-4 rounded-xl border border-border">
                  <div className="flex items-center justify-between pb-2 border-b border-border/60">
                    <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Trip Details</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${
                      TRIP_STATUS_STYLES[trip.status] ?? TRIP_STATUS_STYLES.unassigned
                    }`}>
                      {trip.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-on-surface-variant font-medium block">Trip Identifier</span>
                    <span className="font-bold text-on-surface text-sm">Trip #{trip.trip_number || trip.id}</span>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-on-surface-variant font-medium block">Trip Amount</span>
                      {!['closed', 'completed', 'cancelled'].includes(trip.status) && (
                        <button
                          type="button"
                          onClick={() => setIsEditAmountModalOpen(true)}
                          className="text-[11px] text-primary hover:underline font-semibold flex items-center gap-0.5"
                        >
                          <span className="material-symbols-outlined text-[13px]">edit</span>
                          <span>Edit</span>
                        </button>
                      )}
                      {(trip.status === 'closed' || trip.status === 'completed') && (
                        <span className="text-[10px] text-on-surface-variant flex items-center gap-0.5" title="Finalized fare">
                          <span className="material-symbols-outlined text-[12px]">lock</span>
                          <span>Finalized</span>
                        </span>
                      )}
                    </div>
                    <span className="font-bold text-primary text-base">
                      ₹{Number(trip.trip_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  {trip.notes && (
                    <div>
                      <span className="text-[10px] text-on-surface-variant font-medium block">Dispatch Notes</span>
                      <p className="text-xs text-on-surface leading-relaxed mt-0.5 line-clamp-3">{trip.notes}</p>
                    </div>
                  )}
                </div>

                {/* Column 2: Driver Identity & Contact Snapshot */}
                <div className="space-y-3 bg-surface p-4 rounded-xl border border-border">
                  <div className="flex items-center justify-between pb-2 border-b border-border/60">
                    <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Driver Snapshot</span>
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                      Active
                    </span>
                  </div>

                  {trip.driver_id ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0 border border-primary/20">
                          {(trip.driver_name || 'DR').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-on-surface text-sm truncate">{trip.driver_name || `Driver #${trip.driver_id}`}</p>
                          <span className="text-[10px] text-on-surface-variant">Driver ID: #{trip.driver_id}</span>
                        </div>
                      </div>

                      {trip.driver_phone && (
                        <div className="flex items-center gap-2 text-xs pt-0.5">
                          <span className="material-symbols-outlined text-[15px] text-primary shrink-0">call</span>
                          <a href={`tel:${trip.driver_phone}`} className="font-semibold text-primary hover:underline">
                            {trip.driver_phone}
                          </a>
                        </div>
                      )}

                      {/* Driver Address Snapshot */}
                      <div className="flex items-start gap-2 text-xs pt-0.5">
                        <span className="material-symbols-outlined text-[16px] text-on-surface-variant shrink-0 mt-0.5">home_pin</span>
                        <div className="min-w-0">
                          <span className="text-[10px] text-on-surface-variant font-medium block">Address (at dispatch)</span>
                          <p className="text-on-surface font-medium leading-snug break-words">
                            {formatDriverAddress(
                              trip.driver_address ||
                              [trip.driver_city, trip.driver_state, trip.driver_pincode].filter(Boolean).join(', ')
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="py-4 text-center">
                      <span className="text-xs text-amber-700 dark:text-amber-400 font-semibold block">No driver assigned yet</span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setIsReassignModalOpen(true)}
                        leftIcon={<span className="material-symbols-outlined text-[14px]">person_add</span>}
                        className="mt-2 text-xs"
                      >
                        Assign Driver Now
                      </Button>
                    </div>
                  )}
                </div>

                {/* Column 3: Driving License Verification Snapshot */}
                <div className="space-y-3 bg-surface p-4 rounded-xl border border-border">
                  <div className="flex items-center justify-between pb-2 border-b border-border/60">
                    <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">License Verification</span>
                    <span className="material-symbols-outlined text-[18px] text-primary">badge</span>
                  </div>

                  {trip.driver_id ? (
                    <div className="space-y-2.5">
                      <div>
                        <span className="text-[10px] text-on-surface-variant font-medium block">Driving License Number</span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="font-mono font-bold text-on-surface text-xs bg-surface-container-high px-2.5 py-1 rounded-md border border-border tracking-wider select-all">
                            {trip.driver_license_number || trip.driver_license || 'Not recorded'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] text-on-surface-variant font-medium block">License Expiry Date</span>
                        <p className="text-xs font-semibold text-on-surface mt-1 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[16px] text-primary">event</span>
                          {formatExpiryDate(trip.driver_license_expiry)}
                        </p>
                      </div>

                      <div className="pt-1">
                        <div className="p-2 rounded-lg bg-surface-container text-[11px] text-on-surface-variant border border-border/60 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[15px] text-emerald-600 dark:text-emerald-400 shrink-0">verified_user</span>
                          <span className="truncate text-[10px] font-medium">Verified snapshot on file</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-on-surface-variant pt-2">
                      License details will be captured automatically when a driver is dispatched.
                    </p>
                  )}
                </div>

              </div>
            )}
          </div>
        )}

        {/* Card 1: Route & Schedule */}
        <div className="bg-surface-container rounded-2xl border border-border p-5 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 pb-3 border-b border-border">
            <span className="material-symbols-outlined text-[20px] text-primary">route</span>
            <h2 className="font-headline-sm font-bold text-on-surface text-sm">
              Route &amp; Schedule
            </h2>
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block mb-1">
                Pickup Location
              </span>
              <div className="flex items-start gap-2 bg-surface-container-lowest p-2.5 rounded-xl border border-border">
                <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 shrink-0" />
                <span className="font-medium text-on-surface">{order.pickup_location}</span>
              </div>
            </div>

            <div>
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block mb-1">
                Dropoff / Delivery Destination
              </span>
              <div className="flex items-start gap-2 bg-surface-container-lowest p-2.5 rounded-xl border border-border">
                <span className="w-2 h-2 rounded-full bg-rose-500 mt-1 shrink-0" />
                <span className="font-medium text-on-surface">{order.drop_location}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Requested Date
                </span>
                <span className="font-medium text-on-surface mt-0.5 block">
                  {formatScheduleDate(order.scheduled_at || order.requested_date)}
                </span>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Requested Time
                </span>
                <span className="font-medium text-on-surface mt-0.5 block">
                  {order.requested_time ? formatScheduleTime(order.requested_time) : (order.scheduled_at ? formatScheduleTime(new Date(order.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })) : '—')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Company & Billing */}
        <div className="bg-surface-container rounded-2xl border border-border p-5 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 pb-3 border-b border-border">
            <span className="material-symbols-outlined text-[20px] text-primary">corporate_fare</span>
            <h2 className="font-headline-sm font-bold text-on-surface text-sm">
              Client Company
            </h2>
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block mb-1">
                Booking Channel Origin
              </span>
              <OrderSourceBadge source={order.source} />
            </div>

            <div>
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                Company Name
              </span>
              <span className="text-sm font-bold text-on-surface block mt-0.5">
                {order.company_name || `Company #${order.company_id}`}
              </span>
            </div>

            {order.company_email && (
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Company Email
                </span>
                <span className="font-medium text-on-surface block mt-0.5">
                  {order.company_email}
                </span>
              </div>
            )}

            {order.company_phone && (
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Company Phone
                </span>
                <span className="font-medium text-on-surface block mt-0.5">
                  {order.company_phone}
                </span>
              </div>
            )}

            <div className="pt-2 border-t border-border flex justify-between items-center">
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Estimated Fare
                </span>
                <span className="text-base font-bold text-primary mt-0.5 block">
                  {order.estimated_amount !== undefined && order.estimated_amount !== null
                    ? `₹${Number(order.estimated_amount).toFixed(2)}`
                    : 'Rate on delivery'}
                </span>
              </div>
              <Link
                to={ROUTES.ADMIN.COMPANY_DETAILS(order.company_id)}
                className="text-xs text-primary font-semibold hover:underline flex items-center gap-1"
              >
                View Profile
                <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Card 3: Vehicle & Specs */}
        <div className="bg-surface-container rounded-2xl border border-border p-5 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 pb-3 border-b border-border">
            <span className="material-symbols-outlined text-[20px] text-primary">directions_car</span>
            <h2 className="font-headline-sm font-bold text-on-surface text-sm">
              Vehicle &amp; Cargo Specs
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                Vehicle Type
              </span>
              <span className="font-semibold text-on-surface capitalize mt-0.5 block">
                {order.vehicle_type || 'No preference'}
              </span>
            </div>
            {order.estimated_distance_km && (
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Est. Distance
                </span>
                <span className="font-semibold text-on-surface mt-0.5 block">
                  {order.estimated_distance_km} km
                </span>
              </div>
            )}
            {order.estimated_duration_minutes && (
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Est. Duration
                </span>
                <span className="font-semibold text-on-surface mt-0.5 block">
                  {order.estimated_duration_minutes} mins
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Card 4: Contact Details */}
        <div className="bg-surface-container rounded-2xl border border-border p-5 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 pb-3 border-b border-border">
            <span className="material-symbols-outlined text-[20px] text-primary">contacts</span>
            <h2 className="font-headline-sm font-bold text-on-surface text-sm">
              Point of Contact
            </h2>
          </div>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Contact Person
                </span>
                <span className="font-medium text-on-surface mt-0.5 block">
                  {order.contact_person || 'Not specified'}
                </span>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Pickup Phone
                </span>
                <span className="font-medium text-on-surface mt-0.5 block">
                  {order.contact_phone || 'Not specified'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 5: Delivery Instructions / Notes (Full Width) */}
        <div className="bg-surface-container rounded-2xl border border-border p-5 space-y-3 shadow-sm md:col-span-2">
          <div className="flex items-center gap-2 pb-3 border-b border-border">
            <span className="material-symbols-outlined text-[20px] text-primary">notes</span>
            <h2 className="font-headline-sm font-bold text-on-surface text-sm">
              Special Delivery Instructions
            </h2>
          </div>
          <p className="text-xs text-on-surface leading-relaxed bg-surface-container-lowest p-3 rounded-xl border border-border whitespace-pre-wrap">
            {order.notes || 'No special handling instructions or notes were provided for this order.'}
          </p>
        </div>
      </div>

      {/* Accept & Reject Action Modals (ADM-203) */}
      <AcceptOrderModal
        isOpen={isAcceptModalOpen}
        order={order}
        onClose={() => setIsAcceptModalOpen(false)}
        onSuccess={handleAcceptSuccess}
      />

      <RejectOrderModal
        isOpen={isRejectModalOpen}
        order={order}
        onClose={() => setIsRejectModalOpen(false)}
        onSuccess={handleRejectSuccess}
      />

      <ReassignDriverModal
        isOpen={isReassignModalOpen}
        order={order}
        trip={trip}
        onClose={() => setIsReassignModalOpen(false)}
        onSuccess={handleReassignSuccess}
      />

      <EditTripAmountModal
        isOpen={isEditAmountModalOpen}
        trip={trip as any}
        onClose={() => setIsEditAmountModalOpen(false)}
        onSuccess={handleAmountUpdated}
      />
    </PageContainer>
  );
};
