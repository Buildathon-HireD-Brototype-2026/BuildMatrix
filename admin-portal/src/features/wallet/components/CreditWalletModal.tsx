import React, { useState, useId, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal/Modal';
import { Button } from '../../../components/common/Button/Button';
import { walletApi } from '../services/walletApi';
import {
  WalletTransaction,
  AdjustmentDirection,
  CREDIT_ADJUSTMENT_CATEGORIES,
  DEBIT_ADJUSTMENT_CATEGORIES,
} from '../types';

export interface CreditWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  driverId: number;
  driverName: string;
  driverPhone?: string | null;
  driverLicense?: string | null;
  currentBalance: number;
  currency?: string;
  initialMode?: AdjustmentDirection;
  onSuccess: (newTx: WalletTransaction) => void;
}

const QUICK_CREDIT_AMOUNTS = [500, 1000, 2500, 5000];
const QUICK_DEBIT_AMOUNTS = [200, 500, 1000, 2500];

export const CreditWalletModal: React.FC<CreditWalletModalProps> = ({
  isOpen,
  onClose,
  driverId,
  driverName,
  driverPhone,
  driverLicense,
  currentBalance,
  currency = 'INR',
  initialMode = 'credit',
  onSuccess,
}) => {
  const modalId = useId();
  const [mode, setMode] = useState<AdjustmentDirection>(initialMode);
  const [amount, setAmount] = useState<string>('500');
  const [category, setCategory] = useState<string>(CREDIT_ADJUSTMENT_CATEGORIES[0].id);
  const [reason, setReason] = useState<string>('');
  const [tripId, setTripId] = useState<string>('');
  const [referenceId, setReferenceId] = useState<string>(() => generateRefCode('credit'));
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Sync mode with initialMode prop when modal opens
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setCategory(
        initialMode === 'credit'
          ? CREDIT_ADJUSTMENT_CATEGORIES[0].id
          : DEBIT_ADJUSTMENT_CATEGORIES[0].id,
      );
      setReferenceId(generateRefCode(initialMode));
      setError(null);
    }
  }, [isOpen, initialMode]);

  function generateRefCode(dir: AdjustmentDirection): string {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomHex = Math.random().toString(36).substring(2, 7).toUpperCase();
    const prefix = dir === 'debit' ? 'TXN-DBT' : 'TXN-ADM';
    return `${prefix}-${dateStr}-${randomHex}`;
  }

  const handleModeChange = (newMode: AdjustmentDirection) => {
    if (newMode === mode) return;
    setMode(newMode);
    setReferenceId(generateRefCode(newMode));
    setCategory(
      newMode === 'credit'
        ? CREDIT_ADJUSTMENT_CATEGORIES[0].id
        : DEBIT_ADJUSTMENT_CATEGORIES[0].id,
    );
    setError(null);
  };

  const handleRegenerateRef = () => {
    setReferenceId(generateRefCode(mode));
  };

  // Auto-sanitize amount input: If admin enters negative value (e.g. -500), auto-switch to debit or take absolute value
  const handleAmountChange = (rawVal: string) => {
    if (rawVal.startsWith('-')) {
      const cleanNum = rawVal.replace(/-/g, '');
      setAmount(cleanNum);
      if (mode === 'credit') {
        handleModeChange('debit');
      }
      return;
    }
    setAmount(rawVal);
  };

  const parsedAmount = Math.abs(Number(amount)) || 0;
  const isDebit = mode === 'debit';
  const projectedBalance = isDebit
    ? Math.round((currentBalance - parsedAmount) * 100) / 100
    : Math.round((currentBalance + parsedAmount) * 100) / 100;

  const isAmountValid = parsedAmount >= 1 && parsedAmount <= 50000;
  const isReasonValid = reason.trim().length >= 10 && reason.trim().length <= 500;
  const isOverdraft = isDebit && parsedAmount > currentBalance;
  const isFormValid = isAmountValid && isReasonValid && Boolean(category) && !isOverdraft;

  const formatCurrency = (val: number) => {
    const symbol = currency === 'INR' ? '₹' : `${currency} `;
    return `${symbol}${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || isSubmitting) return;

    setError(null);
    setIsSubmitting(true);

    try {
      const payload = {
        driver_id: driverId,
        type: mode,
        amount: parsedAmount,
        category,
        reason: reason.trim(),
        reference_id: referenceId.trim() || undefined,
        trip_id: tripId.trim() ? Number(tripId.trim()) : undefined,
      };

      const tx = await walletApi.adjustDriverWallet(payload);
      onSuccess(tx);
      onClose();
    } catch (err: any) {
      console.error('[AdjustWalletModal] Failed to adjust wallet:', err);
      setError(err?.message || `Failed to ${mode} driver wallet. Please verify amounts and try again.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeCategories = isDebit ? DEBIT_ADJUSTMENT_CATEGORIES : CREDIT_ADJUSTMENT_CATEGORIES;
  const quickAmounts = isDebit ? QUICK_DEBIT_AMOUNTS : QUICK_CREDIT_AMOUNTS;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isDebit ? 'Debit / Deduct Driver Wallet' : 'Credit Driver Digital Wallet'}
      subtitle="Manual financial balance adjustment with mandatory audit logging (ADM-304)"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="flex flex-col max-h-[calc(90vh-120px)] sm:max-h-[calc(85vh-140px)]">
        {/* Scrollable Form Content */}
        <div className="overflow-y-auto pr-1 sm:pr-2 space-y-4 flex-1">
          {/* Error Alert */}
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-400 text-xs flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-rose-500 shrink-0">error</span>
              <div className="flex-1">
                <p className="font-semibold">Adjustment Authorisation Failed</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* Adjustment Mode Toggle Segmented Control */}
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-outline mb-1.5">
              Adjustment Operation Type
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-container-high/70 border border-border">
              <button
                type="button"
                onClick={() => handleModeChange('credit')}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === 'credit'
                    ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/30'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">add_circle</span>
                <span>+ Credit (Add Funds)</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('debit')}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === 'debit'
                    ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-500/30'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">remove_circle</span>
                <span>- Debit (Deduct Funds)</span>
              </button>
            </div>
          </div>

          {/* Target Driver Summary Card - Ultra Responsive */}
          <div className="p-3 sm:p-4 rounded-xl bg-surface-container-high/60 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                {driverName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-on-surface truncate">{driverName}</span>
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-surface-container border border-border text-on-surface-variant font-medium">
                    #{driverId}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap text-[11px] text-on-surface-variant mt-0.5">
                  {driverPhone && <span>Phone: {driverPhone}</span>}
                  {driverPhone && driverLicense && <span>•</span>}
                  {driverLicense && <span>Lic: {driverLicense}</span>}
                </div>
              </div>
            </div>

            <div className="sm:text-right shrink-0 flex sm:flex-col justify-between items-center sm:items-end pt-2 sm:pt-0 border-t sm:border-t-0 border-border/50">
              <span className="text-[10px] uppercase tracking-wider text-outline font-semibold block">
                Current Balance
              </span>
              <span className="text-base sm:text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                {formatCurrency(currentBalance)}
              </span>
            </div>
          </div>

          {/* Amount Input with Quick Chips */}
          <div>
            <label htmlFor={`${modalId}-amount`} className="block text-xs font-semibold text-on-surface mb-1.5">
              {isDebit ? 'Debit Amount (₹)' : 'Credit Amount (₹)'} <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-on-surface-variant font-mono">
                {isDebit ? '- ₹' : '+ ₹'}
              </span>
              <input
                id={`${modalId}-amount`}
                type="number"
                step="any"
                min="1"
                max="50000"
                value={amount}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="0.00"
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-container border text-on-surface text-sm font-mono font-bold focus:outline-none transition-colors ${
                  isOverdraft
                    ? 'border-rose-500 focus:border-rose-600'
                    : 'border-border focus:border-primary'
                }`}
                required
              />
            </div>

            {/* Quick selection chips */}
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              <span className="text-[11px] text-outline font-medium mr-1">Quick:</span>
              {quickAmounts.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setAmount(String(q))}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    parsedAmount === q
                      ? isDebit
                        ? 'bg-rose-600 text-white shadow-2xs'
                        : 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-surface-container-high hover:bg-surface-container-highest border border-border text-on-surface-variant'
                  }`}
                >
                  {isDebit ? `-₹${q.toLocaleString('en-IN')}` : `+₹${q.toLocaleString('en-IN')}`}
                </button>
              ))}
            </div>

            {parsedAmount > 50000 && (
              <p className="text-[11px] text-rose-500 mt-1">Maximum allowed per transaction is ₹50,000.</p>
            )}

            {isOverdraft && (
              <p className="text-[11px] font-medium text-rose-500 mt-1 flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">warning</span>
                <span>
                  Insufficient funds: Cannot debit {formatCurrency(parsedAmount)} from balance of {formatCurrency(currentBalance)}.
                </span>
              </p>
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
              className="w-full px-3 py-2.5 rounded-xl bg-surface-container border border-border text-on-surface text-xs font-medium focus:outline-none focus:border-primary cursor-pointer leading-normal"
              required
            >
              {activeCategories.map((cat) => (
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
                  className="text-[11px] text-primary hover:underline font-semibold cursor-pointer shrink-0"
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
              placeholder={
                isDebit
                  ? 'Explain why this balance deduction is being authorized (e.g. Recovering prepaid fuel advance or disciplinary fine for unnotified cancellation approved by Fleet Manager)...'
                  : 'Explain why this wallet adjustment is being authorized (e.g. Reimbursing highway toll expense on Trip #1042 approved by Dispatch Lead)...'
              }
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
          <div
            className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
              isOverdraft
                ? 'bg-rose-500/10 border-rose-500/30'
                : isDebit
                ? 'bg-gradient-to-r from-rose-500/10 via-surface-container to-surface-container-high border-rose-500/25'
                : 'bg-gradient-to-r from-emerald-500/10 via-surface-container to-surface-container-high border-emerald-500/25'
            }`}
          >
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold tracking-wider text-outline flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[15px]">
                  {isDebit ? 'trending_down' : 'trending_up'}
                </span>
                Balance Progression
              </span>
              <span className="text-xs text-on-surface-variant font-mono mt-0.5">
                {formatCurrency(currentBalance)}{' '}
                {isDebit ? (
                  <span className="text-rose-600 font-bold">- {formatCurrency(parsedAmount)}</span>
                ) : (
                  <span className="text-emerald-600 font-bold">+ {formatCurrency(parsedAmount)}</span>
                )}
              </span>
            </div>

            <div className="sm:text-right">
              <span
                className={`text-[10px] uppercase font-bold tracking-wider block ${
                  isOverdraft
                    ? 'text-rose-600 dark:text-rose-400'
                    : isDebit
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-emerald-700 dark:text-emerald-300'
                }`}
              >
                Projected Balance
              </span>
              <span
                className={`text-base sm:text-lg font-bold font-mono block ${
                  isOverdraft
                    ? 'text-rose-600 dark:text-rose-400'
                    : isDebit
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {formatCurrency(projectedBalance)}
              </span>
            </div>
          </div>

          {/* Governance Notice */}
          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-surface-container-low border border-border text-[11px] text-on-surface-variant">
            <span className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.2">policy</span>
            <span>
              Every manual {mode} is an immutable transaction that logs your Administrator identity, IP address, and timestamp in the system audit ledger.
            </span>
          </div>
        </div>

        {/* Sticky Actions Bar at Bottom */}
        <div className="flex items-center justify-end gap-2.5 pt-3 mt-3 border-t border-border shrink-0">
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant={isDebit ? 'destructive' : 'primary'}
            size="sm"
            type="submit"
            disabled={!isFormValid || isSubmitting}
            leftIcon={
              isSubmitting ? (
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <span className="material-symbols-outlined text-[16px]">
                  {isDebit ? 'remove_circle' : 'verified'}
                </span>
              )
            }
          >
            {isSubmitting
              ? isDebit
                ? 'Authorizing Debit...'
                : 'Authorizing Credit...'
              : isDebit
              ? `Authorize & Debit ${formatCurrency(parsedAmount)}`
              : `Authorize & Credit ${formatCurrency(parsedAmount)}`}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export const AdjustWalletModal = CreditWalletModal;
