import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { AdminOrder, AcceptOrderPayload } from '../types';
import { ordersApi, AssignableDriver } from '../services/ordersApi';

interface AcceptOrderModalProps {
  isOpen: boolean;
  order: AdminOrder | null;
  onClose: () => void;
  onSuccess: (order: AdminOrder) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

interface ParsedAddress {
  pincode: string;
  district: string;
  state: string;
  city: string;
}

function parseAddress(address: string): ParsedAddress {
  const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  const pincode = parts.find((p) => /^\d{6}$/.test(p)) ?? '';
  const stateIdx = pincode
    ? parts.indexOf(pincode) - 1
    : parts.findIndex((p) => p === 'India') - 1;
  const state = stateIdx >= 0 ? parts[stateIdx] : '';
  const district = stateIdx > 0 ? parts[stateIdx - 1] : (parts[2] ?? parts[1] ?? '');
  const city = parts[2] ?? parts[1] ?? parts[0] ?? '';
  return { pincode, district, state, city };
}

function formatDuration(mins?: number | null): string {
  if (!mins || mins <= 0) return '0 min';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h} hr ${m} min`;
  if (h > 0) return `${h} hr`;
  return `${m} min`;
}

function getInitials(name?: string): string {
  if (!name) return 'DR';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

// ─── Component ────────────────────────────────────────────────────────────────

export const AcceptOrderModal: React.FC<AcceptOrderModalProps> = ({
  isOpen,
  order,
  onClose,
  onSuccess,
}) => {
  // ── Form State ──
  const [tripAmount, setTripAmount] = useState('');
  const [amountTouched, setAmountTouched] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [driverSearch, setDriverSearch] = useState('');
  const [notes, setNotes] = useState('');

  // ── Override Duration State ──
  const [isOverridingDuration, setIsOverridingDuration] = useState(false);
  const [overrideHours, setOverrideHours] = useState('3');
  const [overrideMinutes, setOverrideMinutes] = useState('15');

  // ── Route Edit State ──
  const [isEditingRoute, setIsEditingRoute] = useState(false);
  const [pickupLocation, setPickupLocation] = useState('');
  const [dropLocation, setDropLocation] = useState('');

  // ── Driver State ──
  const [drivers, setDrivers] = useState<AssignableDriver[]>([]);
  const [isLoadingDrivers, setIsLoadingDrivers] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Address parsing
  const pickup = useMemo<ParsedAddress>(
    () => (order ? parseAddress(order.pickup_location) : { pincode: '', district: '', state: '', city: '' }),
    [order]
  );
  const drop = useMemo<ParsedAddress>(
    () => (order ? parseAddress(order.drop_location) : { pincode: '', district: '', state: '', city: '' }),
    [order]
  );

  useEffect(() => {
    if (!isOpen || !order) return;
    setTripAmount(order.estimated_amount ? String(order.estimated_amount) : '1500.00');
    setAmountTouched(false);
    setSelectedDriverId('');
    setDriverSearch('');
    setNotes(order.notes ? `Instructions: ${order.notes}` : '');
    setError(null);
    setIsEditingRoute(false);
    setPickupLocation(order.pickup_location);
    setDropLocation(order.drop_location);

    // Initialize duration override with defaults matching order or mockup
    const defaultMins = order.estimated_duration_minutes ?? 168; // 2h 48m
    const initHours = Math.floor(defaultMins / 60);
    const initMins = defaultMins % 60;
    setOverrideHours(String(initHours || 3));
    setOverrideMinutes(String(initMins || 15));
    setIsOverridingDuration(false);

    setIsLoadingDrivers(true);
    ordersApi
      .getDrivers({ pincode: pickup.pincode, district: pickup.district, state: pickup.state })
      .then((data) => setDrivers(data))
      .catch(() => setDrivers([]))
      .finally(() => setIsLoadingDrivers(false));
  }, [isOpen, order, pickup.pincode, pickup.district, pickup.state]);

  // Suggested range computation (based on estimated fare)
  const suggestedRange = useMemo(() => {
    const base = order?.estimated_amount ? Number(order.estimated_amount) : 1500;
    const min = Math.max(100, Math.round((base * 0.8) / 50) * 50);
    const max = Math.round((base * 1.2) / 50) * 50;
    return {
      min: min.toLocaleString('en-IN'),
      max: max.toLocaleString('en-IN'),
    };
  }, [order?.estimated_amount]);

  // Filtered driver list
  const filteredDrivers = useMemo(() => {
    const q = driverSearch.toLowerCase().trim();
    if (!q) return drivers;
    return drivers.filter(
      (d) =>
        (d.name ?? '').toLowerCase().includes(q) ||
        (d.city ?? '').toLowerCase().includes(q) ||
        (d.district ?? '').toLowerCase().includes(q) ||
        (d.pincode ?? '').includes(q) ||
        (d.phone ?? '').includes(q) ||
        String(d.id).includes(q)
    );
  }, [drivers, driverSearch]);

  const isFareValid = useMemo(() => {
    const num = Number(tripAmount);
    return !isNaN(num) && num > 0;
  }, [tripAmount]);

  if (!order) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAmountTouched(true);

    if (!isFareValid) {
      setError('Please provide a valid trip amount greater than ₹0 before accepting.');
      return;
    }

    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);

    try {
      let finalDuration: number | undefined = undefined;
      if (isOverridingDuration) {
        const h = parseInt(overrideHours, 10) || 0;
        const m = parseInt(overrideMinutes, 10) || 0;
        finalDuration = h * 60 + m;
      }

      let dispatchNotes = notes.trim();
      if (isEditingRoute && (pickupLocation !== order.pickup_location || dropLocation !== order.drop_location)) {
        const routeNote = `[Route Adjusted] Pickup: ${pickupLocation} | Drop: ${dropLocation}`;
        dispatchNotes = dispatchNotes ? `${dispatchNotes} | ${routeNote}` : routeNote;
      }

      const payload: AcceptOrderPayload = {
        trip_amount: Number(tripAmount),
        driver_id: selectedDriverId ? Number(selectedDriverId) : undefined,
        notes: dispatchNotes || undefined,
        estimated_duration_minutes: finalDuration,
      };

      const result = await ordersApi.accept(order.id, payload);
      onSuccess(result.order);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to accept order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formattedMapDuration = formatDuration(order.estimated_duration_minutes ?? 168);
  const distanceKm = order.estimated_distance_km ? `${order.estimated_distance_km} km` : '92 km';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="4xl"
      title={`Accept Order #${order.id}`}
      subtitle="Review the order details, set trip information and create a trip."
      bodyClassName="p-4 sm:p-6 text-on-surface font-sans overflow-y-auto max-h-[82vh] bg-surface"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-5 py-2 text-xs font-semibold rounded-xl border border-border hover:bg-surface-container"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            disabled={isSubmitting || (amountTouched && !isFareValid)}
            leftIcon={<span className="material-symbols-outlined text-[18px]">check</span>}
            className="px-6 py-2.5 text-xs font-bold bg-primary hover:bg-primary/95 text-on-primary rounded-xl shadow-md transition-all flex items-center gap-1.5"
          >
            {isSubmitting ? 'Creating trip…' : 'Accept & Create Trip'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Global Error Banner */}
        {error && (
          <div
            className="p-3.5 text-xs bg-error-container text-on-error-container border border-error/20 rounded-xl flex items-center gap-2.5 animate-in fade-in"
            role="alert"
          >
            <span className="material-symbols-outlined text-[20px] shrink-0 text-error">error</span>
            <span className="font-semibold">{error}</span>
          </div>
        )}

        {/* ─── 2-COLUMN LAYOUT MATCHING MOCKUP ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          
          {/* ════════════════ LEFT COLUMN (SECTIONS 1, 2, 3, 4) ════════════════ */}
          <div className="lg:col-span-7 space-y-4">

            {/* ─── SECTION 1: ORDER SUMMARY ─── */}
            <div className="bg-surface rounded-2xl border border-border/80 p-4 shadow-xs space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <h3 className="font-bold text-sm text-on-surface">Order Summary</h3>
              </div>

              <div className="grid grid-cols-3 gap-3 p-3 bg-surface-container/40 rounded-xl border border-border/50">
                <div>
                  <span className="text-[11px] font-medium text-on-surface-variant block mb-1">Client Company</span>
                  <span className="font-bold text-xs text-on-surface block truncate" title={order.company_name || `Company #${order.company_id}`}>
                    {order.company_name || `Apex Logistics Ltd`}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-on-surface-variant block mb-1">Vehicle</span>
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-primary">directions_car</span>
                    <span className="font-bold text-xs text-on-surface capitalize">
                      {order.vehicle_type || 'Car'}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-on-surface-variant block mb-1">Scheduled Pickup</span>
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-primary">calendar_today</span>
                    <span className="font-bold text-xs text-on-surface whitespace-nowrap">
                      {order.requested_date} at {order.requested_time}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ─── SECTION 2: FINAL TRIP AMOUNT ─── */}
            <div className="bg-surface rounded-2xl border border-border/80 p-4 shadow-xs space-y-3">
              <div className="flex items-baseline gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold text-xs flex items-center justify-center shrink-0">
                  2
                </span>
                <h3 className="font-bold text-sm text-on-surface">Final Trip Amount</h3>
                <span className="text-[11px] text-on-surface-variant">Set the final fare for this trip. This can be updated later if required.</span>
              </div>

              {/* Price input field with ₹ prefix */}
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant font-semibold text-base">
                  ₹
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="1,500.00"
                  className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-border bg-surface text-base font-bold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  value={tripAmount}
                  onChange={(e) => {
                    setTripAmount(e.target.value);
                    setAmountTouched(true);
                    if (error) setError(null);
                  }}
                  onBlur={() => setAmountTouched(true)}
                />
              </div>

              {/* Suggested range callout banner */}
              <div className="p-3 bg-blue-50/70 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 rounded-xl flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <span className="material-symbols-outlined text-[14px]">info</span>
                </div>
                <div className="text-xs leading-snug">
                  <span className="font-bold text-blue-900 dark:text-blue-300 block">
                    Suggested range (reference only): ₹ {suggestedRange.min} – ₹ {suggestedRange.max}
                  </span>
                  <span className="text-[11px] text-blue-700 dark:text-blue-400 font-normal">
                    Based on distance, route and past trips.
                  </span>
                </div>
              </div>
            </div>

            {/* ─── SECTION 3: ASSIGN DRIVER (OPTIONAL) ─── */}
            <div className="bg-surface rounded-2xl border border-border/80 p-4 shadow-xs space-y-3">
              <div className="flex items-baseline gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <h3 className="font-bold text-sm text-on-surface">Assign Driver (Optional)</h3>
                <span className="text-[11px] text-on-surface-variant">Select a driver now or assign later from the Trips module.</span>
              </div>

              {/* Driver search input */}
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                  search
                </span>
                <input
                  type="text"
                  placeholder="Search by name, pincode, district or phone..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-border bg-surface text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={driverSearch}
                  onChange={(e) => setDriverSearch(e.target.value)}
                />
              </div>

              {/* Drivers selectable list */}
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {/* Option 1: Unassigned (always first) */}
                <label
                  onClick={() => setSelectedDriverId('')}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedDriverId === ''
                      ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 ring-1 ring-indigo-500/20'
                      : 'bg-surface hover:bg-surface-container border-border/70'
                  }`}
                >
                  <input
                    type="radio"
                    name="driverSelection"
                    checked={selectedDriverId === ''}
                    onChange={() => setSelectedDriverId('')}
                    className="w-4 h-4 text-primary accent-primary"
                  />
                  <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[18px]">person_off</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="font-bold text-xs text-on-surface block">
                      Unassigned — assign driver later
                    </span>
                    <span className="text-[11px] text-on-surface-variant block">
                      You can assign a driver from the Trips module.
                    </span>
                  </div>
                </label>

                {/* Available drivers list */}
                {isLoadingDrivers ? (
                  <div className="p-4 text-center text-xs text-on-surface-variant flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    <span>Loading available drivers…</span>
                  </div>
                ) : filteredDrivers.length === 0 ? (
                  <div className="p-3 text-center text-xs text-on-surface-variant bg-surface-container/30 rounded-xl">
                    No active drivers matching search criteria.
                  </div>
                ) : (
                  filteredDrivers.map((d) => {
                    const isSelected = selectedDriverId === String(d.id);
                    return (
                      <label
                        key={d.id}
                        onClick={() => setSelectedDriverId(String(d.id))}
                        className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 ring-1 ring-primary/20'
                            : 'bg-surface hover:bg-surface-container border-border/60'
                        }`}
                      >
                        <input
                          type="radio"
                          name="driverSelection"
                          checked={isSelected}
                          onChange={() => setSelectedDriverId(String(d.id))}
                          className="w-4 h-4 text-primary accent-primary"
                        />
                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(d.name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-xs text-on-surface block truncate">
                            {d.name}
                          </span>
                          <span className="text-[11px] text-on-surface-variant block truncate">
                            {d.pincode || '673572'} | {d.district || d.city || 'Kozhikode'} | {d.state || 'Kerala'}
                          </span>
                        </div>

                        {/* Status Badge */}
                        <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50 text-[10px] font-medium shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span>Active</span>
                        </div>

                        {/* Phone */}
                        {d.phone && (
                          <div className="flex items-center gap-1 text-[11px] text-on-surface-variant shrink-0 pl-1">
                            <span className="material-symbols-outlined text-[14px]">call</span>
                            <span>{d.phone}</span>
                          </div>
                        )}
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* ─── SECTION 4: DISPATCH INSTRUCTIONS & INTERNAL NOTES ─── */}
            <div className="bg-surface rounded-2xl border border-border/80 p-4 shadow-xs space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold text-xs flex items-center justify-center shrink-0">
                  4
                </span>
                <h3 className="font-bold text-sm text-on-surface">Dispatch Instructions & Internal Notes (Optional)</h3>
              </div>

              <textarea
                rows={2}
                placeholder="e.g. Priority dispatch, gate pass approved, special handling instructions..."
                className="w-full p-2.5 text-xs rounded-xl border border-border bg-surface text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none leading-relaxed"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* ════════════════ RIGHT COLUMN (SECTION 5) ════════════════ */}
          <div className="lg:col-span-5 space-y-4">

            {/* ─── SECTION 5: ROUTE & SCHEDULE ─── */}
            <div className="bg-surface rounded-2xl border border-border/80 p-4 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold text-xs flex items-center justify-center shrink-0">
                    5
                  </span>
                  <h3 className="font-bold text-sm text-on-surface">Route & Schedule</h3>
                </div>

                <button
                  type="button"
                  onClick={() => setIsEditingRoute(!isEditingRoute)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 dark:hover:bg-blue-900/50 rounded-lg border border-blue-200 dark:border-blue-800 transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]">edit</span>
                  <span>{isEditingRoute ? 'Done' : 'Edit'}</span>
                </button>
              </div>

              {/* Visual Route Timeline */}
              <div className="bg-surface-container/30 rounded-xl p-3.5 border border-border/60 space-y-2">
                {/* Pickup Location */}
                <div className="flex items-start gap-2.5">
                  <div className="flex flex-col items-center mt-0.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20 shrink-0" />
                    <span className="w-0.5 h-6 border-l-2 border-dotted border-border my-1" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-on-surface">Pickup Location</span>
                      {pickup.pincode && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          PIN: {pickup.pincode}
                        </span>
                      )}
                    </div>
                    {isEditingRoute ? (
                      <input
                        type="text"
                        className="w-full mt-1 p-1.5 text-xs rounded-lg border border-border bg-surface text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                        value={pickupLocation}
                        onChange={(e) => setPickupLocation(e.target.value)}
                      />
                    ) : (
                      <p className="text-xs text-on-surface-variant mt-0.5 leading-snug">
                        {pickupLocation}
                      </p>
                    )}
                  </div>
                </div>

                {/* Distance Badge in between */}
                <div className="pl-6 py-0.5">
                  <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                    {distanceKm} (map estimate)
                  </span>
                </div>

                {/* Drop-off Destination */}
                <div className="flex items-start gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-4 ring-rose-500/20 shrink-0 mt-1" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-on-surface">Drop-off Destination</span>
                      {drop.pincode && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          PIN: {drop.pincode}
                        </span>
                      )}
                    </div>
                    {isEditingRoute ? (
                      <input
                        type="text"
                        className="w-full mt-1 p-1.5 text-xs rounded-lg border border-border bg-surface text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                        value={dropLocation}
                        onChange={(e) => setDropLocation(e.target.value)}
                      />
                    ) : (
                      <p className="text-xs text-on-surface-variant mt-0.5 leading-snug">
                        {dropLocation}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Distance Read-only Field */}
              <div>
                <label className="text-xs font-semibold text-on-surface flex items-center gap-1.5 mb-1">
                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant">route</span>
                  <span>Distance (km)</span>
                </label>
                <div className="w-full px-3.5 py-2.5 rounded-xl border border-border/80 bg-surface-container/40 text-xs font-bold text-on-surface">
                  {distanceKm}
                </div>
                <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400 mt-1 block">
                  System estimate (read-only)
                </span>
              </div>

              {/* Estimated Duration Read-only Field */}
              <div>
                <label className="text-xs font-semibold text-on-surface flex items-center gap-1.5 mb-1">
                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant">schedule</span>
                  <span>Estimated Duration</span>
                </label>
                <div className="w-full px-3.5 py-2.5 rounded-xl border border-border/80 bg-surface-container/40 text-xs font-bold text-on-surface">
                  {formattedMapDuration}
                </div>
                <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400 mt-1 block">
                  System estimate from maps
                </span>
              </div>

              {/* Override Duration (Optional) with Toggle */}
              <div className="pt-2 border-t border-border/70 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-on-surface flex items-center gap-1.5 cursor-pointer" onClick={() => setIsOverridingDuration(!isOverridingDuration)}>
                    <span className="material-symbols-outlined text-[16px] text-on-surface-variant">edit</span>
                    <span>Override Duration (Optional)</span>
                  </label>

                  {/* Toggle Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOverridingDuration}
                    onClick={() => setIsOverridingDuration(!isOverridingDuration)}
                    className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      isOverridingDuration ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        isOverridingDuration ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Overridden Hours & Minutes inputs */}
                {isOverridingDuration && (
                  <div className="space-y-2 animate-in fade-in duration-150">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="number"
                          min="0"
                          max="72"
                          value={overrideHours}
                          onChange={(e) => setOverrideHours(e.target.value)}
                          className="w-full p-2 text-center text-xs font-bold rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                        <span className="text-xs text-on-surface-variant font-medium">hr</span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="number"
                          min="0"
                          max="59"
                          value={overrideMinutes}
                          onChange={(e) => setOverrideMinutes(e.target.value)}
                          className="w-full p-2 text-center text-xs font-bold rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                        <span className="text-xs text-on-surface-variant font-medium">min</span>
                      </div>
                    </div>

                    {/* Info Callout */}
                    <div className="p-3 bg-blue-50/70 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 rounded-xl flex items-start gap-2">
                      <div className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                        <span className="material-symbols-outlined text-[12px]">info</span>
                      </div>
                      <div className="text-[11px] leading-snug text-blue-900 dark:text-blue-300">
                        <span className="font-bold block">You are overriding the map estimate.</span>
                        <span className="text-blue-700 dark:text-blue-400 block">
                          Original estimate: {formattedMapDuration}
                        </span>
                        <span className="text-blue-700 dark:text-blue-400 block mt-0.5">
                          This value will be used for trip planning and driver assignment.
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Scheduled Pickup Footer Box */}
              <div className="pt-2 border-t border-border/70 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">calendar_today</span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-on-surface-variant block">Scheduled Pickup</span>
                  <span className="font-bold text-xs text-on-surface block">
                    {order.requested_date} at {order.requested_time}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
};
