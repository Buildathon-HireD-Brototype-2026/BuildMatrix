import React from 'react';
import { Badge, BadgeVariant } from '../../../components/common/Badge';
import { CompanyStatus } from '../types';

export interface CompanyStatusBadgeProps {
  status: CompanyStatus | string;
  className?: string;
}

export const CompanyStatusBadge: React.FC<CompanyStatusBadgeProps> = ({ status, className = '' }) => {
  const norm = (status || '').toLowerCase();

  let variant: BadgeVariant = 'neutral';
  let label = 'Inactive';

  switch (norm) {
    case 'onboarding':
      variant = 'warning';
      label = 'Onboarding';
      break;
    case 'under_review':
      variant = 'secondary';
      label = 'Under Review';
      break;
    case 'verified':
      variant = 'success';
      label = 'Verified';
      break;
    case 'active':
      variant = 'success';
      label = 'Active';
      break;
    case 'suspended':
      variant = 'error';
      label = 'Suspended';
      break;
    case 'inactive':
    default:
      variant = 'neutral';
      label = 'Inactive';
      break;
  }

  return (
    <Badge
      variant={variant}
      dot
      className={`capitalize font-semibold ${className}`}
    >
      {label}
    </Badge>
  );
};
