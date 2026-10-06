import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { EmptyState } from '../../../components/common/EmptyState';
import { Button } from '../../../components/common/Button';

export const ReportsPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-[28px] font-headline-xl font-bold text-on-surface">Analytics & Reports</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Fleet performance telemetry, revenue analytics, driver efficiency, and SLA reports
          </p>
        </div>
        <Button variant="secondary" leftIcon={<span className="material-symbols-outlined text-[18px]">download</span>}>
          Export PDF / CSV
        </Button>
      </div>

      <EmptyState
        icon="bar_chart"
        title="Fleet Telemetry & BI Reports"
        description="Connect with the Reports backend API to visualize cross-region fulfillment analytics."
        action={
          <Button variant="secondary">
            Configure Analytics API
          </Button>
        }
      />
    </PageContainer>
  );
};
