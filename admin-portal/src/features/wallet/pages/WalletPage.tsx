import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, useNavigate, useParams } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button/Button';
import { Badge } from '../../../components/common/Badge/Badge';
import { EmptyState } from '../../../components/common/EmptyState/EmptyState';
import { Pagination } from '../../../components/common/Pagination/Pagination';
import { walletApi } from '../services/walletApi';
import { DriverWalletSummary, WalletTransaction, WalletFilterType, DriverWalletListItem } from '../types';

const DRIVERS_PER_PAGE = 8;
const TXS_PER_PAGE = 8;

export const WalletPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { driverId: paramDriverId } = useParams<{ driverId?: string }>();
  const navigate = useNavigate();

  // Selected driver state (driven by URL params)
  const [selectedDriverId, setSelectedDriverId] = useState<number | null>(() => {
    const fromUrl = searchParams.get('driverId') || paramDriverId;
    return fromUrl ? Number(fromUrl) : null;
  });

  // Fleet Driver Wallets Directory state
  const [driverWallets, setDriverWallets] = useState<DriverWalletListItem[]>([]);
  const [isLoadingDrivers, setIsLoadingDrivers] = useState<boolean>(true);
  const [driverSearchQuery, setDriverSearchQuery] = useState<string>('');
  const [driverStatusFilter, setDriverStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [driverCurrentPage, setDriverCurrentPage] = useState<number>(1);

  // Selected Driver Wallet & Ledger state
  const [wallet, setWallet] = useState<DriverWalletSummary | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [isLoadingWallet, setIsLoadingWallet] = useState<boolean>(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  // Ledger Filters & Pagination
  const [txTypeFilter, setTxTypeFilter] = useState<WalletFilterType>('all');
  const [txSearchQuery, setTxSearchQuery] = useState<string>('');
  const [txCurrentPage, setTxCurrentPage] = useState<number>(1);

  // Sync selected driver with URL
  useEffect(() => {
    const fromUrl = searchParams.get('driverId') || paramDriverId;
    if (fromUrl) {
      setSelectedDriverId(Number(fromUrl));
    } else {
      setSelectedDriverId(null);
    }
  }, [searchParams, paramDriverId]);

  // Load drivers list with wallet balances
  const loadDriverWallets = useCallback(async () => {
    setIsLoadingDrivers(true);
    try {
      const data = await walletApi.getDriverWalletsList({
        status: driverStatusFilter,
        search: driverSearchQuery,
      });
      setDriverWallets(data);
    } catch (err) {
      console.error('[WalletPage] Failed to load driver wallets directory:', err);
    } finally {
      setIsLoadingDrivers(false);
    }
  }, [driverStatusFilter, driverSearchQuery]);

  useEffect(() => {
    loadDriverWallets();
  }, [loadDriverWallets]);

  // Load wallet & ledger details when driver is selected
  const loadSelectedDriverWallet = useCallback(async () => {
    if (!selectedDriverId) return;

    setIsLoadingWallet(true);
    setWalletError(null);

    try {
      const [walletRes, txsRes] = await Promise.all([
        walletApi.getDriverWallet(selectedDriverId),
        walletApi.getDriverTransactions(selectedDriverId),
      ]);

      setWallet(walletRes);
      setTransactions(txsRes);
    } catch (err: any) {
      console.error('[WalletPage] Failed to load driver wallet ledger:', err);
      setWalletError(err?.message || 'Failed to retrieve wallet summary and transaction history.');
    } finally {
      setIsLoadingWallet(false);
    }
  }, [selectedDriverId]);

  useEffect(() => {
    if (selectedDriverId) {
      loadSelectedDriverWallet();
    }
  }, [selectedDriverId, loadSelectedDriverWallet]);

  // Navigation handlers
  const handleSelectDriver = (driverId: number) => {
    setSelectedDriverId(driverId);
    setSearchParams({ driverId: String(driverId) });
    setTxCurrentPage(1);
    setTxSearchQuery('');
    setTxTypeFilter('all');
  };

  const handleBackToDriversTable = () => {
    setSelectedDriverId(null);
    setSearchParams({});
    setWallet(null);
    setTransactions([]);
  };

  // Currency & Date formatters
  const formatCurrency = (val?: number | null) => {
    const num = Number(val) || 0;
    return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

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

  // Fleet Overview Aggregates
  const fleetStats = useMemo(() => {
    const totalDrivers = driverWallets.length;
    const totalBalance = driverWallets.reduce((acc, d) => acc + (d.balance || 0), 0);
    const totalCredits = driverWallets.reduce((acc, d) => acc + (d.total_credits || 0), 0);
    const totalDebits = driverWallets.reduce((acc, d) => acc + (d.total_debits || 0), 0);
    return { totalDrivers, totalBalance, totalCredits, totalDebits };
  }, [driverWallets]);

  // Filtered & Paginated Drivers Table
  const filteredDrivers = useMemo(() => {
    return driverWallets.filter((d) => {
      if (driverStatusFilter !== 'all') {
        if (driverStatusFilter === 'active' && d.status !== 'active') return false;
        if (driverStatusFilter === 'blocked' && d.status !== 'blocked' && d.status !== 'suspended') return false;
      }
      if (driverSearchQuery.trim()) {
        const q = driverSearchQuery.toLowerCase().trim();
        const nameMatch = d.name.toLowerCase().includes(q);
        const idMatch = String(d.id).includes(q) || String(d.driver_id).includes(q);
        const phoneMatch = (d.phone || '').toLowerCase().includes(q);
        const emailMatch = (d.email || '').toLowerCase().includes(q);
        const licenseMatch = (d.license_number || '').toLowerCase().includes(q);
        return nameMatch || idMatch || phoneMatch || emailMatch || licenseMatch;
      }
      return true;
    });
  }, [driverWallets, driverStatusFilter, driverSearchQuery]);

  const paginatedDrivers = useMemo(() => {
    const start = (driverCurrentPage - 1) * DRIVERS_PER_PAGE;
    return filteredDrivers.slice(start, start + DRIVERS_PER_PAGE);
  }, [filteredDrivers, driverCurrentPage]);

  const driverTotalPages = Math.ceil(filteredDrivers.length / DRIVERS_PER_PAGE) || 1;

  // Filtered & Paginated Ledger Transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (txTypeFilter !== 'all' && tx.transaction_type !== txTypeFilter) {
        return false;
      }
      if (txSearchQuery.trim()) {
        const q = txSearchQuery.toLowerCase().trim();
        const tripNum = (tx.trip_number || '').toLowerCase();
        const refId = (tx.reference_id || '').toLowerCase();
        const desc = (tx.description || '').toLowerCase();
        const amountStr = String(tx.amount || '');
        return tripNum.includes(q) || refId.includes(q) || desc.includes(q) || amountStr.includes(q);
      }
      return true;
    });
  }, [transactions, txTypeFilter, txSearchQuery]);

  const paginatedTransactions = useMemo(() => {
    const start = (txCurrentPage - 1) * TXS_PER_PAGE;
    return filteredTransactions.slice(start, start + TXS_PER_PAGE);
  }, [filteredTransactions, txCurrentPage]);

  const txTotalPages = Math.ceil(filteredTransactions.length / TXS_PER_PAGE) || 1;

  const selectedDriverProfile = useMemo(() => {
    return driverWallets.find((d) => d.id === selectedDriverId) || (wallet ? {
      id: wallet.driver_id,
      name: wallet.driver_name || `Driver #${wallet.driver_id}`,
      phone: wallet.driver_phone || '',
      email: wallet.driver_email || '',
      license_number: wallet.license_number || '',
      status: wallet.status,
    } : null);
  }, [driverWallets, selectedDriverId, wallet]);

  return (
    <PageContainer>
      {/* =========================================================================
          VIEW 1: FLEET DRIVER WALLETS DIRECTORY TABLE (When no driver is selected)
         ========================================================================= */}
      {!selectedDriverId && (
        <div className="space-y-6">
          {/* Header section */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-primary/10 text-primary flex items-center justify-center shadow-sm">
                  <span className="material-symbols-outlined text-[24px]">account_balance_wallet</span>
                </span>
                <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">
                  Driver Wallets & Payout Directory
                </h1>
              </div>
              <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px] mt-1">
                Audit registered driver wallet balances, review earnings credits, and track payout transaction histories (ADM-304)
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={loadDriverWallets}
                disabled={isLoadingDrivers}
                leftIcon={<span className="material-symbols-outlined text-[16px]">refresh</span>}
              >
                Refresh Table
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate('/admin/drivers')}
                leftIcon={<span className="material-symbols-outlined text-[16px]">badge</span>}
              >
                Drivers Roster
              </Button>
            </div>
          </div>

          {/* Fleet KPI Metric Bar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-xl bg-surface-container-low border border-border shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">Fleet Drivers</p>
                <h3 className="text-xl sm:text-2xl font-bold text-on-surface mt-1">{fleetStats.totalDrivers}</h3>
              </div>
              <span className="p-2.5 rounded-lg bg-primary/10 text-primary material-symbols-outlined text-[22px]">
                group
              </span>
            </div>

            <div className="p-4 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/25 dark:border-emerald-500/30 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">Total Wallet Balance</p>
                <h3 className="text-xl sm:text-2xl font-bold text-emerald-950 dark:text-emerald-100 mt-1">
                  {formatCurrency(fleetStats.totalBalance)}
                </h3>
              </div>
              <span className="p-2.5 rounded-lg bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 material-symbols-outlined text-[22px]">
                account_balance_wallet
              </span>
            </div>

            <div className="p-4 rounded-xl bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/25 dark:border-blue-500/30 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-blue-800 dark:text-blue-300 uppercase tracking-wider">Total Driver Earnings</p>
                <h3 className="text-xl sm:text-2xl font-bold text-blue-950 dark:text-blue-100 mt-1">
                  {formatCurrency(fleetStats.totalCredits)}
                </h3>
              </div>
              <span className="p-2.5 rounded-lg bg-blue-500/20 text-blue-800 dark:text-blue-300 material-symbols-outlined text-[22px]">
                arrow_downward
              </span>
            </div>

            <div className="p-4 rounded-xl bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/25 dark:border-rose-500/30 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-rose-800 dark:text-rose-300 uppercase tracking-wider">Total Payouts Disbursed</p>
                <h3 className="text-xl sm:text-2xl font-bold text-rose-950 dark:text-rose-100 mt-1">
                  {formatCurrency(fleetStats.totalDebits)}
                </h3>
              </div>
              <span className="p-2.5 rounded-lg bg-rose-500/20 text-rose-800 dark:text-rose-300 material-symbols-outlined text-[22px]">
                arrow_upward
              </span>
            </div>
          </div>

          {/* Search & Status Filters Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-xl bg-surface-container-low border border-border">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Search drivers by name, ID, phone, or license..."
                value={driverSearchQuery}
                onChange={(e) => {
                  setDriverSearchQuery(e.target.value);
                  setDriverCurrentPage(1);
                }}
                className="w-full pl-9 pr-8 py-2 bg-surface border border-border rounded-lg text-xs font-medium text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {driverSearchQuery && (
                <button
                  onClick={() => {
                    setDriverSearchQuery('');
                    setDriverCurrentPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
            </div>

            {/* Status Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
              {(['all', 'active', 'blocked'] as const).map((filter) => {
                const isActive = driverStatusFilter === filter;
                return (
                  <button
                    key={filter}
                    onClick={() => {
                      setDriverStatusFilter(filter);
                      setDriverCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize whitespace-nowrap ${
                      isActive
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'bg-surface hover:bg-surface-container text-on-surface-variant border border-border'
                    }`}
                  >
                    {filter === 'blocked' ? 'Blocked / Inactive' : filter}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Drivers Table */}
          <div className="rounded-xl border border-border bg-surface overflow-hidden shadow-sm">
            {isLoadingDrivers ? (
              <div className="p-8 space-y-4">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-12 bg-surface-container-high/40 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : filteredDrivers.length === 0 ? (
              <EmptyState
                icon="account_balance_wallet"
                title="No Drivers Found"
                description={
                  driverSearchQuery
                    ? `No drivers matched query "${driverSearchQuery}". Try clearing search filters.`
                    : 'No drivers available in this filter category.'
                }
                action={
                  driverSearchQuery ? (
                    <Button variant="outline" size="sm" onClick={() => setDriverSearchQuery('')}>
                      Clear Search
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface-container-lowest text-on-surface-variant font-semibold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-4">Driver</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">License</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Wallet Balance</th>
                      <th className="py-3 px-4 text-right">Total Earnings</th>
                      <th className="py-3 px-4 text-right">Total Payouts</th>
                      <th className="py-3 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedDrivers.map((driver) => (
                      <tr
                        key={driver.id}
                        onClick={() => handleSelectDriver(driver.id)}
                        className="hover:bg-surface-container-lowest/70 transition-colors cursor-pointer group"
                      >
                        {/* Driver Name & ID */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-xs">
                              {driver.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-on-surface group-hover:text-primary transition-colors">
                                {driver.name}
                              </p>
                              <span className="font-mono text-[10px] text-on-surface-variant">
                                ID: #{driver.id}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Contact */}
                        <td className="py-3 px-4">
                          <div className="space-y-0.5">
                            <p className="font-mono text-on-surface">{driver.phone || '—'}</p>
                            {driver.email && (
                              <p className="text-[11px] text-on-surface-variant truncate max-w-[160px]">
                                {driver.email}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* License */}
                        <td className="py-3 px-4 font-mono text-on-surface">
                          {driver.license_number ? (
                            <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface border border-border">
                              {driver.license_number}
                            </span>
                          ) : (
                            <span className="text-on-surface-variant">—</span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3 px-4">
                          <Badge variant={driver.status === 'active' ? 'success' : 'neutral'}>
                            {(driver.status || 'active').toUpperCase()}
                          </Badge>
                        </td>

                        {/* Wallet Balance */}
                        <td className="py-3 px-4 text-right font-bold text-emerald-600 font-mono text-[13px]">
                          {formatCurrency(driver.balance)}
                        </td>

                        {/* Total Credits */}
                        <td className="py-3 px-4 text-right font-mono text-on-surface text-[12px]">
                          <span className="text-emerald-700 font-semibold">
                            +{formatCurrency(driver.total_credits)}
                          </span>
                        </td>

                        {/* Total Debits */}
                        <td className="py-3 px-4 text-right font-mono text-on-surface text-[12px]">
                          <span className="text-rose-700 font-semibold">
                            -{formatCurrency(driver.total_debits)}
                          </span>
                        </td>

                        {/* Action */}
                        <td className="py-3 px-4 text-center">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectDriver(driver.id);
                            }}
                            leftIcon={<span className="material-symbols-outlined text-[15px]">account_balance_wallet</span>}
                          >
                            View Wallet
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Drivers Pagination */}
            {!isLoadingDrivers && filteredDrivers.length > 0 && (
              <div className="p-3 border-t border-border bg-surface-container-lowest">
                <Pagination
                  currentPage={driverCurrentPage}
                  totalPages={driverTotalPages}
                  onPageChange={setDriverCurrentPage}
                  totalItems={filteredDrivers.length}
                  pageSize={DRIVERS_PER_PAGE}
                  itemLabel="drivers"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 2: SELECTED DRIVER WALLET & TRANSACTION LEDGER (When driver is selected)
         ========================================================================= */}
      {selectedDriverId && (
        <div className="space-y-6">
          {/* Back Navigation Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={handleBackToDriversTable}
                leftIcon={<span className="material-symbols-outlined text-[16px]">arrow_back</span>}
              >
                Back to Drivers Directory
              </Button>
              <div className="h-5 w-[1px] bg-border hidden sm:block" />
              <div>
                <h1 className="text-xl sm:text-2xl font-headline-xl font-bold text-on-surface flex items-center gap-2">
                  <span>{selectedDriverProfile?.name || `Driver #${selectedDriverId}`}&apos;s Wallet</span>
                  <Badge variant={selectedDriverProfile?.status === 'active' ? 'success' : 'neutral'}>
                    {(selectedDriverProfile?.status || 'active').toUpperCase()}
                  </Badge>
                </h1>
                <p className="font-body-md text-on-surface-variant text-xs mt-0.5 font-mono">
                  Driver ID: #{selectedDriverId} • License: {selectedDriverProfile?.license_number || 'Verified'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={loadSelectedDriverWallet}
                disabled={isLoadingWallet}
                leftIcon={<span className="material-symbols-outlined text-[16px]">refresh</span>}
              >
                Refresh Ledger
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate('/admin/drivers')}
                leftIcon={<span className="material-symbols-outlined text-[16px]">badge</span>}
              >
                Manage Profile
              </Button>
            </div>
          </div>

          {/* Loading Skeleton */}
          {isLoadingWallet && (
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
          {!isLoadingWallet && walletError && (
            <div className="p-5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 space-y-3">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <span className="material-symbols-outlined">error</span>
                <span>Failed to load driver wallet balance and transaction ledger</span>
              </div>
              <p className="text-xs text-rose-600">{walletError}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={loadSelectedDriverWallet}
                className="border-rose-300 text-rose-700"
              >
                Retry Network Request
              </Button>
            </div>
          )}

          {/* Wallet Overview & Transactions Content */}
          {!isLoadingWallet && !walletError && (
            <div className="space-y-5">
              {/* 1. Driver Wallet Overview KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {/* Balance Card */}
                <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-500/15 to-emerald-500/5 dark:from-emerald-950/40 dark:to-emerald-900/20 border border-emerald-500/25 dark:border-emerald-500/30 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                    <span>Current Wallet Balance</span>
                    <span className="p-1 rounded-md bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 material-symbols-outlined text-[18px]">
                      account_balance_wallet
                    </span>
                  </div>
                  <div className="mt-2 text-2xl sm:text-3xl font-bold text-emerald-950 dark:text-emerald-100 font-mono tracking-tight">
                    {formatCurrency(wallet?.balance)}
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-800 dark:text-emerald-300/90 font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Real-time Available Payout</span>
                  </div>
                </div>

                {/* Total Credits Card */}
                <div className="p-4 rounded-xl bg-gradient-to-br from-blue-500/15 to-blue-500/5 dark:from-blue-950/40 dark:to-blue-900/20 border border-blue-500/25 dark:border-blue-500/30 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-blue-800 dark:text-blue-300 font-semibold">
                    <span>Total Driver Earnings</span>
                    <span className="p-1 rounded-md bg-blue-500/20 text-blue-800 dark:text-blue-300 material-symbols-outlined text-[18px]">
                      arrow_downward
                    </span>
                  </div>
                  <div className="mt-2 text-2xl sm:text-3xl font-bold text-blue-950 dark:text-blue-100 font-mono tracking-tight">
                    {formatCurrency(wallet?.total_credits)}
                  </div>
                  <div className="mt-2 text-[11px] text-blue-800 dark:text-blue-300/90 font-medium">
                    Cumulative Trip Earnings Credited
                  </div>
                </div>

                {/* Total Debits Card */}
                <div className="p-4 rounded-xl bg-gradient-to-br from-rose-500/15 to-rose-500/5 dark:from-rose-950/40 dark:to-rose-900/20 border border-rose-500/25 dark:border-rose-500/30 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-rose-800 dark:text-rose-300 font-semibold">
                    <span>Total Payouts Disbursed</span>
                    <span className="p-1 rounded-md bg-rose-500/20 text-rose-800 dark:text-rose-300 material-symbols-outlined text-[18px]">
                      arrow_upward
                    </span>
                  </div>
                  <div className="mt-2 text-2xl sm:text-3xl font-bold text-rose-950 dark:text-rose-100 font-mono tracking-tight">
                    {formatCurrency(wallet?.total_debits)}
                  </div>
                  <div className="mt-2 text-[11px] text-rose-800 dark:text-rose-300/90 font-medium">
                    Completed Bank Payouts
                  </div>
                </div>

                {/* Total Transactions Card */}
                <div className="p-4 rounded-xl bg-gradient-to-br from-amber-500/15 to-amber-500/5 dark:from-amber-950/40 dark:to-amber-900/20 border border-amber-500/25 dark:border-amber-500/30 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-amber-800 dark:text-amber-300 font-semibold">
                    <span>Total Transactions</span>
                    <span className="p-1 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 material-symbols-outlined text-[18px]">
                      receipt_long
                    </span>
                  </div>
                  <div className="mt-2 text-2xl sm:text-3xl font-bold text-amber-950 dark:text-amber-100 font-mono tracking-tight">
                    {transactions.length}
                  </div>
                  <div className="mt-2 text-[11px] text-amber-800 dark:text-amber-300/90 font-medium">
                    Audited Ledger Entries
                  </div>
                </div>
              </div>

              {/* 2. Wallet Transaction Ledger Table */}
              <div className="rounded-xl border border-border bg-surface overflow-hidden shadow-sm">
                {/* Ledger Toolbar */}
                <div className="p-4 border-b border-border bg-surface-container-low flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[20px]">receipt_long</span>
                    <h3 className="text-sm font-bold text-on-surface">
                      Transaction Ledger History ({filteredTransactions.length})
                    </h3>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    {/* Filter Pills */}
                    <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-border">
                      {(['all', 'credit', 'debit'] as const).map((filter) => {
                        const count =
                          filter === 'all'
                            ? transactions.length
                            : transactions.filter((t) => t.transaction_type === filter).length;
                        const isActive = txTypeFilter === filter;
                        return (
                          <button
                            key={filter}
                            onClick={() => {
                              setTxTypeFilter(filter);
                              setTxCurrentPage(1);
                            }}
                            className={`px-2.5 py-1 rounded text-xs font-semibold transition-all capitalize flex items-center gap-1.5 ${
                              isActive
                                ? 'bg-primary text-on-primary shadow-xs'
                                : 'text-on-surface-variant hover:text-on-surface'
                            }`}
                          >
                            <span>{filter}</span>
                            <span
                              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                                isActive ? 'bg-on-primary/20 text-on-primary' : 'bg-surface-container text-on-surface-variant'
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Search Field */}
                    <div className="relative">
                      <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[16px]">
                        search
                      </span>
                      <input
                        type="text"
                        placeholder="Search ref #, trip, desc..."
                        value={txSearchQuery}
                        onChange={(e) => {
                          setTxSearchQuery(e.target.value);
                          setTxCurrentPage(1);
                        }}
                        className="pl-8 pr-7 py-1.5 bg-surface border border-border rounded-lg text-xs font-medium text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary w-full sm:w-48"
                      />
                      {txSearchQuery && (
                        <button
                          onClick={() => {
                            setTxSearchQuery('');
                            setTxCurrentPage(1);
                          }}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                        >
                          <span className="material-symbols-outlined text-[14px]">close</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Ledger Data Table */}
                {filteredTransactions.length === 0 ? (
                  <EmptyState
                    icon="receipt_long"
                    title="No Transactions Found"
                    description={
                      txSearchQuery || txTypeFilter !== 'all'
                        ? 'No transactions matched your selected filters.'
                        : 'No ledger transactions recorded for this driver wallet.'
                    }
                    action={
                      txSearchQuery || txTypeFilter !== 'all' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setTxSearchQuery('');
                            setTxTypeFilter('all');
                          }}
                        >
                          Reset Filters
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-border bg-surface-container-lowest text-on-surface-variant font-semibold uppercase tracking-wider text-[11px]">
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
                            <tr key={tx.id} className="hover:bg-surface-container-lowest/50 transition-colors">
                              {/* Date */}
                              <td className="py-3 px-4 whitespace-nowrap font-mono text-on-surface-variant">
                                {formatDate(tx.created_at)}
                              </td>

                              {/* Type Badge */}
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                    isCredit
                                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 dark:bg-emerald-500/20'
                                      : 'bg-rose-500/15 text-rose-800 dark:text-rose-300 dark:bg-rose-500/20'
                                  }`}
                                >
                                  <span className="material-symbols-outlined text-[13px]">
                                    {isCredit ? 'arrow_downward' : 'arrow_upward'}
                                  </span>
                                  <span>{isCredit ? 'Credit' : 'Debit'}</span>
                                </span>
                              </td>

                              {/* Amount */}
                              <td
                                className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap text-[13px] ${
                                  isCredit ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {isCredit ? '+' : '-'}
                                {formatCurrency(tx.amount)}
                              </td>

                              {/* Reference / Trip ID */}
                              <td className="py-3 px-4 font-mono">
                                {tx.trip_number || tx.trip_id ? (
                                  <button
                                    onClick={() => navigate(`/admin/trips`)}
                                    className="text-primary hover:underline font-semibold flex items-center gap-1"
                                    title="View Trip"
                                  >
                                    <span className="material-symbols-outlined text-[13px]">local_taxi</span>
                                    <span>{tx.trip_number || `TRP-${tx.trip_id}`}</span>
                                  </button>
                                ) : tx.reference_id ? (
                                  <span className="text-on-surface-variant">{tx.reference_id}</span>
                                ) : (
                                  <span className="text-on-surface-variant">—</span>
                                )}
                              </td>

                              {/* Balance After */}
                              <td className="py-3 px-4 text-right font-mono font-medium text-on-surface whitespace-nowrap">
                                {tx.balance_after !== null && tx.balance_after !== undefined
                                  ? formatCurrency(tx.balance_after)
                                  : '—'}
                              </td>

                              {/* Description */}
                              <td className="py-3 px-4 text-on-surface-variant max-w-xs truncate">
                                {tx.description || (isCredit ? 'Trip fare disbursement' : 'Payout withdrawal')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Ledger Pagination */}
                {filteredTransactions.length > 0 && (
                  <div className="p-3 border-t border-border bg-surface-container-lowest">
                    <Pagination
                      currentPage={txCurrentPage}
                      totalPages={txTotalPages}
                      onPageChange={setTxCurrentPage}
                      totalItems={filteredTransactions.length}
                      pageSize={TXS_PER_PAGE}
                      itemLabel="transactions"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </PageContainer>
  );
};
