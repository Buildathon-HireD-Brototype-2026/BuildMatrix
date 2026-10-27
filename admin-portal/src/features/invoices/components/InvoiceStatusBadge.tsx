import React from 'react';
import { Badge, BadgeVariant } from '../../../components/common/Badge';
import { InvoicePaymentStatus } from '../types';

interface InvoiceStatusBadgeProps {
  status: InvoicePaymentStatus | string;
  className?: string;
}

export const InvoiceStatusBadge: React.FC<InvoiceStatusBadgeProps> = ({ status, className = '' }) => {
  const normStatus = (status || '').toLowerCase();

  const config: Record<
    string,
    { label: string; variant: BadgeVariant; dot?: boolean; pulse?: boolean }
  > = {
    pending: {
      label: 'Pending Payment',
      variant: 'warning',
      dot: true,
    },
    rejected: {
      label: 'Payment Proof Declined',
      variant: 'error',
      dot: true,
    },
    declined: {
      label: 'Payment Proof Declined',
      variant: 'error',
      dot: true,
    },
    in_progress: {
      label: 'Payment Submitted (Awaiting Verification)',
      variant: 'primary',
      dot: true,
      pulse: true,
    },
    payment_submitted: {
      label: 'Payment Submitted (Awaiting Verification)',
      variant: 'primary',
      dot: true,
      pulse: true,
    },
    paid: {
      label: 'Paid & Reconciled',
      variant: 'tertiary',
      dot: true,
    },
    overdue: {
      label: 'Overdue',
      variant: 'error',
      dot: true,
      pulse: true,
    },
    cancelled: {
      label: 'Cancelled',
      variant: 'neutral',
      dot: false,
    },
  };

  const item = config[normStatus] || {
    label: normStatus || 'Unknown',
    variant: 'neutral' as BadgeVariant,
    dot: false,
  };

  return (
    <Badge
      variant={item.variant}
      dot={item.dot}
      pulseDot={item.pulse}
      className={`font-semibold capitalize text-[11px] ${className}`}
    >
      {item.label}
    </Badge>
  );
};
