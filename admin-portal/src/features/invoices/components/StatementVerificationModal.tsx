import React, { useEffect, useState } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { useAuth } from '../../auth/hooks/useAuth';
import { statementsApi } from '../services/statementsApi';
import { MonthlyStatement, VerificationDetailsResponse } from '../types';
import { StatementStatusBadge } from './StatementStatusBadge';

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

interface StatementVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  statementId: number;
  onSuccess: (statement: MonthlyStatement) => void;
}

export const StatementVerificationModal: React.FC<StatementVerificationModalProps> = ({
  isOpen,
  onClose,
  statementId,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [auditData, setAuditData] = useState<VerificationDetailsResponse | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form state
  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved');
  const [comments, setComments] = useState<string>('');

  const loadVerificationDetails = async () => {
    try {
      setLoading(true);
      setFetchError(null);
      setSubmitError(null);
      const data = await statementsApi.getVerificationDetails(statementId);
      setAuditData(data);
    } catch (err: any) {
      console.error('Failed to load verification details:', err);
      setFetchError(err.message || 'Failed to retrieve statement verification details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && statementId) {
      loadVerificationDetails();
      setDecision('approved');
      setComments('');
      setSuccessMsg(null);
    }
  }, [isOpen, statementId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statementId) return;

    try {
      setSubmitting(true);
      setSubmitError(null);
      const res = await statementsApi.verifyStatement(statementId, {
        status: decision,
        comments: comments.trim() ? comments.trim() : undefined,
      });

      setSuccessMsg(
        res.statement?.status === 'verified'
          ? 'Dual-verification completed successfully! Statement is now verified and ready for publication.'
          : decision === 'rejected'
          ? 'Statement has been rejected and returned to draft for revisions.'
          : 'First administrator verification recorded! Statement is now pending second admin verification.'
      );

      onSuccess(res.statement);

      setTimeout(() => {
        onClose();
      }, 1800);
    } catch (err: any) {
      console.error('Verification submission failed:', err);
      setSubmitError(
        err.message || 'Verification submission failed. Please verify your administrator permissions.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const currentUserId = user?.id ? Number(user.id) : null;
  const isCreator = Boolean(
    auditData?.creator && currentUserId && Number(auditData.creator.id) === currentUserId
  ) || Boolean(auditData?.is_creator);

  const hasAlreadyVerified = Boolean(
    currentUserId &&
      auditData?.verifications?.some((v) => Number(v.verified_by) === currentUserId)
  ) || Boolean(auditData?.has_verified);

  const isFinalized =
    auditData?.statement?.status === 'verified' ||
    auditData?.statement?.status === 'published' ||
    auditData?.statement?.status === 'sent';

  const canSubmit = !isCreator && !hasAlreadyVerified && !isFinalized && !submitting;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Statement Verification & Sign-Off"
      subtitle="ADM-306 Two-Admin Authorization Guard"
      titleIcon={
        <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-[20px]">verified_user</span>
        </div>
      }
      maxWidth="2xl"
    >
      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center text-center">
          <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mb-3" />
          <p className="font-body-md text-on-surface-variant text-sm">
            Retrieving verification credentials & audit trail...
          </p>
        </div>
      ) : fetchError ? (
        <div className="p-4 rounded-xl bg-error-container text-on-error-container border border-error/20 flex items-start gap-3 my-4">
          <span className="material-symbols-outlined text-error text-[20px] shrink-0 mt-0.5">
            error
          </span>
          <div className="min-w-0">
            <h4 className="font-title-sm font-bold text-sm">Unable to Load Verification Dossier</h4>
            <p className="text-xs mt-0.5 opacity-90">{fetchError}</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 text-xs"
              onClick={loadVerificationDetails}
            >
              Retry
            </Button>
          </div>
        </div>
      ) : auditData ? (
        <div className="space-y-6">
          {/* Statement Quick Summary Card */}
          <div className="bg-surface-variant/40 rounded-xl p-4 border border-border flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                  {auditData.statement.statement_number || `#STM-${String(auditData.statement.id).padStart(4, '0')}`}
                </span>
                <span className="font-headline-sm text-base font-bold text-on-surface">
                  {auditData.statement.company_name || `Company #${auditData.statement.company_id}`}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant mt-1 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[14px]">calendar_month</span>
                Billing Period: {MONTH_NAMES[auditData.statement.month]} {auditData.statement.year}
                <span className="mx-1">•</span>
                {auditData.statement.total_trips} Dispatches
              </p>
            </div>

            <div className="text-right">
              <div className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Net Payable
              </div>
              <div className="font-headline-sm text-lg sm:text-xl font-bold font-mono text-on-surface">
                ₹{Number(auditData.statement.net_amount).toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                })}
              </div>
              <div className="mt-1">
                <StatementStatusBadge status={auditData.statement.status} />
              </div>
            </div>
          </div>

          {/* Statement Creator Information */}
          <div className="bg-surface rounded-xl p-3.5 border border-border flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-secondary/15 text-secondary flex items-center justify-center shrink-0 font-bold font-mono">
                {auditData.creator?.name ? auditData.creator.name[0].toUpperCase() : 'A'}
              </div>
              <div className="min-w-0">
                <span className="font-semibold text-on-surface block truncate">
                  Statement Created By: {auditData.creator?.name || 'Administrator'}
                </span>
                <span className="text-on-surface-variant text-[11px] block truncate">
                  {auditData.creator?.email || 'admin@hired.com'} • ID #{auditData.creator?.id || auditData.statement.created_by || '1'}
                </span>
              </div>
            </div>
            <span className="text-on-surface-variant text-[11px] shrink-0 font-medium">
              {new Date(auditData.statement.created_at).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>

          {/* 4-Step Verification Stepper Visual */}
          <div>
            <h4 className="font-label-sm text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">account_tree</span>
              Two-Admin Verification Audit Trail
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Step 1: Initial Creation */}
              <div className="p-3.5 rounded-xl border border-tertiary/20 bg-tertiary/5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-tertiary flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                    1. Consolidation
                  </span>
                  <span className="text-[10px] bg-tertiary/10 text-tertiary font-semibold px-2 py-0.5 rounded-full">
                    Complete
                  </span>
                </div>
                <p className="text-on-surface font-medium mt-1">
                  Draft generated by {auditData.creator?.name || `Admin #${auditData.statement.created_by || 1}`}
                </p>
                <p className="text-on-surface-variant text-[11px] mt-0.5">
                  Aggregated completed dispatches & route expenses.
                </p>
              </div>

              {/* Step 2: First Verification */}
              {auditData.verifications.length > 0 ? (
                <div className="p-3.5 rounded-xl border border-tertiary/20 bg-tertiary/5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-tertiary flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">check_circle</span>
                      2. First Verification
                    </span>
                    <span className="text-[10px] bg-tertiary/10 text-tertiary font-semibold px-2 py-0.5 rounded-full capitalize">
                      {auditData.verifications[0].status}
                    </span>
                  </div>
                  <p className="text-on-surface font-medium mt-1">
                    Verified by {auditData.verifications[0].verifier_name || `Admin #${auditData.verifications[0].verified_by}`}
                  </p>
                  <p className="text-on-surface-variant text-[11px] mt-0.5">
                    {auditData.verifications[0].comments
                      ? `"${auditData.verifications[0].comments}"`
                      : 'Audit approved without extra notes.'}
                  </p>
                  <span className="text-[10px] text-on-surface-variant mt-1 block">
                    {new Date(auditData.verifications[0].verified_at).toLocaleDateString('en-IN')}
                  </span>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl border border-amber-500/20 bg-amber-500/5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">pending</span>
                      2. First Verification
                    </span>
                    <span className="text-[10px] bg-amber-500/10 text-amber-600 font-semibold px-2 py-0.5 rounded-full">
                      Awaiting Audit
                    </span>
                  </div>
                  <p className="text-on-surface font-medium mt-1">Pending First Admin Review</p>
                  <p className="text-on-surface-variant text-[11px] mt-0.5">
                    Must be performed by an administrator other than creator.
                  </p>
                </div>
              )}

              {/* Step 3: Second Verification */}
              {auditData.verifications.length > 1 ? (
                <div className="p-3.5 rounded-xl border border-tertiary/20 bg-tertiary/5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-tertiary flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">check_circle</span>
                      3. Second Verification
                    </span>
                    <span className="text-[10px] bg-tertiary/10 text-tertiary font-semibold px-2 py-0.5 rounded-full capitalize">
                      {auditData.verifications[1].status}
                    </span>
                  </div>
                  <p className="text-on-surface font-medium mt-1">
                    Verified by {auditData.verifications[1].verifier_name || `Admin #${auditData.verifications[1].verified_by}`}
                  </p>
                  <p className="text-on-surface-variant text-[11px] mt-0.5">
                    {auditData.verifications[1].comments
                      ? `"${auditData.verifications[1].comments}"`
                      : 'Final sign-off approved.'}
                  </p>
                  <span className="text-[10px] text-on-surface-variant mt-1 block">
                    {new Date(auditData.verifications[1].verified_at).toLocaleDateString('en-IN')}
                  </span>
                </div>
              ) : (
                <div
                  className={`p-3.5 rounded-xl border text-xs ${
                    auditData.statement.status === 'pending_verification' ||
                    auditData.statement.status === 'pending_second_verification'
                      ? 'border-amber-500/30 bg-amber-500/10'
                      : 'border-border bg-surface-variant/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-bold flex items-center gap-1 ${
                        auditData.statement.status === 'pending_verification' ||
                        auditData.statement.status === 'pending_second_verification'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {auditData.statement.status === 'pending_verification' ||
                        auditData.statement.status === 'pending_second_verification'
                          ? 'lock_open'
                          : 'lock'}
                      </span>
                      3. Second Verification
                    </span>
                    <span className="text-[10px] bg-surface-variant text-on-surface-variant font-semibold px-2 py-0.5 rounded-full">
                      {auditData.statement.status === 'pending_verification' ||
                      auditData.statement.status === 'pending_second_verification'
                        ? 'Next Step'
                        : 'Locked'}
                    </span>
                  </div>
                  <p className="text-on-surface font-medium mt-1">Second Admin Approval</p>
                  <p className="text-on-surface-variant text-[11px] mt-0.5">
                    Requires a distinct second administrator user ID.
                  </p>
                </div>
              )}

              {/* Step 4: Company Publication */}
              <div
                className={`p-3.5 rounded-xl border text-xs ${
                  isFinalized
                    ? 'border-primary/20 bg-primary/5 text-primary'
                    : 'border-border bg-surface-variant/20 text-on-surface-variant'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px]">
                      {isFinalized ? 'public' : 'visibility_off'}
                    </span>
                    4. Company Access
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      isFinalized ? 'bg-primary/10 text-primary' : 'bg-surface-variant'
                    }`}
                  >
                    {isFinalized ? 'Unlocked' : 'Restricted'}
                  </span>
                </div>
                <p className="text-on-surface font-medium mt-1">
                  {isFinalized ? 'Accessible to B2B Partner' : 'Hidden from Company Portal'}
                </p>
                <p className="text-on-surface-variant text-[11px] mt-0.5">
                  {isFinalized
                    ? 'Client can view ledger and download tax statement.'
                    : 'Unverified statements are withheld from client access.'}
                </p>
              </div>
            </div>
          </div>

          {/* Restriction Warnings */}
          {isCreator && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 flex items-start gap-3">
              <span className="material-symbols-outlined text-[22px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                gavel
              </span>
              <div className="text-xs">
                <h5 className="font-bold text-sm">Creator Restriction Enforced</h5>
                <p className="mt-0.5 leading-relaxed">
                  You created/consolidated this monthly statement. HireD corporate governance
                  strictly requires an independent administrator to review and verify this document.
                  Verification action is disabled for your account.
                </p>
              </div>
            </div>
          )}

          {!isCreator && hasAlreadyVerified && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 flex items-start gap-3">
              <span className="material-symbols-outlined text-[22px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                sync_problem
              </span>
              <div className="text-xs">
                <h5 className="font-bold text-sm">Dual-Admin Separation Enforced</h5>
                <p className="mt-0.5 leading-relaxed">
                  You already submitted the initial verification on this statement. To prevent
                  single-operator financial fraud, the second verification must be submitted by a
                  different administrator.
                </p>
              </div>
            </div>
          )}

          {isFinalized && (
            <div className="p-4 rounded-xl bg-tertiary/10 border border-tertiary/30 text-tertiary flex items-start gap-3">
              <span className="material-symbols-outlined text-[22px] text-tertiary shrink-0 mt-0.5">
                verified
              </span>
              <div className="text-xs">
                <h5 className="font-bold text-sm">Dual-Verification Finalized</h5>
                <p className="mt-0.5 leading-relaxed text-on-surface-variant">
                  This statement has successfully passed dual-admin authorization and is marked as
                  verified. It is available in the corporate partner's billing portal.
                </p>
              </div>
            </div>
          )}

          {/* Submission Feedback Messages */}
          {submitError && (
            <div className="p-3.5 rounded-xl bg-error-container text-on-error-container border border-error/20 flex items-start gap-2.5 text-xs">
              <span className="material-symbols-outlined text-error text-[18px] shrink-0 mt-0.5">
                error
              </span>
              <div className="min-w-0">
                <span className="font-bold block">Verification Error</span>
                <span className="opacity-95">{submitError}</span>
              </div>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-tertiary/10 text-tertiary border border-tertiary/20 flex items-start gap-2.5 text-xs">
              <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                check_circle
              </span>
              <div className="min-w-0 font-semibold">{successMsg}</div>
            </div>
          )}

          {/* Interactive Verification Form (Visible only for eligible admins) */}
          {canSubmit && (
            <form onSubmit={handleSubmit} className="pt-2 border-t border-border space-y-4">
              <div className="space-y-2">
                <label className="font-label-md text-xs font-bold text-on-surface block">
                  Verification Decision
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDecision('approved')}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      decision === 'approved'
                        ? 'border-tertiary bg-tertiary/10 text-on-surface font-semibold shadow-xs'
                        : 'border-border bg-surface hover:bg-surface-variant/40 text-on-surface-variant'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-white ${
                        decision === 'approved' ? 'bg-tertiary' : 'bg-surface-variant text-on-surface-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    </div>
                    <div>
                      <div className="text-xs font-bold">Approve Statement</div>
                      <div className="text-[11px] text-on-surface-variant">
                        {auditData.verifications.length === 0
                          ? 'Advance to 2nd Admin'
                          : 'Final Approval & Publish'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDecision('rejected')}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      decision === 'rejected'
                        ? 'border-error bg-error/10 text-on-surface font-semibold shadow-xs'
                        : 'border-border bg-surface hover:bg-surface-variant/40 text-on-surface-variant'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-white ${
                        decision === 'rejected' ? 'bg-error' : 'bg-surface-variant text-on-surface-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-error">Reject Statement</div>
                      <div className="text-[11px] text-on-surface-variant">Return to draft</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Comments / Audit Notes */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="comments" className="font-label-md text-xs font-bold text-on-surface">
                    Audit Notes & Observations
                  </label>
                  <span className="text-[11px] text-on-surface-variant">Optional</span>
                </div>
                <textarea
                  id="comments"
                  rows={3}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Enter notes on route tariffs, verified toll expenses, or reason for sign-off..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all placeholder:text-on-surface-variant/50 resize-none"
                />
              </div>

              {/* Submit Action */}
              <div className="pt-2 flex items-center justify-end gap-3">
                <Button variant="secondary" size="md" onClick={onClose} disabled={submitting}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={decision === 'approved' ? 'primary' : 'destructive'}
                  size="md"
                  isLoading={submitting}
                  leftIcon={
                    <span className="material-symbols-outlined text-[18px]">
                      {decision === 'approved' ? 'verified' : 'cancel'}
                    </span>
                  }
                >
                  {decision === 'approved'
                    ? auditData.verifications.length === 0
                      ? 'Submit First Verification'
                      : 'Submit Dual-Verification Approval'
                    : 'Reject Statement'}
                </Button>
              </div>
            </form>
          )}

          {!canSubmit && (
            <div className="pt-2 border-t border-border flex justify-end">
              <Button variant="secondary" size="md" onClick={onClose}>
                Close
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
};
