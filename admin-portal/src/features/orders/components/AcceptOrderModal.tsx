import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { AdminOrder, AcceptOrderPayload } from '../types';
import { ordersApi, AssignableDriver } from '../services/ordersApi';
import { DriverCalendarModal } from '../../drivers/components/DriverCalendarModal';
import { PlacesAutocomplete, PlaceCoords } from '../../../components/common/PlacesAutocomplete';
import { fetchRouteEstimate } from '../services/routeEstimate.service';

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

function parseAddress(address?: string | null): ParsedAddress {
  if (!address) return { pincode: '', district: '', state: '', city: '' };

  const pinMatch = address.match(/\b\d{6}\b/);
  const pincode = pinMatch ? pinMatch[0] : '';

  const clean = address
    .replace(/\b\d{6}\b/g, '')
    .replace(/\bIndia\b/gi, '')
    .trim();

  const parts = clean
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  let state = '';
  let district = '';
  let city = '';

  if (parts.length >= 3) {
    state = parts[parts.length - 1];
    district = parts[parts.length - 2];
    city = parts[0];
  } else if (parts.length === 2) {
    state = parts[1];
    district = parts[0];
    city = parts[0];
  } else if (parts.length === 1) {
    district = parts[0];
    city = parts[0];
  }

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

/**
 * Calculates driver proximity relative to pickup location (Same area, Same district, Same state)
 */
function getDriverProximity(
  driver: AssignableDriver,
  pickup: ParsedAddress
): { label: string; className: string; score: number } {
  let score = typeof driver.proximity_score === 'number' ? driver.proximity_score : -1;

  if (score < 0 || score > 3) {
    const dPin = (driver.pincode || '').trim();
    const pPin = (pickup.pincode || '').trim();

    const dDist = (driver.district || driver.city || '').toLowerCase().trim();
    const pDist = (pickup.district || pickup.city || '').toLowerCase().trim();

    const dState = (driver.state || '').toLowerCase().trim();
    const pState = (pickup.state || '').toLowerCase().trim();

    if (pPin && dPin && pPin === dPin) {
      score = 0;
    } else if (pDist && dDist && (dDist.includes(pDist) || pDist.includes(dDist))) {
      score = 1;
    } else if (pState && dState && (dState.includes(pState) || pState.includes(dState))) {
      score = 2;
    } else {
      score = 3;
    }
  }

  if (score === 0) {
    return {
      score: 0,
      label: 'Same area',
      className:
        'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold',
    };
  }
  if (score === 1) {
    return {
      score: 1,
      label: 'Same district',
      className:
        'bg-primary/10 text-primary border border-primary/30 font-semibold',
    };
  }
  if (score === 2) {
    return {
      score: 2,
      label: 'Same state',
      className:
        'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/30 font-semibold',
    };
  }
  return {
    score: 3,
    label: 'Other zone',
    className:
      'bg-surface-container-high text-on-surface-variant border border-border',
  };
}

/**
 * Formats date and time into a clear, natural human string: "14 Oct 2026 at 12:35 PM"
 * Handles ISO timestamps ("2026-10-14T18:30:00.000Z"), SQL dates ("2026-10-14"), and times ("12:35:00")
 */
function formatHumanSchedule(dateVal?: string | Date | null, timeVal?: string | null): string {
  if (!dateVal) return 'Not scheduled';

  let dateObj: Date;

  if (dateVal instanceof Date) {
    dateObj = dateVal;
  } else if (typeof dateVal === 'string') {
    const trimmed = dateVal.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split('-').map(Number);
      dateObj = new Date(y, m - 1, d);
    } else {
      dateObj = new Date(trimmed);
    }
  } else {
    dateObj = new Date(dateVal);
  }

  if (isNaN(dateObj.getTime())) {
    return String(dateVal);
  }

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = dateObj.getDate();
  const month = months[dateObj.getMonth()];
  const year = dateObj.getFullYear();
  const dateFormatted = `${day} ${month} ${year}`;

  // Format time (e.g. "12:35" or "14:36:00" -> "12:35 PM" or "2:36 PM")
  let formattedTime = '';
  if (timeVal && typeof timeVal === 'string') {
    const match = timeVal.match(/^(\d{1,2}):(\d{2})/);
    if (match) {
      let h = parseInt(match[1], 10);
      const m = match[2];
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12;
      h = h ? h : 12;
      formattedTime = ` at ${h}:${m} ${ampm}`;
    }
  } else if (typeof dateVal === 'string' && dateVal.includes('T')) {
    const h = dateObj.getHours();
    const m = dateObj.getMinutes();
    if (h !== 0 || m !== 0) {
      const ampm = h >= 12 ? 'PM' : 'AM';
      const displayH = h % 12 || 12;
      const displayM = String(m).padStart(2, '0');
      formattedTime = ` at ${displayH}:${displayM} ${ampm}`;
    }
  }

  return `${dateFormatted}${formattedTime}`;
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
  const [debouncedDriverSearch, setDebouncedDriverSearch] = useState('');
  const [proximityFilter, setProximityFilter] = useState<'all' | '0' | '1' | '2'>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all');
  const [calendarDriver, setCalendarDriver] = useState<{ id: number; name: string } | null>(null);
  const [notes, setNotes] = useState('');

  // Debounce driver search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedDriverSearch(driverSearch);
    }, 250);
    return () => clearTimeout(timer);
  }, [driverSearch]);

  // ── Override Duration State ──
  const [isOverridingDuration, setIsOverridingDuration] = useState(false);
  const [overrideHours, setOverrideHours] = useState('3');
  const [overrideMinutes, setOverrideMinutes] = useState('15');

  // ── Override Distance State ──
  const [isOverridingDistance, setIsOverridingDistance] = useState(false);
  const [overrideDistanceKm, setOverrideDistanceKm] = useState('');

  // ── Route Edit State ──
  const [isEditingRoute, setIsEditingRoute] = useState(false);
  const [pickupLocation, setPickupLocation] = useState('');
  const [dropLocation, setDropLocation] = useState('');
  const [pickupCoords, setPickupCoords] = useState<PlaceCoords | null>(null);
  const [dropCoords, setDropCoords] = useState<PlaceCoords | null>(null);

  const isAdminCreatedOrder = order?.source === 'admin';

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
    setTripAmount('');
    setAmountTouched(false);
    setSelectedDriverId('');
    setDriverSearch('');
    setDebouncedDriverSearch('');
    setProximityFilter('all');
    setAvailabilityFilter('all');
    setNotes(order.notes ? `Instructions: ${order.notes}` : '');
    setError(null);
    setIsEditingRoute(false);
    setPickupLocation(order.pickup_location);
    setDropLocation(order.drop_location);
    setPickupCoords(null);
    setDropCoords(null);

    const defaultMins = order.estimated_duration_minutes ?? 168; // 2h 48m
    const initHours = Math.floor(defaultMins / 60);
    const initMins = defaultMins % 60;
    setOverrideHours(String(initHours || 3));
    setOverrideMinutes(String(initMins || 15));
    setIsOverridingDuration(false);

    setOverrideDistanceKm(order.estimated_distance_km ? String(order.estimated_distance_km) : '92');
    setIsOverridingDistance(false);

    // Extract clean date (YYYY-MM-DD) and time (HH:mm)
    const orderDate = order.requested_date || (order.scheduled_at ? order.scheduled_at.split('T')[0] : undefined);
    const orderTime = order.requested_time || undefined;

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
  }, [isOpen, order, pickup.pincode, pickup.district, pickup.state]);

  // Auto-recalculate route estimate when pickup or drop locations are edited via PlacesAutocomplete
  useEffect(() => {
    if (!isEditingRoute) return;
    const pickupStr = pickupLocation.trim();
    const dropStr = dropLocation.trim();

    if (pickupStr.length < 5 || dropStr.length < 5) return;

    const timer = setTimeout(async () => {
      try {
        const result = await fetchRouteEstimate(pickupStr, dropStr, { pickupCoords, dropCoords });
        if (result) {
          setOverrideDistanceKm(String(result.distance_km));
          const hrs = Math.floor(result.duration_minutes / 60);
          const mins = result.duration_minutes % 60;
          setOverrideHours(String(hrs));
          setOverrideMinutes(String(mins));
        }
      } catch (err) {
        console.warn('[AcceptOrderModal] Route estimate recalculation failed:', err);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [pickupLocation, dropLocation, pickupCoords, dropCoords, isEditingRoute]);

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

  // Drivers proximity tier counts
  const tierCounts = useMemo(() => {
    let exact = 0;
    let district = 0;
    let state = 0;
    drivers.forEach((d) => {
      const p = getDriverProximity(d, pickup);
      if (p.score === 0) exact++;
      else if (p.score === 1) district++;
      else if (p.score === 2) state++;
    });
    return { exact, district, state };
  }, [drivers, pickup]);

  const countAvailable = useMemo(() => {
    return drivers.filter((d) => d.availability_status === 'available').length;
  }, [drivers]);

  const selectedDriver = useMemo(() => {
    return drivers.find((d) => String(d.id) === selectedDriverId);
  }, [drivers, selectedDriverId]);

  // Filtered driver list with Tiered Availability Sorting
  const filteredDrivers = useMemo(() => {
    let list = [...drivers];

    if (availabilityFilter === 'available') {
      list = list.filter((d) => d.availability_status === 'available');
    }

    if (proximityFilter !== 'all') {
      const targetScore = parseInt(proximityFilter, 10);
      list = list.filter((d) => getDriverProximity(d, pickup).score === targetScore);
    }

    const q = debouncedDriverSearch.toLowerCase().trim();
    if (q) {
      list = list.filter(
        (d) =>
          (d.name ?? '').toLowerCase().includes(q) ||
          (d.city ?? '').toLowerCase().includes(q) ||
          (d.district ?? '').toLowerCase().includes(q) ||
          (d.pincode ?? '').includes(q) ||
          (d.phone ?? '').includes(q) ||
          String(d.id).includes(q)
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
  }, [drivers, availabilityFilter, proximityFilter, debouncedDriverSearch, pickup]);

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
        const duration = h * 60 + m;
        if (duration < 1) {
          setError('Estimated trip duration must be at least 1 minute.');
          setIsSubmitting(false);
          return;
        }
        finalDuration = duration;
      }

      let finalDistance: number | undefined = undefined;
      if (isOverridingDistance) {
        const d = parseFloat(overrideDistanceKm);
        if (isNaN(d) || d < 0) {
          setError('Estimated distance must be a valid number of 0 km or more.');
          setIsSubmitting(false);
          return;
        }
        finalDistance = d;
      }

      let dispatchNotes = notes.trim();
      const hasRouteChanged = isAdminCreatedOrder && isEditingRoute && (pickupLocation !== order.pickup_location || dropLocation !== order.drop_location);
      if (hasRouteChanged) {
        const routeNote = `[Route Adjusted] Pickup: ${pickupLocation} | Drop: ${dropLocation}`;
        dispatchNotes = dispatchNotes ? `${dispatchNotes} | ${routeNote}` : routeNote;
      }

      const payload: AcceptOrderPayload = {
        trip_amount: Number(tripAmount),
        driver_id: selectedDriverId ? Number(selectedDriverId) : undefined,
        notes: dispatchNotes || undefined,
        estimated_duration_minutes: finalDuration,
        estimated_distance_km: finalDistance,
        pickup_location: hasRouteChanged ? pickupLocation.trim() : undefined,
        drop_location: hasRouteChanged ? dropLocation.trim() : undefined,
      };

      const result = await ordersApi.accept(order.order_number || order.id, payload);
      onSuccess(result.order);
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        const msg = err.message;
        if (msg.includes('estimated_duration_minutes') || (msg.toLowerCase().includes('duration') && msg.includes('1'))) {
          setError('Estimated trip duration must be at least 1 minute.');
        } else {
          setError(msg);
        }
      } else {
        setError('Failed to accept order. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const formattedMapDuration = formatDuration(order.estimated_duration_minutes ?? 168);
  const distanceKm = order.estimated_distance_km ? `${order.estimated_distance_km} km` : '92 km';
  const humanScheduledPickup = formatHumanSchedule(
    order.scheduled_at || order.requested_date,
    order.requested_time
  );

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="4xl"
      title={`Accept Order #${order.order_number || order.id}`}
      subtitle="Review the order details, set trip information and create a trip."
      bodyClassName="p-4 sm:p-5 text-on-surface font-sans bg-surface-dim/40 dark:bg-surface-container-lowest/50"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-5 py-2 text-xs font-semibold rounded-xl border border-border bg-surface hover:bg-surface-container-high text-on-surface transition-colors cursor-pointer"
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
            className="px-6 py-2.5 text-xs font-bold bg-primary hover:bg-primary/90 text-white rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
          >
            {isSubmitting ? 'Creating trip…' : 'Accept & Create Trip'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          
          {/* ════════════════ LEFT COLUMN (SECTIONS 1, 2, 3, 4) ════════════════ */}
          <div className="lg:col-span-7 space-y-4">

            {/* ─── SECTION 1: ORDER SUMMARY ─── */}
            <div className="bg-surface dark:bg-surface-container rounded-2xl border border-border p-4 shadow-xs space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-primary/10 dark:bg-primary/20 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <h3 className="font-bold text-sm text-on-surface">Order Summary</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3 bg-surface-container-high/60 dark:bg-surface-container-high rounded-xl border border-border items-center">
                <div className="sm:col-span-4 min-w-0">
                  <span className="text-[11px] font-medium text-on-surface-variant block mb-1">Client Company</span>
                  <span className="font-bold text-xs text-on-surface block truncate" title={order.company_name || `Company #${order.company_id}`}>
                    {order.company_name || `Apex Logistics Ltd`}
                  </span>
                </div>

                <div className="sm:col-span-3 min-w-0">
                  <span className="text-[11px] font-medium text-on-surface-variant block mb-1">Vehicle</span>
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-primary shrink-0">directions_car</span>
                    <span className="font-bold text-xs text-on-surface capitalize truncate" title={order.vehicle_type || 'Car'}>
                      {order.vehicle_type || 'Car'}
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-5 min-w-0">
                  <span className="text-[11px] font-medium text-on-surface-variant block mb-1">Scheduled Pickup</span>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="material-symbols-outlined text-[18px] text-primary shrink-0">calendar_today</span>
                    <span className="font-bold text-xs text-on-surface truncate" title={humanScheduledPickup}>
                      {humanScheduledPickup}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ─── SECTION 2: FINAL TRIP AMOUNT ─── */}
            <div className="bg-surface dark:bg-surface-container rounded-2xl border border-border p-4 shadow-xs space-y-3">
              <div className="flex items-baseline gap-2">
                <span className="w-6 h-6 rounded-full bg-primary/10 dark:bg-primary/20 text-primary font-bold text-xs flex items-center justify-center shrink-0">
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
                  placeholder={order.estimated_amount ? String(order.estimated_amount) : 'Enter trip fare'}
                  className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-border bg-surface dark:bg-surface-container-lowest text-base font-bold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  value={tripAmount}
                  onChange={(e) => {
                    setTripAmount(e.target.value);
                    setAmountTouched(true);
                    if (error) setError(null);
                  }}
                  onBlur={() => setAmountTouched(true)}
                />
              </div>

              {order.estimated_amount && !tripAmount && (
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className="text-[11px] text-on-surface-variant">
                    System estimate: <span className="font-semibold text-on-surface">₹{Number(order.estimated_amount).toLocaleString('en-IN')}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setTripAmount(String(order.estimated_amount));
                      setAmountTouched(true);
                      if (error) setError(null);
                    }}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Use Estimated Fare (₹{Number(order.estimated_amount).toLocaleString('en-IN')})
                  </button>
                </div>
              )}

              {/* Suggested range callout banner - High Contrast & Palette Consistent */}
              <div className="p-3 bg-[#eff6ff] dark:bg-[#172554]/60 border border-[#bfdbfe] dark:border-[#1e40af]/60 rounded-xl flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-[#2563eb] dark:bg-[#3b82f6] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                  <span className="material-symbols-outlined text-[14px]">info</span>
                </div>
                <div className="text-xs leading-snug">
                  <span className="font-bold text-[#1e3a8a] dark:text-[#dbeafe] block">
                    Suggested range (reference only): ₹ {suggestedRange.min} – ₹ {suggestedRange.max}
                  </span>
                  <span className="text-[11px] text-[#1d4ed8] dark:text-[#93c5fd] font-medium block mt-0.5">
                    Based on distance, route and past trips.
                  </span>
                </div>
              </div>
            </div>

            {/* ─── SECTION 3: ASSIGN DRIVER (OPTIONAL) ─── */}
            <div className="bg-surface dark:bg-surface-container rounded-2xl border border-border p-4 shadow-xs space-y-3">
              <div className="flex items-baseline gap-2">
                <span className="w-6 h-6 rounded-full bg-primary/10 dark:bg-primary/20 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <h3 className="font-bold text-sm text-on-surface">Assign Driver (Optional)</h3>
                <span className="text-[11px] text-on-surface-variant">Select a driver now or assign later from the Trips module.</span>
              </div>

              {/* Search + Proximity Filter Chips */}
              <div className="space-y-2">
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                    search
                  </span>
                  <input
                    type="text"
                    placeholder="Search by name, pincode, district or phone..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-border bg-surface dark:bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    value={driverSearch}
                    onChange={(e) => setDriverSearch(e.target.value)}
                  />
                </div>

                {/* Filter Pills */}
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
                        : 'bg-surface dark:bg-surface-container hover:bg-surface-container-high text-on-surface-variant border-border'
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
                        : 'bg-surface dark:bg-surface-container hover:bg-surface-container-high text-on-surface-variant border-border'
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

              {/* Drivers selectable list */}
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {/* Option 1: Unassigned (always first) */}
                <label
                  onClick={() => setSelectedDriverId('')}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedDriverId === ''
                      ? 'bg-primary/10 dark:bg-primary/20 border-primary/40 ring-1 ring-primary/30'
                      : 'bg-surface dark:bg-surface-container hover:bg-surface-container-high/40 border-border'
                  }`}
                >
                  <input
                    type="radio"
                    name="driverSelection"
                    checked={selectedDriverId === ''}
                    onChange={() => setSelectedDriverId('')}
                    className="w-4 h-4 text-primary accent-primary"
                  />
                  <div className="w-8 h-8 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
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

                {/* Available drivers list with Proximity Badges */}
                {isLoadingDrivers ? (
                  <div className="p-4 text-center text-xs text-on-surface-variant flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    <span>Loading available drivers…</span>
                  </div>
                ) : filteredDrivers.length === 0 ? (
                  <div className="p-3 text-center text-xs text-on-surface-variant bg-surface-container-high/30 rounded-xl">
                    No active drivers matching search criteria.
                  </div>
                ) : (
                  filteredDrivers.map((d) => {
                    const isSelected = selectedDriverId === String(d.id);
                    const proximity = getDriverProximity(d, pickup);
                    const isTier3 =
                      d.availability_status === 'booked' ||
                      d.availability_status === 'leave' ||
                      d.availability_status === 'unavailable';
                    return (
                      <label
                        key={d.id}
                        onClick={() => setSelectedDriverId(String(d.id))}
                        className={`flex items-start sm:items-center gap-2.5 sm:gap-3 p-2.5 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-primary/10 dark:bg-primary/20 border-primary/40 ring-1 ring-primary/30'
                            : 'bg-surface dark:bg-surface-container hover:bg-surface-container-high/40 border-border'
                        } ${isTier3 && !isSelected ? 'opacity-70 hover:opacity-100' : ''}`}
                      >
                        <div className="flex items-center gap-2 shrink-0 pt-0.5 sm:pt-0">
                          <input
                            type="radio"
                            name="driverSelection"
                            checked={isSelected}
                            onChange={() => setSelectedDriverId(String(d.id))}
                            className="w-4 h-4 text-primary accent-primary cursor-pointer"
                          />
                          <div className="w-8 h-8 rounded-full bg-surface-container-high text-on-surface-variant font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(d.name)}
                          </div>
                        </div>

                        <div className="flex-1 min-w-0 space-y-1">
                          {/* Driver Name & Badges Row (never overlap, wraps neatly) */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-xs text-on-surface block truncate max-w-[140px] sm:max-w-none">
                              {d.name}
                            </span>

                            {/* Proximity Tier Badge */}
                            {proximity.score <= 2 && (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-tight shrink-0 shadow-xs ${proximity.className}`}>
                                {proximity.label}
                              </span>
                            )}

                            {/* Real-time Status Badge */}
                            {d.availability_status === 'available' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 inline-flex items-center gap-1 shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                <span>Available {d.shift_window ? `(${d.shift_window})` : ''}</span>
                              </span>
                            )}
                            {d.availability_status === 'booked' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 inline-flex items-center gap-1 shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                <span>Booked {d.conflict_trip ? `(${d.conflict_trip})` : ''}</span>
                              </span>
                            )}
                            {d.availability_status === 'leave' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center gap-1 shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                <span>On Leave</span>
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

                          {/* Location & Phone Line */}
                          <div className="flex items-center gap-2 text-[11px] text-on-surface-variant flex-wrap">
                            <span className="truncate">
                              {d.pincode ? `${d.pincode} · ` : ''}{d.district || d.city || 'Kozhikode'} · {d.state || 'Kerala'}
                            </span>
                            {d.phone && (
                              <span className="inline-flex items-center gap-1 shrink-0 font-mono text-[11px]">
                                <span className="material-symbols-outlined text-[13px]">call</span>
                                <span>{d.phone}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Monthly Availability Button */}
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

              {/* Schedule Conflict Safety Warning Banner */}
              {selectedDriver && selectedDriver.availability_status === 'booked' && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-start justify-between gap-2.5 text-xs text-rose-800 dark:text-rose-300">
                  <div className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-[18px] text-rose-600 shrink-0 mt-0.5">warning</span>
                    <div>
                      <p className="font-bold">Schedule Conflict Warning:</p>
                      <p className="mt-0.5">
                        <strong>{selectedDriver.name}</strong> is already assigned to trip{' '}
                        <span className="font-mono font-bold underline">{selectedDriver.conflict_trip}</span> on this date/time. 
                        Assigning this driver may create an overlapping conflict.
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
                        <strong>{selectedDriver.name}</strong> is recorded on leave for this scheduled date. Please verify driver availability before proceeding.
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

            {/* ─── SECTION 4: DISPATCH INSTRUCTIONS & INTERNAL NOTES ─── */}
            <div className="bg-surface dark:bg-surface-container rounded-2xl border border-border p-4 shadow-xs space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary/10 dark:bg-primary/20 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                  4
                </span>
                <h3 className="font-bold text-sm text-on-surface">Dispatch Instructions & Internal Notes (Optional)</h3>
              </div>

              <textarea
                rows={2}
                placeholder="e.g. Priority dispatch, gate pass approved, special handling instructions..."
                className="w-full p-2.5 text-xs rounded-xl border border-border bg-surface dark:bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none leading-relaxed"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* ════════════════ RIGHT COLUMN (SECTION 5) ════════════════ */}
          <div className="lg:col-span-5 space-y-4">

            {/* ─── SECTION 5: ROUTE & SCHEDULE ─── */}
            <div className="bg-surface dark:bg-surface-container rounded-2xl border border-border p-4 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-primary/10 dark:bg-primary/20 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                    5
                  </span>
                  <h3 className="font-bold text-sm text-on-surface">Route & Schedule</h3>
                </div>

                {isAdminCreatedOrder ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingRoute(!isEditingRoute)}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-primary bg-primary/10 hover:bg-primary/15 rounded-lg border border-primary/20 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">{isEditingRoute ? 'check' : 'edit'}</span>
                    <span>{isEditingRoute ? 'Done' : 'Edit'}</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-md border border-border">
                    <span className="material-symbols-outlined text-[13px] text-outline">lock</span>
                    Client Order (Route Locked)
                  </span>
                )}
              </div>

              {/* Visual Route Timeline */}
              <div className="bg-surface-container-high/40 dark:bg-surface-container-high/60 rounded-xl p-3.5 border border-border space-y-2">
                {/* Pickup Location */}
                <div className="flex items-start gap-2.5">
                  <div className="flex flex-col items-center mt-0.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20 shrink-0" />
                    <span className="w-0.5 h-6 border-l-2 border-dotted border-border my-1" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-xs text-on-surface">Pickup Location</span>
                      {pickup.pincode && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-surface-container text-on-surface border border-border">
                          PIN: {pickup.pincode}
                        </span>
                      )}
                    </div>
                    {isEditingRoute ? (
                      <PlacesAutocomplete
                        id="accept-order-pickup-autocomplete"
                        hideLabel
                        pinType="pickup"
                        placeholder="Search pickup address suggestions…"
                        value={pickupLocation}
                        onChange={(addr, coords) => {
                          setPickupLocation(addr);
                          setPickupCoords(coords || null);
                        }}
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
                  <span className="inline-block text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant border border-border">
                    {distanceKm} (map estimate)
                  </span>
                </div>

                {/* Drop-off Destination */}
                <div className="flex items-start gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-4 ring-rose-500/20 shrink-0 mt-1" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-xs text-on-surface">Drop-off Destination</span>
                      {drop.pincode && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-surface-container text-on-surface border border-border">
                          PIN: {drop.pincode}
                        </span>
                      )}
                    </div>
                    {isEditingRoute ? (
                      <PlacesAutocomplete
                        id="accept-order-drop-autocomplete"
                        hideLabel
                        pinType="drop"
                        placeholder="Search drop-off destination suggestions…"
                        value={dropLocation}
                        onChange={(addr, coords) => {
                          setDropLocation(addr);
                          setDropCoords(coords || null);
                        }}
                      />
                    ) : (
                      <p className="text-xs text-on-surface-variant mt-0.5 leading-snug">
                        {dropLocation}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Distance Field with System Estimate & Override */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-on-surface flex items-center gap-1.5 cursor-pointer" onClick={() => setIsOverridingDistance(!isOverridingDistance)}>
                    <span className="material-symbols-outlined text-[16px] text-on-surface-variant">route</span>
                    <span>Distance (km)</span>
                  </label>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOverridingDistance}
                    onClick={() => setIsOverridingDistance(!isOverridingDistance)}
                    className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      isOverridingDistance ? 'bg-primary' : 'bg-surface-container-highest'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        isOverridingDistance ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {isOverridingDistance ? (
                  <div className="space-y-1 animate-in fade-in duration-150">
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        placeholder={order.estimated_distance_km ? String(order.estimated_distance_km) : '0'}
                        value={overrideDistanceKm}
                        onChange={(e) => setOverrideDistanceKm(e.target.value)}
                        className="w-full pl-3.5 pr-10 py-2 text-xs font-bold rounded-xl border border-border bg-surface dark:bg-surface-container-lowest text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant font-medium pointer-events-none">km</span>
                    </div>
                    <span className="text-[10px] font-medium text-primary block">
                      Admin distance override active
                    </span>
                  </div>
                ) : (
                  <div>
                    <div className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface-container-low dark:bg-surface-container-lowest text-xs font-bold text-on-surface">
                      {distanceKm}
                    </div>
                    <span className="text-[10px] font-medium text-primary mt-1 block">
                      System estimate (toggle to override)
                    </span>
                  </div>
                )}
              </div>

              {/* Estimated Duration Field with System Estimate & Override */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-on-surface flex items-center gap-1.5 cursor-pointer" onClick={() => setIsOverridingDuration(!isOverridingDuration)}>
                    <span className="material-symbols-outlined text-[16px] text-on-surface-variant">schedule</span>
                    <span>Estimated Duration</span>
                  </label>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOverridingDuration}
                    onClick={() => setIsOverridingDuration(!isOverridingDuration)}
                    className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      isOverridingDuration ? 'bg-primary' : 'bg-surface-container-highest'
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

                {isOverridingDuration ? (
                  <div className="space-y-1 animate-in fade-in duration-150">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type="number"
                          min="0"
                          max="72"
                          value={overrideHours}
                          onChange={(e) => setOverrideHours(e.target.value)}
                          className="w-full pl-3.5 pr-8 py-2 text-xs font-bold rounded-xl border border-border bg-surface dark:bg-surface-container-lowest text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant font-medium pointer-events-none">hr</span>
                      </div>
                      <div className="relative flex-1">
                        <input
                          type="number"
                          min="0"
                          max="59"
                          value={overrideMinutes}
                          onChange={(e) => setOverrideMinutes(e.target.value)}
                          className="w-full pl-3.5 pr-8 py-2 text-xs font-bold rounded-xl border border-border bg-surface dark:bg-surface-container-lowest text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant font-medium pointer-events-none">min</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium text-primary block">
                      Admin duration override active
                    </span>
                  </div>
                ) : (
                  <div>
                    <div className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface-container-low dark:bg-surface-container-lowest text-xs font-bold text-on-surface">
                      {formattedMapDuration}
                    </div>
                    <span className="text-[10px] font-medium text-primary mt-1 block">
                      System estimate (toggle to override)
                    </span>
                  </div>
                )}
              </div>

              {/* Scheduled Pickup Footer Box */}
              <div className="pt-2 border-t border-border flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">calendar_today</span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-on-surface-variant block">Scheduled Pickup</span>
                  <span className="font-bold text-xs text-on-surface block">
                    {humanScheduledPickup}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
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
