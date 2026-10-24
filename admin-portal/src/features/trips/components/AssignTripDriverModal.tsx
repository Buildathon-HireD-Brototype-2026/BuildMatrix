import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { tripsApi } from '../services/tripsApi';
import { AdminTrip } from '../types';
import { AssignableDriver } from '../services/tripsApi';
import { DriverCalendarModal } from '../../drivers/components/DriverCalendarModal';

interface AssignTripDriverModalProps {
  isOpen: boolean;
  trip: AdminTrip | null;
  onClose: () => void;
  onSuccess: (trip: AdminTrip) => void;
}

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
  if (score === 0) {
    return {
      score: 0,
      label: 'Same area',
      className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold',
    };
  }
  if (score === 1) {
    return {
      score: 1,
      label: 'Same district',
      className: 'bg-primary/10 text-primary border border-primary/30 font-semibold',
    };
  }
  if (score === 2) {
    return {
      score: 2,
      label: 'Same state',
      className: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/30 font-semibold',
    };
  }
  return {
    score: 3,
    label: 'Other zone',
    className: 'bg-surface-container-high text-on-surface-variant border border-border',
  };
}

export const AssignTripDriverModal: React.FC<AssignTripDriverModalProps> = ({
  isOpen,
  trip,
  onClose,
  onSuccess,
}) => {
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  const [driverSearch, setDriverSearch] = useState('');
  const [proximityFilter, setProximityFilter] = useState<'all' | '0' | '1' | '2'>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all');
  const [calendarDriver, setCalendarDriver] = useState<{ id: number; name: string } | null>(null);
  const [drivers, setDrivers] = useState<AssignableDriver[]>([]);
  const [isLoadingDrivers, setIsLoadingDrivers] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [allowEmergency, setAllowEmergency] = useState(false);
  const [emergencyReason, setEmergencyReason] = useState('');

  const isTripOngoing = trip?.status === 'ongoing';

  const pickup = useMemo<ParsedAddress>(
    () => (trip ? parseAddress(trip.pickup_location || trip.origin) : { pincode: '', district: '', state: '', city: '' }),
    [trip],
  );

  useEffect(() => {
    if (!isOpen) return;
    setSelectedDriverId(trip?.driver_id ? String(trip.driver_id) : '');
    setDriverSearch('');
    setProximityFilter('all');
    setAvailabilityFilter('all');
    setNotes(trip?.notes || '');
    setAllowEmergency(false);
    setEmergencyReason('');
    setError(null);

    setIsLoadingDrivers(true);
    const tripDate = trip?.requested_date || (trip?.scheduled_at ? trip.scheduled_at.split('T')[0] : undefined);
    const tripTime = trip?.requested_time || undefined;

    tripsApi
      .getDrivers({
        pincode: pickup.pincode,
        district: pickup.district,
        state: pickup.state,
        date: tripDate,
        time: tripTime,
      })
      .then((data) => setDrivers(data))
      .catch((err) => {
        console.error('Failed to load drivers for trip assignment:', err);
        setError('Failed to fetch drivers list. Please retry.');
      })
      .finally(() => setIsLoadingDrivers(false));
  }, [isOpen, trip, pickup]);

  const countAvailable = useMemo(() => {
    return drivers.filter((d) => d.availability_status === 'available').length;
  }, [drivers]);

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

  const scoredDrivers = useMemo(() => {
    return drivers.map((d) => ({
      ...d,
      proximity: getDriverProximity(d, pickup),
    }));
  }, [drivers, pickup]);

  const filteredDrivers = useMemo(() => {
    let list = scoredDrivers;

    if (availabilityFilter === 'available') {
      list = list.filter((d) => d.availability_status === 'available');
    }

    if (proximityFilter !== 'all') {
      const targetScore = parseInt(proximityFilter, 10);
      list = list.filter((d) => d.proximity.score <= targetScore);
    }
    if (driverSearch.trim()) {
      const q = driverSearch.toLowerCase();
      list = list.filter(
        (d) =>
          (d.name || '').toLowerCase().includes(q) ||
          (d.phone || '').toLowerCase().includes(q) ||
          (d.license_number || '').toLowerCase().includes(q) ||
          (d.city || '').toLowerCase().includes(q) ||
          (d.district || '').toLowerCase().includes(q),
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

    const sorted = [...list].sort((a, b) => {
      const tierA = getAvailTier(a.availability_status);
      const tierB = getAvailTier(b.availability_status);
      if (tierA !== tierB) return tierA - tierB;
      if (a.proximity.score !== b.proximity.score) return a.proximity.score - b.proximity.score;
      return (a.name || '').localeCompare(b.name || '');
    });

    return sorted;
  }, [scoredDrivers, availabilityFilter, proximityFilter, driverSearch]);

  const selectedDriver = useMemo(
    () => scoredDrivers.find((d) => String(d.id) === selectedDriverId),
    [scoredDrivers, selectedDriverId],
  );

  const isCurrentDriver = trip?.driver_id && String(trip.driver_id) === selectedDriverId;
  const isReassignment = Boolean(trip?.driver_id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;
    if (!selectedDriverId) {
      setError('Please select a driver to assign to this trip.');
      return;
    }
    if (isCurrentDriver) {
      setError('Selected driver is already assigned to this trip.');
      return;
    }
    if (isTripOngoing && !allowEmergency) {
      setError('Driver reassignment is not allowed once the trip has started unless explicitly supported by business rules.');
      return;
    }
    if (isTripOngoing && allowEmergency && !emergencyReason.trim() && !notes.trim()) {
      setError('A documented reason or notes is required for emergency mid-trip driver reassignment.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const targetTripIdentifier = trip.trip_number || trip.id;
      const updated = await tripsApi.assignDriver(targetTripIdentifier, Number(selectedDriverId), notes, {
        allow_ongoing_reassignment: isTripOngoing ? allowEmergency : undefined,
        reassignment_reason: isTripOngoing ? emergencyReason.trim() : undefined,
      });
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      console.error('Failed to assign driver:', err);
      setError(err?.response?.data?.message || err?.message || 'Failed to assign driver. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !trip) return null;

  const tripRef = trip.trip_number || `TRP-${trip.id}`;

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isTripOngoing
          ? `Emergency Reassign Driver · ${tripRef}`
          : isReassignment
          ? `Reassign Driver · ${tripRef}`
          : `Assign Driver · ${tripRef}`
      }
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-error/10 border border-error/30 rounded-lg flex items-start gap-2 text-error text-xs sm:text-sm">
            <span className="material-symbols-outlined text-base mt-0.5 shrink-0">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* Ongoing Trip Warning Banner */}
        {isTripOngoing && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-2.5">
            <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300 font-bold">
              <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">lock</span>
              <span>Trip In Transit (Driver Reassignment Restricted)</span>
            </div>
            <p className="text-on-surface-variant">
              This trip is already in transit. Standard driver reassignment is prohibited once a trip begins. Mid-transit reassignment is only allowed under explicit business rule exceptions (e.g. vehicle breakdown or medical relief).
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
                  Documented Emergency Reason *
                </label>
                <textarea
                  value={emergencyReason}
                  onChange={(e) => setEmergencyReason(e.target.value)}
                  placeholder="State the justification for mid-transit driver reassignment..."
                  rows={2}
                  className="w-full text-xs p-2 rounded-lg border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            )}
          </div>
        )}

        {/* Trip Summary Card */}
        <div className="bg-surface-container/60 dark:bg-surface-container/40 p-3.5 rounded-xl border border-border space-y-2 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-primary tracking-wide">{tripRef}</span>
              {trip.order_number && (
                <span className="text-[11px] font-mono text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded border border-border">
                  Order: {trip.order_number}
                </span>
              )}
            </div>
            {trip.company_name && (
              <span className="text-xs text-on-surface-variant font-medium">
                {trip.company_name}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs text-on-surface-variant">
            <div className="flex items-start gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-emerald-600 mt-0.5 shrink-0">trip_origin</span>
              <span className="line-clamp-2"><strong className="text-on-surface">Pickup:</strong> {trip.pickup_location || trip.origin || '—'}</span>
            </div>
            <div className="flex items-start gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-rose-500 mt-0.5 shrink-0">location_on</span>
              <span className="line-clamp-2"><strong className="text-on-surface">Drop:</strong> {trip.drop_location || trip.destination || '—'}</span>
            </div>
          </div>
        </div>

        {/* Proximity & Driver Search Filters */}
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-on-surface-variant text-[18px]">
                search
              </span>
              <input
                type="text"
                value={driverSearch}
                onChange={(e) => setDriverSearch(e.target.value)}
                placeholder="Search drivers by name, phone, license..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-surface-container dark:bg-surface-container/50 border border-border rounded-lg text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAvailabilityFilter('all');
                  setProximityFilter('all');
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                  availabilityFilter === 'all' && proximityFilter === 'all'
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant border border-border'
                }`}
              >
                All ({drivers.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setAvailabilityFilter((prev) => (prev === 'available' ? 'all' : 'available'));
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                  availabilityFilter === 'available'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20'
                }`}
              >
                🟢 Available ({countAvailable})
              </button>
              <button
                type="button"
                onClick={() => setProximityFilter(proximityFilter === '0' ? 'all' : '0')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                  proximityFilter === '0'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant border border-border'
                }`}
              >
                Same Area ({tierCounts.exact})
              </button>
              <button
                type="button"
                onClick={() => setProximityFilter(proximityFilter === '1' ? 'all' : '1')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                  proximityFilter === '1'
                    ? 'bg-primary text-on-primary'
                    : 'bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20'
                }`}
              >
                Same District ({tierCounts.district})
              </button>
              <button
                type="button"
                onClick={() => setProximityFilter(proximityFilter === '2' ? 'all' : '2')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                  proximityFilter === '2'
                    ? 'bg-sky-600 text-white'
                    : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/30 hover:bg-sky-500/20'
                }`}
              >
                Same State ({tierCounts.state})
              </button>
            </div>
          </div>
        </div>

        {/* Drivers List */}
        <div className="border border-border rounded-xl divide-y divide-border max-h-60 overflow-y-auto bg-surface">
          {isLoadingDrivers ? (
            <div className="p-8 text-center text-xs sm:text-sm text-on-surface-variant flex flex-col items-center justify-center gap-2">
              <span className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span>Finding nearby available verified drivers...</span>
            </div>
          ) : filteredDrivers.length === 0 ? (
            <div className="p-8 text-center text-xs sm:text-sm text-on-surface-variant">
              No active drivers match your search and proximity filters.
            </div>
          ) : (
            filteredDrivers.map((driver) => {
              const isSelected = selectedDriverId === String(driver.id);
              const isCurrentlyAssigned = trip.driver_id && String(trip.driver_id) === String(driver.id);
              const isTier3 =
                driver.availability_status === 'booked' ||
                driver.availability_status === 'leave' ||
                driver.availability_status === 'unavailable';

              return (
                <label
                  key={driver.id}
                  className={`flex items-center justify-between p-3 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-primary/10 dark:bg-primary/20'
                      : 'hover:bg-surface-container/50'
                  } ${isTier3 && !isSelected ? 'opacity-60 hover:opacity-100' : ''}`}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <input
                      type="radio"
                      name="trip-driver"
                      value={driver.id}
                      checked={isSelected}
                      onChange={() => setSelectedDriverId(String(driver.id))}
                      className="accent-primary w-4 h-4"
                    />
                    <div className="w-8 h-8 rounded-full bg-primary/20 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                      {getInitials(driver.name)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-semibold text-on-surface">
                          {driver.name || `Driver #${driver.id}`}
                        </span>
                        {isCurrentlyAssigned && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-semibold">
                            Current
                          </span>
                        )}
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full ${driver.proximity.className}`}
                        >
                          {driver.proximity.label}
                        </span>

                        {/* Availability Status Badge */}
                        {driver.availability_status === 'available' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>● Available {driver.shift_window ? `(${driver.shift_window})` : ''}</span>
                          </span>
                        )}
                        {driver.availability_status === 'booked' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-bold inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            <span>● Booked {driver.conflict_trip ? `(${driver.conflict_trip})` : ''}</span>
                          </span>
                        )}
                        {driver.availability_status === 'leave' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            <span>● On Leave</span>
                          </span>
                        )}
                        {(driver.availability_status === 'off_duty' || !driver.availability_status) && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant border border-border font-medium inline-flex items-center">
                            Off Duty
                          </span>
                        )}
                        {driver.availability_status === 'unavailable' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant border border-border font-medium inline-flex items-center">
                            Unavailable
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-on-surface-variant mt-0.5">
                        <span>{driver.phone || 'No phone'}</span>
                        {driver.license_number && (
                          <>
                            <span>•</span>
                            <span className="font-mono">DL: {driver.license_number}</span>
                          </>
                        )}
                        {driver.district && (
                          <>
                            <span>•</span>
                            <span>{driver.district}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Monthly Availability Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setCalendarDriver({ id: driver.id, name: driver.name || `Driver #${driver.id}` });
                    }}
                    className="flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-primary hover:bg-primary/10 rounded-lg border border-primary/20 transition-all cursor-pointer shrink-0 ml-2"
                    title="View driver's monthly shift & trip schedule"
                  >
                    <span className="material-symbols-outlined text-[14px]">calendar_month</span>
                    <span>Monthly</span>
                  </button>
                </label>
              );
            })
          )}
        </div>

        {/* Selected Driver Banner */}
        {selectedDriver && !isCurrentDriver && (
          <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
            <span className="font-medium flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">how_to_reg</span>
              Assigning {selectedDriver.name} to {tripRef}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono">{selectedDriver.phone}</span>
              <button
                type="button"
                onClick={() => setCalendarDriver({ id: selectedDriver.id, name: selectedDriver.name || `Driver #${selectedDriver.id}` })}
                className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-500/20 hover:bg-emerald-500/30 rounded border border-emerald-500/40 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[12px]">calendar_month</span>
                <span>Schedule</span>
              </button>
            </div>
          </div>
        )}

        {/* Conflict & Leave Warnings */}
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

        {/* Notes */}
        <div>
          <label className="block text-xs font-medium text-on-surface-variant mb-1">
            Dispatch Instructions / Notes (Optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="e.g. Call customer 15 mins prior, AC required, carry gate pass..."
            className="w-full px-3 py-2 text-xs sm:text-sm bg-surface-container dark:bg-surface-container/50 border border-border rounded-lg text-on-surface focus:outline-none focus:border-primary resize-none"
          />
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
            disabled={!selectedDriverId || isCurrentDriver || isSubmitting || (isTripOngoing && !allowEmergency)}
            leftIcon={<span className="material-symbols-outlined text-[18px]">local_shipping</span>}
          >
            {isTripOngoing
              ? allowEmergency
                ? 'Confirm Emergency Reassignment'
                : 'Locked (Trip in Transit)'
              : isReassignment
              ? 'Confirm Reassignment'
              : 'Assign Driver'}
          </Button>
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
