import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { ordersApi, AssignableDriver, TripInfo } from '../services/ordersApi';
import { AdminOrder } from '../types';
import { DriverCalendarModal } from '../../drivers/components/DriverCalendarModal';

interface ReassignDriverModalProps {
  isOpen: boolean;
  order: AdminOrder | null;
  trip: TripInfo | null;
  onClose: () => void;
  onSuccess: (trip: TripInfo) => void;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

interface ParsedAddress {
  pincode: string;
  district: string;
  state: string;
  city: string;
}

function parseAddress(address?: string | null): ParsedAddress {
  if (!address) return { pincode: '', district: '', state: '', city: '' };
  const pinMatch = address.match(/\b\d{6}\b/);
  const pincode = pinMatch ? pinMatch[0] : '';
  const clean = address.replace(/\b\d{6}\b/g, '').replace(/\bIndia\b/gi, '').trim();
  const parts = clean.split(',').map((p) => p.trim()).filter(Boolean);
  let state = '', district = '', city = '';
  if (parts.length >= 3) { state = parts[parts.length - 1]; district = parts[parts.length - 2]; city = parts[0]; }
  else if (parts.length === 2) { state = parts[1]; district = parts[0]; city = parts[0]; }
  else if (parts.length === 1) { district = parts[0]; city = parts[0]; }
  return { pincode, district, state, city };
}

function getInitials(name?: string): string {
  if (!name) return 'DR';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function getDriverProximity(
  driver: AssignableDriver,
  pickup: ParsedAddress,
): { label: string; className: string; score: number } {
  let score = typeof driver.proximity_score === 'number' ? driver.proximity_score : -1;
  if (score < 0 || score > 3) {
    const dPin = (driver.pincode || '').trim();
    const pPin = (pickup.pincode || '').trim();
    const dDist = (driver.district || driver.city || '').toLowerCase().trim();
    const pDist = (pickup.district || pickup.city || '').toLowerCase().trim();
    const dState = (driver.state || '').toLowerCase().trim();
    const pState = (pickup.state || '').toLowerCase().trim();
    if (pPin && dPin && pPin === dPin) score = 0;
    else if (pDist && dDist && (dDist.includes(pDist) || pDist.includes(dDist))) score = 1;
    else if (pState && dState && (dState.includes(pState) || pState.includes(dState))) score = 2;
    else score = 3;
  }
  if (score === 0) return { score: 0, label: 'Same area', className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold' };
  if (score === 1) return { score: 1, label: 'Same district', className: 'bg-primary/10 text-primary border border-primary/30 font-semibold' };
  if (score === 2) return { score: 2, label: 'Same state', className: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/30 font-semibold' };
  return { score: 3, label: 'Other zone', className: 'bg-surface-container-high text-on-surface-variant border border-border' };
}

// ── Component ────────────────────────────────────────────────────────────────

export const ReassignDriverModal: React.FC<ReassignDriverModalProps> = ({
  isOpen,
  order,
  trip,
  onClose,
  onSuccess,
}) => {
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [driverSearch, setDriverSearch] = useState('');
  const [proximityFilter, setProximityFilter] = useState<'all' | '0' | '1' | '2'>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all');
  const [calendarDriver, setCalendarDriver] = useState<{ id: number; name: string } | null>(null);
  const [drivers, setDrivers] = useState<AssignableDriver[]>([]);
  const [isLoadingDrivers, setIsLoadingDrivers] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allowEmergency, setAllowEmergency] = useState(false);
  const [emergencyReason, setEmergencyReason] = useState('');

  const isTripOngoing = trip?.status === 'ongoing';

  const pickup = useMemo<ParsedAddress>(
    () => (order ? parseAddress(order.pickup_location) : { pincode: '', district: '', state: '', city: '' }),
    [order],
  );

  // Pre-select current driver when opening
  useEffect(() => {
    if (!isOpen) return;
    setSelectedDriverId(trip?.driver_id ? String(trip.driver_id) : '');
    setDriverSearch('');
    setProximityFilter('all');
    setAvailabilityFilter('all');
    setAllowEmergency(false);
    setEmergencyReason('');
    setError(null);

    const orderDate = order?.requested_date || (order?.scheduled_at ? order.scheduled_at.split('T')[0] : undefined);
    const orderTime = order?.requested_time || undefined;

    setIsLoadingDrivers(true);
    ordersApi
      .getDrivers({
        pincode: pickup.pincode,
        district: pickup.district,
        state: pickup.state,
        date: orderDate,
        time: orderTime,
      })
      .then((data) => setDrivers(data))
      .catch(() => setDrivers([]))
      .finally(() => setIsLoadingDrivers(false));
  }, [isOpen, trip?.driver_id, pickup.pincode, pickup.district, pickup.state, order?.requested_date, order?.requested_time, order?.scheduled_at]);

  const selectedDriver = useMemo(
    () => drivers.find((d) => String(d.id) === selectedDriverId),
    [drivers, selectedDriverId],
  );

  const countAvailable = useMemo(
    () => drivers.filter((d) => d.availability_status === 'available').length,
    [drivers],
  );

  const tierCounts = useMemo(() => {
    let exact = 0, district = 0, state = 0;
    drivers.forEach((d) => {
      const p = getDriverProximity(d, pickup);
      if (p.score === 0) exact++;
      else if (p.score === 1) district++;
      else if (p.score === 2) state++;
    });
    return { exact, district, state };
  }, [drivers, pickup]);

  const filteredDrivers = useMemo(() => {
    let list = [...drivers];

    if (availabilityFilter === 'available') {
      list = list.filter((d) => d.availability_status === 'available');
    }

    if (proximityFilter !== 'all') {
      const targetScore = parseInt(proximityFilter, 10);
      list = list.filter((d) => getDriverProximity(d, pickup).score === targetScore);
    }
    const q = driverSearch.toLowerCase().trim();
    if (q) {
      list = list.filter(
        (d) =>
          (d.name ?? '').toLowerCase().includes(q) ||
          (d.city ?? '').toLowerCase().includes(q) ||
          (d.district ?? '').toLowerCase().includes(q) ||
          (d.pincode ?? '').includes(q) ||
          (d.phone ?? '').includes(q) ||
          String(d.id).includes(q),
      );
    }

    // Prioritize:
    // Tier 1 (Top): Drivers with availability_status === 'available'
    // Tier 2 (Middle): Drivers with availability_status === 'off_duty'
    // Tier 3 (Bottom): Drivers with availability_status === 'booked' or 'leave' or 'unavailable'
    const getAvailTier = (status?: string) => {
      if (status === 'available') return 1;
      if (status === 'off_duty') return 2;
      return 3;
    };

    list.sort((a, b) => {
      const tierA = getAvailTier(a.availability_status);
      const tierB = getAvailTier(b.availability_status);
      if (tierA !== tierB) return tierA - tierB;
      const proxA = a.proximity_score ?? getDriverProximity(a, pickup).score;
      const proxB = b.proximity_score ?? getDriverProximity(b, pickup).score;
      if (proxA !== proxB) return proxA - proxB;
      return (a.name ?? '').localeCompare(b.name ?? '');
    });

    return list;
  }, [drivers, availabilityFilter, proximityFilter, driverSearch, pickup]);

  const handleSubmit = async () => {
    if (!trip || !selectedDriverId) {
      setError('Please select a driver to assign.');
      return;
    }
    if (isTripOngoing && !allowEmergency) {
      setError('Driver reassignment is not allowed once the trip has started unless explicitly supported by business rules.');
      return;
    }
    if (isTripOngoing && allowEmergency && !emergencyReason.trim()) {
      setError('A documented reason is required for emergency mid-trip driver reassignment.');
      return;
    }
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const updated = await ordersApi.reassignDriver(trip.id, Number(selectedDriverId), {
        allow_ongoing_reassignment: isTripOngoing ? allowEmergency : undefined,
        reassignment_reason: isTripOngoing ? emergencyReason.trim() : undefined,
      });
      if (!updated) throw new Error('Re-assignment failed. Please try again.');
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message || (err instanceof Error ? err.message : 'Failed to re-assign driver. Please try again.');
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!order || !trip) return null;

  const currentDriverName = trip.driver_name || (trip.driver_id ? `Driver #${trip.driver_id}` : null);
  const isChanging = selectedDriverId !== '' && selectedDriverId !== String(trip.driver_id ?? '');
  const isSubmitDisabled = isSubmitting || !selectedDriverId || (isTripOngoing && !allowEmergency);

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title={isTripOngoing ? `Emergency Re-assign Driver — Trip #${trip.trip_number || trip.id}` : `Re-assign Driver — Trip #${trip.trip_number || trip.id}`}
      subtitle={`Order #${order.order_number || order.id} · ${order.pickup_location}`}
      bodyClassName="p-4 sm:p-5 text-on-surface font-sans"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={isTripOngoing ? 'primary' : 'primary'}
            onClick={handleSubmit}
            isLoading={isSubmitting}
            disabled={isSubmitDisabled}
            leftIcon={<span className="material-symbols-outlined text-[18px]">swap_horiz</span>}
            className="bg-primary hover:bg-primary/90 text-white"
          >
            {isSubmitting
              ? 'Assigning…'
              : isTripOngoing
              ? allowEmergency
                ? 'Confirm Emergency Reassignment'
                : 'Locked (Trip in Transit)'
              : isChanging
              ? 'Re-assign Driver'
              : 'Confirm Assignment'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Ongoing Trip Warning Banner */}
        {isTripOngoing && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-2.5">
            <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300 font-bold">
              <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">lock</span>
              <span>Trip in Transit (Driver Reassignment Restricted)</span>
            </div>
            <p className="text-on-surface-variant">
              Once a trip has started, driver reassignment is prohibited by default. Reassignment is only allowed when explicitly supported by business rules (such as vehicle breakdown, accident, or driver medical emergency).
            </p>
            <label className="flex items-center gap-2 pt-1 font-semibold text-on-surface cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allowEmergency}
                onChange={(e) => setAllowEmergency(e.target.checked)}
                className="rounded border-border text-primary focus:ring-primary w-4 h-4"
              />
              <span>Authorize Emergency Exception under Business Rules</span>
            </label>
            {allowEmergency && (
              <div className="pt-2">
                <label className="block text-[11px] font-bold text-on-surface uppercase tracking-wider mb-1">
                  Documented Reason & Justification *
                </label>
                <textarea
                  value={emergencyReason}
                  onChange={(e) => setEmergencyReason(e.target.value)}
                  placeholder="State the emergency reason (e.g. breakdown at highway km 42, relief driver required)..."
                  rows={2}
                  className="w-full text-xs p-2 rounded-lg border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            )}
          </div>
        )}

        {/* Current driver callout */}
        {currentDriverName && (
          <div className="flex items-center gap-3 p-3 bg-amber-500/10 border border-amber-500/25 rounded-xl">
            <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0">
              person
            </span>
            <div className="text-xs">
              <span className="font-bold text-on-surface block">Currently assigned: {currentDriverName}</span>
              {trip.driver_phone && (
                <span className="text-on-surface-variant">{trip.driver_phone}</span>
              )}
            </div>
          </div>
        )}

        {/* Error banner */}
        {error && (
          <div className="p-3 text-xs bg-error-container text-on-error-container border border-error/20 rounded-xl flex items-center gap-2" role="alert">
            <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
            <span className="font-semibold">{error}</span>
          </div>
        )}

        {/* Search + proximity filter */}
        <div className="space-y-2">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
              search
            </span>
            <input
              type="text"
              placeholder="Search by name, pincode, district or phone…"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-border bg-surface text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              value={driverSearch}
              onChange={(e) => setDriverSearch(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setAvailabilityFilter('all');
                setProximityFilter('all');
              }}
              className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold border transition-all cursor-pointer ${
                availabilityFilter === 'all' && proximityFilter === 'all'
                  ? 'bg-primary text-white border-primary shadow-xs'
                  : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
              }`}
            >
              All ({drivers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setAvailabilityFilter((prev) => (prev === 'available' ? 'all' : 'available'));
              }}
              className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold border transition-all cursor-pointer ${
                availabilityFilter === 'available'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
              }`}
            >
              🟢 Available ({countAvailable})
            </button>
            <button
              type="button"
              onClick={() => setProximityFilter(proximityFilter === '0' ? 'all' : '0')}
              className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold border transition-all cursor-pointer ${
                proximityFilter === '0'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
              }`}
            >
              Same area ({tierCounts.exact})
            </button>
            <button
              type="button"
              onClick={() => setProximityFilter(proximityFilter === '1' ? 'all' : '1')}
              className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold border transition-all cursor-pointer ${
                proximityFilter === '1'
                  ? 'bg-primary text-white border-primary shadow-xs'
                  : 'bg-primary/10 text-primary border-primary/30 hover:bg-primary/20'
              }`}
            >
              Same district ({tierCounts.district})
            </button>
            <button
              type="button"
              onClick={() => setProximityFilter(proximityFilter === '2' ? 'all' : '2')}
              className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold border transition-all cursor-pointer ${
                proximityFilter === '2'
                  ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                  : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30 hover:bg-sky-500/20'
              }`}
            >
              Same state ({tierCounts.state})
            </button>
          </div>
        </div>

        {/* Driver list */}
        <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
          {isLoadingDrivers ? (
            <div className="p-6 text-center text-xs text-on-surface-variant flex items-center justify-center gap-2">
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span>Loading available drivers…</span>
            </div>
          ) : filteredDrivers.length === 0 ? (
            <div className="p-4 text-center text-xs text-on-surface-variant bg-surface-container-high/30 rounded-xl">
              No active drivers matching your search.
            </div>
          ) : (
            filteredDrivers.map((d) => {
              const isSelected = selectedDriverId === String(d.id);
              const isCurrent = String(d.id) === String(trip.driver_id ?? '');
              const proximity = getDriverProximity(d, pickup);
              const isTier3 =
                d.availability_status === 'booked' ||
                d.availability_status === 'leave' ||
                d.availability_status === 'unavailable';
              return (
                <label
                  key={d.id}
                  onClick={() => setSelectedDriverId(String(d.id))}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-primary/10 dark:bg-primary/20 border-primary/40 ring-1 ring-primary/30'
                      : 'bg-surface dark:bg-surface-container hover:bg-surface-container-high/40 border-border'
                  } ${isTier3 && !isSelected ? 'opacity-60 hover:opacity-100' : ''}`}
                >
                  <input
                    type="radio"
                    name="reassignDriver"
                    checked={isSelected}
                    onChange={() => setSelectedDriverId(String(d.id))}
                    className="w-4 h-4 text-primary accent-primary"
                  />
                  <div className="w-8 h-8 rounded-full bg-surface-container-high text-on-surface-variant font-bold text-xs flex items-center justify-center shrink-0">
                    {getInitials(d.name)}
                  </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs text-on-surface truncate max-w-[140px] sm:max-w-none">{d.name}</span>
                        {isCurrent && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 shrink-0">
                            Current
                          </span>
                        )}
                        {proximity.score <= 2 && (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-tight shrink-0 shadow-xs ${proximity.className}`}>
                            {proximity.label}
                          </span>
                        )}
                        {/* Real-time Availability status */}
                        {d.availability_status === 'available' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 inline-flex items-center gap-1 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>● Available {d.shift_window ? `(${d.shift_window})` : ''}</span>
                          </span>
                        )}
                        {d.availability_status === 'booked' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 inline-flex items-center gap-1 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            <span>● Booked {d.conflict_trip ? `(${d.conflict_trip})` : ''}</span>
                          </span>
                        )}
                        {d.availability_status === 'leave' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center gap-1 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            <span>● On Leave</span>
                          </span>
                        )}
                        {(d.availability_status === 'off_duty' || !d.availability_status) && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-container-high text-on-surface-variant border border-border inline-flex items-center shrink-0">
                            Off Duty
                          </span>
                        )}
                        {d.availability_status === 'unavailable' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-container-high text-on-surface-variant border border-border inline-flex items-center shrink-0">
                            Unavailable
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-on-surface-variant flex-wrap">
                        <span className="truncate">
                          {d.pincode ? `${d.pincode} · ` : ''}{d.district || d.city || '—'} · {d.state || '—'}
                        </span>
                        {d.phone && (
                          <span className="inline-flex items-center gap-1 shrink-0 font-mono text-[11px]">
                            <span className="material-symbols-outlined text-[13px]">call</span>
                            <span>{d.phone}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 self-center pl-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setCalendarDriver({ id: d.id, name: d.name || `Driver #${d.id}` });
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10 rounded-lg border border-primary/20 hover:border-primary/40 transition-all cursor-pointer whitespace-nowrap"
                        title="View driver's monthly shift & trip schedule"
                      >
                        <span className="material-symbols-outlined text-[15px]">calendar_month</span>
                        <span className="hidden xs:inline sm:inline">Monthly</span>
                      </button>
                    </div>
                </label>
              );
            })
          )}
        </div>

        {/* Schedule Conflict Warning */}
        {selectedDriver && selectedDriver.availability_status === 'booked' && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-start justify-between gap-2.5 text-xs text-rose-800 dark:text-rose-300">
            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-rose-600 shrink-0 mt-0.5">warning</span>
              <div>
                <p className="font-bold">Schedule Conflict Warning:</p>
                <p className="mt-0.5">
                  <strong>{selectedDriver.name}</strong> is already assigned to trip{' '}
                  <span className="font-mono font-bold underline">{selectedDriver.conflict_trip}</span> on this date/time. Assigning this driver may create an overlapping conflict.
                </p>
                <button
                  type="button"
                  onClick={() => setCalendarDriver({ id: selectedDriver.id, name: selectedDriver.name || `Driver #${selectedDriver.id}` })}
                  className="mt-2 flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-surface border border-rose-500/30 hover:bg-rose-500/10 text-rose-700 dark:text-rose-300 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">calendar_month</span>
                  <span>View Monthly Availability</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {selectedDriver && selectedDriver.availability_status === 'leave' && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-start justify-between gap-2.5 text-xs text-amber-800 dark:text-amber-300">
            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0 mt-0.5">event_busy</span>
              <div>
                <p className="font-bold">Driver On Leave:</p>
                <p className="mt-0.5 text-amber-700 dark:text-amber-300">
                  <strong>{selectedDriver.name}</strong> is recorded on leave for this order date. Please verify before dispatching.
                </p>
                <button
                  type="button"
                  onClick={() => setCalendarDriver({ id: selectedDriver.id, name: selectedDriver.name || `Driver #${selectedDriver.id}` })}
                  className="mt-2 flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-surface border border-amber-500/30 hover:bg-amber-500/10 text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">calendar_month</span>
                  <span>View Monthly Availability</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>

    <DriverCalendarModal
      isOpen={Boolean(calendarDriver)}
      driverId={calendarDriver?.id ?? null}
      driverName={calendarDriver?.name}
      onClose={() => setCalendarDriver(null)}
    />
  </>
  );
};
