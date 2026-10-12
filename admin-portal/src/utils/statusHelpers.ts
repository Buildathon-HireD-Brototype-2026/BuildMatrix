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
    case 'ON_TIME':
      return {
        label: 'On Time',
        bgClass: 'bg-tertiary-container/20',
        textClass: 'text-tertiary',
        dotColorClass: 'bg-tertiary',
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
    case 'COMPLETED':
      return {
        label: 'Completed',
        bgClass: 'bg-tertiary-container/20',
        textClass: 'text-tertiary',
        dotColorClass: 'bg-tertiary',
      };
    case 'SCHEDULED':
      return {
        label: 'Scheduled',
        bgClass: 'bg-secondary-container/20',
        textClass: 'text-secondary',
        dotColorClass: 'bg-secondary',
      };
    case 'UNASSIGNED':
    default:
      return {
        label: 'Unassigned',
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
