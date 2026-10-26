import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { DataTable, Column } from '../../../components/common/DataTable';
import { EmptyState } from '../../../components/common/EmptyState';
import { companiesApi } from '../services/companiesApi';
import { Company, CompanyStatus } from '../types';
import { CompanyStatusBadge } from '../components/CompanyStatusBadge';
import { CompanySplitBadge } from '../components/CompanySplitBadge';
import { AddCompanyModal } from '../components/AddCompanyModal';
import { EditCompanyModal } from '../components/EditCompanyModal';
import { DeactivateCompanyModal } from '../components/DeactivateCompanyModal';

export const CompaniesPage: React.FC = () => {
  const navigate = useNavigate();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CompanyStatus>('all');

  // Debounce search query to avoid throttling (429 Too Many Requests)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [deactivatingCompany, setDeactivatingCompany] = useState<Company | null>(null);

  // Feedback toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const fetchCompanies = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await companiesApi.getAll({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: debouncedSearch.trim() || undefined,
      });
      setCompanies(data);
    } catch (err: unknown) {
      console.error('[Companies fetch error]:', err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to fetch companies. Please check your connection.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, debouncedSearch]);

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies]);

  // Compute counts for status tabs
  const counts = useMemo(() => {
    const total = companies.length;
    const onboarding = companies.filter((c) => c.status === 'onboarding').length;
    const under_review = companies.filter((c) => c.status === 'under_review').length;
    const verified = companies.filter((c) => c.status === 'verified').length;
    const active = companies.filter((c) => c.status === 'active').length;
    const suspended = companies.filter((c) => c.status === 'suspended').length;
    const inactive = companies.filter((c) => c.status === 'inactive').length;
    return { total, onboarding, under_review, verified, active, suspended, inactive };
  }, [companies]);

  const handleAddSuccess = (newComp: Company) => {
    showToast(`Company "${newComp.name}" was successfully registered!`);
    fetchCompanies();
  };

  const handleEditSuccess = (updatedComp: Company) => {
    showToast(`Company "${updatedComp.name}" was updated!`);
    fetchCompanies();
  };

  const handleStatusToggleSuccess = (updatedComp: Company) => {
    const statusLabel =
      updatedComp.status === 'suspended'
        ? 'blocked / suspended'
        : updatedComp.status === 'active'
        ? 'allowed / active'
        : 'deactivated';
    showToast(`Company "${updatedComp.name}" is now ${statusLabel}!`);
    fetchCompanies();
  };

  const columns: Column<Company>[] = [
    {
      key: 'name',
      header: 'Company Name',
      render: (company) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]">apartment</span>
          </div>
          <div className="flex flex-col min-w-0">
            <span
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/admin/companies/${company.id}`);
              }}
              className="font-bold text-on-surface hover:text-primary hover:underline cursor-pointer truncate"
            >
              {company.name}
            </span>
            <span className="text-[11px] text-on-surface-variant font-mono">
              ID #{company.id}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'contact_name',
      header: 'Contact Person',
      render: (company) => (
        <span className="text-on-surface text-xs font-medium">
          {company.contact_name || <span className="text-outline">—</span>}
        </span>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      render: (company) =>
        company.email ? (
          <a
            href={`mailto:${company.email}`}
            onClick={(e) => e.stopPropagation()}
            className="text-primary hover:underline text-xs truncate max-w-[180px] inline-block"
          >
            {company.email}
          </a>
        ) : (
          <span className="text-outline text-xs">—</span>
        ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (company) =>
        company.phone ? (
          <span className="font-mono text-xs text-on-surface">{company.phone}</span>
        ) : (
          <span className="text-outline text-xs">—</span>
        ),
    },
    {
      key: 'split',
      header: 'Split (Drv / Co)',
      render: (company) => (
        <CompanySplitBadge
          driverShare={company.driver_share_percent}
          companyShare={company.company_share_percent}
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (company) => <CompanyStatusBadge status={company.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (company) => (
        <div
          className="flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {/* View Details Button */}
          <button
            type="button"
            onClick={() => navigate(`/admin/companies/${company.id}`)}
            className="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
            title="View Company Profile"
            aria-label={`View ${company.name}`}
          >
            <span className="material-symbols-outlined text-[16px]">visibility</span>
          </button>

          {/* Edit Company Button */}
          <button
            type="button"
            onClick={() => setEditingCompany(company)}
            className="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
            title="Edit Company"
            aria-label={`Edit ${company.name}`}
          >
            <span className="material-symbols-outlined text-[16px]">edit</span>
          </button>

          {/* Quick Block / Allow / Deactivate Action */}
          <button
            type="button"
            onClick={() => setDeactivatingCompany(company)}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              company.status === 'suspended'
                ? 'bg-surface-container hover:bg-emerald-500/20 text-on-surface-variant hover:text-emerald-400'
                : company.status === 'inactive'
                ? 'bg-surface-container hover:bg-emerald-500/20 text-on-surface-variant hover:text-emerald-400'
                : 'bg-surface-container hover:bg-red-500/20 text-on-surface-variant hover:text-red-400'
            }`}
            title={
              company.status === 'suspended'
                ? 'Allow / Unblock Company'
                : company.status === 'inactive'
                ? 'Activate Company'
                : 'Block / Deactivate Company'
            }
            aria-label={`${
              company.status === 'suspended'
                ? 'Allow'
                : company.status === 'inactive'
                ? 'Activate'
                : 'Block or Deactivate'
            } ${company.name}`}
          >
            <span className="material-symbols-outlined text-[16px]">
              {company.status === 'suspended'
                ? 'lock_open'
                : company.status === 'inactive'
                ? 'check_circle'
                : 'block'}
            </span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[100] max-w-sm sm:max-w-md w-[calc(100%-2rem)] sm:w-auto px-4 sm:px-5 py-3 rounded-2xl bg-surface-container/95 dark:bg-surface-container-high/95 backdrop-blur-md border border-emerald-500/40 text-on-surface shadow-2xl flex items-center gap-3.5 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
            <span className="material-symbols-outlined text-[18px]">check</span>
          </div>
          <span className="text-xs sm:text-sm font-semibold text-on-surface">
            {toastMessage}
          </span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface leading-tight">
            Companies Directory
          </h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Manage enterprise partners, client accounts, contracts, and revenue splits
          </p>
        </div>

        <Button
          variant="primary"
          leftIcon={<span className="material-symbols-outlined text-[18px]">add</span>}
          onClick={() => setIsAddModalOpen(true)}
        >
          Add Company
        </Button>
      </div>

      {/* Search & Status Filters Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Status Filter Tabs */}
        <div className="inline-flex p-1 bg-surface-container rounded-xl border border-border self-start flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'all'
                ? 'bg-surface-container-highest text-on-surface shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            All Accounts
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-surface-container-high text-on-surface-variant">
              {counts.total}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('onboarding')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'onboarding'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            Onboarding
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500/15 text-amber-400">
              {counts.onboarding}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('under_review')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'under_review'
                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30 shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-blue-400" />
            Under Review
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-blue-500/15 text-blue-400">
              {counts.under_review}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('verified')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'verified'
                ? 'bg-teal-500/20 text-teal-400 border border-teal-500/30 shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-teal-400" />
            Verified
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-teal-500/15 text-teal-400">
              {counts.verified}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'active'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Active
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/15 text-emerald-400">
              {counts.active}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('suspended')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'suspended'
                ? 'bg-red-500/20 text-red-400 border border-red-500/30 shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-red-400" />
            Suspended
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-red-500/15 text-red-400">
              {counts.suspended}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('inactive')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'inactive'
                ? 'bg-surface-container-highest text-on-surface shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-outline" />
            Inactive
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-surface-container-high text-on-surface-variant">
              {counts.inactive}
            </span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="w-full md:w-80">
          <Input
            placeholder="Search company, contact, email, phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            leftIcon={<span className="material-symbols-outlined text-[18px]">search</span>}
            rightIcon={
              searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="hover:text-on-surface cursor-pointer p-0.5"
                  aria-label="Clear search"
                >
                  <span className="material-symbols-outlined text-[16px]">clear</span>
                </button>
              ) : null
            }
          />
        </div>
      </div>

      {/* Error Alert Box */}
      {error && (
        <div className="p-4 rounded-xl bg-red-500/15 border border-red-500/40 text-red-600 dark:text-red-400 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] shrink-0">error</span>
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={fetchCompanies}>
            Retry
          </Button>
        </div>
      )}

      {/* Companies Data Table Card */}
      <div className="bg-surface-container rounded-2xl border border-border shadow-sm overflow-hidden">
        {companies.length === 0 && !isLoading && !error ? (
          <EmptyState
            icon="apartment"
            title={searchQuery || statusFilter !== 'all' ? 'No Matching Companies' : 'No Companies Found'}
            description={
              searchQuery || statusFilter !== 'all'
                ? 'No enterprise partners match the current search filter criteria.'
                : 'Get started by creating the first enterprise client account.'
            }
            action={
              searchQuery || statusFilter !== 'all' ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                >
                  Clear Filters
                </Button>
              ) : (
                <Button
                  variant="primary"
                  leftIcon={<span className="material-symbols-outlined text-[18px]">add</span>}
                  onClick={() => setIsAddModalOpen(true)}
                >
                  Add First Company
                </Button>
              )
            }
          />
        ) : (
          <DataTable
            columns={columns}
            data={companies}
            keyExtractor={(comp) => String(comp.id)}
            isLoading={isLoading}
            onRowClick={(comp) => navigate(`/admin/companies/${comp.id}`)}
          />
        )}
      </div>

      {/* Modals */}
      <AddCompanyModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={handleAddSuccess}
      />

      <EditCompanyModal
        isOpen={Boolean(editingCompany)}
        onClose={() => setEditingCompany(null)}
        company={editingCompany}
        onSuccess={handleEditSuccess}
      />

      <DeactivateCompanyModal
        isOpen={Boolean(deactivatingCompany)}
        onClose={() => setDeactivatingCompany(null)}
        company={deactivatingCompany}
        onSuccess={handleStatusToggleSuccess}
      />
    </PageContainer>
  );
};
