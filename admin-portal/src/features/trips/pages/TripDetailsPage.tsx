import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Modal } from '../../../components/common/Modal';
import { TripStatusBadge } from '../components/TripStatusBadge';
import { AssignTripDriverModal } from '../components/AssignTripDriverModal';
import { tripsApi } from '../services/tripsApi';
import { AdminTrip } from '../types';
import { ROUTES } from '../../../app/config';

function formatTripDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const date = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${date} at ${hours}:${mins}`;
    }
  } catch {
    // fallback
  }
  return String(dateStr);
}

function formatDuration(mins?: number | null): string | null {
  if (!mins || mins <= 0) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function getInitials(name?: string): string {
  if (!name) return 'DR';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export const TripDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [trip, setTrip] = useState<AdminTrip | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);

  // Actions
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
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

  const loadTrip = useCallback(async () => {
    if (!id || !id.trim()) {
      setIsNotFound(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsNotFound(false);

    try {
      const data = await tripsApi.getById(id);
      if (!data) {
        setIsNotFound(true);
      } else {
        setTrip(data);
      }
    } catch (err: any) {
      console.error('Failed to load trip details:', err);
      const msg = err?.response?.data?.message || err?.message || 'Failed to fetch trip details.';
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
    loadTrip();
  }, [loadTrip]);

  const handleStartTrip = async () => {
    if (!trip) return;
    setIsStarting(true);
    try {
      const targetId = trip.trip_number || trip.id;
      const updated = await tripsApi.startTrip(targetId);
      setTrip(updated);
      showToast(`Trip ${trip.trip_number || `TRP-${trip.id}`} has started and is now In Transit.`);
      loadTrip();
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to start trip.');
    } finally {
      setIsStarting(false);
    }
  };

  const handleCancelTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;
    setIsCancelling(true);
    try {
      const targetId = trip.trip_number || trip.id;
      const updated = await tripsApi.cancelTrip(targetId, cancelReason);
      setTrip(updated);
      setIsCancelModalOpen(false);
      showToast(`Trip ${trip.trip_number || `TRP-${trip.id}`} has been cancelled.`);
      loadTrip();
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to cancel trip.');
    } finally {
      setIsCancelling(false);
    }
  };

  if (isLoading) {
    return (
      <PageContainer>
        <div className="flex flex-col items-center justify-center p-20 text-on-surface-variant gap-3">
          <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium">Loading live trip corridor & telemetry...</span>
        </div>
      </PageContainer>
    );
  }

  if (isNotFound || !trip) {
    return (
      <PageContainer>
        <div className="p-12 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant">
            <span className="material-symbols-outlined text-[32px]">route</span>
          </div>
          <h2 className="text-xl font-bold text-on-surface">Trip Not Found</h2>
          <p className="text-sm text-on-surface-variant max-w-md">
            {error || (
              <>
                The trip reference <span className="font-mono font-semibold text-on-surface">#{id}</span> does not exist or has been removed.
              </>
            )}
          </p>
          <Button variant="primary" onClick={() => navigate(ROUTES.ADMIN.TRIPS)}>
            Back to Trips List
          </Button>
        </div>
      </PageContainer>
    );
  }

  const tripRef = trip.trip_number || `TRP-${trip.id}`;
  const orderRef = trip.order_number || (trip.order_id ? `ORD-${trip.order_id}` : null);
  const statusLower = (trip.status || '').toLowerCase();
  const canStart = statusLower === 'assigned';
  const canReassign = statusLower !== 'completed' && statusLower !== 'cancelled';
  const canCancel = statusLower !== 'completed' && statusLower !== 'cancelled';
  const fare = Number(trip.trip_amount || 0);

  return (
    <PageContainer>
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 p-3.5 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Breadcrumb & Actions Bar */}
      <div className="flex flex-col gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
          <Link to={ROUTES.ADMIN.TRIPS} className="hover:text-primary transition-colors flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">arrow_back</span>
            <span>Trips</span>
          </Link>
          <span>/</span>
          <span className="font-mono font-semibold text-on-surface">#{tripRef}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold font-mono text-on-surface">
              #{tripRef}
            </h1>
            <TripStatusBadge status={trip.status} />
            {orderRef && (
              <Link
                to={`/admin/orders/${orderRef}`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono font-medium bg-surface-container hover:bg-surface-container-high text-on-surface border border-border transition-colors"
              >
                <span className="material-symbols-outlined text-[15px] text-primary">local_shipping</span>
                <span>Linked Order: #{orderRef}</span>
                <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canStart && (
              <Button
                variant="primary"
                size="sm"
                isLoading={isStarting}
                onClick={handleStartTrip}
                leftIcon={<span className="material-symbols-outlined text-[18px]">play_arrow</span>}
              >
                Start Trip
              </Button>
            )}

            {canReassign && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsAssignModalOpen(true)}
                leftIcon={<span className="material-symbols-outlined text-[18px]">swap_horiz</span>}
              >
                {trip.driver_id ? 'Reassign Driver' : 'Assign Driver'}
              </Button>
            )}

            {canCancel && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCancelModalOpen(true)}
                className="text-error hover:bg-error/10 border-error/30"
                leftIcon={<span className="material-symbols-outlined text-[18px]">cancel</span>}
              >
                Cancel Trip
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
        {/* Left Column: Route, Driver, Timeline (2 cols span) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Route Corridor Card */}
          <div className="p-5 rounded-2xl bg-surface border border-border shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">explore</span>
                <h3 className="font-title-md font-bold text-on-surface">Transit Corridor</h3>
              </div>
              {(trip.estimated_distance_km || trip.estimated_duration_minutes) && (
                <div className="flex items-center gap-2 text-xs">
                  {trip.estimated_distance_km && (
                    <span className="px-2.5 py-1 rounded-md bg-surface-container font-mono font-medium text-on-surface border border-border">
                      {trip.estimated_distance_km} km
                    </span>
                  )}
                  {trip.estimated_duration_minutes && (
                    <span className="px-2.5 py-1 rounded-md bg-surface-container font-mono font-medium text-on-surface border border-border">
                      ~{formatDuration(trip.estimated_duration_minutes)}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-4 pl-1">
              <div className="flex items-start gap-3">
                <div className="mt-1 flex flex-col items-center">
                  <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
                  <div className="w-0.5 h-12 bg-border my-1" />
                  <div className="w-3.5 h-3.5 rounded-full bg-rose-500 ring-4 ring-rose-500/20" />
                </div>

                <div className="flex-1 space-y-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider font-semibold text-emerald-600 dark:text-emerald-400">
                      Origin / Pickup Location
                    </div>
                    <div className="text-sm font-medium text-on-surface mt-0.5">
                      {trip.pickup_location || trip.origin || 'Address not specified'}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase tracking-wider font-semibold text-rose-500 dark:text-rose-400">
                      Destination / Drop-off
                    </div>
                    <div className="text-sm font-medium text-on-surface mt-0.5">
                      {trip.drop_location || trip.destination || 'Address not specified'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Schedule details */}
            <div className="pt-3 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-surface-container/50 border border-border">
                <span className="text-on-surface-variant block mb-1">Scheduled Departure</span>
                <span className="font-semibold text-on-surface">
                  {formatTripDate(trip.scheduled_at || trip.requested_date || trip.created_at)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-surface-container/50 border border-border">
                <span className="text-on-surface-variant block mb-1">Estimated Arrival (ETA)</span>
                <span className="font-semibold text-on-surface">
                  {trip.eta ? formatTripDate(trip.eta) : 'Dynamic Corridor Forecast'}
                </span>
              </div>
            </div>
          </div>

          {/* Assigned Driver Card */}
          <div className="p-5 rounded-2xl bg-surface border border-border shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">badge</span>
                <h3 className="font-title-md font-bold text-on-surface">Driver Profile & Verification</h3>
              </div>
              {canReassign && (
                <button
                  onClick={() => setIsAssignModalOpen(true)}
                  className="text-xs text-primary hover:underline font-semibold"
                >
                  {trip.driver_id ? 'Change Driver' : '+ Assign Driver'}
                </button>
              )}
            </div>

            {trip.driver_id || trip.driver_name ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary/20 text-primary font-bold text-lg flex items-center justify-center shrink-0">
                    {getInitials(trip.driver_name || undefined)}
                  </div>
                  <div>
                    <div className="text-base font-bold text-on-surface">
                      {trip.driver_name || `Driver #${trip.driver_id}`}
                    </div>
                    <div className="text-xs text-on-surface-variant font-mono mt-0.5">
                      {trip.driver_phone || 'No direct phone'}
                    </div>
                    {trip.driver_license_number && (
                      <div className="text-[11px] text-on-surface-variant mt-1 font-mono">
                        License: <span className="font-semibold text-on-surface">{trip.driver_license_number}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 font-semibold flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">verified</span>
                    Verified Driver
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-amber-500/10 border border-amber-500/30 text-center space-y-2">
                <span className="material-symbols-outlined text-[32px] text-amber-600">person_off</span>
                <div className="text-sm font-bold text-amber-800 dark:text-amber-300">
                  No Driver Assigned Yet
                </div>
                <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
                  This trip is currently unassigned. Assign a qualified driver based on proximity to initiate dispatch.
                </p>
                <div className="pt-2">
                  <Button variant="primary" size="sm" onClick={() => setIsAssignModalOpen(true)}>
                    Assign Driver Now
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Telemetry & Milestones Timeline */}
          <div className="p-5 rounded-2xl bg-surface border border-border shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <span className="material-symbols-outlined text-primary text-[20px]">history</span>
              <h3 className="font-title-md font-bold text-on-surface">Transit Milestones</h3>
            </div>

            <div className="relative pl-6 space-y-5 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
              {/* Created */}
              <div className="relative">
                <div className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-primary/20" />
                <div className="text-xs font-semibold text-on-surface">Trip Dispatched</div>
                <div className="text-[11px] text-on-surface-variant">
                  {formatTripDate(trip.created_at)}
                </div>
              </div>

              {/* Driver Assigned */}
              {trip.driver_id && (
                <div className="relative">
                  <div className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-sky-500 ring-4 ring-sky-500/20" />
                  <div className="text-xs font-semibold text-on-surface">Driver Allocated</div>
                  <div className="text-[11px] text-on-surface-variant">
                    {trip.driver_name || `Driver #${trip.driver_id}`} assigned to corridor
                  </div>
                </div>
              )}

              {/* Start Time */}
              {trip.start_time && (
                <div className="relative">
                  <div className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
                  <div className="text-xs font-semibold text-on-surface">Transit Commenced</div>
                  <div className="text-[11px] text-on-surface-variant">
                    {formatTripDate(trip.start_time)}
                  </div>
                  {trip.start_selfie_url && (
                    <div className="mt-2">
                      <span className="text-[11px] font-medium text-on-surface-variant block mb-1">
                        Driver Start Verification:
                      </span>
                      <img
                        src={trip.start_selfie_url}
                        alt="Start verification"
                        className="w-24 h-24 object-cover rounded-lg border border-border"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* End Time */}
              {trip.end_time && (
                <div className="relative">
                  <div className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-emerald-600 ring-4 ring-emerald-600/20" />
                  <div className="text-xs font-semibold text-on-surface">Trip Completed</div>
                  <div className="text-[11px] text-on-surface-variant">
                    {formatTripDate(trip.end_time)}
                  </div>
                  {trip.closure_selfie_url && (
                    <div className="mt-2">
                      <span className="text-[11px] font-medium text-on-surface-variant block mb-1">
                        Completion Verification:
                      </span>
                      <img
                        src={trip.closure_selfie_url}
                        alt="Closure verification"
                        className="w-24 h-24 object-cover rounded-lg border border-border"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Cancelled */}
              {statusLower === 'cancelled' && (
                <div className="relative">
                  <div className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-4 ring-rose-500/20" />
                  <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Trip Cancelled
                  </div>
                  <div className="text-[11px] text-on-surface-variant">
                    {trip.notes || 'Trip was cancelled by admin or dispatch.'}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Financials & Linked Order (1 col) */}
        <div className="space-y-6">
          {/* Fare & Financials */}
          <div className="p-5 rounded-2xl bg-surface border border-border shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <span className="material-symbols-outlined text-primary text-[20px]">payments</span>
              <h3 className="font-title-md font-bold text-on-surface">Trip Fare & Billing</h3>
            </div>

            <div className="p-4 rounded-xl bg-surface-container/60 dark:bg-surface-container/30 border border-border space-y-3">
              <div>
                <span className="text-xs text-on-surface-variant">Total Trip Fare</span>
                <div className="text-2xl font-bold font-mono text-on-surface">
                  ₹{fare.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  Fixed agreed corporate fare
                </div>
              </div>

              {/* Revenue Split Rights */}
              <div className="pt-3 border-t border-dashed border-border grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-on-surface-variant text-[11px] block">
                    Driver Share ({trip.driver_share_percent ?? 30}%)
                  </span>
                  <span className="font-mono font-bold text-on-surface text-sm">
                    ₹{(trip.driver_share_amount != null
                      ? Number(trip.driver_share_amount)
                      : Math.round((fare * (Number(trip.driver_share_percent) || 30)) / 100 * 100) / 100
                    ).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div>
                  <span className="text-on-surface-variant text-[11px] block">
                    Company Share ({trip.company_share_percent ?? 70}%)
                  </span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                    ₹{(trip.company_share_amount != null
                      ? Number(trip.company_share_amount)
                      : Math.round((fare - (fare * (Number(trip.driver_share_percent) || 30)) / 100) * 100) / 100
                    ).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-xs space-y-2 pt-1 text-on-surface-variant">
              <div className="flex justify-between py-1 border-b border-border">
                <span>Vehicle Class</span>
                <span className="font-semibold text-on-surface">{trip.vehicle_type || 'Commercial Fleet'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span>Passenger Count</span>
                <span className="font-semibold text-on-surface">{trip.passenger_count || 1} Pax</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Dispatch Mode</span>
                <span className="font-semibold text-on-surface">Point-to-Point Corridor</span>
              </div>
            </div>
          </div>

          {/* Linked Order Summary */}
          {orderRef && (
            <div className="p-5 rounded-2xl bg-surface border border-border shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[20px]">inventory_2</span>
                  <h3 className="font-title-md font-bold text-on-surface">Originating Order</h3>
                </div>
                <Link
                  to={`/admin/orders/${orderRef}`}
                  className="text-xs text-primary hover:underline font-semibold"
                >
                  View Order
                </Link>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-on-surface-variant block text-[11px]">Corporate Account</span>
                  <span className="font-semibold text-on-surface text-sm">
                    {trip.company_name || 'Standard Client'}
                  </span>
                </div>
                <div>
                  <span className="text-on-surface-variant block text-[11px]">Order Reference</span>
                  <span className="font-mono font-bold text-on-surface">
                    #{orderRef}
                  </span>
                </div>
                {trip.notes && (
                  <div className="p-3 rounded-lg bg-surface-container/50 border border-border">
                    <span className="text-[11px] font-semibold text-on-surface block mb-1">
                      Dispatch Instructions:
                    </span>
                    <p className="text-xs text-on-surface-variant italic">"{trip.notes}"</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Driver Assignment Modal */}
      {isAssignModalOpen && (
        <AssignTripDriverModal
          isOpen={isAssignModalOpen}
          trip={trip}
          onClose={() => setIsAssignModalOpen(false)}
          onSuccess={(updated) => {
            setTrip(updated);
            showToast('Driver updated successfully.');
            loadTrip();
          }}
        />
      )}

      {/* Cancel Trip Modal */}
      {isCancelModalOpen && (
        <Modal
          isOpen={isCancelModalOpen}
          onClose={() => setIsCancelModalOpen(false)}
          title={`Cancel Trip · #${tripRef}`}
          maxWidth="md"
        >
          <form onSubmit={handleCancelTrip} className="space-y-4">
            <div className="p-3 bg-error/10 border border-error/30 rounded-lg text-xs text-error flex items-start gap-2">
              <span className="material-symbols-outlined text-base shrink-0 mt-0.5">warning</span>
              <span>
                Cancelling this trip will halt dispatch and notify the assigned driver. This action cannot be undone.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Reason for Cancellation
              </label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                rows={3}
                required
                placeholder="e.g. Client requested cancellation, vehicle breakdown, route blocked..."
                className="w-full px-3 py-2 text-xs sm:text-sm bg-surface-container border border-border rounded-lg text-on-surface focus:outline-none focus:border-error resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="ghost" onClick={() => setIsCancelModalOpen(false)} disabled={isCancelling}>
                Back
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isCancelling}
                disabled={!cancelReason.trim() || isCancelling}
                className="bg-error hover:bg-error/90 text-white"
              >
                Confirm Cancellation
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </PageContainer>
  );
};
