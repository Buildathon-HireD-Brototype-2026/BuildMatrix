import React from 'react';
import type { TripStatus } from '../types';

interface TripStatusBadgeProps {
  status: TripStatus;
}

export const TripStatusBadge: React.FC<TripStatusBadgeProps> = ({ status }) => {
  const norm = (status || '').toLowerCase();

  if (norm === 'ongoing' || norm === 'on_time' || norm === 'at_risk') {
    return (
      <span className="company-trip-badge is-ongoing">
        <span className="pulse-dot" />
        In Transit
      </span>
    );
  }

  if (norm === 'assigned' || norm === 'scheduled') {
    return (
      <span className="company-trip-badge is-assigned">
        <span className="pulse-dot" />
        Scheduled
      </span>
    );
  }

  if (norm === 'unassigned') {
    return (
      <span className="company-trip-badge is-unassigned">
        <span className="pulse-dot" />
        Pending Driver
      </span>
    );
  }

  if (norm === 'completed') {
    return (
      <span className="company-trip-badge is-completed">
        <span className="pulse-dot" />
        Completed
      </span>
    );
  }

  if (norm === 'cancelled') {
    return (
      <span className="company-trip-badge is-cancelled">
        <span className="pulse-dot" />
        Cancelled
      </span>
    );
  }

  return (
    <span className="company-trip-badge">
      <span className="pulse-dot" />
      {status || 'Unknown'}
    </span>
  );
};
