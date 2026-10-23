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

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statementId) return;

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
          ? 'Statement has been rejected and returned to draft for corrections.'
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
    return `#STM-${String(details.id).padStart(4, '0')}`;
  }, [details]);

  const isVerified = details?.status === 'verified' || details?.status === 'sent';
  const approvedVerifications = (details?.verifications || []).filter((v) => v.status === 'approved');
  const creatorVerification = approvedVerifications[0];
  const secondVerification = approvedVerifications[1];

  const canVerify = Boolean(auditData?.can_verify);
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
              {/* Step 1: Consolidation */}
              <div className="bg-surface-variant/30 rounded-lg p-3 border border-border/80">
                <div className="flex items-center gap-2 mb-1">
                  <span className="material-symbols-outlined text-[18px] text-emerald-500">
                    check_circle
                  </span>
                  <span className="text-xs font-bold text-on-surface">1. Consolidation</span>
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
                    : 'bg-primary/5 border-primary/20'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      creatorVerification ? 'text-emerald-500' : 'text-primary'
                    }`}
                  >
                    {creatorVerification ? 'check_circle' : 'assignment_ind'}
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
                        : creatorVerification
                        ? 'text-primary'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {secondVerification ? 'check_circle' : 'verified_user'}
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
                  isVerified
                    ? 'bg-emerald-500/10 border-emerald-500/20'
                    : 'bg-surface-variant/10 border-border/40 opacity-70'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      isVerified ? 'text-emerald-500' : 'text-on-surface-variant'
                    }`}
                  >
                    {isVerified ? 'cloud_done' : 'lock'}
                  </span>
                  <span className="text-xs font-bold text-on-surface">4. Company Portal</span>
                </div>
                <div className="text-[11px] leading-tight">
                  {isVerified ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      Published & Accessible
                    </span>
                  ) : (
                    <span className="text-on-surface-variant">Restricted from client portal</span>
                  )}
                </div>
                <div className="text-[10px] text-on-surface-variant/70 mt-1">
                  {isVerified ? 'Dual sign-off complete' : 'Awaiting 2 sign-offs'}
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
            {isVerified ? (
              <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
                <span className="material-symbols-outlined text-2xl">verified</span>
                <div>
                  <h4 className="text-sm font-bold">Dual-Admin Verification Complete & Authorized</h4>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    This statement has been verified by the creator and peer-reviewed by a second administrator. Published to client portal.
                  </p>
                </div>
              </div>
            ) : canVerify ? (
              <form onSubmit={handleSubmitVerification} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">verified_user</span>
                    {currentStep === 'creator_signoff'
                      ? 'Step 1 of 2: Statement Creator Initial Sign-Off'
                      : 'Step 2 of 2: Independent Second Administrator Verification'}
                  </h4>
                  <span className="text-[11px] text-on-surface-variant font-medium">
                    Logged in as: <strong className="text-on-surface">{user?.name || 'Administrator'}</strong>
                  </span>
                </div>

                {submitError && (
                  <div className="p-3 bg-error/10 border border-error/30 rounded-lg text-error text-xs flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">error</span>
                    <span>{submitError}</span>
                  </div>
                )}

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
                        {currentStep === 'creator_signoff'
                          ? 'Advance statement to 2nd admin audit'
                          : 'Finalize and publish to company portal'}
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
                        Return statement to draft for corrections
                      </div>
                    </div>
                  </label>
                </div>

                {/* Audit Comments Textarea */}
                <div>
                  <label className="block text-xs font-semibold text-on-surface mb-1">
                    Audit Notes & Observations <span className="font-normal text-on-surface-variant">(Optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder="Enter audit notes on route tariffs, verified toll expenses, or reason for sign-off..."
                    className="w-full text-xs p-2.5 bg-surface border border-border rounded-lg text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                {/* Submit Action */}
                <div className="flex items-center justify-end pt-1">
                  <Button
                    type="submit"
                    variant={decision === 'approved' ? 'primary' : 'destructive'}
                    size="sm"
                    isLoading={submitting}
                    leftIcon={
                      <span className="material-symbols-outlined text-[16px]">
                        {decision === 'approved' ? 'verified_user' : 'cancel'}
                      </span>
                    }
                  >
                    {decision === 'approved'
                      ? currentStep === 'creator_signoff'
                        ? 'Submit Creator Sign-Off'
                        : 'Submit Second Admin Approval'
                      : 'Reject & Return to Draft'}
                  </Button>
                </div>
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
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close Dossier
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
};
