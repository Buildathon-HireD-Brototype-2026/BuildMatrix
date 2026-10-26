import { TripStatus } from '../features/trips/types';
import { OrderStatus } from '../features/orders/types';

export interface StatusBadgeConfig {
  label: string;
  bgClass: string;
  textClass: string;
  dotColorClass: string;
}

export const getTripStatusBadgeConfig = (status: TripStatus): StatusBadgeConfig => {
  switch (status) {
    case 'ongoing':
    case 'ON_TIME':
      return {
        label: 'In Transit',
        bgClass: 'bg-emerald-500/10 dark:bg-emerald-500/20',
        textClass: 'text-emerald-700 dark:text-emerald-400',
        dotColorClass: 'bg-emerald-500',
      };
    case 'assigned':
    case 'SCHEDULED':
      return {
        label: 'Assigned',
        bgClass: 'bg-primary/10 dark:bg-primary/20',
        textClass: 'text-primary',
        dotColorClass: 'bg-primary',
      };
    case 'unassigned':
    case 'UNASSIGNED':
      return {
        label: 'Unassigned',
        bgClass: 'bg-amber-500/15 dark:bg-amber-500/20',
        textClass: 'text-amber-700 dark:text-amber-400',
        dotColorClass: 'bg-amber-500',
      };
    case 'closed':
    case 'completed':
    case 'COMPLETED':
      return {
        label: 'Closed',
        bgClass: 'bg-surface-container-high border border-border',
        textClass: 'text-on-surface-variant',
        dotColorClass: 'bg-outline',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        bgClass: 'bg-rose-500/10 dark:bg-rose-500/20',
        textClass: 'text-rose-700 dark:text-rose-400',
        dotColorClass: 'bg-rose-500',
      };
    case 'AT_RISK':
      return {
        label: 'At Risk',
        bgClass: 'bg-amber-500/10',
        textClass: 'text-amber-400',
        dotColorClass: 'bg-amber-400',
      };
    case 'DELAYED':
      return {
        label: 'Delayed',
        bgClass: 'bg-error-container/30',
        textClass: 'text-error',
        dotColorClass: 'bg-error',
      };
    default:
      return {
        label: String(status),
        bgClass: 'bg-surface-variant',
        textClass: 'text-on-surface-variant',
        dotColorClass: 'bg-outline',
      };
  }
};

export const getOrderStatusBadgeConfig = (status: OrderStatus): StatusBadgeConfig => {
  switch (status) {
    case 'received':
    case 'PENDING':
      return {
        label: 'Received',
        bgClass: 'bg-primary-container/30',
        textClass: 'text-primary',
        dotColorClass: 'bg-primary',
      };
    case 'accepted':
    case 'COMPLETED':
      return {
        label: 'Accepted',
        bgClass: 'bg-tertiary-container/20',
        textClass: 'text-tertiary',
        dotColorClass: 'bg-tertiary',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        bgClass: 'bg-error-container/30',
        textClass: 'text-error',
        dotColorClass: 'bg-error',
      };
    case 'cancelled':
    case 'CANCELLED':
      return {
        label: 'Cancelled',
        bgClass: 'bg-surface-variant',
        textClass: 'text-on-surface-variant',
        dotColorClass: 'bg-outline',
      };
    case 'SCHEDULED':
      return {
        label: 'Scheduled',
        bgClass: 'bg-secondary-container/20',
        textClass: 'text-secondary',
        dotColorClass: 'bg-secondary',
      };
    case 'IN_PROGRESS':
      return {
        label: 'In Progress',
        bgClass: 'bg-primary-container/20',
        textClass: 'text-primary',
        dotColorClass: 'bg-primary',
      };
    case 'COMPLETED':
      return {
        label: 'Completed',
        bgClass: 'bg-tertiary-container/20',
        textClass: 'text-tertiary',
        dotColorClass: 'bg-tertiary',
      };
    case 'CANCELLED':
    case 'DELAYED':
    default:
      return {
        label: status,
        bgClass: 'bg-error-container/30',
        textClass: 'text-error',
        dotColorClass: 'bg-error',
      };
  }
};
