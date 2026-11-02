import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ADMIN_ROUTES } from '../../../utils/constants';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { EmptyState } from '../../../components/common/EmptyState';
import { useAdminStatements } from '../../../hooks/queries/useAdminQueries';
import { MonthlyStatement } from '../types';
import { StatementsMetrics } from '../components/StatementsMetrics';
import { StatementStatusBadge } from '../components/StatementStatusBadge';
import { StatementDossierModal } from '../components/StatementDossierModal';
import { ConsolidateStatementModal } from '../components/ConsolidateStatementModal';
import { StatementPublishModal } from '../components/StatementPublishModal';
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

export const InvoicesPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    data: fetchedStatements,
    isLoading: loading,
    error: queryError,
    refetch: fetchStatements,
  } = useAdminStatements();

  const statements = fetchedStatements || [];
  const error = queryError
    ? queryError instanceof Error
      ? queryError.message
      : 'Failed to retrieve monthly company statements from backend.'
    : null;

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');

  // Unified Dossier Modal
  const [selectedStatementId, setSelectedStatementId] = useState<number | null>(null);
  const [isConsolidateOpen, setIsConsolidateOpen] = useState<boolean>(false);
  const [statementToPublish, setStatementToPublish] = useState<MonthlyStatement | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const pendingAuditCount = useMemo(() => {
    return statements.filter(
      (s) =>
        s.status === 'draft' ||
        s.status === 'pending_verification' ||
        s.status === 'pending_second_verification'
    ).length;
  }, [statements]);


  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const handleVerificationSuccess = (updatedStatement: MonthlyStatement) => {
    showToast(
      updatedStatement.status === 'verified'
        ? 'Statement verified & approved! Ready for publication to corporate client portal.'
        : 'First verification recorded! Statement now awaiting second administrator audit.'
    );
    fetchStatements();
    // Also refresh details modal if open
    if (selectedStatementId === updatedStatement.id) {
      setSelectedStatementId(updatedStatement.id);
    }
  };

  const handlePublishSuccess = (updatedStatement: MonthlyStatement) => {
    showToast(`Statement #${updatedStatement.id} published successfully to partner portal!`);
    setStatementToPublish(null);
    fetchStatements();
  };

  const handleConsolidateSuccess = (newStatement: MonthlyStatement) => {
    showToast(`Month-end statement #${newStatement.id} consolidated successfully!`);
    fetchStatements();
    setSelectedStatementId(newStatement.id);
  };

  // Filtered statements
  const filteredStatements = useMemo(() => {
    return statements.filter((stmt) => {
      // Status filter
      if (selectedStatus !== 'all') {
        if (selectedStatus === 'pending_verification' || selectedStatus === 'pending_second_verification') {
          if (stmt.status !== 'pending_verification' && stmt.status !== 'pending_second_verification') {
            return false;
          }
        } else if (stmt.status !== selectedStatus) {
          return false;
        }
      }
      // Year filter
      if (selectedYear !== 'all' && String(stmt.year) !== selectedYear) {
        return false;
      }
      // Search filter
      if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase();
        const matchesCompany = (stmt.company_name || '').toLowerCase().includes(query);
        const matchesEmail = (stmt.company_email || '').toLowerCase().includes(query);
        const matchesId = String(stmt.id).includes(query);
        const matchesPeriod = `${MONTH_NAMES[stmt.month]} ${stmt.year}`.toLowerCase().includes(query);
        return matchesCompany || matchesEmail || matchesId || matchesPeriod;
      }
      return true;
    });
  }, [statements, selectedStatus, selectedYear, searchQuery]);

  const formatCurrency = (val: number | string | undefined) =>
    `₹${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <PageContainer>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-tertiary text-on-tertiary px-4 py-3 rounded-xl shadow-xl font-body-md text-sm font-semibold flex items-center gap-2.5 animate-slide-in">
          <span className="material-symbols-outlined text-[20px]">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-[28px] font-headline-xl font-bold text-on-surface">
            Monthly Company Statements
          </h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px] mt-0.5">
            Audit itemized freight dispatches, verify financial splits, and authorize two-admin publishing
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            size="md"
            onClick={() => fetchStatements()}
            leftIcon={<span className="material-symbols-outlined text-[18px]">refresh</span>}
            disabled={loading}
          >
            Refresh
          </Button>

          <Button
            variant="secondary"
            size="md"
            onClick={() => navigate(ADMIN_ROUTES.INVOICES)}
            leftIcon={<span className="material-symbols-outlined text-[18px]">receipt_long</span>}
          >
            Tax Invoices
          </Button>

          <Button
            variant="primary"
            size="md"
            onClick={() => setIsConsolidateOpen(true)}
            leftIcon={<span className="material-symbols-outlined text-[18px]">receipt_long</span>}
          >
            Generate Statement
          </Button>
        </div>
      </div>

      
      {/* Pending Dual-Admin Verifications Urgent Banner */}
      {pendingAuditCount > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-xs mb-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">assignment_turned_in</span>
            </div>
            <div>
              <p className="font-bold text-sm text-amber-900 dark:text-amber-200">
                Action Required: {pendingAuditCount} Statement(s) Awaiting Dual-Admin Verification
              </p>
              <p className="text-amber-800 dark:text-amber-300/90 mt-0.5">
                Two-person verification workflow required before monthly billing is published to partner portals.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setSelectedStatus('pending_verification')}
            className="bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap shrink-0"
            leftIcon={<span className="material-symbols-outlined text-[16px]">verified_user</span>}
          >
            Filter Awaiting Sign-off ({pendingAuditCount})
          </Button>
        </div>
      )}

      {/* KPI Metrics */}
      <StatementsMetrics statements={statements} />

      {/* Filter and Search Bar */}
      <div className="bg-surface rounded-xl p-4 border border-border shadow-xs mb-6 space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">
          {/* Search Input */}
          <div className="w-full md:flex-1">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by company name, billing period, or statement ID..."
              leftIcon={<span className="material-symbols-outlined text-[18px]">search</span>}
              className="text-xs"
            />
          </div>

          {/* Status Filter */}
          <div className="w-full md:w-56">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
            >
              <option value="all">All Verification Statuses</option>
              <option value="draft">Draft (Pending Review)</option>
              <option value="pending_verification">Pending Verification ({pendingAuditCount})</option>
              <option value="verified">Verified (Pending Publication)</option>
              <option value="published">Published</option>
              <option value="sent">Settled & Published</option>
            </select>
          </div>

          {/* Year Filter */}
          <div className="w-full md:w-36">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
            >
              <option value="all">All Years</option>
              <option value="2026">2026</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
            </select>
          </div>

          {/* Clear Filters */}
          {(searchQuery || selectedStatus !== 'all' || selectedYear !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedStatus('all');
                setSelectedYear('all');
              }}
              className="text-xs text-on-surface-variant hover:text-on-surface font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap px-2"
            >
              <span className="material-symbols-outlined text-[16px]">clear</span>
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Main Table / UI States */}
      {loading ? (
        <div className="bg-surface rounded-xl border border-border p-12 text-center shadow-xs">
          <span className="w-9 h-9 border-3 border-primary border-t-transparent rounded-full animate-spin inline-block mb-3" />
          <h3 className="text-base font-bold text-on-surface">Loading Statements Ledger</h3>
          <p className="text-xs text-on-surface-variant mt-1">
            Querying monthly company billing records and verification states...
          </p>
        </div>
      ) : error ? (
        <div className="bg-error-container text-on-error-container rounded-xl border border-error/20 p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-error text-[24px] shrink-0 mt-0.5">
              error
            </span>
            <div>
              <h3 className="text-base font-bold">Failed to Load Statements</h3>
              <p className="text-xs mt-1 opacity-90">{error}</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-4 text-xs"
                onClick={() => fetchStatements()}
              >
                Try Again
              </Button>
            </div>
          </div>
        </div>
      ) : filteredStatements.length === 0 ? (
        <EmptyState
          icon="receipt_long"
          title="No Monthly Statements Found"
          description={
            searchQuery || selectedStatus !== 'all' || selectedYear !== 'all'
              ? 'No monthly statements match your selected filters. Try resetting the search or filter criteria.'
              : 'No month-end billing statements have been generated yet. Generate completed client dispatches to create financial statements.'
          }
          action={
            <Button
              variant="primary"
              size="md"
              onClick={() => setIsConsolidateOpen(true)}
              leftIcon={<span className="material-symbols-outlined text-[18px]">play_arrow</span>}
            >
              Generate Statement
            </Button>
          }
        />
      ) : (
        <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-surface-variant/40 border-b border-border text-on-surface-variant font-semibold select-none">
                  <th className="py-3.5 px-4">Billing Period</th>
                  <th className="py-3.5 px-4">Company</th>
                  <th className="py-3.5 px-4">Dispatches</th>
                  <th className="py-3.5 px-4">Freight Fares</th>
                  <th className="py-3.5 px-4">Expenses</th>
                  <th className="py-3.5 px-4">Net Payable</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Creator / Verifier</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredStatements.map((stmt, idx) => {
                  const isPendingVerification =
                    stmt.status === 'draft' || stmt.status === 'pending_verification' || stmt.status === 'pending_second_verification';

                  return (
                    <tr
                      key={stmt.id ? `stmt-${stmt.id}` : `stmt-idx-${idx}`}
                      className="hover:bg-surface-variant/20 transition-colors group"
                    >
                      {/* Period & Reference */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-sm text-on-surface">
                          {MONTH_NAMES[stmt.month] || 'Statement Period'} {stmt.year || ''}
                        </div>
                        <div className="font-mono text-[11px] text-on-surface-variant mt-0.5">
                          {stmt.statement_number || `#STM-${stmt.id ? String(stmt.id).padStart(4, '0') : '0000'}`}
                        </div>
                      </td>

                      {/* Company Name & Email */}
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <div className="font-semibold text-on-surface truncate">
                          {stmt.company_name || (stmt.company_id ? `Company #${stmt.company_id}` : 'Apex Logistics Ltd')}
                        </div>
                        {stmt.company_email && (
                          <div className="text-[11px] text-on-surface-variant truncate mt-0.5">
                            {stmt.company_email}
                          </div>
                        )}
                      </td>

                      {/* Completed Trips */}
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-on-surface bg-surface-variant/60 px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap">
                          {stmt.total_trips} Trips
                        </span>
                      </td>

                      {/* Freight Fares */}
                      <td className="py-3.5 px-4 font-mono font-semibold text-on-surface">
                        {formatCurrency(stmt.total_amount)}
                      </td>

                      {/* Expenses */}
                      <td className="py-3.5 px-4 font-mono text-on-surface-variant">
                        {formatCurrency(stmt.total_expenses)}
                      </td>

                      {/* Net Payable */}
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-sm text-on-surface">
                          {formatCurrency(stmt.net_amount)}
                        </span>
                      </td>

                      {/* Verification Status */}
                      <td className="py-3.5 px-4">
                        <StatementStatusBadge status={stmt.status} />
                      </td>

                      {/* Creator / Audit info */}
                      <td className="py-3.5 px-4 text-on-surface-variant text-[11px]">
                        {stmt.creator_name ? (
                          <div>
                            <span className="font-semibold text-on-surface block">
                              {stmt.creator_name}
                            </span>
                            <span className="text-[10px] opacity-80">Author</span>
                          </div>
                        ) : stmt.created_by ? (
                          <span>Admin #{stmt.created_by}</span>
                        ) : (
                          <span>System</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {stmt.status === 'verified' && (
                            Number(stmt.created_by) === Number(user?.id) ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => setStatementToPublish(stmt)}
                              className="bg-teal-600 hover:bg-teal-700 text-white"
                              leftIcon={
                                <span className="material-symbols-outlined text-[16px]">
                                  publish
                                </span>
                              }
                            >
                              Publish
                            </Button>
                            ) : (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled
                                className="opacity-60 cursor-not-allowed text-xs text-on-surface-variant bg-surface-variant/40"
                                leftIcon={
                                  <span className="material-symbols-outlined text-[14px]">
                                    lock
                                  </span>
                                }
                                title="Only the statement creator (Author) is authorized to publish verified statements to the client portal."
                              >
                                Awaiting Creator Release
                              </Button>
                            )
                          )}
                          <Button
                            variant={isPendingVerification ? 'primary' : 'secondary'}
                            size="sm"
                            onClick={() => setSelectedStatementId(stmt.id)}
                            leftIcon={
                              <span className="material-symbols-outlined text-[16px]">
                                {isPendingVerification ? 'verified_user' : 'visibility'}
                              </span>
                            }
                          >
                            {isPendingVerification ? 'Review & Verify' : 'View Dossier'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Unified Statement Dossier & Verification Modal */}
      {selectedStatementId && (
        <StatementDossierModal
          isOpen={Boolean(selectedStatementId)}
          onClose={() => setSelectedStatementId(null)}
          statementId={selectedStatementId}
          onSuccess={handleVerificationSuccess}
        />
      )}

      {/* Consolidate Month-End Modal */}
      {isConsolidateOpen && (
        <ConsolidateStatementModal
          isOpen={isConsolidateOpen}
          onClose={() => setIsConsolidateOpen(false)}
          onSuccess={handleConsolidateSuccess}
          existingStatements={statements}
        />
      )}

      {/* Statement Publish Confirmation Modal */}
      {statementToPublish && (
        <StatementPublishModal
          isOpen={Boolean(statementToPublish)}
          onClose={() => setStatementToPublish(null)}
          statement={statementToPublish}
          onSuccess={handlePublishSuccess}
        />
      )}
    </PageContainer>
  );
};
