import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { ordersApi, AssignableDriver, TripInfo } from '../services/ordersApi';
import { AdminOrder } from '../types';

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
  const [drivers, setDrivers] = useState<AssignableDriver[]>([]);
  const [isLoadingDrivers, setIsLoadingDrivers] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    let list = drivers;
    if (proximityFilter !== 'all') {
      const targetScore = parseInt(proximityFilter, 10);
      list = list.filter((d) => getDriverProximity(d, pickup).score === targetScore);
    }
    const q = driverSearch.toLowerCase().trim();
    if (!q) return list;
    return list.filter(
      (d) =>
        (d.name ?? '').toLowerCase().includes(q) ||
        (d.city ?? '').toLowerCase().includes(q) ||
        (d.district ?? '').toLowerCase().includes(q) ||
        (d.pincode ?? '').includes(q) ||
        (d.phone ?? '').includes(q) ||
        String(d.id).includes(q),
    );
  }, [drivers, driverSearch, proximityFilter, pickup]);

  const handleSubmit = async () => {
    if (!trip || !selectedDriverId) {
      setError('Please select a driver to assign.');
      return;
    }
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const updated = await ordersApi.reassignDriver(trip.id, Number(selectedDriverId));
      if (!updated) throw new Error('Re-assignment failed. Please try again.');
      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to re-assign driver. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!order || !trip) return null;

  const currentDriverName = trip.driver_name || (trip.driver_id ? `Driver #${trip.driver_id}` : null);
  const isChanging = selectedDriverId !== '' && selectedDriverId !== String(trip.driver_id ?? '');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title={`Re-assign Driver — Trip #${trip.trip_number || trip.id}`}
      subtitle={`Order #${order.order_number || order.id} · ${order.pickup_location}`}
      bodyClassName="p-4 sm:p-5 text-on-surface font-sans"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            disabled={isSubmitting || !selectedDriverId}
            leftIcon={<span className="material-symbols-outlined text-[18px]">swap_horiz</span>}
            className="bg-primary hover:bg-primary/90 text-white"
          >
            {isSubmitting ? 'Assigning…' : isChanging ? 'Re-assign Driver' : 'Confirm Assignment'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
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
            {(['all', '0', '1', '2'] as const).map((tier) => {
              const labels: Record<string, string> = {
                all: `All (${drivers.length})`,
                '0': `Same area (${tierCounts.exact})`,
                '1': `Same district (${tierCounts.district})`,
                '2': `Same state (${tierCounts.state})`,
              };
              const activeClass: Record<string, string> = {
                all: 'bg-primary text-white border-primary shadow-xs',
                '0': 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
                '1': 'bg-primary text-white border-primary shadow-xs',
                '2': 'bg-sky-600 text-white border-sky-600 shadow-xs',
              };
              const inactiveClass: Record<string, string> = {
                all: 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high',
                '0': 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20',
                '1': 'bg-primary/10 text-primary border-primary/30 hover:bg-primary/20',
                '2': 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30 hover:bg-sky-500/20',
              };
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setProximityFilter(tier)}
                  className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold border transition-all cursor-pointer ${
                    proximityFilter === tier ? activeClass[tier] : inactiveClass[tier]
                  }`}
                >
                  {labels[tier]}
                </button>
              );
            })}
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
              return (
                <label
                  key={d.id}
                  onClick={() => setSelectedDriverId(String(d.id))}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-primary/10 dark:bg-primary/20 border-primary/40 ring-1 ring-primary/30'
                      : 'bg-surface dark:bg-surface-container hover:bg-surface-container-high/40 border-border'
                  }`}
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
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs text-on-surface truncate">{d.name}</span>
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
                      {/* Availability status */}
                      {d.availability_status === 'available' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          {d.shift_window ? `Available (${d.shift_window})` : 'Available'}
                        </span>
                      )}
                      {d.availability_status === 'booked' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20 inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          Booked {d.conflict_trip ? `(${d.conflict_trip})` : ''}
                        </span>
                      )}
                      {d.availability_status === 'leave' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          On Leave
                        </span>
                      )}
                      {d.availability_status === 'off_duty' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-surface-container-high text-on-surface-variant border border-border">
                          Off Duty
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-on-surface-variant block truncate">
                      {d.pincode ? `${d.pincode} · ` : ''}{d.district || d.city || '—'} · {d.state || '—'}
                    </span>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>Active</span>
                    </div>
                    {d.phone && (
                      <span className="text-[10px] text-on-surface-variant flex items-center gap-0.5">
                        <span className="material-symbols-outlined text-[12px]">call</span>
                        {d.phone}
                      </span>
                    )}
                  </div>
                </label>
              );
            })
          )}
        </div>

        {/* Availability Warning */}
        {selectedDriver && selectedDriver.availability_status === 'booked' && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-300">
            <span className="material-symbols-outlined text-[18px] text-rose-600 shrink-0 mt-0.5">warning</span>
            <div>
              <p className="font-bold">Schedule Conflict Warning:</p>
              <p className="mt-0.5 text-rose-700 dark:text-rose-300">
                {selectedDriver.name} is currently booked on trip{' '}
                <span className="font-mono font-bold underline">{selectedDriver.conflict_trip}</span> on this scheduled date. Reassigning to this driver may cause a schedule conflict.
              </p>
            </div>
          </div>
        )}

        {selectedDriver && selectedDriver.availability_status === 'leave' && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
            <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0 mt-0.5">event_busy</span>
            <div>
              <p className="font-bold">Driver On Leave:</p>
              <p className="mt-0.5 text-amber-700 dark:text-amber-300">
                {selectedDriver.name} is recorded on leave for this order date. Please verify before dispatching.
              </p>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
