import React, { useState, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { companiesApi } from '../services/companiesApi';
import { Company } from '../types';

export type CompanyActionType = 'block' | 'allow' | 'deactivate' | 'reactivate';

export interface DeactivateCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  company: Company | null;
  onSuccess: (updatedCompany: Company) => void;
  initialAction?: CompanyActionType | null;
}

export const DeactivateCompanyModal: React.FC<DeactivateCompanyModalProps> = ({
  isOpen,
  onClose,
  company,
  onSuccess,
  initialAction,
}) => {
  const [selectedAction, setSelectedAction] = useState<CompanyActionType>('block');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync selected action based on company status and initialAction prop
  useEffect(() => {
    if (!company) return;
    setError(null);
    if (initialAction) {
      setSelectedAction(initialAction);
    } else if (company.status === 'suspended') {
      setSelectedAction('allow');
    } else if (company.status === 'inactive') {
      setSelectedAction('allow');
    } else {
      setSelectedAction('block');
    }
  }, [company, initialAction, isOpen]);

  if (!company) return null;

  const isCurrentlyBlocked = company.status === 'suspended';
  const isCurrentlyInactive = company.status === 'inactive';
  const isAllowedOrActive = company.status === 'active' || company.status === 'verified';

  const handleExecuteAction = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      let updated: Company;
      if (selectedAction === 'block') {
        updated = await companiesApi.block(company.id);
      } else if (selectedAction === 'allow' || selectedAction === 'reactivate') {
        updated = await companiesApi.allow(company.id);
      } else {
        // Deactivate (inactive)
        updated = await companiesApi.deactivate(company.id);
      }
      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      console.error('[CompanyStatusModal Error]:', err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError(`Failed to update company status.`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Determine modal title & theme
  const getModalTitle = () => {
    if (isCurrentlyBlocked) return 'Allow / Unblock Company';
    if (isCurrentlyInactive) return 'Activate / Allow Company';
    if (selectedAction === 'block') return 'Block Company Account';
    return 'Deactivate Company Account';
  };

  const isDestructive = selectedAction === 'block' || (isAllowedOrActive && selectedAction === 'deactivate');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={getModalTitle()}
      maxWidth="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant={isDestructive ? 'destructive' : 'primary'}
            onClick={handleExecuteAction}
            isLoading={isSubmitting}
            leftIcon={
              <span className="material-symbols-outlined text-[18px]">
                {selectedAction === 'block'
                  ? 'block'
                  : selectedAction === 'deactivate'
                  ? 'pause'
                  : 'check_circle'}
              </span>
            }
          >
            {selectedAction === 'block'
              ? 'Confirm Block Account'
              : selectedAction === 'deactivate'
              ? 'Confirm Deactivation'
              : isCurrentlyBlocked
              ? 'Allow & Unblock Company'
              : 'Activate Company'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-600 dark:text-red-400 text-xs font-medium flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* Company Summary Card */}
        <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-surface-container-low border border-border">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              isCurrentlyBlocked
                ? 'bg-red-500/20 text-red-500'
                : isCurrentlyInactive
                ? 'bg-amber-500/20 text-amber-500'
                : 'bg-emerald-500/20 text-emerald-500'
            }`}
          >
            <span className="material-symbols-outlined text-[24px]">
              {isCurrentlyBlocked ? 'block' : isCurrentlyInactive ? 'pause_circle' : 'apartment'}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-headline-sm text-sm font-bold text-on-surface truncate">
              {company.name}
            </div>
            <div className="text-xs text-on-surface-variant flex items-center gap-2 mt-0.5">
              <span className="font-mono">ID #{company.id}</span>
              <span>•</span>
              <span className="font-medium capitalize">Current status: <strong>{company.status}</strong></span>
            </div>
          </div>
        </div>

        {/* Action Selection for Active/Verified accounts */}
        {isAllowedOrActive && (
          <div className="flex flex-col gap-2.5">
            <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              Choose Restriction Level:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedAction('block')}
                className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                  selectedAction === 'block'
                    ? 'border-red-500/60 bg-red-500/10 shadow-sm'
                    : 'border-border bg-surface-container hover:bg-surface-container-high'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm text-red-500">
                  <span className="material-symbols-outlined text-[18px]">block</span>
                  Block / Suspend
                </div>
                <p className="text-[11px] text-on-surface-variant leading-relaxed">
                  Immediately blocks company login, invalidates all sessions, and stops new orders.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedAction('deactivate')}
                className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                  selectedAction === 'deactivate'
                    ? 'border-amber-500/60 bg-amber-500/10 shadow-sm'
                    : 'border-border bg-surface-container hover:bg-surface-container-high'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm text-amber-500">
                  <span className="material-symbols-outlined text-[18px]">pause</span>
                  Deactivate
                </div>
                <p className="text-[11px] text-on-surface-variant leading-relaxed">
                  Marks company inactive. Disables order creation while keeping records preserved.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* Warning / Explanation Details */}
        <div
          className={`p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${
            selectedAction === 'block'
              ? 'bg-red-500/10 border-red-500/30 text-red-900 dark:text-red-300'
              : selectedAction === 'deactivate'
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-300'
          }`}
        >
          <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
            {selectedAction === 'block' ? 'warning' : selectedAction === 'deactivate' ? 'info' : 'verified'}
          </span>
          <div>
            {selectedAction === 'block' && (
              <>
                <p className="font-bold">Security Enforcement Warning:</p>
                <p className="mt-0.5">
                  Blocking <strong>{company.name}</strong> will revoke all active refresh tokens for partner users under this company. 
                  Any partner user attempting to log into the B2B portal will be rejected with an account suspended notice.
                </p>
              </>
            )}
            {selectedAction === 'deactivate' && (
              <>
                <p className="font-bold">Deactivation Notice:</p>
                <p className="mt-0.5">
                  Deactivating <strong>{company.name}</strong> sets account status to Inactive. Transport order creation will be disabled. 
                  You can reactivate this company at any time.
                </p>
              </>
            )}
            {(selectedAction === 'allow' || selectedAction === 'reactivate') && (
              <>
                <p className="font-bold">Account Restoration Notice:</p>
                <p className="mt-0.5">
                  Allowing and activating <strong>{company.name}</strong> will restore full access to the B2B Company Portal, 
                  allowing authorized partner users to log in, create freight orders, and dispatch trips.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};

export const CompanyStatusModal = DeactivateCompanyModal;
