import React, { useState } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { companiesApi } from '../services/companiesApi';
import { Company } from '../types';

export interface DeactivateCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  company: Company | null;
  onSuccess: (updatedCompany: Company) => void;
}

export const DeactivateCompanyModal: React.FC<DeactivateCompanyModalProps> = ({
  isOpen,
  onClose,
  company,
  onSuccess,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!company) return null;

  const isCurrentlyActive = company.status === 'active';

  const handleToggleStatus = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      let updated: Company;
      if (isCurrentlyActive) {
        // Soft delete endpoint deactivates
        updated = await companiesApi.deactivate(company.id);
      } else {
        // Reactivate via PATCH
        updated = await companiesApi.update(company.id, { status: 'active' });
      }
      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      console.error('[DeactivateCompany Error]:', err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError(`Failed to ${isCurrentlyActive ? 'deactivate' : 'activate'} company.`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isCurrentlyActive ? 'Deactivate Company' : 'Reactivate Company'}
      maxWidth="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant={isCurrentlyActive ? 'destructive' : 'primary'}
            onClick={handleToggleStatus}
            isLoading={isSubmitting}
          >
            {isCurrentlyActive ? 'Deactivate Account' : 'Reactivate Account'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-600 dark:text-red-400 text-xs font-medium flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center gap-3 p-3.5 rounded-xl bg-surface-container-low border border-border">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              isCurrentlyActive
                ? 'bg-red-500/15 text-red-400'
                : 'bg-emerald-500/15 text-emerald-400'
            }`}
          >
            <span className="material-symbols-outlined text-[24px]">
              {isCurrentlyActive ? 'block' : 'check_circle'}
            </span>
          </div>
          <div className="min-w-0">
            <div className="font-headline-sm text-sm font-bold text-on-surface truncate">
              {company.name}
            </div>
            <div className="text-xs text-on-surface-variant font-mono">
              ID #{company.id} • Current status: {company.status}
            </div>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
          {isCurrentlyActive
            ? 'Are you sure you want to deactivate this company account? Deactivated companies will no longer be able to create new dispatch orders.'
            : 'Are you sure you want to reactivate this company account? The company will be restored to active status.'}
        </p>
      </div>
    </Modal>
  );
};
