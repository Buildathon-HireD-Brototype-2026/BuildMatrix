import React from 'react';
import { Modal } from '../../../components/common/Modal/Modal';
import { Button } from '../../../components/common/Button/Button';
import { Badge } from '../../../components/common/Badge/Badge';
import { WalletTransaction } from '../types';

export interface AuditInspectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: WalletTransaction | null;
  driverName?: string;
}

export const AuditInspectionModal: React.FC<AuditInspectionModalProps> = ({
  isOpen,
  onClose,
  transaction,
  driverName,
}) => {
  if (!transaction) return null;

  const formatCurrency = (val?: number | null) => {
    const num = Number(val) || 0;
    return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '—';
    try {
      const d = new Date(dateString);
      return d.toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'medium',
      });
    } catch {
      return dateString;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Manual Adjustment Audit Dossier"
      subtitle={`Immutable administrative ledger record for ${driverName || 'Driver Wallet'}`}
      maxWidth="lg"
    >
      <div className="space-y-4">
        {/* Governance Verified Header Banner */}
        <div className="p-4 rounded-xl bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-surface-container-high border border-purple-500/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-600 dark:text-purple-300 border border-purple-500/30 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">verified_user</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-on-surface">Administrative Adjustment</span>
                <Badge variant="live" dot={false}>
                  GOVERNED
                </Badge>
              </div>
              <p className="text-xs text-on-surface-variant font-mono mt-0.5">
                Ref: {transaction.reference_id || `TXN-${transaction.id}`}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[10px] uppercase font-bold tracking-wider text-outline block">Amount Credited</span>
            <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
              +{formatCurrency(transaction.amount)}
            </span>
          </div>
        </div>

        {/* 2-Column Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Authorizing Admin */}
          <div className="p-3 rounded-xl bg-surface-container-high/60 border border-border">
            <span className="text-[10px] uppercase font-semibold text-outline block">Authorised By</span>
            <div className="flex items-center gap-2 mt-1">
              <span className="material-symbols-outlined text-[18px] text-primary">shield_person</span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-on-surface truncate">
                  {transaction.created_by_name || 'System Administrator'}
                </p>
                <p className="text-[11px] text-on-surface-variant font-mono truncate">
                  {transaction.created_by_email || `Admin ID: #${transaction.created_by || '1'}`}
                </p>
              </div>
            </div>
          </div>

          {/* Adjustment Category */}
          <div className="p-3 rounded-xl bg-surface-container-high/60 border border-border">
            <span className="text-[10px] uppercase font-semibold text-outline block">Adjustment Category</span>
            <div className="flex items-center gap-2 mt-1">
              <span className="material-symbols-outlined text-[18px] text-secondary">category</span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-on-surface truncate">
                  {transaction.adjustment_category || 'General Balance Adjustment'}
                </p>
                <p className="text-[11px] text-on-surface-variant font-mono truncate">
                  {transaction.trip_number || (transaction.trip_id ? `Linked Trip: #${transaction.trip_id}` : 'Direct Wallet Adjustment')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Balance Progression Box */}
        <div className="p-3.5 rounded-xl bg-surface-container border border-border">
          <span className="text-[10px] uppercase font-bold tracking-wider text-outline block mb-2">
            Ledger Balance Progression
          </span>
          <div className="flex items-center justify-between text-xs font-mono">
            <div>
              <span className="text-outline block text-[10px]">Previous Balance</span>
              <span className="font-semibold text-on-surface">
                {transaction.previous_balance !== null && transaction.previous_balance !== undefined
                  ? formatCurrency(transaction.previous_balance)
                  : '—'}
              </span>
            </div>
            <span className="material-symbols-outlined text-[16px] text-outline">arrow_forward</span>
            <div>
              <span className="text-outline block text-[10px]">Credit Adjustment</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                +{formatCurrency(transaction.amount)}
              </span>
            </div>
            <span className="material-symbols-outlined text-[16px] text-outline">arrow_forward</span>
            <div>
              <span className="text-outline block text-[10px]">Resulting Balance</span>
              <span className="font-bold text-on-surface">
                {transaction.balance_after !== null && transaction.balance_after !== undefined
                  ? formatCurrency(transaction.balance_after)
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Audit Justification Notes */}
        <div>
          <span className="text-xs font-semibold text-on-surface block mb-1.5">
            Audit Justification & Reason
          </span>
          <div className="p-3.5 rounded-xl bg-surface-container-high/40 border border-border text-xs leading-relaxed text-on-surface italic">
            &ldquo;{transaction.audit_notes || transaction.description || 'No additional reason notes recorded.'}&rdquo;
          </div>
        </div>

        {/* Timestamp & System Metadata */}
        <div className="p-3 rounded-xl bg-surface-container-low border border-border space-y-1.5 text-[11px] text-on-surface-variant font-mono">
          <div className="flex items-center justify-between">
            <span className="text-outline">Recorded Timestamp:</span>
            <span className="text-on-surface font-semibold">{formatDate(transaction.created_at)}</span>
          </div>
          {transaction.ip_address && (
            <div className="flex items-center justify-between">
              <span className="text-outline">Client Network IP:</span>
              <span className="text-on-surface">{transaction.ip_address}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-outline">Ledger Integrity:</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">lock</span>
              Immutable Append-Only Record
            </span>
          </div>
        </div>

        {/* Close Action */}
        <div className="flex items-center justify-end pt-2 border-t border-border">
          <Button variant="primary" size="sm" onClick={onClose}>
            Close Dossier
          </Button>
        </div>
      </div>
    </Modal>
  );
};
