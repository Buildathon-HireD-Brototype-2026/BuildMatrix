import React from 'react';
import { OrderSource } from '../types';

export interface OrderSourceBadgeProps {
  source?: OrderSource | string | null;
  className?: string;
  showIcon?: boolean;
}

export const OrderSourceBadge: React.FC<OrderSourceBadgeProps> = ({
  source = 'portal',
  className = '',
  showIcon = true,
}) => {
  const isAdmin = source === 'admin';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide border select-none transition-colors ${
        isAdmin
          ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30'
          : 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30'
      } ${className}`}
      title={
        isAdmin
          ? 'Booked manually via Phone / WhatsApp'
          : 'Booked directly via B2B Corporate Portal'
      }
    >
      {showIcon && (
        <span className="material-symbols-outlined text-[13px] shrink-0">
          {isAdmin ? 'support_agent' : 'language'}
        </span>
      )}
      <span>{isAdmin ? 'Phone/WhatsApp' : 'Portal'}</span>
    </span>
  );
};
