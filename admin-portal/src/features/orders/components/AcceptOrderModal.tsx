import React, { useState, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { AdminOrder, AcceptOrderPayload } from '../types';
import { ordersApi, AssignableDriver } from '../services/ordersApi';

interface AcceptOrderModalProps {
  isOpen: boolean;
  order: AdminOrder | null;
  onClose: () => void;
  onSuccess: (order: AdminOrder) => void;
}

export const AcceptOrderModal: React.FC<AcceptOrderModalProps> = ({
  isOpen,
  order,
  onClose,
  onSuccess,
}) => {
  const [tripAmount, setTripAmount] = useState<string>('');
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [drivers, setDrivers] = useState<AssignableDriver[]>([]);
  const [isLoadingDrivers, setIsLoadingDrivers] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && order) {
      setTripAmount(order.estimated_amount ? String(order.estimated_amount) : '');
      setSelectedDriverId('');
      setNotes('');
      setError(null);

      // Load active drivers for assignment dropdown
      setIsLoadingDrivers(true);
      ordersApi
        .getDrivers()
        .then((data) => setDrivers(data))
        .catch(() => setDrivers([]))
        .finally(() => setIsLoadingDrivers(false));
    }
  }, [isOpen, order]);

  if (!order) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setError(null);
    setIsSubmitting(true);

    try {
      const payload: AcceptOrderPayload = {
        trip_amount: tripAmount ? Number(tripAmount) : undefined,
        driver_id: selectedDriverId ? Number(selectedDriverId) : undefined,
        notes: notes.trim() || undefined,
      };

      const result = await ordersApi.accept(order.id, payload);
      onSuccess(result.order);
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to accept order. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Accept Order #${order.id}`}
      subtitle="Approve this freight order and dispatch a linked trip."
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            leftIcon={<span className="material-symbols-outlined text-[18px]">check_circle</span>}
          >
            Accept &amp; Create Trip
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-xs bg-error-container text-on-error-container border border-error/20 rounded-xl flex items-center gap-2" role="alert">
            <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* Order Summary banner */}
        <div className="p-3.5 bg-surface-container-high rounded-xl border border-border text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Company:</span>
            <span className="font-semibold text-on-surface">
              {order.company_name || `Company #${order.company_id}`}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Route:</span>
            <span className="font-semibold text-on-surface text-right truncate max-w-[260px]">
              {order.pickup_location} → {order.drop_location}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Vehicle:</span>
            <span className="font-semibold text-on-surface">
              {order.vehicle_type ? order.vehicle_type.toUpperCase() : 'Any'} • {order.passenger_count} pass.
            </span>
          </div>
        </div>

        {/* Trip Amount input */}
        <div>
          <label htmlFor="accept-trip-amount" className="block text-xs font-semibold text-on-surface mb-1">
            Trip Amount (INR)
          </label>
          <Input
            id="accept-trip-amount"
            type="number"
            min="0"
            step="0.01"
            placeholder="e.g. 1500.00"
            value={tripAmount}
            onChange={(e) => setTripAmount(e.target.value)}
            disabled={isSubmitting}
          />
          <p className="text-[11px] text-on-surface-variant mt-1">
            Trip fare agreed with company or default estimated rate.
          </p>
        </div>

        {/* Driver Assignment */}
        <div>
          <label htmlFor="accept-driver-id" className="block text-xs font-semibold text-on-surface mb-1">
            Assign Driver (Optional)
          </label>
          <select
            id="accept-driver-id"
            className="w-full h-10 px-3 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50"
            value={selectedDriverId}
            onChange={(e) => setSelectedDriverId(e.target.value)}
            disabled={isSubmitting || isLoadingDrivers}
          >
            <option value="">-- Unassigned (Assign Driver Later) --</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name ? `${d.name} (Driver #${d.id})` : `Driver #${d.id}`} {d.phone ? `• ${d.phone}` : ''}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-on-surface-variant mt-1">
            If left unassigned, dispatch operations can assign a driver later from the Trips module.
          </p>
        </div>

        {/* Dispatch Notes */}
        <div>
          <label htmlFor="accept-notes" className="block text-xs font-semibold text-on-surface mb-1">
            Dispatch Instructions &amp; Internal Notes
          </label>
          <textarea
            id="accept-notes"
            rows={3}
            className="w-full p-2.5 text-xs rounded-xl border border-border bg-surface text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50 resize-none"
            placeholder="e.g. Priority dispatch, gate pass approved"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={isSubmitting}
          />
        </div>
      </form>
    </Modal>
  );
};
