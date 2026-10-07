import React from 'react';
import { Badge } from '../../../components/common/Badge';
import { CompanyStatus } from '../types';

export interface CompanyStatusBadgeProps {
  status: CompanyStatus | string;
  className?: string;
}

export const CompanyStatusBadge: React.FC<CompanyStatusBadgeProps> = ({ status, className = '' }) => {
  const isAct = status?.toLowerCase() === 'active';

  return (
    <Badge
      variant={isAct ? 'success' : 'neutral'}
      dot
      className={`capitalize font-semibold ${className}`}
    >
      {isAct ? 'Active' : 'Inactive'}
    </Badge>
  );
};
