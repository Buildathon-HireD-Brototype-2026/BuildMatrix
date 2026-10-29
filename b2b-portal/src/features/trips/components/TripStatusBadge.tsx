import React from 'react';
import type { TripStatus } from '../types';

interface TripStatusBadgeProps {
  status: TripStatus;
}

export const TripStatusBadge: React.FC<TripStatusBadgeProps> = ({ status }) => {
  const norm = (status || '').toLowerCase();

  if (norm === 'ongoing' || norm === 'on_time' || norm === 'at_risk' || norm === 'in transit') {
    return (
      <span className="company-trip-badge is-ongoing">
        <span className="pulse-dot" />
        Ongoing
      </span>
    );
  }

  if (norm === 'assigned' || norm === 'scheduled') {
    return (
      <span className="company-trip-badge is-assigned">
        <span className="pulse-dot" />
        Assigned
      </span>
    );
  }

  if (norm === 'unassigned') {
    return (
      <span className="company-trip-badge is-unassigned">
        <span className="pulse-dot" />
        Not assigned
      </span>
    );
  }

  if (norm === 'completed' || norm === 'closed') {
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
