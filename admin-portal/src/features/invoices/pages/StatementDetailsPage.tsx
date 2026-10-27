import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { statementsApi } from '../services/statementsApi';
import { StatementDetails, MonthlyStatement } from '../types';
import { StatementStatusBadge } from '../components/StatementStatusBadge';
import { StatementVerificationModal } from '../components/StatementVerificationModal';
import { StatementPublishModal } from '../components/StatementPublishModal';
import { ROUTES } from '../../../app/config';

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

export const StatementDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const statementId = id ? Number(id) : null;

  const [loading, setLoading] = useState<boolean>(true);
  const [details, setDetails] = useState<StatementDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isVerifyOpen, setIsVerifyOpen] = useState<boolean>(false);
  const [isPublishOpen, setIsPublishOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchDetails = async () => {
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
    fetchDetails();
  }, [statementId]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const handleVerificationSuccess = (updated: MonthlyStatement) => {
    showToast(
      updated.status === 'verified'
        ? 'Statement dual-verification approved! It can now be published to the partner portal.'
        : 'First verification recorded! Statement now awaiting second administrator audit.'
    );
    fetchDetails();
  };

  const handlePublishSuccess = (updated: MonthlyStatement) => {
    showToast('Statement published successfully to partner portal!');
    setDetails((prev) => (prev ? { ...prev, status: updated.status } : null));
    fetchDetails();
  };

  const formatCurrency = (val: number | string | undefined) =>
    `₹${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <PageContainer>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-tertiary text-on-tertiary px-4 py-3 rounded-xl shadow-xl font-body-md text-sm font-semibold flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[20px]">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Back and Breadcrumbs */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(ROUTES.ADMIN.MONTHLY_STATEMENTS)}
            leftIcon={<span className="material-symbols-outlined text-[18px]">arrow_back</span>}
          >
            Statements
          </Button>

          <span className="text-on-surface-variant text-xs">/</span>

          <span className="font-mono text-xs font-semibold text-on-surface">
            {details?.statement_number || `#STM-${statementId ? String(statementId).padStart(4, '0') : ''}`}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchDetails}
            leftIcon={<span className="material-symbols-outlined text-[18px]">refresh</span>}
            disabled={loading}
          >
            Refresh
          </Button>

          {details && details.status !== 'verified' && details.status !== 'published' && details.status !== 'sent' && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsVerifyOpen(true)}
              leftIcon={<span className="material-symbols-outlined text-[18px]">verified_user</span>}
            >
              Verify Statement
            </Button>
          )}

          {details && details.status === 'verified' && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsPublishOpen(true)}
              leftIcon={<span className="material-symbols-outlined text-[18px]">send</span>}
              id="publish-statement-btn"
            >
              Publish Statement
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center">
          <span className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin inline-block mb-3" />
          <h3 className="font-bold text-on-surface text-base">Loading Statement Breakdown</h3>
          <p className="text-xs text-on-surface-variant mt-1">
            Aggregating itemized dispatches and revenue share splits...
          </p>
        </div>
      ) : error ? (
        <div className="my-6 p-6 rounded-xl bg-error-container text-on-error-container border border-error/20">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-error text-[24px]">error</span>
            <div>
              <h3 className="font-bold text-base">Unable to Load Statement</h3>
              <p className="text-xs opacity-90 mt-1">{error}</p>
              <Button variant="secondary" size="sm" className="mt-4 text-xs" onClick={fetchDetails}>
                Try Again
              </Button>
            </div>
          </div>
        </div>
      ) : details ? (
        <div className="space-y-6 pt-4">
          {/* Header Metadata Card */}
          <div className="bg-surface rounded-xl p-5 border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="font-mono text-sm font-bold text-primary bg-primary/10 px-3 py-1 rounded-md">
                  {details.statement_number || `#STM-${String(details.id).padStart(4, '0')}`}
                </span>
                <h1 className="text-xl sm:text-2xl font-bold text-on-surface">
                  {details.company_name}
                </h1>
                <StatementStatusBadge status={details.status} />
              </div>

              <p className="text-xs text-on-surface-variant flex items-center gap-3 flex-wrap pt-0.5">
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-[15px]">calendar_month</span>
                  Billing Cycle: {MONTH_NAMES[details.month]} {details.year}
                </span>
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-[15px]">local_shipping</span>
                  {details.total_trips} Dispatches
                </span>
                {details.creator && (
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">person</span>
                    Created by {details.creator.name}
                  </span>
                )}
                {details.company_email && (
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">mail</span>
                    {details.company_email}
                  </span>
                )}
              </p>
            </div>

            <div className="text-right shrink-0">
              <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block">
                Net Statement Amount
              </span>
              <span className="font-headline-lg text-2xl sm:text-3xl font-bold font-mono text-on-surface block mt-1">
                {formatCurrency(details.net_amount)}
              </span>
            </div>
          </div>

          {/* Two-Admin Governance Audit Trail Banner */}
          <div className="bg-surface rounded-xl p-5 border border-border shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-headline-sm text-sm font-bold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  verified_user
                </span>
                ADM-306 Two-Admin Authorization Audit Trail
              </h3>
              <span className="text-xs font-semibold text-primary">
                {details.verifications.length} of 2 Required Sign-Offs
              </span>
            </div>

            {details.verifications.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">info</span>
                <span>
                  Statement has been consolidated in draft status and is pending initial administrative audit.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {details.verifications.map((v, i) => (
                  <div
                    key={v.id || i}
                    className="p-4 rounded-xl border border-tertiary/20 bg-tertiary/5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-bold text-tertiary">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[18px]">check_circle</span>
                        Verification Step #{i + 1}
                      </span>
                      <span className="text-[10px] bg-tertiary/10 px-2 py-0.5 rounded-full capitalize">
                        {v.status}
                      </span>
                    </div>
                    <p className="text-on-surface font-semibold text-sm pt-0.5">
                      {v.verifier_name || `Admin #${v.verified_by}`}
                    </p>
                    {v.comments && (
                      <p className="text-on-surface-variant italic text-xs pt-0.5">
                        "{v.comments}"
                      </p>
                    )}
                    <span className="text-[11px] text-on-surface-variant block pt-1">
                      Verified on {new Date(v.verified_at).toLocaleDateString('en-IN', {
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

          {/* Financial Breakdown Cards */}
          <div>
            <h3 className="font-headline-sm text-sm font-bold text-on-surface mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-[20px]">
                pie_chart
              </span>
              Financial Breakdown & Revenue Splits
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              <div className="bg-surface rounded-xl p-4 border border-border shadow-xs">
                <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Freight Fares
                </span>
                <span className="font-headline-sm text-lg sm:text-xl font-bold font-mono text-on-surface mt-1 block">
                  {formatCurrency(details.total_amount)}
                </span>
                <span className="text-[11px] text-on-surface-variant block mt-0.5">
                  {details.total_trips} Dispatches
                </span>
              </div>

              <div className="bg-surface rounded-xl p-4 border border-border shadow-xs">
                <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Driver Share
                </span>
                <span className="font-headline-sm text-lg sm:text-xl font-bold font-mono text-secondary mt-1 block">
                  {formatCurrency(details.total_driver_share)}
                </span>
                <span className="text-[11px] text-secondary font-semibold block mt-0.5">
                  {Number(details.driver_share_percent || 30)}% Tariff Rate
                </span>
              </div>

              <div className="bg-surface rounded-xl p-4 border border-border shadow-xs">
                <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Platform Share
                </span>
                <span className="font-headline-sm text-lg sm:text-xl font-bold font-mono text-primary mt-1 block">
                  {formatCurrency(details.total_platform_share)}
                </span>
                <span className="text-[11px] text-primary font-semibold block mt-0.5">
                  {Number(details.platform_share_percent || 70)}% Margin Rate
                </span>
              </div>

              <div className="bg-surface rounded-xl p-4 border border-border shadow-xs">
                <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block">
                  Route Expenses
                </span>
                <span className="font-headline-sm text-lg sm:text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1 block">
                  {formatCurrency(details.total_expenses)}
                </span>
                <span className="text-[11px] text-on-surface-variant block mt-0.5">
                  Tolls & Fuel Reimbursed
                </span>
              </div>

              <div className="bg-surface-variant/40 rounded-xl p-4 border border-primary/20 shadow-xs col-span-2 sm:col-span-1">
                <span className="text-xs font-bold text-primary uppercase tracking-wider block">
                  Net Payable
                </span>
                <span className="font-headline-sm text-lg sm:text-xl font-bold font-mono text-on-surface mt-1 block">
                  {formatCurrency(details.net_amount)}
                </span>
                <span className="text-[11px] text-on-surface-variant block mt-0.5">
                  Gross + Expenses
                </span>
              </div>
            </div>
          </div>

          {/* Itemized Trips Breakdown Table */}
          <div className="space-y-3">
            <h3 className="font-headline-sm text-sm font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">
                local_shipping
              </span>
              Itemized Completed Dispatches ({details.trips?.length || 0})
            </h3>

            {!details.trips || details.trips.length === 0 ? (
              <div className="py-12 text-center text-xs text-on-surface-variant bg-surface rounded-xl border border-border">
                No trips linked to this statement period.
              </div>
            ) : (
              <div className="border border-border rounded-xl overflow-hidden bg-surface shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-surface-variant/40 border-b border-border text-on-surface-variant font-semibold">
                        <th className="py-3 px-4">Trip Number</th>
                        <th className="py-3 px-4">Order</th>
                        <th className="py-3 px-4">Route</th>
                        <th className="py-3 px-4">Vehicle</th>
                        <th className="py-3 px-4">Fare</th>
                        <th className="py-3 px-4">Driver Share</th>
                        <th className="py-3 px-4">Platform Share</th>
                        <th className="py-3 px-4">Expenses</th>
                        <th className="py-3 px-4">Completed Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {details.trips.map((trip) => {
                        const tripExpenses = (trip.expenses || []).reduce(
                          (sum: number, e: any) => sum + Number(e.amount || 0),
                          0
                        );
                        return (
                          <tr key={trip.id} className="hover:bg-surface-variant/20 transition-colors">
                            <td className="py-3 px-4">
                              <Link
                                to={`/admin/trips/${trip.id}`}
                                className="font-mono font-bold text-primary hover:underline"
                                target="_blank"
                              >
                                {trip.trip_number || `#${trip.id}`}
                              </Link>
                            </td>
                            <td className="py-3 px-4 text-on-surface-variant font-mono">
                              {trip.order_number || '—'}
                            </td>
                            <td className="py-3 px-4 max-w-[220px] truncate" title={`${trip.pickup_location || ''} → ${trip.drop_location || ''}`}>
                              <span className="font-medium text-on-surface">
                                {trip.pickup_location?.split(',')[0]}
                              </span>
                              <span className="text-on-surface-variant mx-1">→</span>
                              <span className="font-medium text-on-surface">
                                {trip.drop_location?.split(',')[0]}
                              </span>
                            </td>
                            <td className="py-3 px-4 capitalize text-on-surface">
                              {trip.vehicle_type || 'Standard'}
                            </td>
                            <td className="py-3 px-4 font-mono font-semibold text-on-surface">
                              {formatCurrency(trip.statement_trip_amount || trip.trip_amount)}
                            </td>
                            <td className="py-3 px-4 font-mono text-secondary">
                              <div className="font-semibold">{formatCurrency(trip.driver_share_amount)}</div>
                              <div className="text-[10px] text-on-surface-variant">{(trip.applied_rate ?? trip.driver_share_percent) || 30}%</div>
                            </td>
                            <td className="py-3 px-4 font-mono text-primary">
                              <div className="font-semibold">{formatCurrency(trip.platform_share_amount)}</div>
                              <div className="text-[10px] text-on-surface-variant">{trip.platform_share_percent || 70}%</div>
                            </td>
                            <td className="py-3 px-4 font-mono text-on-surface-variant">
                              {formatCurrency(tripExpenses)}
                            </td>
                            <td className="py-3 px-4 text-on-surface-variant whitespace-nowrap">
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
        </div>
      ) : null}

      {/* Verification Modal */}
      {statementId && (
        <StatementVerificationModal
          isOpen={isVerifyOpen}
          onClose={() => setIsVerifyOpen(false)}
          statementId={statementId}
          onSuccess={handleVerificationSuccess}
        />
      )}

      {/* Publish Modal */}
      {statementId && details && (
        <StatementPublishModal
          isOpen={isPublishOpen}
          onClose={() => setIsPublishOpen(false)}
          statement={details}
          onSuccess={handlePublishSuccess}
        />
      )}
    </PageContainer>
  );
};
