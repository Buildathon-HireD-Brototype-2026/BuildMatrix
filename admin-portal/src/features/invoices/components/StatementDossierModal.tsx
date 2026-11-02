import React, { useEffect, useState, useMemo } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { useAuth } from '../../auth/hooks/useAuth';
import { statementsApi } from '../services/statementsApi';
import {
  MonthlyStatement,
  StatementDetails,
  VerificationDetailsResponse,
} from '../types';
import { StatementStatusBadge } from './StatementStatusBadge';
import { StatementPublishModal } from './StatementPublishModal';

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

interface StatementDossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  statementId: number;
  onSuccess?: (statement: MonthlyStatement) => void;
}

export const StatementDossierModal: React.FC<StatementDossierModalProps> = ({
  isOpen,
  onClose,
  statementId,
  onSuccess,
}) => {
  const { user } = useAuth();

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [details, setDetails] = useState<StatementDetails | null>(null);
  const [auditData, setAuditData] = useState<VerificationDetailsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form state
  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved');
  const [comments, setComments] = useState<string>('');
  const [regenerating, setRegenerating] = useState<boolean>(false);
  const [isPublishOpen, setIsPublishOpen] = useState<boolean>(false);

  const formatCurrency = (val: number | string | undefined): string => {
    const num = Number(val || 0);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(num);
  };

  const loadData = async () => {
    if (!statementId) return;
    try {
      setLoading(true);
      setError(null);
      setSubmitError(null);

      const [stmtDetails, verifAudit] = await Promise.all([
        statementsApi.getStatementDetails(statementId),
        statementsApi.getVerificationDetails(statementId),
      ]);

      setDetails(stmtDetails);
      setAuditData(verifAudit);
    } catch (err: any) {
      console.error('Failed to load statement dossier:', err);
      setError(err.message || 'Failed to retrieve statement details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && statementId) {
      loadData();
      setDecision('approved');
      setComments('');
      setSuccessMsg(null);
    }
  }, [isOpen, statementId]);

  const handleRegenerate = async () => {
    if (!details) return;
    try {
      setRegenerating(true);
      setSubmitError(null);
      const updated = await statementsApi.consolidateStatement({
        company_id: details.company_id,
        month: details.month,
        year: details.year,
      });
      setSuccessMsg('Statement re-generated successfully! Dispatches have been re-synced and verification workflow reset.');
      if (onSuccess) {
        onSuccess(updated);
      }
      await loadData();
    } catch (err: any) {
      console.error('Re-generation failed:', err);
      setSubmitError(err.message || 'Failed to re-generate statement.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statementId) return;

    if (decision === 'rejected' && comments.trim().length < 5) {
      setSubmitError('A detailed reason of at least 5 characters is required to reject a statement.');
      return;
    }

    try {
      setSubmitting(true);
      setSubmitError(null);

      const res = await statementsApi.verifyStatement(statementId, {
        status: decision,
        comments: comments.trim() ? comments.trim() : undefined,
      });

      const updated = res.statement;
      const isDualApproved = updated?.status === 'verified';

      setSuccessMsg(
        isDualApproved
          ? 'Dual-verification completed successfully! The statement is now published to the company.'
          : decision === 'rejected'
          ? `Statement rejected and returned to draft. A notification email has been dispatched to ${auditData?.creator?.email || 'the creator'}.`
          : 'First administrator verification recorded! Statement is now pending second admin verification.'
      );

      if (onSuccess) {
        onSuccess(updated);
      }

      // Refresh modal data to reflect the new state
      await loadData();

      // Clear form comments
      setComments('');
    } catch (err: any) {
      console.error('Verification failed:', err);
      setSubmitError(err.message || 'Verification submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const periodLabel = useMemo(() => {
    if (!details) return '';
    return `${MONTH_NAMES[details.month] || details.month} ${details.year}`;
  }, [details]);

  const refCode = useMemo(() => {
    if (!details) return '';
    return details.statement_number || `#STM-${String(details.id).padStart(4, '0')}`;
  }, [details]);

  const isPublished = details?.status === 'published';
  const isVerified = details?.status === 'verified';
  const approvedVerifications = (details?.verifications || []).filter((v) => v.status === 'approved');
  const creatorVerification = approvedVerifications[0];
  const secondVerification = approvedVerifications[1];

  const canVerify = Boolean(auditData?.can_verify);
  const isCreator = auditData?.is_creator ?? (Boolean(details?.created_by && user?.id && Number(details.created_by) === Number(user.id)));
  const currentStep = auditData?.current_step || (approvedVerifications.length === 0 ? 'creator_signoff' : 'second_admin_verification');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Statement Dossier & Audit • ${periodLabel || 'Monthly Review'}`}
      maxWidth="5xl"
    >
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
          <p className="text-sm font-medium text-on-surface-variant">
            Retrieving consolidated freight statement and dual-verification records...
          </p>
        </div>
      ) : error ? (
        <div className="py-12 px-4 text-center">
          <div className="w-12 h-12 rounded-full bg-error/10 text-error flex items-center justify-center mx-auto mb-3">
            <span className="material-symbols-outlined text-2xl">error</span>
          </div>
          <h3 className="font-title-md text-base font-bold text-on-surface mb-1">
            Failed to Load Statement Dossier
          </h3>
          <p className="text-sm text-on-surface-variant max-w-md mx-auto mb-5">{error}</p>
          <Button variant="secondary" size="md" onClick={loadData}>
            Retry
          </Button>
        </div>
      ) : details ? (
        <div className="space-y-6">
          {/* Success Banner */}
          {successMsg && (
            <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-600 dark:text-emerald-400 text-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
              <span className="font-medium">{successMsg}</span>
            </div>
          )}

          {/* Header Card: Company & Period */}
          <div className="bg-surface-variant/40 rounded-xl p-4 border border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                  {refCode}
                </span>
                <h3 className="font-title-lg text-lg font-bold text-on-surface">
                  {details.company_name || `Company #${details.company_id}`}
                </h3>
                <StatementStatusBadge status={details.status} />
              </div>
              <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-on-surface-variant mt-1.5">
                {details.company_email && (
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">mail</span>
                    {details.company_email}
                  </span>
                )}
                {details.creator && (
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">person</span>
                    Created by {details.creator.name}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-[15px]">calendar_today</span>
                  {new Date(details.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant block">
                Net Company Payable
              </span>
              <span className="font-mono text-2xl font-black text-on-surface">
                {formatCurrency(details.net_amount)}
              </span>
            </div>
          </div>

          {/* Rejection Alert Banner */}
          {auditData?.is_rejected && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-xs space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-red-600 dark:text-red-400 text-xl shrink-0 mt-0.5">
                    cancel
                  </span>
                  <div>
                    <h4 className="font-bold text-red-700 dark:text-red-400 text-sm">
                      Statement Rejected by Peer Reviewer ({auditData.rejection_details?.verifier_name || 'Second Admin'})
                    </h4>
                    <p className="text-on-surface-variant mt-0.5">
                      Rejected on{' '}
                      {auditData.rejection_details?.verified_at
                        ? new Date(auditData.rejection_details.verified_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Recent review'}
                      . An email notification was dispatched to creator ({auditData.creator?.email || 'Creator'}).
                    </p>
                  </div>
                </div>
                {auditData.is_creator && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleRegenerate}
                    isLoading={regenerating}
                    leftIcon={<span className="material-symbols-outlined text-[16px]">sync</span>}
                    className="shrink-0"
                  >
                    Re-Generate Statement
                  </Button>
                )}
              </div>
              <div className="p-3 bg-surface/80 rounded-lg border border-red-500/20 text-on-surface">
                <span className="font-semibold text-red-600 dark:text-red-400 block mb-0.5">
                  Mandatory Rejection Reason:
                </span>
                <p className="italic text-xs font-mono">"{auditData.rejection_details?.comments}"</p>
              </div>
            </div>
          )}

          {/* Two-Admin Governance Audit Progress Tracker */}
          <div className="bg-surface rounded-xl p-4 border border-border">
            <div className="flex items-center justify-between mb-3.5">
              <h4 className="font-label-sm text-xs font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">policy</span>
                ADM-306 Two-Admin Authorization Audit Trail
              </h4>
              <span className="text-[11px] font-semibold text-primary">
                {approvedVerifications.length} of 2 Approvals Complete
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {/* Step 1: Statement Generated */}
              <div className="bg-surface-variant/30 rounded-lg p-3 border border-border/80">
                <div className="flex items-center gap-2 mb-1">
                  <span className="material-symbols-outlined text-[18px] text-emerald-500">
                    check_circle
                  </span>
                  <span className="text-xs font-bold text-on-surface">1. Statement Generated</span>
                </div>
                <div className="text-[11px] text-on-surface-variant leading-tight">
                  Generated by {details.creator_name || details.creator?.name || 'Administrator'}
                </div>
                <div className="text-[10px] text-on-surface-variant/70 mt-1">
                  {new Date(details.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>

              {/* Step 2: Creator Sign-Off */}
              <div
                className={`rounded-lg p-3 border ${
                  creatorVerification
                    ? 'bg-surface-variant/30 border-border/80'
                    : auditData?.is_rejected
                    ? 'bg-red-500/5 border-red-500/20'
                    : 'bg-primary/5 border-primary/20'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      creatorVerification
                        ? 'text-emerald-500'
                        : auditData?.is_rejected
                        ? 'text-red-500'
                        : 'text-primary'
                    }`}
                  >
                    {creatorVerification ? 'check_circle' : auditData?.is_rejected ? 'sync_problem' : 'assignment_ind'}
                  </span>
                  <span className="text-xs font-bold text-on-surface">2. Creator Sign-Off</span>
                </div>
                {creatorVerification ? (
                  <>
                    <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Approved by {creatorVerification.verifier_name || `Admin #${creatorVerification.verified_by}`}
                    </div>
                    {creatorVerification.comments && (
                      <div className="text-[10px] text-on-surface-variant italic truncate mt-0.5" title={creatorVerification.comments}>
                        "{creatorVerification.comments}"
                      </div>
                    )}
                    <div className="text-[10px] text-on-surface-variant/70 mt-1">
                      {new Date(creatorVerification.verified_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </>
                ) : auditData?.is_rejected ? (
                  <div className="text-[11px] text-red-600 dark:text-red-400 font-medium leading-tight">
                    Requires re-generation following peer review rejection.
                  </div>
                ) : (
                  <div className="text-[11px] text-on-surface-variant leading-tight">
                    Awaiting initial sign-off by statement creator.
                  </div>
                )}
              </div>

              {/* Step 3: Second Admin Review */}
              <div
                className={`rounded-lg p-3 border ${
                  secondVerification
                    ? 'bg-surface-variant/30 border-border/80'
                    : auditData?.is_rejected
                    ? 'bg-red-500/10 border-red-500/30'
                    : creatorVerification
                    ? 'bg-primary/5 border-primary/20'
                    : 'bg-surface-variant/10 border-border/40 opacity-70'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      secondVerification
                        ? 'text-emerald-500'
                        : auditData?.is_rejected
                        ? 'text-red-500'
                        : creatorVerification
                        ? 'text-primary'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {secondVerification ? 'check_circle' : auditData?.is_rejected ? 'cancel' : 'verified_user'}
                  </span>
                  <span className="text-xs font-bold text-on-surface">3. 2nd Admin Audit</span>
                </div>
                {secondVerification ? (
                  <>
                    <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Approved by {secondVerification.verifier_name || `Admin #${secondVerification.verified_by}`}
                    </div>
                    {secondVerification.comments && (
                      <div className="text-[10px] text-on-surface-variant italic truncate mt-0.5" title={secondVerification.comments}>
                        "{secondVerification.comments}"
                      </div>
                    )}
                    <div className="text-[10px] text-on-surface-variant/70 mt-1">
                      {new Date(secondVerification.verified_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </>
                ) : auditData?.is_rejected ? (
                  <>
                    <div className="text-[11px] font-bold text-red-600 dark:text-red-400">
                      Rejected by {auditData.rejection_details?.verifier_name || 'Admin'}
                    </div>
                    {auditData.rejection_details?.comments && (
                      <div className="text-[10px] text-red-500/80 italic truncate mt-0.5" title={auditData.rejection_details.comments}>
                        "{auditData.rejection_details.comments}"
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-[11px] text-on-surface-variant leading-tight">
                    {creatorVerification
                      ? 'Awaiting peer sign-off by a distinct administrator.'
                      : 'Locked until Creator Sign-Off.'}
                  </div>
                )}
              </div>

              {/* Step 4: Company Portal Release */}
              <div
                className={`rounded-lg p-3 border ${
                  isPublished
                    ? 'bg-teal-500/10 border-teal-500/30'
                    : isVerified
                    ? 'bg-amber-500/10 border-amber-500/30'
                    : 'bg-surface-variant/10 border-border/40 opacity-70'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      isPublished
                        ? 'text-teal-600 dark:text-teal-400'
                        : isVerified
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {isPublished ? 'cloud_done' : isVerified ? 'publish' : 'lock'}
                  </span>
                  <span className="text-xs font-bold text-on-surface">4. Company Portal</span>
                </div>
                <div className="text-[11px] leading-tight">
                  {isPublished ? (
                    <span className="text-teal-600 dark:text-teal-400 font-semibold">
                      Published & Accessible
                    </span>
                  ) : isVerified ? (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      Ready to Publish
                    </span>
                  ) : (
                    <span className="text-on-surface-variant">Restricted from client portal</span>
                  )}
                </div>
                <div className="text-[10px] text-on-surface-variant/70 mt-1">
                  {isPublished
                    ? (details.published_at ? `Published on ${new Date(details.published_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : 'Released to partner')
                    : isVerified
                    ? 'Awaiting Admin Release'
                    : 'Awaiting 2 sign-offs'}
                </div>
              </div>
            </div>
          </div>

          {/* Financial Breakdown Cards */}
          <div>
            <h4 className="font-label-sm text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2.5 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
              Financial Breakdown & Commercial Splits
            </h4>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="bg-surface rounded-xl p-3 border border-border">
                <span className="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">
                  Freight Fares
                </span>
                <span className="font-mono text-base font-bold text-on-surface block">
                  {formatCurrency(details.total_amount)}
                </span>
                <span className="text-[10px] text-on-surface-variant mt-0.5 block">
                  {details.total_trips} Dispatches
                </span>
              </div>

              <div className="bg-surface rounded-xl p-3 border border-border">
                <span className="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">
                  Driver Share
                </span>
                <span className="font-mono text-base font-bold text-primary block">
                  {formatCurrency(details.total_driver_share)}
                </span>
                <span className="text-[10px] text-primary/80 mt-0.5 block font-medium">
                  {details.driver_share_percent}% Tariff Rate
                </span>
              </div>

              <div className="bg-surface rounded-xl p-3 border border-border">
                <span className="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">
                  Platform Share
                </span>
                <span className="font-mono text-base font-bold text-primary block">
                  {formatCurrency(details.total_platform_share)}
                </span>
                <span className="text-[10px] text-primary/80 mt-0.5 block font-medium">
                  {details.platform_share_percent}% Margin Rate
                </span>
              </div>

              <div className="bg-surface rounded-xl p-3 border border-border">
                <span className="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">
                  Route Expenses
                </span>
                <span className="font-mono text-base font-bold text-amber-600 dark:text-amber-400 block">
                  {formatCurrency(details.total_expenses)}
                </span>
                <span className="text-[10px] text-on-surface-variant mt-0.5 block">
                  Tolls & Fuel Reimbursed
                </span>
              </div>

              <div className="bg-surface rounded-xl p-3 border border-border col-span-2 md:col-span-1 bg-surface-variant/20">
                <span className="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">
                  Net Statement
                </span>
                <span className="font-mono text-base font-extrabold text-on-surface block">
                  {formatCurrency(details.net_amount)}
                </span>
                <span className="text-[10px] text-on-surface-variant mt-0.5 block">
                  Gross + Expenses
                </span>
              </div>
            </div>
          </div>

          {/* Consolidated Dispatches Table */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="font-label-sm text-xs font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">local_shipping</span>
                Consolidated Dispatches ({details.trips?.length || 0})
              </h4>
              {(details.trips?.length || 0) > 3 && (
                <span className="text-[11px] text-on-surface-variant flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">swap_vert</span>
                  Scroll to view all {details.trips.length} dispatches
                </span>
              )}
            </div>

            {(!details.trips || details.trips.length === 0) ? (
              <div className="py-8 px-4 text-center bg-surface rounded-xl border border-border">
                <p className="text-xs text-on-surface-variant">
                  No completed trip dispatches recorded for this billing cycle.
                </p>
              </div>
            ) : (
              <div className="border border-border rounded-xl overflow-hidden bg-surface shadow-sm">
                <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-surface-variant sticky top-0 z-10 border-b border-border text-[11px] font-semibold text-on-surface-variant shadow-sm">
                      <tr>
                        <th className="py-2.5 px-3">Trip Number</th>
                        <th className="py-2.5 px-3">Order</th>
                        <th className="py-2.5 px-3">Route</th>
                        <th className="py-2.5 px-3">Vehicle</th>
                        <th className="py-2.5 px-3">Fare</th>
                        <th className="py-2.5 px-3">Driver Share</th>
                        <th className="py-2.5 px-3">Platform Share</th>
                        <th className="py-2.5 px-3">Expenses</th>
                        <th className="py-2.5 px-3">Completed Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {details.trips.map((trip) => {
                        const tripExpenses = (trip.expenses || []).reduce(
                          (acc, curr) => acc + Number(curr.amount || 0),
                          0
                        );
                        return (
                          <tr key={trip.id} className="hover:bg-surface-variant/20 transition-colors">
                            <td className="py-2.5 px-3 font-mono font-semibold text-primary whitespace-nowrap">
                              {trip.trip_number || `TRP-${trip.id}`}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-on-surface-variant whitespace-nowrap">
                              {trip.order_number || `ORD-${trip.id}`}
                            </td>
                            <td className="py-2.5 px-3 max-w-[180px] truncate" title={`${trip.pickup_location || 'Origin'} → ${trip.drop_location || 'Destination'}`}>
                              <span className="text-on-surface">{trip.pickup_location?.split(',')[0]}</span>
                              <span className="text-on-surface-variant mx-1">→</span>
                              <span className="text-on-surface">{trip.drop_location?.split(',')[0]}</span>
                            </td>
                            <td className="py-2.5 px-3 text-on-surface-variant whitespace-nowrap">
                              {trip.vehicle_type || 'Truck'}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-semibold text-on-surface whitespace-nowrap">
                              {formatCurrency(trip.trip_amount)}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-primary whitespace-nowrap">
                              <div>{formatCurrency(trip.driver_share_amount)}</div>
                              <div className="text-[10px] text-primary/70">{trip.driver_share_percent || 30}%</div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-primary whitespace-nowrap">
                              <div>{formatCurrency(trip.platform_share_amount)}</div>
                              <div className="text-[10px] text-primary/70">{trip.platform_share_percent || 70}%</div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-on-surface-variant whitespace-nowrap">
                              {formatCurrency(tripExpenses)}
                            </td>
                            <td className="py-2.5 px-3 text-on-surface-variant whitespace-nowrap text-[11px]">
                              {trip.end_time || trip.created_at
                                ? new Date(trip.end_time || trip.created_at || '').toLocaleDateString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                  })
                                : 'Completed'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Embedded Verification Action & Audit Panel */}
          <div className="border border-border rounded-xl p-4 bg-surface-variant/20">
            {isPublished ? (
              <div className="flex items-center gap-3 text-teal-600 dark:text-teal-400">
                <span className="material-symbols-outlined text-2xl">cloud_done</span>
                <div>
                  <h4 className="text-sm font-bold">Statement Published & Released to Partner</h4>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    This statement is active and visible in the corporate partner portal.
                    {details.published_at && ` Released on ${new Date(details.published_at).toLocaleString('en-IN')}.`}
                  </p>
                </div>
              </div>
            ) : isVerified ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
                <div className="flex items-start gap-3 text-emerald-700 dark:text-emerald-400">
                  <span className="material-symbols-outlined text-2xl shrink-0 mt-0.5">verified</span>
                  <div>
                    <h4 className="text-sm font-bold">Dual-Admin Verification Complete & Authorized</h4>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Both administrators have approved this statement. Click <strong>Publish Statement</strong> to release it to the corporate partner portal.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => setIsPublishOpen(true)}
                  className="bg-teal-600 hover:bg-teal-700 text-white shrink-0 shadow-sm"
                  disabled={!isCreator}
                  leftIcon={<span className="material-symbols-outlined text-[18px]">publish</span>}
                >
                  {isCreator ? 'Publish Statement' : 'Awaiting Creator Release'}
                </Button>
              </div>
            ) : auditData?.is_rejected ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-bold text-xs uppercase tracking-wider">
                  <span className="material-symbols-outlined text-[18px]">build_circle</span>
                  Statement Revision State (Post-Rejection)
                </div>
                {auditData.is_creator ? (
                  <div className="p-3.5 bg-red-500/5 border border-red-500/20 rounded-xl space-y-3">
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      This statement was rejected by the peer reviewer ({auditData.rejection_details?.verifier_name || 'Admin'}). As the creator, you can re-generate this statement to pull in any dispatch updates, adjust fare calculations, and reset the verification cycle back to Step 1.
                    </p>
                    <div className="flex items-center justify-end">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={handleRegenerate}
                        isLoading={regenerating}
                        leftIcon={<span className="material-symbols-outlined text-[16px]">sync</span>}
                      >
                        Re-Generate Statement & Reset Workflow
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-2 text-on-surface-variant text-xs">
                    <span className="material-symbols-outlined text-amber-500 text-xl">schedule</span>
                    <div>
                      <span className="font-semibold text-on-surface block">
                        Awaiting Revision & Re-Generation by Creator
                      </span>
                      <span>
                        This statement was rejected by peer review. The statement creator ({details.creator?.name || 'Admin 1'}) has been notified to re-generate the statement.
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : canVerify ? (
              <form onSubmit={handleSubmitVerification} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">verified_user</span>
                    {currentStep === 'creator_signoff'
                      ? 'Step 1 of 2: Statement Creator Initial Sign-Off'
                      : 'Step 2 of 2: Independent Second Administrator Peer Audit'}
                  </h4>
                  <span className="text-[11px] text-on-surface-variant font-medium">
                    Logged in as: <strong className="text-on-surface">{user?.name || 'Administrator'}</strong>
                    {currentStep === 'creator_signoff' && ' (Statement Creator)'}
                  </span>
                </div>

                {submitError && (
                  <div className="p-3 bg-error/10 border border-error/30 rounded-lg text-error text-xs flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">error</span>
                    <span>{submitError}</span>
                  </div>
                )}

                {currentStep === 'creator_signoff' ? (
                  /* Creator Step 1: No reject option, only approve or re-generate */
                  <>
                    <div className="p-3.5 bg-primary/5 border border-primary/20 rounded-xl text-xs space-y-1">
                      <div className="font-bold text-on-surface flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[18px] text-primary">assignment_turned_in</span>
                        Ready for Creator Authorization
                      </div>
                      <p className="text-on-surface-variant leading-relaxed">
                        As the statement creator, please verify that all trip fares, driver shares, and platform margins above are accurate. Submitting your sign-off will advance this statement to a distinct second administrator for independent peer review.
                      </p>
                    </div>

                    {/* Audit Comments Textarea */}
                    <div>
                      <label className="block text-xs font-semibold text-on-surface mb-1">
                        Creator Audit Notes & Observations <span className="font-normal text-on-surface-variant">(Optional)</span>
                      </label>
                      <textarea
                        rows={2}
                        value={comments}
                        onChange={(e) => setComments(e.target.value)}
                        placeholder="Enter optional notes on tariff verification, route toll expenses, or commercial remarks..."
                        className="w-full text-xs p-2.5 bg-surface border border-border rounded-lg text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>

                    {/* Actions: Re-Generate (left) and Submit Sign-off (right) */}
                    <div className="flex items-center justify-between pt-1">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleRegenerate}
                        isLoading={regenerating}
                        leftIcon={<span className="material-symbols-outlined text-[16px]">sync</span>}
                        title="Re-scan and pull latest completed dispatches"
                      >
                        Re-Generate Statement
                      </Button>

                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        isLoading={submitting}
                        leftIcon={<span className="material-symbols-outlined text-[16px]">verified_user</span>}
                      >
                        Submit Creator Sign-Off & Advance to Peer Audit
                      </Button>
                    </div>
                  </>
                ) : (
                  /* Second Admin Step 2: Approve or Reject (mandatory comments on reject) */
                  <>
                    {/* Decision Selector */}
                    <div className="grid grid-cols-2 gap-3">
                      <label
                        className={`cursor-pointer border rounded-xl p-3 flex items-center gap-2.5 transition-all ${
                          decision === 'approved'
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold'
                            : 'border-border bg-surface text-on-surface hover:bg-surface-variant/30'
                        }`}
                      >
                        <input
                          type="radio"
                          name="decision"
                          value="approved"
                          checked={decision === 'approved'}
                          onChange={() => setDecision('approved')}
                          className="text-emerald-600 focus:ring-emerald-500"
                        />
                        <div className="text-xs">
                          <div className="font-bold flex items-center gap-1">
                            <span className="material-symbols-outlined text-[16px] text-emerald-500">check_circle</span>
                            Approve Statement
                          </div>
                          <div className="text-[10px] text-on-surface-variant font-normal mt-0.5">
                            Finalize dual-verification & publish to client portal
                          </div>
                        </div>
                      </label>

                      <label
                        className={`cursor-pointer border rounded-xl p-3 flex items-center gap-2.5 transition-all ${
                          decision === 'rejected'
                            ? 'border-error bg-error/10 text-error font-semibold'
                            : 'border-border bg-surface text-on-surface hover:bg-surface-variant/30'
                        }`}
                      >
                        <input
                          type="radio"
                          name="decision"
                          value="rejected"
                          checked={decision === 'rejected'}
                          onChange={() => setDecision('rejected')}
                          className="text-error focus:ring-error"
                        />
                        <div className="text-xs">
                          <div className="font-bold flex items-center gap-1">
                            <span className="material-symbols-outlined text-[16px] text-error">cancel</span>
                            Reject Statement
                          </div>
                          <div className="text-[10px] text-on-surface-variant font-normal mt-0.5">
                            Return to draft & send email notification to creator
                          </div>
                        </div>
                      </label>
                    </div>

                    {/* Audit Comments Textarea */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-on-surface">
                          {decision === 'rejected' ? (
                            <span className="text-error font-bold flex items-center gap-1">
                              <span className="material-symbols-outlined text-[16px]">error</span>
                              Reason for Rejection * (Mandatory — will be emailed to creator)
                            </span>
                          ) : (
                            <span>
                              Audit Notes & Observations <span className="font-normal text-on-surface-variant">(Optional)</span>
                            </span>
                          )}
                        </label>
                        {decision === 'rejected' && (
                          <span
                            className={`text-[10px] font-mono font-bold ${
                              comments.trim().length >= 5 ? 'text-emerald-500' : 'text-error'
                            }`}
                          >
                            {comments.trim().length}/5 chars min
                          </span>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={comments}
                        onChange={(e) => setComments(e.target.value)}
                        placeholder={
                          decision === 'rejected'
                            ? 'Please describe why this statement is being rejected (e.g. incorrect route tariff, unverified toll expense on TRP-102, dispatch omission)...'
                            : 'Enter audit remarks on route tariffs, verified toll expenses, or reason for peer sign-off...'
                        }
                        className={`w-full text-xs p-2.5 bg-surface border rounded-lg text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-1 ${
                          decision === 'rejected' && comments.trim().length < 5
                            ? 'border-error/60 focus:ring-error'
                            : 'border-border focus:ring-primary'
                        }`}
                      />
                      {decision === 'rejected' && comments.trim().length > 0 && comments.trim().length < 5 && (
                        <p className="text-[11px] text-error mt-1">
                          Rejection reason must be at least 5 characters long.
                        </p>
                      )}
                    </div>

                    {/* Submit Action */}
                    <div className="flex items-center justify-end pt-1">
                      <Button
                        type="submit"
                        variant={decision === 'approved' ? 'primary' : 'destructive'}
                        size="sm"
                        isLoading={submitting}
                        disabled={decision === 'rejected' && comments.trim().length < 5}
                        leftIcon={
                          <span className="material-symbols-outlined text-[16px]">
                            {decision === 'approved' ? 'verified_user' : 'mail'}
                          </span>
                        }
                      >
                        {decision === 'approved'
                          ? 'Submit Second Admin Verification Approval'
                          : 'Reject Statement & Email Creator'}
                      </Button>
                    </div>
                  </>
                )}
              </form>
            ) : (
              <div className="flex items-center gap-3 p-2 text-on-surface-variant text-xs">
                <span className="material-symbols-outlined text-amber-500 text-xl">info</span>
                <div>
                  <span className="font-semibold text-on-surface block">
                    {currentStep === 'creator_signoff'
                      ? 'Awaiting Creator Review'
                      : 'Awaiting Second Admin Peer Review'}
                  </span>
                  <span>
                    {auditData?.restriction_reason ||
                      'Dual-admin policy requires both creator sign-off and a distinct second admin approval.'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="pt-2 border-t border-border flex items-center justify-between text-xs text-on-surface-variant">
            <span>HireD Financial Accounting Ledger • Immutable Audit Trail</span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={onClose}>
                Close Dossier
              </Button>
              {isVerified && !isPublished && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setIsPublishOpen(true)}
                  className="bg-teal-600 hover:bg-teal-700 text-white shadow-sm"
                  disabled={!isCreator}
                  leftIcon={<span className="material-symbols-outlined text-[16px]">publish</span>}
                >
                  {isCreator ? 'Publish Statement' : 'Awaiting Creator Release'}
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {isPublishOpen && details && (
        <StatementPublishModal
          isOpen={isPublishOpen}
          onClose={() => setIsPublishOpen(false)}
          statement={details}
          onSuccess={async (updated) => {
            setIsPublishOpen(false);
            setSuccessMsg('Statement published successfully to corporate partner portal!');
            if (onSuccess) {
              onSuccess(updated);
            }
            await loadData();
          }}
        />
      )}
    </Modal>
  );
};
