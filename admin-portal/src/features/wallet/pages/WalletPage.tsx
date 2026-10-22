import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, useNavigate, useParams } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button/Button';
import { Badge } from '../../../components/common/Badge/Badge';
import { EmptyState } from '../../../components/common/EmptyState/EmptyState';
import { Pagination } from '../../../components/common/Pagination/Pagination';
import { walletApi, DriverOption } from '../services/walletApi';
import { DriverWalletSummary, WalletTransaction, WalletFilterType } from '../types';

const PAGE_SIZE = 8;

export const WalletPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { driverId: paramDriverId } = useParams<{ driverId?: string }>();
  const navigate = useNavigate();

  // Drivers selector state
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState<number | null>(() => {
    const fromUrl = searchParams.get('driverId') || paramDriverId;
    return fromUrl ? Number(fromUrl) : null;
  });

  // Wallet & Transactions state
  const [wallet, setWallet] = useState<DriverWalletSummary | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingDrivers, setIsLoadingDrivers] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Pagination
  const [typeFilter, setTypeFilter] = useState<WalletFilterType>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Load list of all drivers for dropdown
  useEffect(() => {
    setIsLoadingDrivers(true);
    walletApi
      .getDriversList()
      .then((list) => {
        setDrivers(list);
        // If no driver specified in query param, default to the first available driver
        if (!selectedDriverId && list.length > 0) {
          setSelectedDriverId(list[0].id);
          setSearchParams({ driverId: String(list[0].id) }, { replace: true });
        }
      })
      .catch((err) => console.error('[WalletPage] Failed to fetch drivers list:', err))
      .finally(() => setIsLoadingDrivers(false));
  }, []);

  // Update URL search params when driver changes
  const handleDriverChange = (driverId: number) => {
    setSelectedDriverId(driverId);
    setSearchParams({ driverId: String(driverId) }, { replace: true });
    setCurrentPage(1);
    setSearchQuery('');
    setTypeFilter('all');
  };

  // Load wallet data for selected driver
  const loadWallet = useCallback(async () => {
    if (!selectedDriverId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const [walletRes, txsRes] = await Promise.all([
        walletApi.getDriverWallet(selectedDriverId),
        walletApi.getDriverTransactions(selectedDriverId),
      ]);

      setWallet(walletRes);
      setTransactions(txsRes);
    } catch (err: any) {
      console.error('[WalletPage] Failed to load driver wallet ledger:', err);
      setError(err?.message || 'Failed to retrieve wallet summary and transaction history.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedDriverId]);

  useEffect(() => {
    if (selectedDriverId) {
      loadWallet();
    }
  }, [selectedDriverId, loadWallet]);

  // Filtered & Searched Transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.transaction_type !== typeFilter) {
        return false;
      }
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

  // Currency Formatter
  const formatCurrency = (val?: number | null) => {
    const num = Number(val) || 0;
    return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Date Formatter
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

  const selectedDriver = useMemo(() => {
    return drivers.find((d) => d.id === selectedDriverId);
  }, [drivers, selectedDriverId]);

  return (
    <PageContainer>
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
            </span>
            <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">
              Driver Wallet & Payout History
            </h1>
          </div>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px] mt-1">
            Audit driver digital wallet balances, review credit dispatches, and track payout transaction history (ADM-304)
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={loadWallet}
            disabled={isLoading || !selectedDriverId}
            leftIcon={<span className="material-symbols-outlined text-[16px]">refresh</span>}
          >
            Refresh
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/admin/drivers')}
            leftIcon={<span className="material-symbols-outlined text-[16px]">badge</span>}
          >
            Manage Drivers
          </Button>
        </div>
      </div>

      {/* Driver Selector & Profile Ribbon */}
      <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <label className="text-xs font-semibold text-on-surface-variant whitespace-nowrap flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-primary">person_search</span>
            Select Driver:
          </label>
          <select
            value={selectedDriverId || ''}
            onChange={(e) => handleDriverChange(Number(e.target.value))}
            disabled={isLoadingDrivers || drivers.length === 0}
            className="px-3 py-1.5 bg-surface border border-border rounded-lg text-xs font-medium text-on-surface focus:outline-none focus:ring-1 focus:ring-primary min-w-[240px]"
          >
            {drivers.length === 0 ? (
              <option value="">No drivers found</option>
            ) : (
              drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} (#{d.id}) {d.phone ? `• ${d.phone}` : ''}
                </option>
              ))
            )}
          </select>
        </div>

        {selectedDriver && (
          <div className="flex items-center gap-3 text-xs text-on-surface-variant font-mono bg-surface px-3 py-1.5 rounded-lg border border-border">
            <span>🪪 ID: <strong className="text-on-surface">#{selectedDriver.id}</strong></span>
            <span>•</span>
            <span>License: <strong className="text-on-surface">{selectedDriver.license_number || 'Verified'}</strong></span>
            <span>•</span>
            <Badge variant={selectedDriver.status === 'active' ? 'success' : 'neutral'}>
              {(selectedDriver.status || 'active').toUpperCase()}
            </Badge>
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="space-y-4 py-8">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-surface-container-high/40 animate-pulse" />
            ))}
          </div>
          <div className="h-72 rounded-xl bg-surface-container-high/30 animate-pulse" />
        </div>
      )}

      {/* Error Banner with Retry */}
      {!isLoading && error && (
        <div className="p-5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 space-y-3">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <span className="material-symbols-outlined">error</span>
            <span>Failed to load driver wallet balance and transaction ledger</span>
          </div>
          <p className="text-xs text-rose-600">{error}</p>
          <Button variant="outline" size="sm" onClick={loadWallet} className="border-rose-300 text-rose-700">
            Retry Network Request
          </Button>
        </div>
      )}

      {/* Content when ready */}
      {!isLoading && !error && selectedDriverId && (
        <div className="space-y-5">
          {/* 1. Driver Wallet Overview Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Balance Card */}
            <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-500/15 to-emerald-500/5 border border-emerald-500/25 shadow-sm">
              <div className="flex items-center justify-between text-xs text-emerald-800 font-semibold">
                <span>Current Balance</span>
                <span className="p-1 rounded-md bg-emerald-500/20 text-emerald-800 material-symbols-outlined text-[18px]">
                  account_balance_wallet
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-emerald-950 mt-2">
                {formatCurrency(wallet?.balance)}
              </div>
              <p className="text-[11px] text-emerald-700/80 mt-1 flex items-center gap-1 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                Available for withdrawal / disbursement
              </p>
            </div>

            {/* Total Credits Card */}
            <div className="p-4 rounded-xl bg-gradient-to-br from-blue-500/15 to-blue-500/5 border border-blue-500/25 shadow-sm">
              <div className="flex items-center justify-between text-xs text-blue-800 font-semibold">
                <span>Total Credits</span>
                <span className="p-1 rounded-md bg-blue-500/20 text-blue-800 material-symbols-outlined text-[18px]">
                  trending_up
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-blue-950 mt-2">
                {formatCurrency(wallet?.total_credits)}
              </div>
              <p className="text-[11px] text-blue-700/80 mt-1">
                Lifetime trip disbursements credited
              </p>
            </div>

            {/* Total Debits Card */}
            <div className="p-4 rounded-xl bg-gradient-to-br from-amber-500/15 to-amber-500/5 border border-amber-500/25 shadow-sm">
              <div className="flex items-center justify-between text-xs text-amber-800 font-semibold">
                <span>Total Debits</span>
                <span className="p-1 rounded-md bg-amber-500/20 text-amber-800 material-symbols-outlined text-[18px]">
                  trending_down
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-amber-950 mt-2">
                {formatCurrency(wallet?.total_debits)}
              </div>
              <p className="text-[11px] text-amber-700/80 mt-1">
                Withdrawals and administrative deductions
              </p>
            </div>

            {/* Transaction Count Card */}
            <div className="p-4 rounded-xl bg-gradient-to-br from-purple-500/15 to-purple-500/5 border border-purple-500/25 shadow-sm">
              <div className="flex items-center justify-between text-xs text-purple-800 font-semibold">
                <span>Audit Ledger Count</span>
                <span className="p-1 rounded-md bg-purple-500/20 text-purple-800 material-symbols-outlined text-[18px]">
                  receipt_long
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-purple-950 mt-2">
                {transactions.length}
              </div>
              <p className="text-[11px] text-purple-700/80 mt-1">
                Historical wallet records on chain
              </p>
            </div>
          </div>

          {/* 2. Wallet Transaction History Section */}
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-primary">history</span>
                <h2 className="text-lg font-bold text-on-surface">Transaction Ledger & Payout History</h2>
                <span className="text-xs px-2 py-0.5 rounded-full bg-surface-container-high font-mono text-on-surface-variant font-medium">
                  {filteredTransactions.length} records
                </span>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center p-1 bg-surface-container-high/60 rounded-lg border border-border text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setTypeFilter('all');
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1 rounded-md font-medium transition-all ${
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
                    className={`px-3 py-1 rounded-md font-medium transition-all flex items-center gap-1 ${
                      typeFilter === 'credit'
                        ? 'bg-surface text-emerald-800 shadow-sm font-bold'
                        : 'text-on-surface-variant hover:text-emerald-700'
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
                    className={`px-3 py-1 rounded-md font-medium transition-all flex items-center gap-1 ${
                      typeFilter === 'debit'
                        ? 'bg-surface text-amber-800 shadow-sm font-bold'
                        : 'text-on-surface-variant hover:text-amber-700'
                    }`}
                  >
                    Debits ({transactions.filter((t) => t.transaction_type === 'debit').length})
                  </button>
                </div>

                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[17px]">
                    search
                  </span>
                  <input
                    type="text"
                    placeholder="Search trip #, reference, desc..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="pl-8 pr-3 py-1 bg-surface border border-border rounded-lg text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary w-52 sm:w-64"
                  />
                </div>
              </div>
            </div>

            {/* Transaction Data Table */}
            {filteredTransactions.length === 0 ? (
              <div className="p-10 border border-border rounded-xl bg-surface-container-low/30">
                <EmptyState
                  icon="account_balance_wallet"
                  title="No Wallet Transactions Recorded"
                  description={
                    searchQuery || typeFilter !== 'all'
                      ? 'No transactions match your current search and type filters.'
                      : 'This driver has not recorded any wallet credits, disbursements, or debits yet.'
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
                        Clear Filters
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <div className="border border-border rounded-xl overflow-hidden bg-surface shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-container-low text-on-surface-variant font-semibold border-b border-border">
                      <tr>
                        <th className="py-3 px-4">Date & Time</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4">Reference / Trip</th>
                        <th className="py-3 px-4 text-right">Balance After</th>
                        <th className="py-3 px-4">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {paginatedTransactions.map((tx) => {
                        const isCredit = tx.transaction_type === 'credit';
                        return (
                          <tr key={tx.id} className="hover:bg-surface-container-low/50 transition-colors">
                            <td className="py-3 px-4 text-on-surface-variant font-mono whitespace-nowrap">
                              {formatDate(tx.created_at)}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                                  isCredit
                                    ? 'bg-emerald-500/15 text-emerald-800 border border-emerald-500/30'
                                    : 'bg-rose-500/15 text-rose-800 border border-rose-500/30'
                                }`}
                              >
                                <span className="material-symbols-outlined text-[13px]">
                                  {isCredit ? 'arrow_downward' : 'arrow_upward'}
                                </span>
                                {tx.transaction_type}
                              </span>
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap text-[13px] ${
                                isCredit ? 'text-emerald-800' : 'text-rose-800'
                              }`}
                            >
                              {isCredit ? '+' : '-'}
                              {formatCurrency(tx.amount)}
                            </td>
                            <td className="py-3 px-4 font-mono">
                              {tx.trip_number ? (
                                <button
                                  type="button"
                                  onClick={() => navigate(`/admin/trips`)}
                                  className="px-2 py-0.5 rounded bg-primary/10 text-primary hover:bg-primary/20 font-semibold transition-colors"
                                >
                                  #{tx.trip_number}
                                </button>
                              ) : tx.reference_id ? (
                                <span className="text-on-surface-variant font-semibold">{tx.reference_id}</span>
                              ) : (
                                <span className="text-on-surface-variant/60">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-on-surface">
                              {tx.balance_after !== null && tx.balance_after !== undefined
                                ? formatCurrency(tx.balance_after)
                                : '—'}
                            </td>
                            <td className="py-3 px-4 text-on-surface max-w-sm truncate" title={tx.description || ''}>
                              {tx.description || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {filteredTransactions.length > PAGE_SIZE && (
                  <div className="p-3.5 border-t border-border flex items-center justify-between bg-surface-container-low/30">
                    <span className="text-xs text-on-surface-variant">
                      Showing {(currentPage - 1) * PAGE_SIZE + 1} to{' '}
                      {Math.min(currentPage * PAGE_SIZE, filteredTransactions.length)} of{' '}
                      {filteredTransactions.length} transactions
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
          </div>
        </div>
      )}
    </PageContainer>
  );
};
