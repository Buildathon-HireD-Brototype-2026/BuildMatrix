import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Modal } from '../../../components/common/Modal/Modal';
import { Button } from '../../../components/common/Button/Button';
import { Badge } from '../../../components/common/Badge/Badge';
import { EmptyState } from '../../../components/common/EmptyState/EmptyState';
import { Pagination } from '../../../components/common/Pagination/Pagination';
import { walletApi } from '../services/walletApi';
import { DriverWalletSummary, WalletTransaction, WalletFilterType } from '../types';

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

  // Filtered & Searched Transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      // Type filter
      if (typeFilter !== 'all' && tx.transaction_type !== typeFilter) {
        return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const tripNum = (tx.trip_number || '').toLowerCase();
        const refId = (tx.reference_id || '').toLowerCase();
        const desc = (tx.description || '').toLowerCase();
        const amountStr = String(tx.amount || '');
        return tripNum.includes(q) || refId.includes(q) || desc.includes(q) || amountStr.includes(q);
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
  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="4xl"
      titleIcon={
        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-[22px]">account_balance_wallet</span>
        </div>
      }
      title="Driver Wallet & Payout History"
      subtitle={`Financial ledger and audit trail for Driver #${driverId || '—'}`}
    >
      <div className="space-y-5">
        {/* Driver Profile & Overview Banner */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-lg">
              {(wallet?.driver_name || driverName || 'DR').slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-on-surface text-base">
                  {wallet?.driver_name || driverName || `Driver #${driverId}`}
                </h3>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant">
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

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadWalletData}
              disabled={isLoading}
              leftIcon={<span className="material-symbols-outlined text-[16px]">refresh</span>}
            >
              Refresh Balance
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
                <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">Available for payout</div>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/20 dark:border-blue-500/30">
                <div className="flex items-center justify-between text-xs text-blue-800 dark:text-blue-300 font-medium">
                  <span>Total Driver Earnings</span>
                  <span className="material-symbols-outlined text-[18px]">trending_up</span>
                </div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-blue-950 dark:text-blue-100 mt-1">
                  {formatCurrency(wallet?.total_credits)}
                </div>
                <div className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-0.5">Lifetime trip disbursements</div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/20 dark:border-amber-500/30">
                <div className="flex items-center justify-between text-xs text-amber-800 dark:text-amber-300 font-medium">
                  <span>Total Payouts Disbursed</span>
                  <span className="material-symbols-outlined text-[18px]">trending_down</span>
                </div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-amber-950 dark:text-amber-100 mt-1">
                  {formatCurrency(wallet?.total_debits)}
                </div>
                <div className="text-[11px] text-amber-700/80 dark:text-amber-300/80 mt-0.5">Withdrawals & deductions</div>
              </div>

              <div className="p-3.5 rounded-xl bg-purple-500/10 dark:bg-purple-500/15 border border-purple-500/20 dark:border-purple-500/30">
                <div className="flex items-center justify-between text-xs text-purple-800 dark:text-purple-300 font-medium">
                  <span>Ledger Records</span>
                  <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                </div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-purple-950 dark:text-purple-100 mt-1">
                  {transactions.length}
                </div>
                <div className="text-[11px] text-purple-700/80 dark:text-purple-300/80 mt-0.5">Total audit entries</div>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
              <div className="flex items-center p-1 bg-surface-container-high/60 rounded-lg border border-border text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                    typeFilter === 'all'
                      ? 'bg-surface text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  All ({transactions.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('credit');
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium transition-all flex items-center gap-1 ${
                    typeFilter === 'credit'
                      ? 'bg-surface text-emerald-800 dark:text-emerald-300 shadow-sm font-bold'
                      : 'text-on-surface-variant hover:text-emerald-700 dark:hover:text-emerald-400'
                  }`}
                >
                  Credits ({transactions.filter((t) => t.transaction_type === 'credit').length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('debit');
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium transition-all flex items-center gap-1 ${
                    typeFilter === 'debit'
                      ? 'bg-surface text-amber-800 dark:text-amber-300 shadow-sm font-bold'
                      : 'text-on-surface-variant hover:text-amber-700 dark:hover:text-amber-400'
                  }`}
                >
                  Debits ({transactions.filter((t) => t.transaction_type === 'debit').length})
                </button>
              </div>

              <div className="relative flex-1 max-w-xs">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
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
                  className="w-full pl-9 pr-3 py-1.5 bg-surface-container-low border border-border rounded-lg text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary"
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
              <div className="border border-border rounded-xl overflow-hidden bg-surface">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-container-low text-on-surface-variant font-semibold border-b border-border">
                      <tr>
                        <th className="py-2.5 px-3.5">Date & Time</th>
                        <th className="py-2.5 px-3.5">Type</th>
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
                          <tr key={tx.id} className="hover:bg-surface-container-low/50 transition-colors">
                            <td className="py-2.5 px-3.5 text-on-surface-variant font-mono whitespace-nowrap">
                              {formatDate(tx.created_at)}
                            </td>
                            <td className="py-2.5 px-3.5">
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
                                <span className="text-on-surface-variant">{tx.reference_id}</span>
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
                              {tx.description || '—'}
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
  );
};
