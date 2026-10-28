import { Trip } from '../trips/types';

export interface KpiMetric {
  id: string;
  title: string;
  value: string | number;
  subtitle: string;
  trendLabel?: string;
  trendType?: 'positive' | 'negative' | 'neutral' | 'warning';
  icon: string;
  iconBgColor?: string;
  iconColor?: string;
}

export interface OrderDistribution {
  receivedCount: number;
  receivedPercent: number;
  acceptedCount: number;
  acceptedPercent: number;
  rejectedCount: number;
  rejectedPercent: number;
  cancelledCount: number;
  cancelledPercent: number;
  totalOrders: number;
  // Backward compatibility aliases
  pendingCount?: number;
  pendingPercent?: number;
  scheduledCount?: number;
  scheduledPercent?: number;
  inProgressCount?: number;
  inProgressPercent?: number;
  completedCount?: number;
  completedPercent?: number;
}

export interface TripStatusSummaryItem {
  label: string;
  count: number;
  percent: number;
  colorClass: string;
  dotColorClass: string;
}

export interface ActivityEvent {
  id: string;
  title: string;
  description: string;
  fullDescription?: string;
  timeAgo: string;
  timestamp?: number;
  icon: string;
  iconBgClass: string;
  iconColorClass: string;
  metaHighlight?: string;
  metaBadgeVariant?: 'primary' | 'secondary' | 'success' | 'warning' | 'info' | 'neutral';
  linkTo?: string;
  actionLabel?: string;
  category?: 'statement' | 'trip' | 'order' | 'driver' | 'company' | string;
  companyName?: string;
  referenceNumber?: string;
  actor?: string;
  routeDetails?: string;
  status?: string;
  amount?: number;
  previousValue?: any;
  newValue?: any;
  metadata?: Record<string, any>;
}

export interface DashboardData {
  reportingPeriod: string;
  kpis: KpiMetric[];
  orderOverview: OrderDistribution;
  tripStatusSummary: TripStatusSummaryItem[];
  activeTrips: Trip[];
  recentActivities: ActivityEvent[];
}

export type { AdminDashboardData } from './services/dashboardApi';
