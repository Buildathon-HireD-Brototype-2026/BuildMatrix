import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { EmptyState } from '../../../components/common/EmptyState';
import { Button } from '../../../components/common/Button';

export const ExpensesPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">Fleet Expenses</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Tolls, fuel disbursements, vehicle maintenance, and driver expense claims
          </p>
        </div>
        <Button variant="primary" leftIcon={<span className="material-symbols-outlined text-[18px]">add</span>}>
          Log Expense
        </Button>
      </div>

      <EmptyState
        icon="account_balance_wallet"
        title="Expenses Management"
        description="Connect with the Expenses backend API to audit fleet fuel and toll receipts."
        action={
          <Button variant="secondary">
            Configure Expenses API
          </Button>
        }
      />
    </PageContainer>
  );
};
