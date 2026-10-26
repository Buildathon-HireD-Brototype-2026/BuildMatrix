import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { EmptyState } from '../../../components/common/EmptyState';
import { Button } from '../../../components/common/Button';

export const OrdersPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">Orders</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Track freight bookings, scheduled dispatches, cargo details, and delivery statuses
          </p>
        </div>
        <Button variant="primary" leftIcon={<span className="material-symbols-outlined text-[18px]">add</span>}>
          Create Order
        </Button>
      </div>

      <EmptyState
        icon="local_shipping"
        title="Freight Orders Dispatch"
        description="Connect with the Orders backend API to process incoming consignments and assign loads."
        action={
          <Button variant="secondary">
            Configure Orders API
          </Button>
        }
      />
    </PageContainer>
  );
};
