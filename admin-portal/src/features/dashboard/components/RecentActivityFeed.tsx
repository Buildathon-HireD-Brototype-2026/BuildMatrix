import React from 'react';
import { ActivityEvent } from '../types';

export interface RecentActivityFeedProps {
  activities?: ActivityEvent[];
}

const DEFAULT_ACTIVITIES: ActivityEvent[] = [
  {
    id: 'act-1',
    title: 'Monthly statement generated',
    description: 'Statement #STM-2026-10 for Apex Logistics (₹42,180) automatically generated.',
    timeAgo: '18 mins ago',
    icon: 'receipt',
    iconBgClass: 'bg-primary-container text-on-primary-container',
    iconColorClass: '',
    metaHighlight: '₹42,180',
  },
  {
    id: 'act-2',
    title: 'Driver assigned',
    description: 'Rohith Kumar assigned to Order #ORD-8812.',
    timeAgo: '45 mins ago',
    icon: 'person_pin',
    iconBgClass: 'bg-primary-container text-on-primary-container',
    iconColorClass: '',
  },
  {
    id: 'act-3',
    title: 'Trip in transit',
    description: 'Trip #TRP-4092 dispatched from Kannur Port by driver Marcus Chen.',
    timeAgo: '58 mins ago',
    icon: 'departure_board',
    iconBgClass: 'bg-secondary-container text-on-secondary-container',
    iconColorClass: '',
    metaHighlight: 'Live Tracking',
  },
  {
    id: 'act-4',
    title: 'Trip completed with OTP',
    description: 'Trip #TRP-4067 safely delivered at Kochi Distribution Center.',
    timeAgo: '1 hour ago',
    icon: 'check_circle',
    iconBgClass: 'bg-tertiary-container text-on-tertiary-container',
    iconColorClass: '',
    metaHighlight: 'OTP Verified',
  },
  {
    id: 'act-5',
    title: 'New order created',
    description: 'Apex Logistics logged freight request #ORD-8821 (Kannur → Kozhikode route).',
    timeAgo: '2 hours ago',
    icon: 'add_box',
    iconBgClass: 'bg-surface-container-high text-on-surface-variant',
    iconColorClass: '',
    metaHighlight: 'Awaiting Review',
  },
];

export const RecentActivityFeed: React.FC<RecentActivityFeedProps> = ({
  activities = DEFAULT_ACTIVITIES,
}) => {
  const displayActivities = activities.length > 0 ? activities : DEFAULT_ACTIVITIES;

  return (
    <div className="bg-surface-container rounded-2xl shadow-sm border border-border overflow-hidden flex flex-col min-w-0">
      {/* Header */}
      <div className="p-5 sm:p-6 pb-4 flex items-center justify-between border-b border-border gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex flex-col min-w-0">
          <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
            Recent Operations Activity
          </h2>
          <p className="text-xs sm:text-[13px] text-on-surface-variant mt-0.5">
            Real-time feed of dispatches, OTP closures, driver assignments, and statement verifications
          </p>
        </div>
        <div className="flex items-center gap-2 text-on-surface-variant text-[11px] sm:text-[12px] shrink-0">
          <span className="material-symbols-outlined text-[16px] text-tertiary">sync</span>
          <span>Telemetry Live</span>
        </div>
      </div>

      {/* Activity List */}
      <div className="p-5 sm:p-6 flex flex-col gap-4 sm:gap-5">
        {displayActivities.map((act) => (
          <div key={act.id} className="flex items-start gap-3 sm:gap-4">
            <div
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${act.iconBgClass} ${act.iconColorClass} flex items-center justify-center shrink-0 border border-border`}
            >
              <span className="material-symbols-outlined text-[18px] sm:text-[20px]">{act.icon}</span>
            </div>
            <div className="flex flex-col flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-[14px] font-headline-sm font-semibold text-on-surface truncate">
                    {act.title}
                  </span>
                  {act.metaHighlight && (
                    <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-surface-container-high border border-border text-[10px] font-medium text-on-surface-variant">
                      {act.metaHighlight}
                    </span>
                  )}
                </div>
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
