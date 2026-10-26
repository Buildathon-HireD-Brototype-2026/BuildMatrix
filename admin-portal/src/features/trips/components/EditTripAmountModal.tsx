import React, { useState, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { tripsApi } from '../services/tripsApi';
import { AdminTrip } from '../types';

interface EditTripAmountModalProps {
  isOpen: boolean;
  trip: AdminTrip | null;
  onClose: () => void;
  onSuccess: (updatedTrip: AdminTrip) => void;
}

export const EditTripAmountModal: React.FC<EditTripAmountModalProps> = ({
  isOpen,
  trip,
  onClose,
  onSuccess,
}) => {
  const [amount, setAmount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusLower = (trip?.status || '').toLowerCase();
  const isCompleted = statusLower === 'completed' || statusLower === 'closed';
  const isCancelled = statusLower === 'cancelled';
  const isEditable = !isCompleted && !isCancelled;

  useEffect(() => {
    if (!isOpen || !trip) return;
    setAmount(trip.trip_amount != null ? String(trip.trip_amount) : '');
    setNotes(trip.notes || '');
    setError(null);
  }, [isOpen, trip]);

  const parsedAmount = parseFloat(amount) || 0;
  const driverSharePercent = Number(trip?.driver_share_percent) || 30.00;
  const platformSharePercent = Number((trip as any)?.platform_share_percent ?? trip?.company_share_percent) || (100 - driverSharePercent);

  const driverShareAmount = Math.round((parsedAmount * driverSharePercent) / 100 * 100) / 100;
  const platformShareAmount = Math.round((parsedAmount - driverShareAmount) * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;

    if (!isEditable) {
      setError('Trip amount cannot be changed once the trip is completed or cancelled.');
      return;
    }

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount < 0) {
      setError('Please enter a valid positive trip amount.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const targetId = trip.trip_number || trip.id;
      const updated = await tripsApi.updateTripAmount(targetId, numAmount, notes.trim() || undefined);
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      console.error('Failed to update trip amount:', err);
      setError(err?.response?.data?.message || err?.message || 'Failed to update trip amount. Please try again.');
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
      title={`Update Trip Amount · #${tripRef}`}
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
              <span>Finalized Trip Amount (Completed)</span>
            </div>
            <p className="text-on-surface-variant text-[11px]">
              This trip has already been completed and settled. The finalized fare of ₹
              {Number(trip.trip_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} cannot be modified.
            </p>
          </div>
        )}

        {isCancelled && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs space-y-1 text-rose-800 dark:text-rose-300">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="material-symbols-outlined text-[16px]">cancel</span>
              <span>Trip Cancelled</span>
            </div>
            <p className="text-on-surface-variant text-[11px]">
              Trip amounts cannot be modified on cancelled dispatches.
            </p>
          </div>
        )}

        {/* Current Trip Overview */}
        <div className="p-3.5 bg-surface-container rounded-xl border border-border space-y-2 text-xs">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span>Corporate Client:</span>
            <span className="font-semibold text-on-surface">{trip.company_name || 'Standard Client'}</span>
          </div>
          <div className="flex items-center justify-between text-on-surface-variant">
            <span>Current Status:</span>
            <span className="font-mono font-medium capitalize text-on-surface">{trip.status}</span>
          </div>
          <div className="flex items-center justify-between text-on-surface-variant">
            <span>Vehicle Class:</span>
            <span className="font-medium text-on-surface">{trip.vehicle_type || 'Standard Fleet'}</span>
          </div>
        </div>

        {/* Trip Amount Input */}
        <div>
          <label className="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5">
            Agreed Corporate Trip Amount (₹ INR) *
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant font-bold text-sm">
              ₹
            </span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={!isEditable || isSubmitting}
              placeholder="0.00"
              required
              className="w-full pl-8 pr-4 py-2.5 text-base font-mono font-bold bg-surface-container dark:bg-surface-container/50 border border-border rounded-xl text-on-surface focus:outline-none focus:border-primary disabled:opacity-50"
            />
          </div>
          <span className="text-[11px] text-on-surface-variant mt-1 block">
            Admins may update the freight amount anytime before the trip is completed/closed.
          </span>
        </div>

        {/* Revenue Split Live Preview */}
        {isEditable && parsedAmount > 0 && (
          <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-2">
            <span className="text-[11px] font-bold text-primary uppercase tracking-wider block">
              Updated Split Calculation Preview
            </span>
            <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-primary/10">
              <div>
                <span className="text-on-surface-variant text-[11px] block">
                  Driver Share ({driverSharePercent}%)
                </span>
                <span className="font-mono font-bold text-on-surface text-sm">
                  ₹{driverShareAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div>
                <span className="text-on-surface-variant text-[11px] block">
                  Platform Share ({platformSharePercent}%)
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                  ₹{platformShareAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Reason / Adjustment Notes */}
        <div>
          <label className="block text-xs font-medium text-on-surface-variant mb-1">
            Reason for Adjustment / Internal Notes (Optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={!isEditable || isSubmitting}
            rows={2}
            placeholder="e.g. Special heavy freight surcharge added, detour distance adjustment..."
            className="w-full px-3 py-2 text-xs sm:text-sm bg-surface-container dark:bg-surface-container/50 border border-border rounded-lg text-on-surface focus:outline-none focus:border-primary resize-none disabled:opacity-50"
          />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
            disabled={!isEditable || isSubmitting || !amount}
            leftIcon={<span className="material-symbols-outlined text-[18px]">payments</span>}
          >
            {isEditable ? 'Save Trip Amount' : 'Locked (Closed)'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
