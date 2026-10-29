import React from 'react';
import { OrderSource } from '../types';

export interface OrderSourceBadgeProps {
  source?: OrderSource | string | null;
  className?: string;
  showIcon?: boolean;
}

export interface OrderSourceBadgeConfig {
  label: string;
  title: string;
  icon: string;
  isAdmin: boolean;
}

export function getOrderSourceBadgeConfig(
  source?: OrderSource | string | null
): OrderSourceBadgeConfig {
  const isAdmin = source === 'admin';
  return {
    label: isAdmin ? 'Admin Booking' : 'Portal',
    title: isAdmin
      ? 'Booked manually by Admin'
      : 'Booked directly via B2B Corporate Portal',
    icon: isAdmin ? 'support_agent' : 'language',
    isAdmin,
  };
}

export const OrderSourceBadge: React.FC<OrderSourceBadgeProps> = ({
  source = 'portal',
  className = '',
  showIcon = true,
}) => {
  const config = getOrderSourceBadgeConfig(source);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide border select-none transition-colors ${
        config.isAdmin
          ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30'
          : 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30'
      } ${className}`}
      title={config.title}
    >
      {showIcon && (
        <span className="material-symbols-outlined text-[13px] shrink-0">
          {config.icon}
        </span>
      )}
      <span className="whitespace-nowrap">{config.label}</span>
    </span>
  );
};
