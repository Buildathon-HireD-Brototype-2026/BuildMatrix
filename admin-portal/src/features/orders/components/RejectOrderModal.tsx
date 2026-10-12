import React, { useState, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { AdminOrder, RejectOrderPayload } from '../types';
import { ordersApi } from '../services/ordersApi';

interface RejectOrderModalProps {
  isOpen: boolean;
  order: AdminOrder | null;
  onClose: () => void;
  onSuccess: (order: AdminOrder) => void;
}

export const RejectOrderModal: React.FC<RejectOrderModalProps> = ({
  isOpen,
  order,
  onClose,
  onSuccess,
}) => {
  const [reason, setReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setError(null);
    }
  }, [isOpen]);

  if (!order) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!reason.trim()) {
      setError('Please provide a reason for declining this order.');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const payload: RejectOrderPayload = {
        rejection_reason: reason.trim(),
      };

      const result = await ordersApi.reject(order.id, payload);
      onSuccess(result);
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to reject order. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reject Order #${order.id}`}
      subtitle="Are you sure you want to decline this order?"
      maxWidth="md"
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
            variant="destructive"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            leftIcon={<span className="material-symbols-outlined text-[18px]">cancel</span>}
          >
            Reject Order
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

        <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-700 dark:text-amber-400">
          Rejecting an order will lock it from further dispatch and notify the ordering company. This action cannot be undone.
        </div>

        <div>
          <label htmlFor="rejection-reason" className="block text-xs font-semibold text-on-surface mb-1">
            Reason for Rejection <span className="text-error">*</span>
          </label>
          <textarea
            id="rejection-reason"
            rows={4}
            required
            className="w-full p-2.5 text-xs rounded-xl border border-border bg-surface text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-2 focus:ring-error/20 focus:border-error disabled:opacity-50 resize-none"
            placeholder="e.g. No drivers available in this zone, Route out of service area, Invalid delivery address"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError(null);
            }}
            disabled={isSubmitting}
          />
          <p className="text-[11px] text-on-surface-variant mt-1">
            This reason will be recorded and visible to the client company.
          </p>
        </div>
      </form>
    </Modal>
  );
};
