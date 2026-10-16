import React from 'react';
import { TripStatus } from '../types';
import { getTripStatusBadgeConfig } from '../../../utils/statusHelpers';

interface TripStatusBadgeProps {
  status: TripStatus;
  className?: string;
}

export const TripStatusBadge: React.FC<TripStatusBadgeProps> = ({ status, className = '' }) => {
  const config = getTripStatusBadgeConfig(status);
  const isOngoing = status === 'ongoing' || status === 'ON_TIME';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase ${config.bgClass} ${config.textClass} ${className}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${config.dotColorClass} ${isOngoing ? 'animate-pulse' : ''}`}
        aria-hidden="true"
      />
      {config.label}
    </span>
  );
};
