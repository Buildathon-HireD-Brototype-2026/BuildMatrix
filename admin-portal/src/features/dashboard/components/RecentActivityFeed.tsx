import React from 'react';
import { ActivityEvent } from '../../../types/dashboard.types';

export interface RecentActivityFeedProps {
  activities?: ActivityEvent[];
}

const DEFAULT_ACTIVITIES: ActivityEvent[] = [
  {
    id: 'act-1',
    title: 'Monthly statement generated',
    description: 'Statement #STM-2025-02 for Vertex Global ($42,180.00) automatically generated.',
    timeAgo: '18 mins ago',
    icon: 'receipt',
    iconBgClass: 'bg-primary-container text-on-primary-container',
    iconColorClass: '',
  },
  {
    id: 'act-2',
    title: 'Driver assigned',
    description: 'Marcus Chen assigned to Order #ORD-8812.',
    timeAgo: '45 mins ago',
    icon: 'person_pin',
    iconBgClass: 'bg-primary-container text-on-primary-container',
    iconColorClass: '',
  },
  {
    id: 'act-3',
    title: 'Trip started',
    description: 'Trip #TRP-4092 dispatched from Newark Port by driver Marcus Chen.',
    timeAgo: '58 mins ago',
    icon: 'departure_board',
    iconBgClass: 'bg-secondary-container text-on-secondary-container',
    iconColorClass: '',
  },
  {
    id: 'act-4',
    title: 'Trip completed',
    description: 'Trip #TRP-4067 safely delivered at Chicago Distribution Center.',
    timeAgo: '1 hour ago',
    icon: 'check_circle',
    iconBgClass: 'bg-tertiary-container text-on-tertiary-container',
    iconColorClass: '',
  },
  {
    id: 'act-5',
    title: 'New order created',
    description: 'Apex Logistics logged freight request #ORD-8821 (Allentown route).',
    timeAgo: '2 hours ago',
    icon: 'add_box',
    iconBgClass: 'bg-surface-container-high text-on-surface-variant',
    iconColorClass: '',
  },
];

export const RecentActivityFeed: React.FC<RecentActivityFeedProps> = ({
  activities = DEFAULT_ACTIVITIES,
}) => {
  return (
    <div className="bg-surface-container rounded-2xl shadow-sm border border-border overflow-hidden flex flex-col min-w-0">
      {/* Header */}
      <div className="p-5 sm:p-6 pb-4 flex items-center justify-between border-b border-border gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex flex-col min-w-0">
          <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
            Recent Activity
          </h2>
          <p className="text-xs sm:text-[13px] text-on-surface-variant mt-0.5">
            Audited system events, automated statements, and dispatch logs
          </p>
        </div>
        <div className="flex items-center gap-2 text-on-surface-variant text-[11px] sm:text-[12px] shrink-0">
          <span className="material-symbols-outlined text-[16px] text-tertiary">sync</span>
          <span>Auto-synced</span>
        </div>
      </div>

      {/* Activity List */}
      <div className="p-5 sm:p-6 flex flex-col gap-4 sm:gap-5">
        {activities.map((act) => (
          <div key={act.id} className="flex items-start gap-3 sm:gap-4">
            <div
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${act.iconBgClass} ${act.iconColorClass} flex items-center justify-center shrink-0 border border-border`}
            >
              <span className="material-symbols-outlined text-[18px] sm:text-[20px]">{act.icon}</span>
            </div>
            <div className="flex flex-col flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2 flex-wrap sm:flex-nowrap">
                <span className="text-xs sm:text-[14px] font-headline-sm font-semibold text-on-surface truncate">
                  {act.title}
                </span>
                <span className="text-[11px] sm:text-[12px] text-outline font-label-sm whitespace-nowrap">
                  {act.timeAgo}
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-on-surface-variant mt-0.5 break-words">
                {act.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
