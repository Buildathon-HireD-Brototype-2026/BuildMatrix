import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { EmptyState } from '../../../components/common/EmptyState';
import { Button } from '../../../components/common/Button';

export const DriversPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">Drivers</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Manage fleet drivers, licenses, assignments, and on-duty availability
          </p>
        </div>
        <Button variant="primary" leftIcon={<span className="material-symbols-outlined text-[18px]">add</span>}>
          Register Driver
        </Button>
      </div>

      <EmptyState
        icon="badge"
        title="Fleet Drivers Management"
        description="Connect with the Drivers backend API to monitor live fleet telemetry and driver rosters."
        action={
          <Button variant="secondary">
            Configure Driver Service
          </Button>
        }
      />
    </PageContainer>
  );
};
