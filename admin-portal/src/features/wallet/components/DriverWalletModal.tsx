import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Modal } from '../../../components/common/Modal/Modal';
import { Button } from '../../../components/common/Button/Button';
import { Badge } from '../../../components/common/Badge/Badge';
import { EmptyState } from '../../../components/common/EmptyState/EmptyState';
import { Pagination } from '../../../components/common/Pagination/Pagination';
import { walletApi } from '../services/walletApi';
import { DriverWalletSummary, WalletTransaction, WalletFilterType } from '../types';
import { CreditWalletModal } from './CreditWalletModal';
import { AuditInspectionModal } from './AuditInspectionModal';

export interface DriverWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  driverId: number | string | null;
  driverName?: string;
  driverPhone?: string;
  licenseNumber?: string;
}

const PAGE_SIZE = 6;

export const DriverWalletModal: React.FC<DriverWalletModalProps> = ({
  isOpen,
  onClose,
  driverId,
  driverName,
  driverPhone,
  licenseNumber,
}) => {
  const [wallet, setWallet] = useState<DriverWalletSummary | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Pagination
  const [typeFilter, setTypeFilter] = useState<WalletFilterType>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modal states
  const [isCreditModalOpen, setIsCreditModalOpen] = useState<boolean>(false);
  const [modalInitialMode, setModalInitialMode] = useState<'credit' | 'debit'>('credit');
  const [inspectAuditTx, setInspectAuditTx] = useState<WalletTransaction | null>(null);

  const loadWalletData = useCallback(async () => {
    if (!driverId) return;
    setIsLoading(true);
    setError(null);

    try {
      const [walletRes, txsRes] = await Promise.all([
        walletApi.getDriverWallet(driverId),
        walletApi.getDriverTransactions(driverId),
      ]);

      setWallet(walletRes);
      setTransactions(txsRes);
    } catch (err: any) {
      console.error('[DriverWalletModal] Failed to load driver wallet data:', err);
      setError(err?.message || 'Failed to fetch driver wallet balance and transaction ledger.');
    } finally {
      setIsLoading(false);
    }
  }, [driverId]);

  useEffect(() => {
    if (isOpen && driverId) {
      setCurrentPage(1);
      setSearchQuery('');
      setTypeFilter('all');
      loadWalletData();
    }
  }, [isOpen, driverId, loadWalletData]);

  const handleAdjustmentSuccess = (newTx: WalletTransaction) => {
    setTransactions((prev) => [newTx, ...prev]);
    const isDebitTx = newTx.transaction_type === 'debit';
    const delta = Number(newTx.amount);

    setWallet((prev) => {
      if (!prev) return prev;
      const newBal = isDebitTx
        ? Math.round((Number(prev.balance) - delta) * 100) / 100
        : Math.round((Number(prev.balance) + delta) * 100) / 100;
      return {
        ...prev,
        balance: newBal,
        total_credits: isDebitTx ? prev.total_credits : Math.round(((prev.total_credits || 0) + delta) * 100) / 100,
        total_debits: isDebitTx ? Math.round(((prev.total_debits || 0) + delta) * 100) / 100 : prev.total_debits,
        transactions_count: (prev.transactions_count || 0) + 1,
      };
    });
  };

  // Filtered & Searched Transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      // Type filter
      if (typeFilter === 'credit' && tx.transaction_type !== 'credit') return false;
      if (typeFilter === 'debit' && tx.transaction_type !== 'debit') return false;
      if (typeFilter === 'manual' && !tx.is_manual_adjustment) return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const tripNum = (tx.trip_number || '').toLowerCase();
        const refId = (tx.reference_id || '').toLowerCase();
        const desc = (tx.description || '').toLowerCase();
        const cat = (tx.adjustment_category || '').toLowerCase();
        const adminName = (tx.created_by_name || '').toLowerCase();
        const amountStr = String(tx.amount || '');
        return tripNum.includes(q) || refId.includes(q) || desc.includes(q) || cat.includes(q) || adminName.includes(q) || amountStr.includes(q);
      }
      return true;
    });
  }, [transactions, typeFilter, searchQuery]);

  // Paginated Transactions
  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredTransactions.slice(start, start + PAGE_SIZE);
  }, [filteredTransactions, currentPage]);

  const totalPages = Math.ceil(filteredTransactions.length / PAGE_SIZE) || 1;

  // Format currency
  const formatCurrency = (val?: number | null) => {
    const num = Number(val) || 0;
    return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Format date
  const formatDate = (dateString?: string) => {
    if (!dateString) return '—';
    try {
      const d = new Date(dateString);
      return d.toLocaleString('en-IN', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return dateString;
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Driver Digital Wallet & Ledger"
        subtitle={`Financial ledger and audit trail for Driver #${driverId || '—'}`}
        maxWidth="3xl"
      >
        <div className="space-y-5">
          {/* Driver Profile Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-surface-container-high/50 border border-border">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-base shrink-0">
                {(wallet?.driver_name || driverName || 'D').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-on-surface text-base">
                    {wallet?.driver_name || driverName || `Driver #${driverId}`}
                  </h3>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-medium">
                    ID: #{driverId}
                  </span>
                  <Badge variant={wallet?.status === 'active' ? 'success' : 'neutral'}>
                    {(wallet?.status || 'active').toUpperCase()}
                  </Badge>
                </div>
                <p className="text-xs text-on-surface-variant flex items-center gap-3 mt-1 font-mono">
                  <span>📞 {wallet?.driver_phone || driverPhone || 'No Phone'}</span>
                  <span>•</span>
                  <span>🪪 License: {wallet?.license_number || licenseNumber || 'Verified'}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setModalInitialMode('credit');
                  setIsCreditModalOpen(true);
                }}
                leftIcon={<span className="material-symbols-outlined text-[16px]">add_circle</span>}
              >
                + Credit
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setModalInitialMode('debit');
                  setIsCreditModalOpen(true);
                }}
                leftIcon={<span className="material-symbols-outlined text-[16px] text-rose-500">remove_circle</span>}
                className="border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10"
              >
                - Debit
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={loadWalletData}
                disabled={isLoading}
                leftIcon={<span className="material-symbols-outlined text-[16px]">refresh</span>}
              >
                Refresh
              </Button>
            </div>
          </div>

          {/* Loading Skeleton */}
          {isLoading && (
            <div className="space-y-4 py-8">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-24 rounded-xl bg-surface-container-high/40 animate-pulse" />
                ))}
              </div>
              <div className="h-64 rounded-xl bg-surface-container-high/30 animate-pulse" />
            </div>
          )}

          {/* Error State with Retry Button */}
          {!isLoading && error && (
            <div className="p-5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 space-y-3">
              <div className="flex items-center gap-2 font-semibold">
                <span className="material-symbols-outlined">error</span>
                <span>Failed to load wallet ledger</span>
              </div>
              <p className="text-xs text-rose-600">{error}</p>
              <Button variant="outline" size="sm" onClick={loadWalletData} className="border-rose-300 text-rose-700">
                Retry Network Request
              </Button>
            </div>
          )}

          {/* Main Content */}
          {!isLoading && !error && (
            <>
              {/* KPI Metrics Ribbon */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 dark:border-emerald-500/30">
                  <div className="flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                    <span>Current Wallet Balance</span>
                    <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-950 dark:text-emerald-100 mt-1">
                    {formatCurrency(wallet?.balance)}
                  </div>
                  <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">Live Available</div>
                </div>

                <div className="p-3.5 rounded-xl bg-surface-container-high/60 border border-border">
                  <div className="flex items-center justify-between text-xs text-on-surface-variant font-medium">
                    <span>Total Credits</span>
                    <span className="material-symbols-outlined text-[18px] text-emerald-600">trending_up</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-on-surface mt-1">
                    +{formatCurrency(wallet?.total_credits)}
                  </div>
                  <div className="text-[11px] text-outline mt-0.5">Trips & Incentives</div>
                </div>

                <div className="p-3.5 rounded-xl bg-surface-container-high/60 border border-border">
                  <div className="flex items-center justify-between text-xs text-on-surface-variant font-medium">
                    <span>Total Debits</span>
                    <span className="material-symbols-outlined text-[18px] text-rose-600">trending_down</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-on-surface mt-1">
                    -{formatCurrency(wallet?.total_debits)}
                  </div>
                  <div className="text-[11px] text-outline mt-0.5">Payout Withdrawals</div>
                </div>

                <div className="p-3.5 rounded-xl bg-purple-500/10 dark:bg-purple-500/15 border border-purple-500/20 dark:border-purple-500/30">
                  <div className="flex items-center justify-between text-xs text-purple-800 dark:text-purple-300 font-medium">
                    <span>Total Transactions</span>
                    <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-purple-950 dark:text-purple-100 mt-1">
                    {wallet?.transactions_count || transactions.length}
                  </div>
                  <div className="text-[11px] text-purple-700/80 dark:text-purple-300/80 mt-0.5">Total audit entries</div>
                </div>
              </div>

              {/* Transactions Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-1.5 p-1 bg-surface-container-high rounded-xl border border-border text-xs overflow-x-auto scrollbar-none">
                  {(['all', 'credit', 'debit', 'manual'] as const).map((filter) => {
                    const count =
                      filter === 'all'
                        ? transactions.length
                        : filter === 'manual'
                        ? transactions.filter((t) => t.is_manual_adjustment).length
                        : transactions.filter((t) => t.transaction_type === filter).length;
                    const isActive = typeFilter === filter;
                    const label = filter === 'manual' ? 'Audited' : filter;

                    return (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => {
                          setTypeFilter(filter);
                          setCurrentPage(1);
                        }}
                        className={`px-2.5 py-1 rounded-lg font-semibold transition-all flex items-center gap-1 cursor-pointer shrink-0 capitalize ${
                          isActive
                            ? 'bg-primary text-white shadow-2xs'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        <span>{label}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${isActive ? 'bg-white/20 text-white' : 'bg-surface-container text-outline'}`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative flex-1 max-w-xs">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">
                    search
                  </span>
                  <input
                    type="text"
                    placeholder="Search reference, trip #, desc..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-9 pr-3 py-1.5 bg-surface-container-high border border-border rounded-xl text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* Transactions History Table */}
              {filteredTransactions.length === 0 ? (
                <div className="p-8 border border-border rounded-xl bg-surface-container-low/40">
                  <EmptyState
                    icon="receipt_long"
                    title="No Transactions Found"
                    description={
                      searchQuery || typeFilter !== 'all'
                        ? 'No wallet transactions match your selected filter criteria.'
                        : 'This driver has not recorded any wallet credits or disbursements yet.'
                    }
                    action={
                      searchQuery || typeFilter !== 'all' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setSearchQuery('');
                            setTypeFilter('all');
                          }}
                        >
                          Reset Filter
                        </Button>
                      ) : undefined
                    }
                  />
                </div>
              ) : (
                <div className="border border-border rounded-xl overflow-hidden bg-surface-container">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface-container-low text-on-surface-variant font-semibold border-b border-border">
                        <tr>
                          <th className="py-2.5 px-3.5">Date & Time</th>
                          <th className="py-2.5 px-3.5">Type & Governance</th>
                          <th className="py-2.5 px-3.5 text-right">Amount</th>
                          <th className="py-2.5 px-3.5">Reference</th>
                          <th className="py-2.5 px-3.5 text-right">Balance After</th>
                          <th className="py-2.5 px-3.5">Description</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {paginatedTransactions.map((tx) => {
                          const isCredit = tx.transaction_type === 'credit';
                          return (
                            <tr key={tx.id} className="hover:bg-surface-container-high/40 transition-colors">
                              <td className="py-2.5 px-3.5 text-on-surface-variant font-mono whitespace-nowrap">
                                {formatDate(tx.created_at)}
                              </td>
                              <td className="py-2.5 px-3.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${
                                      isCredit
                                        ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 dark:bg-emerald-500/20 border border-emerald-500/30'
                                        : 'bg-rose-500/15 text-rose-800 dark:text-rose-300 dark:bg-rose-500/20 border border-rose-500/30'
                                    }`}
                                  >
                                    <span className="material-symbols-outlined text-[13px]">
                                      {isCredit ? 'arrow_downward' : 'arrow_upward'}
                                    </span>
                                    {tx.transaction_type}
                                  </span>

                                  {tx.is_manual_adjustment && (
                                    <button
                                      type="button"
                                      onClick={() => setInspectAuditTx(tx)}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 hover:bg-purple-500/25 cursor-pointer"
                                      title="Audited Manual Adjustment • Click to inspect"
                                    >
                                      <span className="material-symbols-outlined text-[12px]">verified_user</span>
                                      <span>AUDIT</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td
                                className={`py-2.5 px-3.5 text-right font-mono font-bold whitespace-nowrap ${
                                  isCredit ? 'text-emerald-800 dark:text-emerald-300' : 'text-rose-800 dark:text-rose-300'
                                }`}
                              >
                                {isCredit ? '+' : '-'}
                                {formatCurrency(tx.amount)}
                              </td>
                              <td className="py-2.5 px-3.5 font-mono">
                                {tx.trip_number ? (
                                  <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                                    #{tx.trip_number}
                                  </span>
                                ) : tx.reference_id ? (
                                  <button
                                    onClick={() => tx.is_manual_adjustment ? setInspectAuditTx(tx) : null}
                                    className={tx.is_manual_adjustment ? 'text-purple-700 dark:text-purple-300 font-semibold hover:underline cursor-pointer' : 'text-on-surface-variant'}
                                  >
                                    {tx.reference_id}
                                  </button>
                                ) : (
                                  <span className="text-on-surface-variant/60">—</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3.5 text-right font-mono text-on-surface">
                                {tx.balance_after !== null && tx.balance_after !== undefined
                                  ? formatCurrency(tx.balance_after)
                                  : '—'}
                              </td>
                              <td className="py-2.5 px-3.5 text-on-surface max-w-xs truncate" title={tx.description || ''}>
                                {tx.audit_notes || tx.description || '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Controls */}
                  {filteredTransactions.length > PAGE_SIZE && (
                    <div className="p-3 border-t border-border flex items-center justify-between bg-surface-container-low/30">
                      <span className="text-xs text-on-surface-variant">
                        Showing {(currentPage - 1) * PAGE_SIZE + 1} to{' '}
                        {Math.min(currentPage * PAGE_SIZE, filteredTransactions.length)} of{' '}
                        {filteredTransactions.length} records
                      </span>
                      <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        totalItems={filteredTransactions.length}
                        pageSize={PAGE_SIZE}
                        itemLabel="transactions"
                        onPageChange={(page) => setCurrentPage(page)}
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </Modal>

      {/* Credit / Debit Adjustment Modal Sub-modal */}
      {isCreditModalOpen && driverId && (
        <CreditWalletModal
          isOpen={isCreditModalOpen}
          onClose={() => setIsCreditModalOpen(false)}
          driverId={Number(driverId)}
          driverName={wallet?.driver_name || driverName || `Driver #${driverId}`}
          driverPhone={wallet?.driver_phone || driverPhone}
          driverLicense={wallet?.license_number || licenseNumber}
          currentBalance={wallet?.balance || 0}
          initialMode={modalInitialMode}
          onSuccess={handleAdjustmentSuccess}
        />
      )}

      {/* Audit Inspection Dossier Modal */}
      {inspectAuditTx && (
        <AuditInspectionModal
          isOpen={Boolean(inspectAuditTx)}
          onClose={() => setInspectAuditTx(null)}
          transaction={inspectAuditTx}
          driverName={wallet?.driver_name || driverName || `Driver #${driverId}`}
        />
      )}
    </>
  );
};
