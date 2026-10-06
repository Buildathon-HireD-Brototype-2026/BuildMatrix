import React from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { EmptyState } from '../../../components/common/EmptyState';
import { Button } from '../../../components/common/Button';

export const WalletPage: React.FC = () => {
  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">Platform Wallets</h1>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px]">
            Manage enterprise credit balances, escrow deposits, and driver digital wallet ledgers
          </p>
        </div>
        <Button variant="primary" leftIcon={<span className="material-symbols-outlined text-[18px]">add_card</span>}>
          Top Up Wallet
        </Button>
      </div>

      <EmptyState
        icon="wallet"
        title="Digital Wallet & Ledger"
        description="Connect with the Wallet backend API to inspect balance allocations and transactional audit logs."
        action={
          <Button variant="secondary">
            Configure Wallet API
          </Button>
        }
      />
    </PageContainer>
  );
};
