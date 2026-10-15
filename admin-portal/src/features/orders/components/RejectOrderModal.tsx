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

const QUICK_REASONS = [
  'No drivers available in zone',
  'Requested vehicle type unavailable',
  'Route out of operational service area',
  'Client requested cancellation',
  'Invalid or unreachable address',
];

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

      const result = await ordersApi.reject(order.order_number || order.id, payload);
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

  const handleSelectQuickReason = (text: string) => {
    setReason(text);
    if (error) setError(null);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reject Order #${order.order_number || order.id}`}
      subtitle="Are you sure you want to decline this freight order?"
      titleIcon={
        <div className="w-10 h-10 rounded-xl bg-error-container text-on-error-container flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[22px] text-error">cancel</span>
        </div>
      }
      maxWidth="md"
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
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
            disabled={isSubmitting || !reason.trim()}
            leftIcon={<span className="material-symbols-outlined text-[18px]">cancel</span>}
          >
            {isSubmitting ? 'Rejecting order…' : 'Reject Order'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            className="p-3 text-xs bg-error-container text-on-error-container border border-error/20 rounded-xl flex items-center gap-2"
            role="alert"
          >
            <span className="material-symbols-outlined text-[18px] shrink-0 text-error">error</span>
            <span>{error}</span>
          </div>
        )}

        <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2.5">
          <span className="material-symbols-outlined text-[18px] shrink-0 text-amber-600 dark:text-amber-400">
            warning
          </span>
          <p className="leading-relaxed">
            Rejecting an order locks it from further dispatch and automatically notifies <strong>{order.company_name || `Company #${order.company_id}`}</strong>. This action cannot be undone.
          </p>
        </div>

        <div>
          <label htmlFor="rejection-reason" className="block text-xs font-semibold text-on-surface mb-1">
            Reason for Rejection <span className="text-error">*</span>
          </label>

          {/* Quick Reasons Chips */}
          <div className="flex flex-wrap gap-1.5 mb-2">
            {QUICK_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleSelectQuickReason(r)}
                className={`text-[10px] px-2 py-1 rounded-lg border transition-all text-left ${
                  reason === r
                    ? 'bg-error-container text-on-error-container border-error/30 font-semibold'
                    : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant border-border'
                }`}
              >
                + {r}
              </button>
            ))}
          </div>

          <textarea
            id="rejection-reason"
            rows={3}
            required
            className="w-full p-2.5 text-xs rounded-xl border border-border bg-surface text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-2 focus:ring-error/20 focus:border-error disabled:opacity-50 resize-none leading-relaxed"
            placeholder="Type or select a reason above for declining this order…"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError(null);
            }}
            disabled={isSubmitting}
          />
          <p className="text-[11px] text-on-surface-variant mt-1">
            This reason will be recorded on the order log and displayed in the client portal.
          </p>
        </div>
      </form>
    </Modal>
  );
};
