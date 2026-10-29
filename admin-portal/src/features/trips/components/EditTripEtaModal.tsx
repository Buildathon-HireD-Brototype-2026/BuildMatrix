import React, { useState, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { tripsApi } from '../services/tripsApi';
import { AdminTrip } from '../types';

interface EditTripEtaModalProps {
  isOpen: boolean;
  trip: AdminTrip | null;
  onClose: () => void;
  onSuccess: (updatedTrip: AdminTrip) => void;
}

export const EditTripEtaModal: React.FC<EditTripEtaModalProps> = ({
  isOpen,
  trip,
  onClose,
  onSuccess,
}) => {
  const [durationMinutes, setDurationMinutes] = useState<string>('');
  const [etaDatetime, setEtaDatetime] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusLower = (trip?.status || '').toLowerCase();
  const isCompleted = statusLower === 'completed' || statusLower === 'closed';
  const isCancelled = statusLower === 'cancelled';
  const isEditable = !isCompleted && !isCancelled;

  // Format a Date / ISO string into local 'YYYY-MM-DDTHH:mm' for datetime-local input
  const toLocalInputValue = (dateInput?: string | Date | null): string => {
    if (!dateInput) return '';
    try {
      const d = new Date(dateInput);
      if (isNaN(d.getTime())) return '';
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}T${hours}:${mins}`;
    } catch {
      return '';
    }
  };

  useEffect(() => {
    if (!isOpen || !trip) return;
    setDurationMinutes(
      trip.estimated_duration_minutes != null ? String(trip.estimated_duration_minutes) : '',
    );
    setEtaDatetime(toLocalInputValue(trip.eta));
    setNotes('');
    setError(null);
  }, [isOpen, trip]);

  // Quick calculate ETA based on departure/start time + duration in minutes
  const handleAutoCalculateEta = () => {
    const mins = parseInt(durationMinutes, 10);
    if (isNaN(mins) || mins <= 0) {
      setError('Please enter a valid transit duration in minutes first.');
      return;
    }
    const baseDate = trip?.start_time
      ? new Date(trip.start_time)
      : trip?.scheduled_at
      ? new Date(trip.scheduled_at)
      : new Date();

    const calculatedDate = new Date(baseDate.getTime() + mins * 60 * 1000);
    setEtaDatetime(toLocalInputValue(calculatedDate));
    setError(null);
  };

  const addDurationMinutes = (added: number) => {
    const current = parseInt(durationMinutes, 10) || 0;
    const nextVal = Math.max(1, current + added);
    setDurationMinutes(String(nextVal));

    if (etaDatetime) {
      const d = new Date(etaDatetime);
      if (!isNaN(d.getTime())) {
        d.setMinutes(d.getMinutes() + added);
        setEtaDatetime(toLocalInputValue(d));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;

    if (!isEditable) {
      setError('Trip ETA cannot be modified once the trip is completed or cancelled.');
      return;
    }

    const hasDuration = durationMinutes.trim().length > 0;
    const hasEta = etaDatetime.trim().length > 0;

    if (!hasDuration && !hasEta) {
      setError('Please provide at least an estimated duration or target arrival ETA.');
      return;
    }

    let parsedDuration: number | undefined;
    if (hasDuration) {
      parsedDuration = parseInt(durationMinutes, 10);
      if (isNaN(parsedDuration) || parsedDuration < 1) {
        setError('Transit duration must be a positive number (minimum 1 minute).');
        return;
      }
    }

    let parsedEtaIso: string | undefined;
    if (hasEta) {
      const d = new Date(etaDatetime);
      if (isNaN(d.getTime())) {
        setError('Please enter a valid estimated arrival date and time.');
        return;
      }
      parsedEtaIso = d.toISOString();
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const targetId = trip.trip_number || trip.id;
      const updated = await tripsApi.updateTripEta(targetId, {
        eta: parsedEtaIso,
        estimated_duration_minutes: parsedDuration,
        notes: notes.trim() || undefined,
      });
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      console.error('Failed to override trip ETA:', err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to override trip ETA. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !trip) return null;

  const tripRef = trip.trip_number || `TRP-${trip.id}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Override Trip ETA & Duration · #${tripRef}`}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-error/10 border border-error/30 rounded-lg flex items-start gap-2 text-error text-xs sm:text-sm">
            <span className="material-symbols-outlined text-base mt-0.5 shrink-0">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* Completed / Cancelled Notice */}
        {isCompleted && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-1 text-amber-800 dark:text-amber-300">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="material-symbols-outlined text-[16px]">lock</span>
              <span>Finalized Trip (Completed)</span>
            </div>
            <p>
              This trip has already been completed and delivered. ETA adjustments are locked per PRD specifications.
            </p>
          </div>
        )}

        {isCancelled && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs space-y-1 text-rose-800 dark:text-rose-300">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="material-symbols-outlined text-[16px]">cancel</span>
              <span>Cancelled Trip</span>
            </div>
            <p>Trip ETA cannot be modified because the trip is cancelled.</p>
          </div>
        )}

        {/* Corridor Context */}
        <div className="p-3.5 rounded-xl bg-surface-container/50 border border-border text-xs space-y-2">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span>Route Corridor</span>
            <span className="font-semibold text-on-surface capitalize">Status: {statusLower}</span>
          </div>
          <div className="text-on-surface font-medium truncate">
            {trip.pickup_location || trip.origin || 'Origin'} → {trip.drop_location || trip.destination || 'Destination'}
          </div>
          {trip.estimated_distance_km && (
            <div className="text-on-surface-variant flex items-center gap-2">
              <span>Distance: <strong>{trip.estimated_distance_km} km</strong></span>
              {trip.estimated_duration_minutes && (
                <span>· Current Duration: <strong>~{trip.estimated_duration_minutes}m</strong></span>
              )}
            </div>
          )}
        </div>

        {/* Duration Input & Presets */}
        <div className="space-y-1.5">
          <label htmlFor="trip-eta-duration" className="block text-xs font-semibold text-on-surface">
            Estimated Transit Duration (Minutes)
          </label>
          <div className="relative">
            <input
              id="trip-eta-duration"
              type="number"
              min={1}
              max={10080}
              step={1}
              disabled={!isEditable || isSubmitting}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              placeholder="e.g. 45"
              className="w-full h-10 px-3 bg-surface rounded-lg text-on-surface font-mono text-sm border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:bg-surface-container"
            />
            <span className="absolute right-3 top-2.5 text-xs text-on-surface-variant font-mono">
              minutes
            </span>
          </div>

          {/* Quick presets */}
          {isEditable && (
            <div className="flex items-center gap-1.5 pt-1">
              <span className="text-[11px] text-on-surface-variant mr-1">Add Delay:</span>
              {[15, 30, 45, 60].map((adj) => (
                <button
                  key={adj}
                  type="button"
                  onClick={() => addDurationMinutes(adj)}
                  className="px-2 py-0.5 rounded text-[11px] font-mono bg-surface-container hover:bg-surface-container-high border border-border text-on-surface transition-colors"
                >
                  +{adj}m
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Arrival ETA (Datetime Local) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="trip-eta-arrival" className="block text-xs font-semibold text-on-surface">
              Target Arrival Time (ETA)
            </label>
            {isEditable && (
              <button
                type="button"
                onClick={handleAutoCalculateEta}
                className="text-[11px] font-medium text-primary hover:underline flex items-center gap-1"
                title="Calculate ETA from departure time and entered duration"
              >
                <span className="material-symbols-outlined text-[13px]">auto_fix_high</span>
                <span>Auto-calculate from duration</span>
              </button>
            )}
          </div>
          <input
            id="trip-eta-arrival"
            type="datetime-local"
            disabled={!isEditable || isSubmitting}
            value={etaDatetime}
            onChange={(e) => setEtaDatetime(e.target.value)}
            className="w-full h-10 px-3 bg-surface rounded-lg text-on-surface font-mono text-sm border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:bg-surface-container"
          />
          <p className="text-[11px] text-on-surface-variant">
            Dispatcher overrides are recorded in the trip audit log and stream immediately to company partner live tracking.
          </p>
        </div>

        {/* Dispatcher Notes / Reason */}
        <div className="space-y-1.5">
          <label htmlFor="trip-eta-notes" className="block text-xs font-semibold text-on-surface">
            Override Reason &amp; Dispatcher Notes (Optional)
          </label>
          <textarea
            id="trip-eta-notes"
            rows={2}
            maxLength={500}
            disabled={!isEditable || isSubmitting}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. NH-66 traffic bottleneck, severe weather delay, cargo rerouting agreed with client"
            className="w-full p-3 bg-surface rounded-lg text-on-surface text-xs sm:text-sm border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary resize-none disabled:opacity-50 disabled:bg-surface-container"
          />
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={!isEditable || isSubmitting}
            isLoading={isSubmitting}
            leftIcon={<span className="material-symbols-outlined text-[15px]">schedule</span>}
          >
            Update Trip ETA
          </Button>
        </div>
      </form>
    </Modal>
  );
};
