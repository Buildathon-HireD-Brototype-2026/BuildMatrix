import React from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { EmptyState } from '../../components/common/EmptyState';
import { Button } from '../../components/common/Button';

export const UsersPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">User Management</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Manage platform system administrators, dispatchers, and staff accounts
          </p>
        </div>
        <Button variant="primary" leftIcon={<span className="material-symbols-outlined text-[18px]">add</span>}>
          Add User
        </Button>
      </div>

      <EmptyState
        icon="group"
        title="User Management Module"
        description="Connect with the backend Users service to view and manage all system administrators and staff permissions."
        action={
          <Button variant="secondary">
            View Documentation
          </Button>
        }
      />
    </PageContainer>
  );
};
