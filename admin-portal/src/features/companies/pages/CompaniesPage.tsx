import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { EmptyState } from '../../../components/common/EmptyState';
import { Button } from '../../../components/common/Button';

export const CompaniesPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">Companies</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Manage enterprise partners, client accounts, contracts, and credit terms
          </p>
        </div>
        <Button variant="primary" leftIcon={<span className="material-symbols-outlined text-[18px]">add</span>}>
          Add Company
        </Button>
      </div>

      <EmptyState
        icon="apartment"
        title="Companies Directory"
        description="Connect with the Companies backend API to view and onboard enterprise freight clients."
        action={
          <Button variant="secondary">
            Configure Company API
          </Button>
        }
      />
    </PageContainer>
  );
};
