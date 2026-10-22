import React from 'react';
import { Badge, BadgeVariant } from '../../../components/common/Badge';
import { PayrollPayoutStatus, PayrollPaymentStatus } from '../types';

interface PayoutStatusBadgeProps {
  status: PayrollPayoutStatus | string;
  className?: string;
}

export const PayoutStatusBadge: React.FC<PayoutStatusBadgeProps> = ({ status, className = '' }) => {
  const norm = (status || '').toLowerCase();

  let variant: BadgeVariant = 'neutral';
  let label = status || 'Unknown';
  let icon = 'help';

  switch (norm) {
    case 'credited':
      variant = 'success';
      label = 'Credited';
      icon = 'account_balance_wallet';
      break;
    case 'processed':
      variant = 'primary';
      label = 'Processed';
      icon = 'check_circle';
      break;
    case 'pending':
      variant = 'warning';
      label = 'Pending';
      icon = 'schedule';
      break;
    default:
      variant = 'neutral';
      label = status;
      icon = 'info';
  }

  return (
    <Badge variant={variant} className={`inline-flex items-center gap-1 font-medium capitalize text-[11px] px-2 py-0.5 rounded-full ${className}`}>
      <span className="material-symbols-outlined text-[13px]">{icon}</span>
      <span>{label}</span>
    </Badge>
  );
};

interface PaymentStatusBadgeProps {
  status: PayrollPaymentStatus | string;
  className?: string;
}

export const PaymentStatusBadge: React.FC<PaymentStatusBadgeProps> = ({ status, className = '' }) => {
  const norm = (status || '').toLowerCase();

  let variant: BadgeVariant = 'neutral';
  let label = status || 'Unknown';
  let icon = 'help';

  switch (norm) {
    case 'paid':
      variant = 'success';
      label = 'Settled';
      icon = 'verified';
      break;
    case 'pending':
      variant = 'warning';
      label = 'Unsettled';
      icon = 'hourglass_empty';
      break;
    default:
      variant = 'neutral';
      label = status;
      icon = 'info';
  }

  return (
    <Badge variant={variant} className={`inline-flex items-center gap-1 font-medium capitalize text-[11px] px-2 py-0.5 rounded-full ${className}`}>
      <span className="material-symbols-outlined text-[13px]">{icon}</span>
      <span>{label}</span>
    </Badge>
  );
};
