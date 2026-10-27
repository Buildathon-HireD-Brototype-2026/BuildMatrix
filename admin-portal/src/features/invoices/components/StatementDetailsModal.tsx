import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { statementsApi } from '../services/statementsApi';
import { StatementDetails } from '../types';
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

interface StatementDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  statementId: number | null;
  onOpenVerification?: (statementId: number) => void;
}

export const StatementDetailsModal: React.FC<StatementDetailsModalProps> = ({
  isOpen,
  onClose,
  statementId,
  onOpenVerification,
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [details, setDetails] = useState<StatementDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetails = async () => {
    if (!statementId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await statementsApi.getStatementDetails(statementId);
      setDetails(data);
    } catch (err: any) {
      console.error('Failed to load statement details:', err);
      setError(err.message || 'Failed to retrieve statement details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && statementId) {
      loadDetails();
    }
  }, [isOpen, statementId]);

  const formatCurrency = (val: number | string | undefined) =>
    `₹${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={details ? `Statement Dossier • ${MONTH_NAMES[details.month]} ${details.year}` : 'Statement Dossier'}
      subtitle={details ? `Ref: ${details.statement_number || `#STM-${String(details.id).padStart(4, '0')}`} • ${details.company_name}` : ''}
      titleIcon={
        <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-[20px]">receipt_long</span>
        </div>
      }
      maxWidth="5xl"
    >
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center text-center">
          <span className="w-9 h-9 border-3 border-primary border-t-transparent rounded-full animate-spin mb-3" />
          <p className="font-body-md text-on-surface-variant text-sm">
            Assembling consolidated trip lines and financial shares...
          </p>
        </div>
      ) : error ? (
        <div className="p-4 rounded-xl bg-error-container text-on-error-container border border-error/20 my-6">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-error text-[20px] shrink-0 mt-0.5">
              error
            </span>
            <div className="min-w-0">
              <h4 className="font-bold text-sm">Failed to Load Statement Dossier</h4>
              <p className="text-xs opacity-90 mt-0.5">{error}</p>
              <Button variant="secondary" size="sm" className="mt-3 text-xs" onClick={loadDetails}>
                Retry
              </Button>
            </div>
          </div>
        </div>
      ) : details ? (
        <div className="space-y-6">
          {/* Header Metadata Bar */}
          <div className="bg-surface-variant/30 rounded-xl p-4 sm:p-5 border border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2.5 py-0.5 rounded-md">
                  {details.statement_number || `#STM-${String(details.id).padStart(4, '0')}`}
                </span>
                <h3 className="font-headline-sm text-lg sm:text-xl font-bold text-on-surface">
                  {details.company_name}
                </h3>
                <StatementStatusBadge status={details.status} />
              </div>

              <div className="flex items-center gap-3 text-xs text-on-surface-variant flex-wrap pt-1">
                {details.company_email && (
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">mail</span>
                    {details.company_email}
                  </span>
                )}
                {details.company_phone && (
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">call</span>
                    {details.company_phone}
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

            <div className="flex items-center gap-2 shrink-0">
              {onOpenVerification && details.status !== 'verified' && details.status !== 'sent' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onOpenVerification(details.id)}
                  leftIcon={<span className="material-symbols-outlined text-[18px]">verified_user</span>}
                >
                  Verify Statement
                </Button>
              )}
            </div>
          </div>

          {/* Two-Admin Governance Audit Banner */}
          <div className="bg-surface rounded-xl p-4 border border-border">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-label-sm text-xs font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">policy</span>
                Administrative Governance & Approval Status
              </h4>
              <span className="text-[11px] font-semibold text-primary">
                {details.verifications.length} of 2 Approvals Complete
              </span>
            </div>

            {details.verifications.length === 0 ? (
              <div className="text-xs text-on-surface-variant bg-surface-variant/30 rounded-lg p-3 flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-500 text-[18px]">info</span>
                <span>
                  Pending first administrative audit. Statements require dual sign-off before being released to client portal.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {details.verifications.map((v, idx) => (
                  <div
                    key={v.id || idx}
                    className="p-3 rounded-lg border border-tertiary/20 bg-tertiary/5 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-tertiary">
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-[16px]">check_circle</span>
                        Admin Verification #{idx + 1}
                      </span>
                      <span className="text-[10px] bg-tertiary/10 px-2 py-0.5 rounded-full capitalize">
                        {v.status}
                      </span>
                    </div>
                    <p className="text-on-surface font-semibold mt-1">
                      {v.verifier_name || `Admin #${v.verified_by}`}
                    </p>
                    {v.comments && (
                      <p className="text-on-surface-variant italic mt-0.5 text-[11px]">
                        "{v.comments}"
                      </p>
                    )}
                    <span className="text-[10px] text-on-surface-variant block mt-1">
                      Verified on{' '}
                      {new Date(v.verified_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Financial Breakdown Cards (from backend) */}
          <div>
            <h4 className="font-label-sm text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">
              Financial Breakdown & Commercial Splits
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {/* Gross Freight Fares */}
              <div className="bg-surface rounded-xl p-3.5 border border-border">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Freight Fares
                </span>
                <span className="font-headline-sm text-base sm:text-lg font-bold font-mono text-on-surface mt-1 block">
                  {formatCurrency(details.total_amount)}
                </span>
                <span className="text-[10px] text-on-surface-variant block mt-0.5">
                  {details.total_trips} Dispatches
                </span>
              </div>

              {/* Driver Share */}
              <div className="bg-surface rounded-xl p-3.5 border border-border">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Driver Share
                </span>
                <span className="font-headline-sm text-base sm:text-lg font-bold font-mono text-secondary mt-1 block">
                  {formatCurrency(details.total_driver_share)}
                </span>
                <span className="text-[10px] text-secondary font-semibold block mt-0.5">
                  {Number(details.driver_share_percent || 30)}% Tariff Rate
                </span>
              </div>

              {/* Platform Share */}
              <div className="bg-surface rounded-xl p-3.5 border border-border">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Platform Share
                </span>
                <span className="font-headline-sm text-base sm:text-lg font-bold font-mono text-primary mt-1 block">
                  {formatCurrency(details.total_platform_share)}
                </span>
                <span className="text-[10px] text-primary font-semibold block mt-0.5">
                  {Number(details.platform_share_percent || 70)}% Margin Rate
                </span>
              </div>

              {/* Route Expenses */}
              <div className="bg-surface rounded-xl p-3.5 border border-border">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Route Expenses
                </span>
                <span className="font-headline-sm text-base sm:text-lg font-bold font-mono text-amber-600 dark:text-amber-400 mt-1 block">
                  {formatCurrency(details.total_expenses)}
                </span>
                <span className="text-[10px] text-on-surface-variant block mt-0.5">
                  Tolls & Fuel Reimbursed
                </span>
              </div>

              {/* Net Payable */}
              <div className="bg-surface-variant/40 rounded-xl p-3.5 border border-primary/20 col-span-2 sm:col-span-1">
                <span className="text-[11px] font-bold text-primary uppercase tracking-wider block">
                  Net Statement
                </span>
                <span className="font-headline-sm text-base sm:text-lg font-bold font-mono text-on-surface mt-1 block">
                  {formatCurrency(details.net_amount)}
                </span>
                <span className="text-[10px] text-on-surface-variant block mt-0.5">
                  Gross + Expenses
                </span>
              </div>
            </div>
          </div>

          {/* Itemized Trips Table */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-label-sm text-xs font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">alt_route</span>
                Consolidated Dispatches ({details.trips?.length || 0})
              </h4>
            </div>

            {!details.trips || details.trips.length === 0 ? (
              <div className="py-8 text-center text-xs text-on-surface-variant bg-surface-variant/20 rounded-xl border border-border">
                No trips linked to this monthly statement.
              </div>
            ) : (
              <div className="border border-border rounded-xl overflow-hidden bg-surface shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-surface-variant/50 border-b border-border text-on-surface-variant font-semibold">
                        <th className="py-3 px-3.5">Trip Number</th>
                        <th className="py-3 px-3.5">Order</th>
                        <th className="py-3 px-3.5">Route</th>
                        <th className="py-3 px-3.5">Vehicle</th>
                        <th className="py-3 px-3.5">Fare</th>
                        <th className="py-3 px-3.5">Driver Share</th>
                        <th className="py-3 px-3.5">Platform Share</th>
                        <th className="py-3 px-3.5">Expenses</th>
                        <th className="py-3 px-3.5">Completed Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {details.trips.map((trip) => {
                        const tripExpenses = (trip.expenses || []).reduce(
                          (sum: number, e: any) => sum + Number(e.amount || 0),
                          0
                        );
                        return (
                          <tr
                            key={trip.id}
                            className="hover:bg-surface-variant/20 transition-colors"
                          >
                            <td className="py-3 px-3.5">
                              <Link
                                to={`/admin/trips/${trip.id}`}
                                className="font-mono font-bold text-primary hover:underline"
                                target="_blank"
                              >
                                {trip.trip_number || `#${trip.id}`}
                              </Link>
                            </td>
                            <td className="py-3 px-3.5 text-on-surface-variant font-mono">
                              {trip.order_number || '—'}
                            </td>
                            <td className="py-3 px-3.5 max-w-[200px] truncate" title={`${trip.pickup_location || ''} → ${trip.drop_location || ''}`}>
                              <span className="font-medium text-on-surface">
                                {trip.pickup_location?.split(',')[0]}
                              </span>
                              <span className="text-on-surface-variant mx-1">→</span>
                              <span className="font-medium text-on-surface">
                                {trip.drop_location?.split(',')[0]}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 capitalize text-on-surface">
                              {trip.vehicle_type || 'Standard'}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-semibold text-on-surface">
                              {formatCurrency(trip.statement_trip_amount || trip.trip_amount)}
                            </td>
                            <td className="py-3 px-3.5 font-mono text-secondary">
                              <div className="font-semibold">{formatCurrency(trip.driver_share_amount)}</div>
                              <div className="text-[10px] text-on-surface-variant">{trip.driver_share_percent || 30}%</div>
                            </td>
                            <td className="py-3 px-3.5 font-mono text-primary">
                              <div className="font-semibold">{formatCurrency(trip.platform_share_amount)}</div>
                              <div className="text-[10px] text-on-surface-variant">{trip.platform_share_percent || 70}%</div>
                            </td>
                            <td className="py-3 px-3.5 font-mono text-on-surface-variant">
                              {formatCurrency(tripExpenses)}
                            </td>
                            <td className="py-3 px-3.5 text-on-surface-variant whitespace-nowrap">
                              {trip.end_time || trip.created_at
                                ? new Date(trip.end_time || trip.created_at || '').toLocaleDateString(
                                    'en-IN',
                                    { day: 'numeric', month: 'short' }
                                  )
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

          {/* Modal Footer */}
          <div className="pt-3 border-t border-border flex items-center justify-between flex-wrap gap-3">
            <div className="text-xs text-on-surface-variant">
              HireD Financial Accounting Ledger • Immutable Audit Trail
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="md" onClick={onClose}>
                Close Dossier
              </Button>
              {onOpenVerification && details.status !== 'verified' && details.status !== 'sent' && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => onOpenVerification(details.id)}
                  leftIcon={<span className="material-symbols-outlined text-[18px]">verified_user</span>}
                >
                  Verify Statement
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
};
