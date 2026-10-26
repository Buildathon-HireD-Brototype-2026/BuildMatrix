import React, { useState, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { driverKycService } from '../services/driverKyc.service';
import type { Driver } from '../types';

export type DriverBlockAction = 'block' | 'unblock';

export interface BlockDriverModalProps {
  isOpen: boolean;
  onClose: () => void;
  driver: Driver | null;
  onSuccess: () => void;
  initialAction?: DriverBlockAction | null;
}

const BLOCK_REASONS = [
  'Disciplinary action / serious misconduct',
  'Safety violations or reckless driving report',
  'Suspicious document forgery or KYC fraud',
  'Customer harassment or severe complaints',
  'Failed alcohol / drug screening',
  'Pending police investigation',
  'Other / Custom reason',
];

export const BlockDriverModal: React.FC<BlockDriverModalProps> = ({
  isOpen,
  onClose,
  driver,
  onSuccess,
  initialAction,
}) => {
  const [action, setAction] = useState<DriverBlockAction>('block');
  const [selectedReason, setSelectedReason] = useState<string>(BLOCK_REASONS[0]);
  const [customNote, setCustomNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!driver) return;
    setError(null);
    if (initialAction) {
      setAction(initialAction);
    } else if (driver.status === 'blocked' || driver.status === 'suspended') {
      setAction('unblock');
    } else {
      setAction('block');
    }
  }, [driver, initialAction, isOpen]);

  if (!driver) return null;

  const isBlocked = driver.status === 'blocked' || driver.status === 'suspended';

  const handleConfirm = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      if (action === 'block') {
        const finalReason =
          selectedReason === 'Other / Custom reason'
            ? customNote.trim() || 'Blocked by fleet administration'
            : customNote.trim()
            ? `${selectedReason} - ${customNote.trim()}`
            : selectedReason;

        await driverKycService.blockDriver(Number(driver.id), finalReason);
      } else {
        await driverKycService.unblockDriver(Number(driver.id));
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Operation failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={action === 'block' ? 'Block & Suspend Driver' : 'Allow / Unblock Driver'}
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant={action === 'block' ? 'primary' : 'primary'}
            size="sm"
            onClick={handleConfirm}
            isLoading={isSubmitting}
            className={
              action === 'block'
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }
            leftIcon={
              <span className="material-symbols-outlined text-[16px]">
                {action === 'block' ? 'block' : 'check_circle'}
              </span>
            }
          >
            {action === 'block' ? 'Confirm & Block Driver' : 'Confirm & Restore Access'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1 text-sm text-on-surface">
        {/* Driver Summary Card */}
        <div className="p-3.5 rounded-xl bg-surface-container border border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-sm">
              {driver.name ? driver.name.charAt(0).toUpperCase() : 'D'}
            </div>
            <div>
              <p className="font-semibold text-on-surface">{driver.name}</p>
              <p className="text-xs text-on-surface-variant font-mono">
                Phone: {driver.phone} • ID #{driver.id}
              </p>
            </div>
          </div>
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
              isBlocked
                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/20'
                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
            }`}
          >
            {driver.status}
          </span>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3 rounded-xl bg-error/10 border border-error/20 flex items-start gap-2.5 text-xs text-error">
            <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">error</span>
            <span>{error}</span>
          </div>
        )}

        {action === 'block' ? (
          <>
            {/* Warning Box */}
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-300">
              <span className="material-symbols-outlined text-[18px] text-rose-600 shrink-0 mt-0.5">
                warning
              </span>
              <div className="space-y-1">
                <p className="font-bold">Immediate Security Consequences:</p>
                <ul className="list-disc pl-4 space-y-0.5 text-rose-700 dark:text-rose-300/90">
                  <li>Driver will be immediately logged out; all active session tokens are revoked.</li>
                  <li>Login attempts on mobile app will be rejected with 403 Forbidden.</li>
                  <li>Driver is completely removed from trip dispatch &amp; assignment rosters.</li>
                </ul>
              </div>
            </div>

            {/* Reason Selector */}
            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1.5">
                Primary Reason for Suspension / Block
              </label>
              <select
                value={selectedReason}
                onChange={(e) => setSelectedReason(e.target.value)}
                className="w-full text-xs px-3 py-2.5 rounded-lg border border-border bg-surface text-on-surface focus:outline-none focus:border-rose-500"
              >
                {BLOCK_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {/* Custom Notes */}
            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1.5">
                Internal Fleet Notes / Details{' '}
                <span className="text-on-surface-variant font-normal">
                  {selectedReason === 'Other / Custom reason' ? '(Required)' : '(Optional)'}
                </span>
              </label>
              <textarea
                rows={3}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Add incident reference numbers, investigation reports, or administrator remarks..."
                className="w-full text-xs p-3 rounded-lg border border-border bg-surface text-on-surface focus:outline-none focus:border-rose-500 resize-none"
              />
            </div>
          </>
        ) : (
          /* Unblock Form */
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
            <span className="material-symbols-outlined text-[18px] text-emerald-600 shrink-0 mt-0.5">
              check_circle
            </span>
            <div className="space-y-1">
              <p className="font-bold">Allow &amp; Restore Driver:</p>
              <p className="text-emerald-700 dark:text-emerald-300/90 leading-relaxed">
                This will unblock <strong>{driver.name}</strong> and restore their account to active status.
                The driver will be able to log into the mobile driver app again and receive dispatch assignments.
              </p>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
