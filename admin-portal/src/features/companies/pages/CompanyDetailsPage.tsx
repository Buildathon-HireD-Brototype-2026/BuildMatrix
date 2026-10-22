import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Loader } from '../../../components/common/Loader';
import { EmptyState } from '../../../components/common/EmptyState';
import { companiesApi } from '../services/companiesApi';
import { Company } from '../types';
import { CompanyStatusBadge } from '../components/CompanyStatusBadge';
import { CompanySplitBadge } from '../components/CompanySplitBadge';
import { EditCompanyModal } from '../components/EditCompanyModal';
import { DeactivateCompanyModal, CompanyActionType } from '../components/DeactivateCompanyModal';
import { CompanyDocumentsSection } from '../components/CompanyDocumentsSection';
import { formatDate } from '../../../utils/formatters';
import { ROUTES } from '../../../app/config';

export const CompanyDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [company, setCompany] = useState<Company | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [statusModalAction, setStatusModalAction] = useState<CompanyActionType | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchCompanyDetails = useCallback(async () => {
    if (!id) {
      setNotFound(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    setNotFound(false);

    try {
      const data = await companiesApi.getById(id);
      if (!data) {
        setNotFound(true);
      } else {
        setCompany(data);
      }
    } catch (err: unknown) {
      console.error('[CompanyDetails fetch error]:', err);
      if (err instanceof Error) {
        if (err.message.includes('404') || err.message.toLowerCase().includes('not found')) {
          setNotFound(true);
        } else {
          setError(err.message);
        }
      } else {
        setError('Failed to load company details.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchCompanyDetails();
  }, [fetchCompanyDetails]);

  // Auto-dismiss toast
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const [isVerifying, setIsVerifying] = useState(false);

  const handleUpdateSuccess = (updatedCompany: Company) => {
    setCompany(updatedCompany);
    setToastMessage('Company details updated successfully!');
  };

  const handleStatusToggleSuccess = (updatedCompany: Company) => {
    setCompany(updatedCompany);
    const statusLabel =
      updatedCompany.status === 'suspended'
        ? 'blocked / suspended'
        : updatedCompany.status === 'active'
        ? 'allowed / active'
        : 'deactivated';
    setToastMessage(`Company "${updatedCompany.name}" is now ${statusLabel}!`);
  };

  const handleVerifyCompany = async () => {
    if (!company) return;
    setIsVerifying(true);
    try {
      const updated = await companiesApi.verify(company.id);
      setCompany(updated);
      setToastMessage(`Company "${updated.name}" verified successfully! Transport order creation is now enabled.`);
    } catch (err: unknown) {
      console.error('[Verify company error]:', err);
      setToastMessage(err instanceof Error ? err.message : 'Failed to verify company.');
    } finally {
      setIsVerifying(false);
    }
  };

  if (isLoading) {
    return (
      <PageContainer>
        <div className="flex flex-col items-center justify-center min-h-[400px] text-on-surface-variant">
          <Loader size="lg" label="Loading company profile..." />
        </div>
      </PageContainer>
    );
  }

  if (notFound) {
    return (
      <PageContainer>
        <EmptyState
          icon="apartment"
          title="Company Not Found"
          description={`No company record was found with ID #${id}. It may have been deleted or the ID is invalid.`}
          action={
            <Button variant="primary" onClick={() => navigate(ROUTES.ADMIN.COMPANIES)}>
              Back to Companies
            </Button>
          }
        />
      </PageContainer>
    );
  }

  if (error || !company) {
    return (
      <PageContainer>
        <div className="flex flex-col items-center justify-center min-h-[400px] text-center p-6 bg-surface-container rounded-2xl border border-border">
          <span className="material-symbols-outlined text-[48px] text-error mb-3">
            error_outline
          </span>
          <h2 className="text-xl font-headline-lg font-bold text-on-surface mb-2">
            Failed to Load Company
          </h2>
          <p className="text-sm text-on-surface-variant max-w-md mb-6">{error}</p>
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={() => navigate(ROUTES.ADMIN.COMPANIES)}>
              Back to Companies
            </Button>
            <Button variant="primary" onClick={fetchCompanyDetails}>
              Retry
            </Button>
          </div>
        </div>
      </PageContainer>
    );
  }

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

      {/* Top Breadcrumb & Actions Bar */}
      <div className="flex flex-col gap-4 pb-2 border-b border-border">
        <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant">
          <Link
            to={ROUTES.ADMIN.COMPANIES}
            className="hover:text-primary transition-colors flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            Companies
          </Link>
          <span>/</span>
          <span className="text-on-surface truncate font-semibold">{company.name}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="w-12 h-12 rounded-2xl bg-primary-container/20 border border-primary/30 flex items-center justify-center text-primary shrink-0 shadow-sm">
              <span className="material-symbols-outlined text-[28px]">apartment</span>
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface leading-tight">
                  {company.name}
                </h1>
                <CompanyStatusBadge status={company.status} />
              </div>
              <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
                Company ID: <span className="font-mono text-on-surface">#{company.id}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {(company.status === 'under_review' || company.status === 'onboarding') && (
              <Button
                variant="primary"
                size="md"
                leftIcon={<span className="material-symbols-outlined text-[18px]">verified</span>}
                onClick={handleVerifyCompany}
                isLoading={isVerifying}
              >
                Verify Company
              </Button>
            )}
            <Button
              variant="outline"
              size="md"
              leftIcon={<span className="material-symbols-outlined text-[18px]">edit</span>}
              onClick={() => setIsEditModalOpen(true)}
            >
              Edit Details
            </Button>

            {company.status === 'suspended' && (
              <Button
                variant="primary"
                size="md"
                leftIcon={<span className="material-symbols-outlined text-[18px]">lock_open</span>}
                onClick={() => {
                  setStatusModalAction('allow');
                  setIsStatusModalOpen(true);
                }}
              >
                Allow Company
              </Button>
            )}

            {company.status === 'inactive' && (
              <Button
                variant="primary"
                size="md"
                leftIcon={<span className="material-symbols-outlined text-[18px]">check_circle</span>}
                onClick={() => {
                  setStatusModalAction('allow');
                  setIsStatusModalOpen(true);
                }}
              >
                Activate Company
              </Button>
            )}

            {(company.status === 'active' || company.status === 'verified') && (
              <>
                <Button
                  variant="outline"
                  size="md"
                  leftIcon={<span className="material-symbols-outlined text-[18px]">pause</span>}
                  onClick={() => {
                    setStatusModalAction('deactivate');
                    setIsStatusModalOpen(true);
                  }}
                >
                  Deactivate
                </Button>
                <Button
                  variant="destructive"
                  size="md"
                  leftIcon={<span className="material-symbols-outlined text-[18px]">block</span>}
                  onClick={() => {
                    setStatusModalAction('block');
                    setIsStatusModalOpen(true);
                  }}
                >
                  Block Company
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Compliance Verification Action Notice */}
      {company.status === 'under_review' && (
        <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-on-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-500 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]">verified_user</span>
            </div>
            <div>
              <p className="font-headline-sm text-sm font-bold text-on-surface">Documents Under Review</p>
              <p className="text-xs text-on-surface-variant">This company has uploaded statutory documents and is awaiting admin verification. Review documents below and click Verify Company.</p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<span className="material-symbols-outlined text-[16px]">check</span>}
            onClick={handleVerifyCompany}
            isLoading={isVerifying}
            className="sm:self-center self-start"
          >
            Verify Company
          </Button>
        </div>
      )}

      {company.status === 'onboarding' && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-on-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]">pending_actions</span>
            </div>
            <div>
              <p className="font-headline-sm text-sm font-bold text-on-surface">Account in Onboarding</p>
              <p className="text-xs text-on-surface-variant">Client is in the process of submitting required compliance documents. You may also directly approve verification.</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleVerifyCompany}
            isLoading={isVerifying}
            className="sm:self-center self-start"
          >
            Mark as Verified
          </Button>
        </div>
      )}

      {/* Account Blocked / Suspended Notice */}
      {company.status === 'suspended' && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-on-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-500/20 text-red-500 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]">block</span>
            </div>
            <div>
              <p className="font-headline-sm text-sm font-bold text-on-surface">Account Blocked & Suspended</p>
              <p className="text-xs text-on-surface-variant">
                This company has been blocked by administration. Active partner sessions were terminated, and portal logins as well as transport orders are blocked.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<span className="material-symbols-outlined text-[16px]">lock_open</span>}
            onClick={() => {
              setStatusModalAction('allow');
              setIsStatusModalOpen(true);
            }}
            className="sm:self-center self-start"
          >
            Allow / Unblock Company
          </Button>
        </div>
      )}

      {/* Account Inactive Notice */}
      {company.status === 'inactive' && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-on-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]">pause_circle</span>
            </div>
            <div>
              <p className="font-headline-sm text-sm font-bold text-on-surface">Account Deactivated (Inactive)</p>
              <p className="text-xs text-on-surface-variant">
                This company account is currently deactivated. Order creation is disabled.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<span className="material-symbols-outlined text-[16px]">check_circle</span>}
            onClick={() => {
              setStatusModalAction('allow');
              setIsStatusModalOpen(true);
            }}
            className="sm:self-center self-start"
          >
            Activate Company
          </Button>
        </div>
      )}

      {/* Main Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Main Info & Split */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Contact Details Card */}
          <div className="p-5 sm:p-6 bg-surface-container rounded-2xl border border-border shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-3 border-b border-border">
              <span className="material-symbols-outlined text-primary text-[22px]">contact_page</span>
              <h2 className="font-headline-sm text-base font-bold text-on-surface">
                Contact & Account Information
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-surface-container-low border border-border/70 flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant font-medium">Contact Person</span>
                <span className="text-sm font-semibold text-on-surface">
                  {company.contact_name || '—'}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-surface-container-low border border-border/70 flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant font-medium">Email Address</span>
                {company.email ? (
                  <a
                    href={`mailto:${company.email}`}
                    className="text-sm font-semibold text-primary hover:underline truncate"
                  >
                    {company.email}
                  </a>
                ) : (
                  <span className="text-sm font-semibold text-on-surface">—</span>
                )}
              </div>

              <div className="p-4 rounded-xl bg-surface-container-low border border-border/70 flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant font-medium">Phone Number</span>
                {company.phone ? (
                  <a
                    href={`tel:${company.phone}`}
                    className="text-sm font-semibold text-on-surface hover:text-primary font-mono"
                  >
                    {company.phone}
                  </a>
                ) : (
                  <span className="text-sm font-semibold text-on-surface">—</span>
                )}
              </div>

              <div className="p-4 rounded-xl bg-surface-container-low border border-border/70 flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant font-medium">Account Status</span>
                <div>
                  <CompanyStatusBadge status={company.status} />
                </div>
              </div>

              <div className="sm:col-span-2 p-4 rounded-xl bg-surface-container-low border border-border/70 flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant font-medium">Operating Address</span>
                <span className="text-sm text-on-surface">
                  {company.address || 'No address registered'}
                </span>
              </div>
            </div>
          </div>

          {/* Commission Split Configuration Card */}
          <div className="p-5 sm:p-6 bg-surface-container rounded-2xl border border-border shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">percent</span>
                <h2 className="font-headline-sm text-base font-bold text-on-surface">
                  Revenue & Commission Split Policy
                </h2>
              </div>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<span className="material-symbols-outlined text-[16px]">tune</span>}
                onClick={() => setIsEditModalOpen(true)}
              >
                Configure
              </Button>
            </div>

            <div className="flex flex-col gap-4">
              <p className="text-xs text-on-surface-variant leading-relaxed">
                The revenue split determines how order earnings are automatically distributed
                between the designated driver and the company entity upon trip completion.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-surface-container-low border border-primary/30 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center font-bold">
                      <span className="material-symbols-outlined text-[20px]">person</span>
                    </div>
                    <div>
                      <div className="text-xs text-on-surface-variant">Driver Share</div>
                      <div className="text-lg font-bold text-on-surface font-mono">
                        {company.driver_share_percent}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-surface-container-low border border-secondary/30 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-secondary-container/20 text-secondary flex items-center justify-center font-bold">
                      <span className="material-symbols-outlined text-[20px]">corporate_fare</span>
                    </div>
                    <div>
                      <div className="text-xs text-on-surface-variant">Platform Share</div>
                      <div className="text-lg font-bold text-on-surface font-mono">
                        {(company as any).platform_share_percent ?? company.company_share_percent}%
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Visual Split Bar */}
              <div className="flex flex-col gap-1.5 p-4 rounded-xl bg-surface-container-low border border-border/70">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-primary">Driver: {company.driver_share_percent}%</span>
                  <span className="text-secondary">Platform: {(company as any).platform_share_percent ?? company.company_share_percent}%</span>
                </div>
                <CompanySplitBadge
                  driverShare={company.driver_share_percent}
                  companyShare={(company as any).platform_share_percent ?? company.company_share_percent}
                  showBar
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right 1 Col: System Metadata & Quick Info */}
        <div className="flex flex-col gap-6">
          <div className="p-5 sm:p-6 bg-surface-container rounded-2xl border border-border shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-3 border-b border-border">
              <span className="material-symbols-outlined text-primary text-[22px]">info</span>
              <h2 className="font-headline-sm text-base font-bold text-on-surface">
                Account Metadata
              </h2>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between py-2 border-b border-border/50 text-xs">
                <span className="text-on-surface-variant">Company ID</span>
                <span className="font-mono font-bold text-on-surface">#{company.id}</span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-border/50 text-xs">
                <span className="text-on-surface-variant">Status</span>
                <CompanyStatusBadge status={company.status} />
              </div>

              <div className="flex items-center justify-between py-2 border-b border-border/50 text-xs">
                <span className="text-on-surface-variant">Created On</span>
                <span className="font-medium text-on-surface">
                  {company.created_at ? formatDate(String(company.created_at)) : '—'}
                </span>
              </div>

              <div className="flex items-center justify-between py-2 text-xs">
                <span className="text-on-surface-variant">Last Updated</span>
                <span className="font-medium text-on-surface">
                  {company.updated_at ? formatDate(String(company.updated_at)) : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ADM-011 / ADM-012 / ADM-013: Compliance & Legal Documents Section */}
      <CompanyDocumentsSection companyId={company.id} companyName={company.name} />

      {/* Modals */}
      <EditCompanyModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        company={company}
        onSuccess={handleUpdateSuccess}
      />

      <DeactivateCompanyModal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        company={company}
        initialAction={statusModalAction}
        onSuccess={handleStatusToggleSuccess}
      />
    </PageContainer>
  );
};
