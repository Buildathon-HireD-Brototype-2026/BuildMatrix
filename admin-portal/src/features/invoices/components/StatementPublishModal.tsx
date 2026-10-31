import React, { useState } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { statementsApi } from '../services/statementsApi';
import { MonthlyStatement, StatementDetails } from '../types';
import { useAuth } from '../../auth/hooks/useAuth';

const MONTH_NAMES = [
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

interface StatementPublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  statement: StatementDetails | MonthlyStatement;
  onSuccess: (updated: MonthlyStatement) => void;
}

export const StatementPublishModal: React.FC<StatementPublishModalProps> = ({
  isOpen,
  onClose,
  statement,
  onSuccess,
}) => {
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();
  const isCreator = !statement.created_by || !user?.id || Number(statement.created_by) === Number(user.id);

  const formatCurrency = (val: number | string | undefined) =>
    `₹${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const periodLabel = `${MONTH_NAMES[statement.month] || statement.month} ${statement.year}`;
  const refCode = statement.statement_number || `#STM-${String(statement.id).padStart(4, '0')}`;

  const handlePublish = async () => {
    if (!isCreator) {
      setError('Only the statement creator (Author) is authorized to publish verified statements to the client portal.');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const updated = await statementsApi.publishStatement(statement.id);
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      console.error('Failed to publish statement:', err);
      setError(err.message || 'Failed to publish statement to the partner portal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Publish Statement to Partner Portal"
      subtitle="Release verified financial statement to corporate client"
      titleIcon={<span className="material-symbols-outlined text-primary text-[22px]">send</span>}
      maxWidth="md"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handlePublish}
            isLoading={submitting}
            disabled={submitting || !isCreator}
            leftIcon={<span className="material-symbols-outlined text-[18px]">publish</span>}
            id="confirm-publish-btn"
          >
            Confirm & Publish
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1 text-xs">
        {error && (
          <div className="p-3.5 rounded-xl bg-error-container text-on-error-container border border-error/20 flex items-start gap-2.5">
            <span className="material-symbols-outlined text-error text-[18px] shrink-0 mt-0.5">error</span>
            <div>
              <p className="font-semibold">Publication Failed</p>
              <p className="opacity-90 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {!isCreator && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
              lock
            </span>
            <div>
              <p className="font-bold">Segregation of Duties Enforced</p>
              <p className="opacity-90 mt-0.5">
                Only the statement creator (Author) is authorized to publish verified statements to the client portal.
              </p>
            </div>
          </div>
        )}

        {/* Statement Summary Card */}
        <div className="bg-surface-variant/40 rounded-xl p-4 border border-border space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono font-bold text-primary text-sm">{refCode}</span>
            <span className="text-on-surface-variant">{periodLabel}</span>
          </div>

          <div className="text-sm font-bold text-on-surface">
            {statement.company_name || `Company #${statement.company_id}`}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/60">
            <div>
              <span className="text-[11px] text-on-surface-variant uppercase tracking-wider block">
                Dispatches
              </span>
              <span className="font-semibold text-on-surface mt-0.5 block">
                {statement.total_trips} Reconciled Trips
              </span>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-on-surface-variant uppercase tracking-wider block">
                Net Statement Amount
              </span>
              <span className="font-mono font-bold text-base text-on-surface mt-0.5 block">
                {formatCurrency(statement.net_amount)}
              </span>
            </div>
          </div>
        </div>

        {/* Explanatory Notice */}
        <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 text-on-surface space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-primary">
            <span className="material-symbols-outlined text-[18px]">verified_user</span>
            <span>Two-Admin Verification Complete</span>
          </div>
          <p className="text-on-surface-variant leading-relaxed">
            This statement has satisfied all dual-verification requirements. Publishing will immediately release this
            statement and its itemized trip logs into the corporate client&apos;s B2B portal.
          </p>
          <p className="text-[11px] text-on-surface-variant flex items-center gap-1.5 pt-1">
            <span className="material-symbols-outlined text-[15px] text-primary">mail</span>
            An automated notification email will be dispatched to the partner&apos;s billing contacts.
          </p>
        </div>
      </div>
    </Modal>
  );
};
