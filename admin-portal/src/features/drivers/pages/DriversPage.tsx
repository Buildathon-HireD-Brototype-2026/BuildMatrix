import React, { useState, useEffect, useCallback } from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { DataTable, Column } from '../../../components/common/DataTable/DataTable';
import { driverKycService } from '../services/driverKyc.service';
import type { KycQueueItem, AdminKycDossier, Driver } from '../types';
import { KycInspectionModal } from '../components/KycInspectionModal';

export const DriversPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'queue' | 'active'>('queue');
  const [queueItems, setQueueItems] = useState<KycQueueItem[]>([]);
  const [activeDrivers, setActiveDrivers] = useState<Driver[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Inspection modal state
  const [selectedDossier, setSelectedDossier] = useState<AdminKycDossier | null>(null);
  const [isLoadingDossier, setIsLoadingDossier] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const queueRes = await driverKycService.getKycQueue(1, 100);
      if (queueRes && queueRes.data) {
        setQueueItems(queueRes.data.drivers || []);
      }

      const driversRes = await driverKycService.getAllDrivers();
      if (driversRes && driversRes.data) {
        setActiveDrivers(driversRes.data.filter((d: Driver) => d.status === 'active') || []);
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
      alert(`Could not load driver dossier: ${err.message || 'Network error'}`);
    } finally {
      setIsLoadingDossier(false);
    }
  };

  // Filtered Queue
  const filteredQueue = queueItems.filter((item) => {
    const matchesSearch =
      (item.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.phone || '').includes(searchQuery) ||
      (item.email || '').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === 'all' ? true : item.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Filtered Active Drivers
  const filteredActive = activeDrivers.filter((d) => {
    return (
      (d.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (d.phone || '').includes(searchQuery) ||
      (d.license_number || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  // Counters
  const countUnderReview = queueItems.filter((i) => i.status === 'under_review').length;
  const countOnboarding = queueItems.filter((i) => i.status === 'onboarding').length;
  const countRejected = queueItems.filter((i) => i.status === 'rejected').length;
  const countActive = activeDrivers.length;

  const queueColumns: Column<KycQueueItem>[] = [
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
      header: 'Last Update',
      render: (item) => (
        <span className="text-xs text-on-surface-variant">
          {item.submitted_at || item.updated_at || item.created_at
            ? new Date(item.submitted_at || item.updated_at || item.created_at).toLocaleDateString()
            : '—'}
        </span>
      ),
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
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleInspect(Number(item.id))}
          className="text-xs py-1"
        >
          View Records
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">
            Driver Onboarding & KYC Compliance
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
            <span className="text-xs text-on-surface-variant block font-medium">In Onboarding</span>
            <span className="text-2xl font-bold text-primary">{countOnboarding}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <span className="material-symbols-outlined">edit_note</span>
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
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-2 ${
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
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-2 ${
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
        </div>

        {/* Search & Status Filters */}
        <div className="flex items-center gap-2">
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

          {activeTab === 'queue' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs py-2 px-3 rounded-lg border border-border bg-surface text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="all">All Verification Statuses</option>
              <option value="under_review">Under Review Only</option>
              <option value="onboarding">In Onboarding</option>
              <option value="rejected">Rejected</option>
            </select>
          )}
        </div>
      </div>

      {/* Main Content Table */}
      <div className="bg-surface border border-border rounded-xl shadow-sm overflow-hidden my-4">
        {activeTab === 'queue' ? (
          <DataTable<KycQueueItem>
            columns={queueColumns}
            data={filteredQueue}
            keyExtractor={(item) => String(item.driver_id || item.id)}
            isLoading={isLoading}
            emptyMessage={
              searchQuery || statusFilter !== 'all'
                ? 'No drivers match the current filter criteria'
                : 'No pending driver KYC submissions in queue'
            }
          />
        ) : (
          <DataTable<Driver>
            columns={activeColumns}
            data={filteredActive}
            keyExtractor={(item) => String(item.id)}
            isLoading={isLoading}
            emptyMessage="No active fleet drivers found"
          />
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
    </PageContainer>
  );
};
