import React from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { EmptyState } from '../../components/common/EmptyState';
import { Button } from '../../components/common/Button';

export const TripsPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">Fleet Trips</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Live route telemetry, active transit corridors, ETAs, and checkpoint logs
          </p>
        </div>
        <Button variant="secondary" leftIcon={<span className="material-symbols-outlined text-[18px]">tune</span>}>
          Filter Dispatches
        </Button>
      </div>

      <EmptyState
        icon="route"
        title="Fleet Trips Radar"
        description="Connect with the Trips backend API to track active route telemetry and delivery confirmations."
        action={
          <Button variant="secondary">
            Configure Trips API
          </Button>
        }
      />
    </PageContainer>
  );
};
