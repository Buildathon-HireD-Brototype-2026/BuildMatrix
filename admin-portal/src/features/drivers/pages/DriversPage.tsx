import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { DataTable, Column } from '../../../components/common/DataTable/DataTable';
import { Pagination } from '../../../components/common/Pagination';
import { driverKycService } from '../services/driverKyc.service';
import type { KycQueueItem, AdminKycDossier, Driver } from '../types';
import { KycInspectionModal } from '../components/KycInspectionModal';
import { BlockDriverModal, DriverBlockAction } from '../components/BlockDriverModal';
import { DriverWalletModal } from '../../wallet/components/DriverWalletModal';

export const DriversPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'queue' | 'active' | 'blocked'>('queue');
  const [queueItems, setQueueItems] = useState<KycQueueItem[]>([]);
  const [allDrivers, setAllDrivers] = useState<Driver[]>([]);
  const [activeDrivers, setActiveDrivers] = useState<Driver[]>([]);
  const [blockedDrivers, setBlockedDrivers] = useState<Driver[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Pagination (5 drivers per page)
  const PAGE_SIZE = 5;
  const [queuePage, setQueuePage] = useState<number>(1);
  const [activePage, setActivePage] = useState<number>(1);
  const [blockedPage, setBlockedPage] = useState<number>(1);

  // Inspection modal state
  const [selectedDossier, setSelectedDossier] = useState<AdminKycDossier | null>(null);
  const [isLoadingDossier, setIsLoadingDossier] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Block modal state
  const [selectedDriverForBlock, setSelectedDriverForBlock] = useState<Driver | null>(null);
  const [blockAction, setBlockAction] = useState<DriverBlockAction | null>(null);
  const [isBlockModalOpen, setIsBlockModalOpen] = useState<boolean>(false);

  // Driver Wallet modal state (ADM-304)
  const [selectedDriverForWallet, setSelectedDriverForWallet] = useState<Driver | null>(null);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Reset pagination on search or tab change
  useEffect(() => {
    setQueuePage(1);
    setActivePage(1);
    setBlockedPage(1);
  }, [searchQuery, activeTab]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const queueRes = await driverKycService.getKycQueue(1, 100);
      if (queueRes && queueRes.data) {
        setQueueItems(queueRes.data.drivers || []);
      }

      const driversRes = await driverKycService.getAllDrivers();
      if (driversRes && driversRes.data) {
        setAllDrivers(driversRes.data || []);
        setActiveDrivers(driversRes.data.filter((d: Driver) => d.status === 'active') || []);
        setBlockedDrivers(
          driversRes.data.filter((d: Driver) => d.status === 'blocked' || d.status === 'suspended') || []
        );
      }
    } catch (err) {
      console.error('Failed to load driver KYC queue:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleInspect = async (driverId: number) => {
    setIsLoadingDossier(true);
    try {
      const res = await driverKycService.getKycDossier(driverId);
      if (res && res.data) {
        setSelectedDossier(res.data);
      }
    } catch (err: any) {
      setToastMessage({
        message: `Could not load driver dossier: ${err.message || 'Network error'}`,
        type: 'error',
      });
    } finally {
      setIsLoadingDossier(false);
    }
  };

  // Filtered Queue: strictly list drivers under review in FIFO priority order (earliest submitted first)
  const filteredQueue = useMemo(() => {
    return queueItems
      .filter((item) => {
        const isUnderReview = item.status === 'under_review';
        if (!isUnderReview) return false;

        const matchesSearch =
          (item.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          (item.phone || '').includes(searchQuery) ||
          (item.email || '').toLowerCase().includes(searchQuery.toLowerCase());

        return matchesSearch;
      })
      .sort((a, b) => {
        // FIFO: Oldest submitted timestamp comes first
        const timeA = new Date(a.submitted_at || a.created_at).getTime();
        const timeB = new Date(b.submitted_at || b.created_at).getTime();
        if (timeA !== timeB) return timeA - timeB;
        return (a.driver_id || a.id || 0) - (b.driver_id || b.id || 0);
      });
  }, [queueItems, searchQuery]);

  // Filtered Active Drivers
  const filteredActive = useMemo(() => {
    return activeDrivers.filter((d) => {
      return (
        (d.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (d.phone || '').includes(searchQuery) ||
        (d.license_number || '').toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [activeDrivers, searchQuery]);

  // Filtered Blocked Drivers
  const filteredBlocked = useMemo(() => {
    return blockedDrivers.filter((d) => {
      return (
        (d.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (d.phone || '').includes(searchQuery) ||
        (d.license_number || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (d.rejection_reason || '').toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [blockedDrivers, searchQuery]);

  // Pagination calculations
  const queueTotalPages = Math.max(1, Math.ceil(filteredQueue.length / PAGE_SIZE));
  const activeTotalPages = Math.max(1, Math.ceil(filteredActive.length / PAGE_SIZE));
  const blockedTotalPages = Math.max(1, Math.ceil(filteredBlocked.length / PAGE_SIZE));

  useEffect(() => {
    if (queuePage > queueTotalPages) setQueuePage(queueTotalPages);
  }, [queuePage, queueTotalPages]);

  useEffect(() => {
    if (activePage > activeTotalPages) setActivePage(activeTotalPages);
  }, [activePage, activeTotalPages]);

  useEffect(() => {
    if (blockedPage > blockedTotalPages) setBlockedPage(blockedTotalPages);
  }, [blockedPage, blockedTotalPages]);

  const paginatedQueue = useMemo(() => {
    const start = (queuePage - 1) * PAGE_SIZE;
    return filteredQueue.slice(start, start + PAGE_SIZE);
  }, [filteredQueue, queuePage]);

  const paginatedActive = useMemo(() => {
    const start = (activePage - 1) * PAGE_SIZE;
    return filteredActive.slice(start, start + PAGE_SIZE);
  }, [filteredActive, activePage]);

  const paginatedBlocked = useMemo(() => {
    const start = (blockedPage - 1) * PAGE_SIZE;
    return filteredBlocked.slice(start, start + PAGE_SIZE);
  }, [filteredBlocked, blockedPage]);

  // Counters
  const countUnderReview = queueItems.filter((i) => i.status === 'under_review').length;
  const countRejected = allDrivers.filter((i) => i.status === 'rejected').length;
  const countActive = activeDrivers.length;
  const countBlocked = blockedDrivers.length;

  const queueColumns: Column<KycQueueItem>[] = [
    {
      key: 'priority',
      header: 'Queue Priority',
      render: (_, index) => {
        const rank = (queuePage - 1) * PAGE_SIZE + index + 1;
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap">
            <span className="material-symbols-outlined text-[13px]">hourglass_top</span>
            #{rank} Priority
          </span>
        );
      },
    },
    {
      key: 'driver',
      header: 'Applicant Driver',
      render: (item) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-xs">
            {item.name ? item.name.charAt(0).toUpperCase() : 'D'}
          </div>
          <div>
            <span className="font-semibold text-on-surface block">{item.name || 'Unnamed Driver'}</span>
            <span className="text-[11px] text-on-surface-variant">{item.email || 'No email provided'}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Mobile Phone',
      render: (item) => <span className="font-mono text-xs text-on-surface">{item.phone}</span>,
    },
    {
      key: 'progress',
      header: 'KYC Progress',
      render: (item) => (
        <div className="flex items-center gap-2">
          <div className="w-16 bg-surface-container rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-primary h-full rounded-full"
              style={{ width: `${Math.min(100, ((item.kyc_current_step || 1) / 5) * 100)}%` }}
            />
          </div>
          <span className="text-[11px] text-on-surface-variant font-medium">
            Step {item.kyc_current_step || 1}/5
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Verification Status',
      render: (item) => (
        <Badge
          variant={
            item.status === 'under_review'
              ? 'warning'
              : item.status === 'rejected'
              ? 'error'
              : item.status === 'active'
              ? 'success'
              : 'secondary'
          }
        >
          {item.status === 'under_review'
            ? 'UNDER REVIEW'
            : item.status === 'onboarding'
            ? 'ONBOARDING'
            : item.status === 'rejected'
            ? 'REJECTED'
            : item.status.toUpperCase()}
        </Badge>
      ),
    },
    {
      key: 'updated_at',
      header: 'Submitted / Waiting',
      render: (item) => {
        const dateStr = item.submitted_at || item.created_at;
        if (!dateStr) return <span className="text-xs text-on-surface-variant">—</span>;
        const d = new Date(dateStr);
        return (
          <div className="text-xs">
            <span className="font-semibold text-on-surface block">
              {d.toLocaleDateString(undefined, { dateStyle: 'medium' })}
            </span>
            <span className="text-[11px] text-on-surface-variant">
              {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (item) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => handleInspect(item.driver_id || item.id!)}
          className="text-xs py-1"
          leftIcon={<span className="material-symbols-outlined text-[15px]">fact_check</span>}
        >
          Inspect Dossier
        </Button>
      ),
    },
  ];

  const activeColumns: Column<Driver>[] = [
    {
      key: 'name',
      header: 'Driver Name',
      render: (item) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-emerald-500/10 text-emerald-600 font-bold flex items-center justify-center text-xs">
            {item.name ? item.name.charAt(0).toUpperCase() : 'D'}
          </div>
          <div>
            <span className="font-semibold text-on-surface block">{item.name}</span>
            <span className="text-[11px] text-on-surface-variant">ID #{item.id}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone Number',
      render: (item) => <span className="font-mono text-xs">{item.phone}</span>,
    },
    {
      key: 'license_number',
      header: 'Licence No',
      render: (item) => <span className="font-mono text-xs">{item.license_number || '—'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: () => <Badge variant="success">ACTIVE & COMPLIANT</Badge>,
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (item) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleInspect(Number(item.id))}
            className="text-xs py-1"
          >
            Records
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedDriverForWallet(item);
              setIsWalletModalOpen(true);
            }}
            className="text-xs py-1 text-emerald-800 border-emerald-500/30 hover:bg-emerald-500/10"
            leftIcon={<span className="material-symbols-outlined text-[15px]">account_balance_wallet</span>}
          >
            Wallet
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedDriverForBlock(item);
              setBlockAction('block');
              setIsBlockModalOpen(true);
            }}
            className="text-xs py-1 text-rose-600 border-rose-500/30 hover:bg-rose-500/10"
            leftIcon={<span className="material-symbols-outlined text-[15px]">block</span>}
          >
            Block
          </Button>
        </div>
      ),
    },
  ];

  const blockedColumns: Column<Driver>[] = [
    {
      key: 'name',
      header: 'Driver Name',
      render: (item) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-rose-500/10 text-rose-600 font-bold flex items-center justify-center text-xs">
            {item.name ? item.name.charAt(0).toUpperCase() : 'D'}
          </div>
          <div>
            <span className="font-semibold text-on-surface block">{item.name}</span>
            <span className="text-[11px] text-on-surface-variant">ID #{item.id}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone Number',
      render: (item) => <span className="font-mono text-xs">{item.phone}</span>,
    },
    {
      key: 'license_number',
      header: 'Licence No',
      render: (item) => <span className="font-mono text-xs">{item.license_number || '—'}</span>,
    },
    {
      key: 'reason',
      header: 'Block Reason / Notes',
      render: (item) => (
        <span
          className="text-xs text-on-surface-variant max-w-[200px] truncate block"
          title={item.rejection_reason || 'Administrative restriction'}
        >
          {item.rejection_reason || 'Administrative restriction'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => (
        <Badge variant="error">{item.status === 'suspended' ? 'SUSPENDED' : 'BLOCKED'}</Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (item) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleInspect(Number(item.id))}
            className="text-xs py-1"
          >
            Records
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedDriverForWallet(item);
              setIsWalletModalOpen(true);
            }}
            className="text-xs py-1 text-emerald-800 border-emerald-500/30 hover:bg-emerald-500/10"
            leftIcon={<span className="material-symbols-outlined text-[15px]">account_balance_wallet</span>}
          >
            Wallet
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedDriverForBlock(item);
              setBlockAction('unblock');
              setIsBlockModalOpen(true);
            }}
            className="text-xs py-1 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10"
            leftIcon={<span className="material-symbols-outlined text-[15px]">lock_open</span>}
          >
            Allow Driver
          </Button>
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[100] max-w-sm sm:max-w-md w-[calc(100%-2rem)] sm:w-auto px-4 sm:px-5 py-3 rounded-2xl bg-surface-container/95 dark:bg-surface-container-high/95 backdrop-blur-md border border-emerald-500/40 text-on-surface shadow-2xl flex items-center gap-3.5 animate-in fade-in slide-in-from-top-4 duration-300">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
              toastMessage.type === 'success'
                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                : 'bg-error/15 border border-error/30 text-error'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {toastMessage.type === 'success' ? 'check' : 'error'}
            </span>
          </div>
          <span className="text-xs sm:text-sm font-semibold text-on-surface">
            {toastMessage.message}
          </span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">
            Driver Onboarding &amp; KYC Compliance
          </h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Inspect submitted driver dossiers, verify licenses, and approve or reject onboarding applications
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            leftIcon={<span className="material-symbols-outlined text-[16px]">refresh</span>}
          >
            Refresh Queue
          </Button>
        </div>
      </div>

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 my-4">
        <div className="bg-surface border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-xs text-on-surface-variant block font-medium">Awaiting Review</span>
            <span className="text-2xl font-bold text-warning">{countUnderReview}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-warning/10 text-warning flex items-center justify-center">
            <span className="material-symbols-outlined">pending_actions</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-xs text-on-surface-variant block font-medium">Active Fleet</span>
            <span className="text-2xl font-bold text-emerald-600">{countActive}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <span className="material-symbols-outlined">check_circle</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-xs text-on-surface-variant block font-medium">Blocked / Suspended</span>
            <span className="text-2xl font-bold text-rose-600">{countBlocked}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
            <span className="material-symbols-outlined">block</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-xs text-on-surface-variant block font-medium">Rejected / Needs Fix</span>
            <span className="text-2xl font-bold text-error">{countRejected}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-error/10 text-error flex items-center justify-center">
            <span className="material-symbols-outlined">cancel</span>
          </div>
        </div>
      </div>

      {/* Tabs and Filters Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'queue'
                ? 'bg-primary text-white shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-variant'
            }`}
          >
            <span>KYC Verification Queue</span>
            {countUnderReview > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white text-primary font-extrabold">
                {countUnderReview}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'active'
                ? 'bg-primary text-white shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-variant'
            }`}
          >
            <span>Active Drivers</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-surface-container text-on-surface-variant font-semibold">
              {countActive}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('blocked')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'blocked'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-variant'
            }`}
          >
            <span>Blocked / Suspended</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                activeTab === 'blocked'
                  ? 'bg-white text-rose-600'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
              }`}
            >
              {countBlocked}
            </span>
          </button>
        </div>

        {/* Search & FIFO Queue Status Badge */}
        <div className="flex items-center gap-2">
          {activeTab === 'queue' && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs font-semibold whitespace-nowrap">
              <span className="material-symbols-outlined text-[15px]">swap_vert</span>
              <span>FIFO Priority: Earliest applicants first</span>
            </div>
          )}

          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-on-surface-variant text-[18px]">
              search
            </span>
            <input
              type="text"
              placeholder="Search driver by name, phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="text-xs pl-9 pr-3 py-2 rounded-lg border border-border bg-surface text-on-surface focus:outline-none focus:border-primary w-56 sm:w-64"
            />
          </div>
        </div>
      </div>

      {/* Main Content Table */}
      <div className="bg-surface border border-border rounded-xl shadow-sm overflow-hidden my-4">
        {activeTab === 'queue' ? (
          <>
            <DataTable<KycQueueItem>
              columns={queueColumns}
              data={paginatedQueue}
              keyExtractor={(item) => String(item.driver_id || item.id)}
              isLoading={isLoading}
              emptyMessage={
                searchQuery
                  ? 'No under-review drivers match your search'
                  : 'No pending driver KYC submissions awaiting review'
              }
            />
            {filteredQueue.length > 0 && (
              <Pagination
                currentPage={queuePage}
                totalPages={queueTotalPages}
                totalItems={filteredQueue.length}
                pageSize={PAGE_SIZE}
                onPageChange={setQueuePage}
                itemLabel="applicants"
              />
            )}
          </>
        ) : activeTab === 'active' ? (
          <>
            <DataTable<Driver>
              columns={activeColumns}
              data={paginatedActive}
              keyExtractor={(item) => String(item.id)}
              isLoading={isLoading}
              emptyMessage="No active fleet drivers found"
            />
            {filteredActive.length > 0 && (
              <Pagination
                currentPage={activePage}
                totalPages={activeTotalPages}
                totalItems={filteredActive.length}
                pageSize={PAGE_SIZE}
                onPageChange={setActivePage}
                itemLabel="drivers"
              />
            )}
          </>
        ) : (
          <>
            <DataTable<Driver>
              columns={blockedColumns}
              data={paginatedBlocked}
              keyExtractor={(item) => String(item.id)}
              isLoading={isLoading}
              emptyMessage="No blocked or suspended drivers found"
            />
            {filteredBlocked.length > 0 && (
              <Pagination
                currentPage={blockedPage}
                totalPages={blockedTotalPages}
                totalItems={filteredBlocked.length}
                pageSize={PAGE_SIZE}
                onPageChange={setBlockedPage}
                itemLabel="drivers"
              />
            )}
          </>
        )}
      </div>

      {/* Loading Dossier Overlay Indicator */}
      {isLoadingDossier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs">
          <div className="bg-surface border border-border p-5 rounded-2xl flex items-center gap-3 shadow-2xl">
            <span className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-semibold text-on-surface">Loading inspection dossier...</span>
          </div>
        </div>
      )}

      {/* Dossier Inspection Modal */}
      {selectedDossier && (
        <KycInspectionModal
          dossier={selectedDossier}
          onClose={() => setSelectedDossier(null)}
          onActionComplete={loadData}
        />
      )}

      {/* Block / Unblock Driver Modal */}
      {isBlockModalOpen && selectedDriverForBlock && (
        <BlockDriverModal
          isOpen={isBlockModalOpen}
          driver={selectedDriverForBlock}
          initialAction={blockAction}
          onClose={() => {
            setIsBlockModalOpen(false);
            setSelectedDriverForBlock(null);
            setBlockAction(null);
          }}
          onSuccess={() => {
            setToastMessage({
              message:
                blockAction === 'block'
                  ? `Driver ${selectedDriverForBlock.name} has been blocked and active sessions revoked.`
                  : `Driver ${selectedDriverForBlock.name} has been restored to active status.`,
              type: 'success',
            });
            loadData();
          }}
        />
      )}

      {/* Driver Wallet & Payout History Modal (ADM-304) */}
      {isWalletModalOpen && selectedDriverForWallet && (
        <DriverWalletModal
          isOpen={isWalletModalOpen}
          onClose={() => {
            setIsWalletModalOpen(false);
            setSelectedDriverForWallet(null);
          }}
          driverId={selectedDriverForWallet.id}
          driverName={selectedDriverForWallet.name}
          driverPhone={selectedDriverForWallet.phone}
          licenseNumber={selectedDriverForWallet.license_number}
        />
      )}
    </PageContainer>
  );
};
