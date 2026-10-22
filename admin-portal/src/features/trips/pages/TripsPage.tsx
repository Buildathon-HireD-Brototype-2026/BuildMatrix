import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { EmptyState } from '../../../components/common/EmptyState';
import { Button } from '../../../components/common/Button';

export const TripsPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">Trips</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Live route execution, GPS tracking, milestones, ETA monitoring, and transit risks
          </p>
        </div>
        <Button variant="primary" leftIcon={<span className="material-symbols-outlined text-[18px]">add</span>}>
          Dispatch Trip
        </Button>
      </div>

      <EmptyState
        icon="route"
        title="Active Trips Radar"
        description="Connect with the Trips backend API to view real-time trip GPS corridors and ETA forecasts."
        action={
          <Button variant="secondary">
            Configure Trip Radar
          </Button>
        }
      />
    </PageContainer>
  );
};
