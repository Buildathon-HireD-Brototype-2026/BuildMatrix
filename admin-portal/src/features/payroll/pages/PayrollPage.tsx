import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { EmptyState } from '../../../components/common/EmptyState';
import { Button } from '../../../components/common/Button';

export const PayrollPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">Driver Payroll</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Calculate driver payouts, trip incentives, deductions, and payment runs
          </p>
        </div>
        <Button variant="primary" leftIcon={<span className="material-symbols-outlined text-[18px]">payments</span>}>
          Process Payroll
        </Button>
      </div>

      <EmptyState
        icon="payments"
        title="Driver Payroll Center"
        description="Connect with the Payroll backend API to calculate and disburse driver settlements."
        action={
          <Button variant="secondary">
            Configure Payroll API
          </Button>
        }
      />
    </PageContainer>
  );
};
