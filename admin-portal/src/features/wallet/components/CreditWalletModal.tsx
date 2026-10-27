import React, { useState, useId } from 'react';
import { Modal } from '../../../components/common/Modal/Modal';
import { Button } from '../../../components/common/Button/Button';
import { walletApi } from '../services/walletApi';
import { WalletTransaction, ADJUSTMENT_CATEGORIES } from '../types';

export interface CreditWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  driverId: number;
  driverName: string;
  driverPhone?: string | null;
  driverLicense?: string | null;
  currentBalance: number;
  currency?: string;
  onSuccess: (newTx: WalletTransaction) => void;
}

const QUICK_AMOUNTS = [500, 1000, 2500, 5000];

export const CreditWalletModal: React.FC<CreditWalletModalProps> = ({
  isOpen,
  onClose,
  driverId,
  driverName,
  driverPhone,
  driverLicense,
  currentBalance,
  currency = 'INR',
  onSuccess,
}) => {
  const modalId = useId();
  const [amount, setAmount] = useState<string>('500');
  const [category, setCategory] = useState<string>(ADJUSTMENT_CATEGORIES[0].id);
  const [reason, setReason] = useState<string>('');
  const [tripId, setTripId] = useState<string>('');
  const [referenceId, setReferenceId] = useState<string>(() => generateRefCode());
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  function generateRefCode(): string {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomHex = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `TXN-ADM-${dateStr}-${randomHex}`;
  }

  const handleRegenerateRef = () => {
    setReferenceId(generateRefCode());
  };

  const parsedAmount = Number(amount) || 0;
  const projectedBalance = currentBalance + parsedAmount;

  const isAmountValid = parsedAmount >= 1 && parsedAmount <= 50000;
  const isReasonValid = reason.trim().length >= 10 && reason.trim().length <= 500;
  const isFormValid = isAmountValid && isReasonValid && Boolean(category);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || isSubmitting) return;

    setError(null);
    setIsSubmitting(true);

    try {
      const payload = {
        driver_id: driverId,
        amount: parsedAmount,
        category,
        reason: reason.trim(),
        reference_id: referenceId.trim() || undefined,
        trip_id: tripId.trim() ? Number(tripId.trim()) : undefined,
      };

      const tx = await walletApi.creditDriverWallet(payload);
      onSuccess(tx);
      onClose();
    } catch (err: any) {
      console.error('[CreditWalletModal] Failed to credit wallet:', err);
      setError(err?.message || 'Failed to credit driver wallet. Please check amounts and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatCurrency = (val: number) => {
    const symbol = currency === 'INR' ? '₹' : `${currency} `;
    return `${symbol}${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Credit Driver Digital Wallet"
      subtitle="Manual financial balance adjustment with mandatory audit logging (ADM-304)"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Error Alert */}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 text-xs flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[18px] text-rose-500 shrink-0">error</span>
            <div className="flex-1">
              <p className="font-semibold">Adjustment Authorisation Failed</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Target Driver Summary Card */}
        <div className="p-3.5 rounded-xl bg-surface-container-high/60 border border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-sm shrink-0">
              {driverName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-on-surface truncate">{driverName}</span>
                <span className="text-[11px] font-mono px-1.5 py-0.2 rounded bg-surface-container border border-border text-on-surface-variant font-medium">
                  #{driverId}
                </span>
              </div>
              <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">
                {driverPhone ? `Phone: ${driverPhone}` : ''} {driverLicense ? `• Lic: ${driverLicense}` : ''}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[10px] uppercase tracking-wider text-outline font-semibold block">Current Balance</span>
            <span className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {formatCurrency(currentBalance)}
            </span>
          </div>
        </div>

        {/* Credit Amount Input with Quick Chips */}
        <div>
          <label htmlFor={`${modalId}-amount`} className="block text-xs font-semibold text-on-surface mb-1.5">
            Credit Amount (₹) <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-on-surface-variant font-mono">
              ₹
            </span>
            <input
              id={`${modalId}-amount`}
              type="number"
              step="any"
              min="1"
              max="50000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full pl-8 pr-4 py-2 rounded-xl bg-surface-container border border-border text-on-surface text-sm font-mono font-bold focus:outline-none focus:border-primary transition-colors"
              required
            />
          </div>

          {/* Quick selection chips */}
          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            <span className="text-[11px] text-outline font-medium mr-1">Quick:</span>
            {QUICK_AMOUNTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setAmount(String(q))}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                  parsedAmount === q
                    ? 'bg-primary text-white shadow-2xs'
                    : 'bg-surface-container-high hover:bg-surface-container-highest border border-border text-on-surface-variant'
                }`}
              >
                +₹{q.toLocaleString('en-IN')}
              </button>
            ))}
          </div>
          {parsedAmount > 50000 && (
            <p className="text-[11px] text-rose-500 mt-1">Maximum allowed credit is ₹50,000 per transaction.</p>
          )}
        </div>

        {/* Adjustment Category */}
        <div>
          <label htmlFor={`${modalId}-category`} className="block text-xs font-semibold text-on-surface mb-1.5">
            Adjustment Category <span className="text-rose-500">*</span>
          </label>
          <select
            id={`${modalId}-category`}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-surface-container border border-border text-on-surface text-xs font-medium focus:outline-none focus:border-primary cursor-pointer"
            required
          >
            {ADJUSTMENT_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label} — {cat.desc}
              </option>
            ))}
          </select>
        </div>

        {/* Optional Trip ID & Reference Number in 2-column grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Optional Trip ID */}
          <div>
            <label htmlFor={`${modalId}-tripId`} className="block text-xs font-semibold text-on-surface mb-1.5">
              Linked Trip ID <span className="text-outline font-normal">(Optional)</span>
            </label>
            <input
              id={`${modalId}-tripId`}
              type="number"
              value={tripId}
              onChange={(e) => setTripId(e.target.value)}
              placeholder="e.g. 1042"
              className="w-full px-3 py-2 rounded-xl bg-surface-container border border-border text-on-surface text-xs font-mono focus:outline-none focus:border-primary transition-colors"
            />
          </div>

          {/* Reference / Transaction ID */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor={`${modalId}-refId`} className="block text-xs font-semibold text-on-surface">
                Audit Reference ID
              </label>
              <button
                type="button"
                onClick={handleRegenerateRef}
                className="text-[11px] text-primary hover:underline font-semibold cursor-pointer"
              >
                Regenerate
              </button>
            </div>
            <input
              id={`${modalId}-refId`}
              type="text"
              value={referenceId}
              onChange={(e) => setReferenceId(e.target.value)}
              placeholder="e.g. TXN-ADM-20261027-891"
              className="w-full px-3 py-2 rounded-xl bg-surface-container border border-border text-on-surface text-xs font-mono font-medium focus:outline-none focus:border-primary transition-colors"
            />
          </div>
        </div>

        {/* Mandatory Business Justification / Admin Reason */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor={`${modalId}-reason`} className="block text-xs font-semibold text-on-surface">
              Mandatory Audit Reason / Notes <span className="text-rose-500">*</span>
            </label>
            <span
              className={`text-[11px] font-mono ${
                reason.trim().length < 10
                  ? 'text-amber-500 font-semibold'
                  : reason.trim().length > 500
                  ? 'text-rose-500 font-semibold'
                  : 'text-outline'
              }`}
            >
              {reason.trim().length} / 500 chars (min 10)
            </span>
          </div>
          <textarea
            id={`${modalId}-reason`}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why this wallet adjustment is being authorized (e.g. Reimbursing highway toll expense on Trip #1042 approved by Dispatch Lead)..."
            className="w-full px-3 py-2 rounded-xl bg-surface-container border border-border text-on-surface text-xs focus:outline-none focus:border-primary transition-colors resize-none leading-relaxed"
            required
          />
          {reason.trim().length > 0 && reason.trim().length < 10 && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
              Please enter at least 10 characters for audit compliance.
            </p>
          )}
        </div>

        {/* Projected Balance Live Calculation Card */}
        <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-500/10 via-surface-container to-surface-container-high border border-emerald-500/25 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold tracking-wider text-outline">
              Balance Progression
            </span>
            <span className="text-xs text-on-surface-variant font-mono mt-0.5">
              {formatCurrency(currentBalance)} + <span className="text-emerald-600 font-bold">{formatCurrency(parsedAmount)}</span>
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-300">
              Projected Balance
            </span>
            <span className="text-base font-bold font-mono text-emerald-700 dark:text-emerald-300 block">
              {formatCurrency(projectedBalance)}
            </span>
          </div>
        </div>

        {/* Governance Notice */}
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-surface-container-low border border-border text-[11px] text-on-surface-variant">
          <span className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.2">policy</span>
          <span>
            Every manual credit is an immutable transaction that logs your Administrator identity, IP address, and timestamp in the system audit ledger.
          </span>
        </div>

        {/* Actions Bar */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border">
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            type="submit"
            disabled={!isFormValid || isSubmitting}
            leftIcon={
              isSubmitting ? (
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <span className="material-symbols-outlined text-[16px]">verified</span>
              )
            }
          >
            {isSubmitting ? 'Authorizing Credit...' : `Authorize & Credit ${formatCurrency(parsedAmount)}`}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
