import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { EmptyState } from '../../../components/common/EmptyState';
import { Button } from '../../../components/common/Button';

export const InvoicesPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-[28px] font-headline-xl font-bold text-on-surface">Invoices & Statements</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Generate and audit monthly billing statements, freight tax invoices, and remittances
          </p>
        </div>
        <Button variant="primary" leftIcon={<span className="material-symbols-outlined text-[18px]">receipt_long</span>}>
          Generate Statement
        </Button>
      </div>

      <EmptyState
        icon="receipt_long"
        title="Invoices & Statements Module"
        description="Connect with the Invoices backend API to automate client billing cycles and statement downloads."
        action={
          <Button variant="secondary">
            Configure Invoices API
          </Button>
        }
      />
    </PageContainer>
  );
};
