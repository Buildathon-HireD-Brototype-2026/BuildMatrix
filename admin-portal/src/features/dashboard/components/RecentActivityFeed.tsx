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
    iconBgClass: 'bg-primary/10 text-primary border-primary/20',
    iconColorClass: '',
    metaHighlight: '₹42,180',
  },
  {
    id: 'act-2',
    title: 'Driver assigned',
    description: 'Rohith Kumar assigned to Order #ORD-8812.',
    timeAgo: '45 mins ago',
    icon: 'person_pin',
    iconBgClass: 'bg-primary/10 text-primary border-primary/20',
    iconColorClass: '',
  },
  {
    id: 'act-3',
    title: 'Trip in transit',
    description: 'Trip #TRP-4092 dispatched from Kannur Port by driver Marcus Chen.',
    timeAgo: '58 mins ago',
    icon: 'departure_board',
    iconBgClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',
    iconColorClass: '',
    metaHighlight: 'Live Tracking',
  },
  {
    id: 'act-4',
    title: 'Trip completed with OTP',
    description: 'Trip #TRP-4067 safely delivered at Kochi Distribution Center.',
    timeAgo: '1 hour ago',
    icon: 'check_circle',
    iconBgClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    iconColorClass: '',
    metaHighlight: 'OTP Verified',
  },
  {
    id: 'act-5',
    title: 'New order created',
    description: 'Apex Logistics logged freight request #ORD-8821 (Kannur → Kozhikode route).',
    timeAgo: '2 hours ago',
    icon: 'add_box',
    iconBgClass: 'bg-surface-container-high text-on-surface-variant border-border',
    iconColorClass: '',
    metaHighlight: 'Awaiting Review',
  },
];

export const RecentActivityFeed: React.FC<RecentActivityFeedProps> = ({
  activities = DEFAULT_ACTIVITIES,
}) => {
  const displayActivities = activities.length > 0 ? activities : DEFAULT_ACTIVITIES;

  return (
    <div className="bg-surface-container rounded-2xl shadow-xs border border-border overflow-hidden flex flex-col min-w-0">
      {/* Header */}
      <div className="p-4 sm:p-6 pb-3 sm:pb-4 flex items-center justify-between border-b border-border gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex flex-col min-w-0">
          <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
            Recent Operations Activity
          </h2>
          <p className="text-xs sm:text-[13px] text-on-surface-variant mt-0.5">
            Real-time feed of dispatches, OTP closures, driver assignments, and statement verifications
          </p>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-high border border-border text-on-surface-variant text-[11px] font-medium shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Telemetry Live</span>
        </div>
      </div>

      {/* Activity List */}
      <div className="p-3.5 sm:p-6 flex flex-col gap-2.5 sm:gap-3">
        {displayActivities.map((act) => (
          <div
            key={act.id}
            className="flex items-start gap-3 sm:gap-4 p-2.5 sm:p-3 rounded-xl hover:bg-surface-container-high/60 transition-colors duration-150 border border-transparent hover:border-border/60"
          >
            <div
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${act.iconBgClass} ${act.iconColorClass} flex items-center justify-center shrink-0 border shadow-xs`}
            >
              <span className="material-symbols-outlined text-[18px] sm:text-[20px]">{act.icon}</span>
            </div>
            <div className="flex flex-col flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs sm:text-[14px] font-headline-sm font-semibold text-on-surface truncate">
                    {act.title}
                  </span>
                  {act.metaHighlight && (
                    <span className="inline-flex items-center px-1.5 py-0.2 rounded-md bg-surface-container-high border border-border text-[10px] font-semibold text-on-surface-variant shrink-0">
                      {act.metaHighlight}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-outline font-telemetry-num shrink-0">
                  {act.timeAgo}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed line-clamp-2">
                {act.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
