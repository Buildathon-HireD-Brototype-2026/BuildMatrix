import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { EmptyState } from '../../../components/common/EmptyState';
import { Button } from '../../../components/common/Button';

export const UsersPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">Users & Staff</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Manage platform users, internal staff roles, permissions, and security policies
          </p>
        </div>
        <Button variant="primary" leftIcon={<span className="material-symbols-outlined text-[18px]">add</span>}>
          Invite User
        </Button>
      </div>

      <EmptyState
        icon="group"
        title="User Access Control"
        description="Connect with the User Management API to assign operator roles, dispatchers, and access controls."
        action={
          <Button variant="secondary">
            Configure Users API
          </Button>
        }
      />
    </PageContainer>
  );
};
