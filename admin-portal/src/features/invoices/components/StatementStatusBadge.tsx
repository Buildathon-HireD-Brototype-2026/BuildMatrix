import React from 'react';
import { Badge, BadgeVariant } from '../../../components/common/Badge';
import { StatementStatus } from '../types';

interface StatementStatusBadgeProps {
  status: StatementStatus | string;
  className?: string;
}

export const StatementStatusBadge: React.FC<StatementStatusBadgeProps> = ({ status, className = '' }) => {
  const config: Record<
    string,
    { label: string; variant: BadgeVariant; dot?: boolean; pulse?: boolean }
  > = {
    draft: {
      label: 'Draft (Pending Review)',
      variant: 'neutral',
      dot: true,
    },
    pending_verification: {
      label: 'Pending Verification',
      variant: 'warning',
      dot: true,
      pulse: true,
    },
    pending_second_verification: {
      label: 'Pending 2nd Verification',
      variant: 'warning',
      dot: true,
      pulse: true,
    },
    verified: {
      label: 'Verified (Ready to Publish)',
      variant: 'tertiary',
      dot: true,
    },
    published: {
      label: 'Published',
      variant: 'primary',
      dot: false,
    },
    sent: {
      label: 'Settled & Published',
      variant: 'primary',
      dot: false,
    },
    rejected: {
      label: 'Rejected',
      variant: 'error',
      dot: true,
    },
  };

  const item = config[status] || {
    label: status,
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
