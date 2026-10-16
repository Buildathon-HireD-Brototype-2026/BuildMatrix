import React from 'react';
import { Badge, BadgeVariant } from '../../../components/common/Badge';
import { OrderStatus } from '../types';

interface OrderStatusBadgeProps {
  status: OrderStatus | string;
  className?: string;
}

export const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({ status, className = '' }) => {
  const normalized = (status || '').toLowerCase() as OrderStatus;

  const config: Partial<Record<OrderStatus, { label: string; variant: BadgeVariant; dot?: boolean; pulse?: boolean }>> = {
    received: {
      label: 'Received',
      variant: 'primary',
      dot: true,
      pulse: true,
    },
    accepted: {
      label: 'Accepted',
      variant: 'success',
      dot: true,
    },
    rejected: {
      label: 'Rejected',
      variant: 'error',
      dot: true,
    },
    cancelled: {
      label: 'Cancelled',
      variant: 'neutral',
      dot: false,
    },
  };

  const item = config[normalized] || {
    label: normalized.toUpperCase(),
    variant: 'neutral' as BadgeVariant,
    dot: false,
  };

  return (
    <Badge
      variant={item.variant}
      dot={item.dot}
      pulseDot={item.pulse}
      className={className}
    >
      {item.label}
    </Badge>
  );
};
