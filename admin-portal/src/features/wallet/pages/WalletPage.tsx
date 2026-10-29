import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, useNavigate, useParams } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button/Button';
import { Badge } from '../../../components/common/Badge/Badge';
import { EmptyState } from '../../../components/common/EmptyState/EmptyState';
import { Pagination } from '../../../components/common/Pagination/Pagination';
import { walletApi } from '../services/walletApi';
import {
  DriverWalletSummary,
  WalletTransaction,
  WalletFilterType,
  DriverWalletListItem,
} from '../types';
import { CreditWalletModal } from '../components/CreditWalletModal';
import { AuditInspectionModal } from '../components/AuditInspectionModal';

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

  // Manual Credit / Debit Modal & Audit Dossier Modal state
  const [isCreditModalOpen, setIsCreditModalOpen] = useState<boolean>(false);
  const [creditModalInitialMode, setCreditModalInitialMode] = useState<'credit' | 'debit'>('credit');
  const [creditTargetDriver, setCreditTargetDriver] = useState<{
    id: number;
    name: string;
    phone?: string | null;
    license?: string | null;
    balance: number;
  } | null>(null);
  const [inspectAuditTx, setInspectAuditTx] = useState<WalletTransaction | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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

  // Callback on successful wallet credit or debit
  const handleAdjustmentSuccess = (newTx: WalletTransaction) => {
    // 1. Prepend transaction to ledger
    setTransactions((prev) => [newTx, ...prev]);

    // 2. Adjust active wallet KPI balance according to transaction direction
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

    // 3. Update driver in directory list in background
    loadDriverWallets();

    // 4. Show success toast notification
    const actionVerb = isDebitTx ? 'debited' : 'credited';
    setToastMessage(`Successfully ${actionVerb} ${formatCurrency(newTx.amount)} on Driver #${newTx.wallet_id || selectedDriverId}`);
    setTimeout(() => setToastMessage(null), 5000);
  };

  // Open adjustment modal for a specific driver
  const openAdjustmentModalForDriver = (
    d: {
      id: number;
      name: string;
      phone?: string | null;
      license?: string | null;
      license_number?: string | null;
      balance: number;
    },
    mode: 'credit' | 'debit' = 'credit',
  ) => {
    setCreditTargetDriver({
      id: d.id,
      name: d.name,
      phone: d.phone,
      license: d.license || d.license_number,
      balance: d.balance,
    });
    setCreditModalInitialMode(mode);
    setIsCreditModalOpen(true);
  };

  // Filtered & Paginated Fleet Drivers
  const filteredDrivers = useMemo(() => {
    return driverWallets.filter((d) => {
      if (driverStatusFilter !== 'all' && d.status !== driverStatusFilter) {
        return false;
      }
      if (driverSearchQuery.trim()) {
        const q = driverSearchQuery.toLowerCase().trim();
        const name = (d.name || '').toLowerCase();
        const phone = (d.phone || '').toLowerCase();
        const license = (d.license_number || '').toLowerCase();
        const idStr = String(d.id || d.driver_id || '');
        return name.includes(q) || phone.includes(q) || license.includes(q) || idStr.includes(q);
      }
      return true;
    });
  }, [driverWallets, driverStatusFilter, driverSearchQuery]);

  const paginatedDrivers = useMemo(() => {
    const start = (driverCurrentPage - 1) * DRIVERS_PER_PAGE;
    return filteredDrivers.slice(start, start + DRIVERS_PER_PAGE);
  }, [filteredDrivers, driverCurrentPage]);

  const driverTotalPages = Math.ceil(filteredDrivers.length / DRIVERS_PER_PAGE) || 1;

  // Fleet-wide cumulative statistics
  const fleetTotals = useMemo(() => {
    return driverWallets.reduce(
      (acc, d) => ({
        totalBalance: acc.totalBalance + Number(d.balance || 0),
        totalCredits: acc.totalCredits + Number(d.total_credits || 0),
        totalDebits: acc.totalDebits + Number(d.total_debits || 0),
      }),
      { totalBalance: 0, totalCredits: 0, totalDebits: 0 },
    );
  }, [driverWallets]);

  // Selected driver profile from directory
  const selectedDriverProfile = useMemo(() => {
    if (!selectedDriverId) return null;
    return driverWallets.find((d) => d.id === selectedDriverId || d.driver_id === selectedDriverId) || null;
  }, [driverWallets, selectedDriverId]);

  // Filtered & Paginated Ledger Transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      // Type & audit filter
      if (txTypeFilter === 'credit' && tx.transaction_type !== 'credit') return false;
      if (txTypeFilter === 'debit' && tx.transaction_type !== 'debit') return false;
      if (txTypeFilter === 'manual' && !tx.is_manual_adjustment) return false;

      // Search query filter
      if (txSearchQuery.trim()) {
        const q = txSearchQuery.toLowerCase().trim();
        const tripNum = (tx.trip_number || '').toLowerCase();
        const refId = (tx.reference_id || '').toLowerCase();
        const desc = (tx.description || '').toLowerCase();
        const cat = (tx.adjustment_category || '').toLowerCase();
        const adminName = (tx.created_by_name || '').toLowerCase();
        const amountStr = String(tx.amount || '');
        return (
          tripNum.includes(q) ||
          refId.includes(q) ||
          desc.includes(q) ||
          cat.includes(q) ||
          adminName.includes(q) ||
          amountStr.includes(q)
        );
      }
      return true;
    });
  }, [transactions, txTypeFilter, txSearchQuery]);

  const paginatedTransactions = useMemo(() => {
    const start = (txCurrentPage - 1) * TXS_PER_PAGE;
    return filteredTransactions.slice(start, start + TXS_PER_PAGE);
  }, [filteredTransactions, txCurrentPage]);

  const txTotalPages = Math.ceil(filteredTransactions.length / TXS_PER_PAGE) || 1;

  return (
    <PageContainer maxWidthClass="w-full max-w-full">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 p-4 rounded-xl bg-emerald-600 text-white shadow-lg flex items-center gap-2.5 text-xs font-semibold animate-slide-up">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 hover:opacity-80"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* =========================================================================
          VIEW 1: FLEET DRIVER WALLETS DIRECTORY (When no single driver is selected)
         ========================================================================= */}
      {!selectedDriverId && (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold tracking-tight text-on-surface">
                  Driver Wallets & Balances
                </h1>
                <Badge variant="neutral" dot={false}>
                  FINANCIAL LEDGER
                </Badge>
              </div>
              <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
                Audit registered driver wallet balances, issue manual adjustments with governance audit trails, and review payout histories (ADM-304)
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={loadDriverWallets}
                disabled={isLoadingDrivers}
                leftIcon={
                  <span className={`material-symbols-outlined text-[16px] ${isLoadingDrivers ? 'animate-spin' : ''}`}>
                    refresh
                  </span>
                }
              >
                Refresh
              </Button>
            </div>
          </div>

          {/* Cumulative Fleet Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-surface-container border border-border flex items-center justify-between shadow-2xs">
              <div>
                <p className="text-xs text-on-surface-variant font-medium">Total Fleet Wallet Balance</p>
                <p className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-300 font-mono mt-1">
                  {formatCurrency(fleetTotals.totalBalance)}
                </p>
                <p className="text-[11px] text-outline mt-0.5">Live aggregated driver earnings on platform</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]">account_balance_wallet</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-surface-container border border-border flex items-center justify-between shadow-2xs">
              <div>
                <p className="text-xs text-on-surface-variant font-medium">Cumulative Credits Issued</p>
                <p className="text-xl sm:text-2xl font-bold text-on-surface font-mono mt-1">
                  +{formatCurrency(fleetTotals.totalCredits)}
                </p>
                <p className="text-[11px] text-outline mt-0.5">Completed trip dispatches & admin credits</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]">add_card</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-surface-container border border-border flex items-center justify-between shadow-2xs">
              <div>
                <p className="text-xs text-on-surface-variant font-medium">Cumulative Payout Withdrawals</p>
                <p className="text-xl sm:text-2xl font-bold text-on-surface font-mono mt-1">
                  -{formatCurrency(fleetTotals.totalDebits)}
                </p>
                <p className="text-[11px] text-outline mt-0.5">Direct driver bank withdrawals processed</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]">payments</span>
              </div>
            </div>
          </div>

          {/* Directory Search & Filter Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-surface-container border border-border rounded-2xl shadow-xs">
            <div className="relative flex-1 max-w-md">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Search by driver name, phone, license, or ID..."
                value={driverSearchQuery}
                onChange={(e) => {
                  setDriverSearchQuery(e.target.value);
                  setDriverCurrentPage(1);
                }}
                className="w-full pl-9 pr-8 py-2 bg-surface-container-high border border-border rounded-xl text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
              />
              {driverSearchQuery && (
                <button
                  onClick={() => {
                    setDriverSearchQuery('');
                    setDriverCurrentPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[15px]">close</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-on-surface-variant font-semibold">Status:</span>
              <div className="flex items-center gap-1 bg-surface-container-high p-1 rounded-xl border border-border">
                {(['all', 'active', 'blocked'] as const).map((status) => (
                  <button
                    key={status}
                    onClick={() => {
                      setDriverStatusFilter(status);
                      setDriverCurrentPage(1);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                      driverStatusFilter === status
                        ? 'bg-primary text-white shadow-2xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Fleet Drivers Directory Table */}
          <div className="bg-surface-container border border-border rounded-2xl shadow-xs overflow-hidden">
            {isLoadingDrivers ? (
              <div className="p-12 flex flex-col items-center justify-center text-center">
                <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mb-3" />
                <p className="text-sm font-semibold text-on-surface">Loading registered driver wallets...</p>
                <p className="text-xs text-on-surface-variant mt-1">Fetching live balances and payout ledgers</p>
              </div>
            ) : filteredDrivers.length === 0 ? (
              <div className="p-12">
                <EmptyState
                  icon="wallet"
                  title="No Drivers Found"
                  description="No registered drivers match your search query or status filter."
                  action={
                    driverSearchQuery || driverStatusFilter !== 'all' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDriverSearchQuery('');
                          setDriverStatusFilter('all');
                        }}
                      >
                        Reset Filters
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface-container-low text-on-surface-variant font-semibold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-4">Driver ID</th>
                      <th className="py-3 px-4">Driver Name & Contact</th>
                      <th className="py-3 px-4">License #</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Wallet Balance</th>
                      <th className="py-3 px-4 text-right">Total Credits</th>
                      <th className="py-3 px-4 text-right">Total Debits</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedDrivers.map((driver) => (
                      <tr
                        key={driver.id}
                        onClick={() => handleSelectDriver(driver.id)}
                        className="hover:bg-surface-container-high/60 transition-colors cursor-pointer group"
                      >
                        {/* ID */}
                        <td className="py-3 px-4 font-mono font-bold text-on-surface">
                          #{driver.id}
                        </td>

                        {/* Name & Phone */}
                        <td className="py-3 px-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-on-surface group-hover:text-primary transition-colors">
                              {driver.name}
                            </span>
                            {driver.phone && (
                              <span className="text-[11px] text-on-surface-variant font-mono">
                                {driver.phone}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* License */}
                        <td className="py-3 px-4 font-mono text-on-surface">
                          {driver.license_number ? (
                            <span className="px-2 py-0.5 rounded-md bg-surface-container-high text-on-surface border border-border">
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
                        <td className="py-3 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400 font-mono text-[13px]">
                          {formatCurrency(driver.balance)}
                        </td>

                        {/* Total Credits */}
                        <td className="py-3 px-4 text-right font-mono text-[12px]">
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            +{formatCurrency(driver.total_credits)}
                          </span>
                        </td>

                        {/* Total Debits */}
                        <td className="py-3 px-4 text-right font-mono text-[12px]">
                          <span className="text-rose-700 dark:text-rose-400 font-semibold">
                            -{formatCurrency(driver.total_debits)}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap" onClick={(e) => e.stopPropagation()}>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openAdjustmentModalForDriver(driver, 'credit')}
                              leftIcon={<span className="material-symbols-outlined text-[15px] text-emerald-600">add_circle</span>}
                              className="text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10 text-xs px-2"
                            >
                              Credit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openAdjustmentModalForDriver(driver, 'debit')}
                              leftIcon={<span className="material-symbols-outlined text-[15px] text-rose-500">remove_circle</span>}
                              className="text-rose-700 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/10 text-xs px-2"
                            >
                              Debit
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleSelectDriver(driver.id)}
                              leftIcon={<span className="material-symbols-outlined text-[15px]">account_balance_wallet</span>}
                              className="text-xs px-2.5"
                            >
                              View
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Drivers Pagination */}
            {!isLoadingDrivers && filteredDrivers.length > 0 && (
              <div className="p-3 border-t border-border bg-surface-container-low">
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
          {/* Back Navigation Bar & Action Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={handleBackToDriversTable}
                leftIcon={<span className="material-symbols-outlined text-[16px]">arrow_back</span>}
              >
                Back to Directory
              </Button>
              <div className="h-5 w-[1px] bg-border hidden sm:block" />
              <div>
                <h1 className="text-xl sm:text-2xl font-headline-xl font-bold text-on-surface flex items-center gap-2">
                  <span>{selectedDriverProfile?.name || wallet?.driver_name || `Driver #${selectedDriverId}`}&apos;s Wallet</span>
                  <Badge variant={selectedDriverProfile?.status === 'active' || wallet?.status === 'active' ? 'success' : 'neutral'}>
                    {((selectedDriverProfile?.status || wallet?.status || 'active')).toUpperCase()}
                  </Badge>
                </h1>
                <p className="font-body-md text-on-surface-variant text-xs mt-0.5 font-mono">
                  Driver ID: #{selectedDriverId} • License: {selectedDriverProfile?.license_number || wallet?.license_number || 'Verified'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* + Credit Wallet Action */}
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  openAdjustmentModalForDriver(
                    {
                      id: selectedDriverId,
                      name: selectedDriverProfile?.name || wallet?.driver_name || `Driver #${selectedDriverId}`,
                      phone: selectedDriverProfile?.phone || wallet?.driver_phone,
                      license: selectedDriverProfile?.license_number || wallet?.license_number,
                      balance: wallet?.balance || 0,
                    },
                    'credit',
                  );
                }}
                leftIcon={<span className="material-symbols-outlined text-[16px]">add_circle</span>}
              >
                + Credit Wallet
              </Button>

              {/* - Debit Wallet Action */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  openAdjustmentModalForDriver(
                    {
                      id: selectedDriverId,
                      name: selectedDriverProfile?.name || wallet?.driver_name || `Driver #${selectedDriverId}`,
                      phone: selectedDriverProfile?.phone || wallet?.driver_phone,
                      license: selectedDriverProfile?.license_number || wallet?.license_number,
                      balance: wallet?.balance || 0,
                    },
                    'debit',
                  );
                }}
                leftIcon={<span className="material-symbols-outlined text-[16px] text-rose-500">remove_circle</span>}
                className="border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10"
              >
                - Debit Wallet
              </Button>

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
                <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/15 to-emerald-500/5 dark:from-emerald-950/40 dark:to-emerald-900/20 border border-emerald-500/25 dark:border-emerald-500/30 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                    <span>Current Wallet Balance</span>
                    <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-emerald-950 dark:text-emerald-100 mt-2">
                    {formatCurrency(wallet?.balance)}
                  </div>
                  <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-1">
                    Available for immediate payout
                  </div>
                </div>

                {/* Total Credits Card */}
                <div className="p-4 rounded-2xl bg-surface-container border border-border shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-on-surface-variant font-semibold">
                    <span>Total Credits Issued</span>
                    <span className="material-symbols-outlined text-[18px] text-emerald-500">trending_up</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-on-surface mt-2">
                    +{formatCurrency(wallet?.total_credits)}
                  </div>
                  <div className="text-[11px] text-outline mt-1">Lifetime trip fares & incentives</div>
                </div>

                {/* Total Debits Card */}
                <div className="p-4 rounded-2xl bg-surface-container border border-border shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-on-surface-variant font-semibold">
                    <span>Total Payouts Debited</span>
                    <span className="material-symbols-outlined text-[18px] text-rose-500">trending_down</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-on-surface mt-2">
                    -{formatCurrency(wallet?.total_debits)}
                  </div>
                  <div className="text-[11px] text-outline mt-1">Bank withdrawals & deductions</div>
                </div>

                {/* Total Transactions Card */}
                <div className="p-4 rounded-2xl bg-surface-container border border-border shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-on-surface-variant font-semibold">
                    <span>Total Ledger Entries</span>
                    <span className="material-symbols-outlined text-[18px] text-primary">receipt_long</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-bold font-mono text-on-surface mt-2">
                    {wallet?.transactions_count || transactions.length}
                  </div>
                  <div className="text-[11px] text-outline mt-1">Audited ledger entries</div>
                </div>
              </div>

              {/* 2. Transaction Ledger History Card */}
              <div className="bg-surface-container border border-border rounded-2xl shadow-xs overflow-hidden">
                {/* Ledger Toolbar & Search */}
                <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-on-surface text-sm sm:text-base flex items-center gap-2">
                      <span className="material-symbols-outlined text-[20px] text-primary">history</span>
                      <span>Transaction Ledger History</span>
                      <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant">
                        {filteredTransactions.length}
                      </span>
                    </h3>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    {/* Filter Pills */}
                    <div className="flex items-center gap-1 bg-surface-container-high p-1 rounded-xl border border-border overflow-x-auto scrollbar-none">
                      {(['all', 'credit', 'debit', 'manual'] as const).map((filter) => {
                        const count =
                          filter === 'all'
                            ? transactions.length
                            : filter === 'manual'
                            ? transactions.filter((t) => t.is_manual_adjustment).length
                            : transactions.filter((t) => t.transaction_type === filter).length;
                        const isActive = txTypeFilter === filter;
                        const label = filter === 'manual' ? 'Audited' : filter;

                        return (
                          <button
                            key={filter}
                            type="button"
                            onClick={() => {
                              setTxTypeFilter(filter);
                              setTxCurrentPage(1);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                              isActive
                                ? 'bg-primary text-white shadow-2xs'
                                : 'text-on-surface-variant hover:text-on-surface'
                            }`}
                          >
                            <span>{label}</span>
                            <span
                              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                                isActive ? 'bg-white/20 text-white' : 'bg-surface-container text-outline'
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
                      <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-outline text-[16px]">
                        search
                      </span>
                      <input
                        type="text"
                        placeholder="Search ref #, trip, audit..."
                        value={txSearchQuery}
                        onChange={(e) => {
                          setTxSearchQuery(e.target.value);
                          setTxCurrentPage(1);
                        }}
                        className="pl-8 pr-7 py-1.5 bg-surface-container-high border border-border rounded-xl text-xs font-medium text-on-surface placeholder:text-outline focus:outline-none focus:border-primary w-full sm:w-52"
                      />
                      {txSearchQuery && (
                        <button
                          onClick={() => {
                            setTxSearchQuery('');
                            setTxCurrentPage(1);
                          }}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
                        >
                          <span className="material-symbols-outlined text-[14px]">close</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Ledger Data Table */}
                {filteredTransactions.length === 0 ? (
                  <div className="p-8">
                    <EmptyState
                      icon="receipt_long"
                      title="No Transactions Found"
                      description={
                        txSearchQuery || txTypeFilter !== 'all'
                          ? 'No wallet transactions match your selected filter criteria.'
                          : 'This driver has not recorded any wallet credits or disbursements yet.'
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
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-border bg-surface-container-low text-on-surface-variant font-semibold uppercase tracking-wider text-[11px]">
                          <th className="py-3 px-4">Date & Time</th>
                          <th className="py-3 px-4">Type & Governance</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-4">Reference / Trip</th>
                          <th className="py-3 px-4 text-right">Balance After</th>
                          <th className="py-3 px-4">Description & Audit Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {paginatedTransactions.map((tx) => {
                          const isCredit = tx.transaction_type === 'credit';
                          return (
                            <tr key={tx.id} className="hover:bg-surface-container-high/40 transition-colors">
                              {/* Date */}
                              <td className="py-3 px-4 whitespace-nowrap font-mono text-on-surface-variant">
                                {formatDate(tx.created_at)}
                              </td>

                              {/* Type Badge & Audit Shield */}
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="flex items-center gap-1.5 flex-wrap">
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

                                  {/* Visual Audit Shield Badge for manual admin credits */}
                                  {tx.is_manual_adjustment && (
                                    <button
                                      type="button"
                                      onClick={() => setInspectAuditTx(tx)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 hover:bg-purple-500/25 transition-all shadow-2xs cursor-pointer group"
                                      title={`Audited Manual Adjustment • Click to inspect audit trail (Authorised by: ${tx.created_by_name || 'Admin'})`}
                                    >
                                      <span className="material-symbols-outlined text-[13px] text-purple-600 dark:text-purple-300 group-hover:scale-110 transition-transform">
                                        verified_user
                                      </span>
                                      <span>AUDIT</span>
                                      <span className="material-symbols-outlined text-[10px] opacity-70">open_in_new</span>
                                    </button>
                                  )}
                                </div>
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
                                    className="text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                                    title="View Trip"
                                  >
                                    <span className="material-symbols-outlined text-[13px]">local_taxi</span>
                                    <span>{tx.trip_number || `TRP-${tx.trip_id}`}</span>
                                  </button>
                                ) : tx.reference_id ? (
                                  <button
                                    onClick={() => tx.is_manual_adjustment ? setInspectAuditTx(tx) : null}
                                    className={tx.is_manual_adjustment ? 'text-purple-700 dark:text-purple-300 font-semibold hover:underline flex items-center gap-1 cursor-pointer' : 'text-on-surface-variant'}
                                    title={tx.is_manual_adjustment ? 'Click to inspect audit trail' : undefined}
                                  >
                                    {tx.is_manual_adjustment && <span className="material-symbols-outlined text-[12px]">shield</span>}
                                    <span>{tx.reference_id}</span>
                                  </button>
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

                              {/* Description & Category */}
                              <td className="py-3 px-4 text-on-surface-variant max-w-xs">
                                <div className="flex flex-col gap-0.5">
                                  {tx.is_manual_adjustment && tx.adjustment_category && (
                                    <div className="flex items-center gap-1 flex-wrap">
                                      <span className="inline-block text-[10px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-500/10 border border-purple-500/20 px-1.5 py-0.2 rounded">
                                        {tx.adjustment_category}
                                      </span>
                                      {tx.created_by_name && (
                                        <span className="text-[10px] text-outline">
                                          by {tx.created_by_name}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  <span className="truncate">
                                    {tx.audit_notes || tx.description || (isCredit ? 'Trip fare disbursement' : 'Payout withdrawal')}
                                  </span>
                                </div>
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
                  <div className="p-3 border-t border-border bg-surface-container-low">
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

      {/* Manual Credit / Debit Adjustment Modal */}
      {isCreditModalOpen && creditTargetDriver && (
        <CreditWalletModal
          isOpen={isCreditModalOpen}
          onClose={() => {
            setIsCreditModalOpen(false);
            setCreditTargetDriver(null);
          }}
          driverId={creditTargetDriver.id}
          driverName={creditTargetDriver.name}
          driverPhone={creditTargetDriver.phone}
          driverLicense={creditTargetDriver.license}
          currentBalance={creditTargetDriver.balance}
          initialMode={creditModalInitialMode}
          onSuccess={handleAdjustmentSuccess}
        />
      )}

      {/* Audit Inspection Dossier Modal */}
      {inspectAuditTx && (
        <AuditInspectionModal
          isOpen={Boolean(inspectAuditTx)}
          onClose={() => setInspectAuditTx(null)}
          transaction={inspectAuditTx}
          driverName={selectedDriverProfile?.name || wallet?.driver_name || `Driver #${selectedDriverId}`}
        />
      )}
    </PageContainer>
  );
};
