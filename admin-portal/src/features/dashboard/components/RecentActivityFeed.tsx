import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ActivityEvent } from '../types';

export interface RecentActivityFeedProps {
  activities?: ActivityEvent[];
  maxItems?: number;
  showAuditLink?: boolean;
}

type ActivityCategory = 'all' | 'statement' | 'trip' | 'order';

const DEFAULT_ACTIVITIES: ActivityEvent[] = [
  {
    id: 'act-1',
    title: 'Monthly statement published',
    description: 'Statement #STM-2026-10 for Apex Logistics (₹42,180) ready for settlement.',
    timeAgo: '18 mins ago',
    icon: 'receipt_long',
    iconBgClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    iconColorClass: 'text-emerald-500',
    metaHighlight: 'PUBLISHED',
    metaBadgeVariant: 'success',
    linkTo: '/admin/monthly-statements',
    actionLabel: 'View Statement',
    category: 'statement',
  },
  {
    id: 'act-2',
    title: 'Driver assigned to trip',
    description: 'Rohith Kumar assigned to Order #ORD-8812 (Apex Logistics).',
    timeAgo: '45 mins ago',
    icon: 'person_pin',
    iconBgClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
    iconColorClass: 'text-sky-500',
    metaHighlight: 'ASSIGNED',
    metaBadgeVariant: 'info',
    linkTo: '/admin/trips',
    actionLabel: 'View Assignment',
    category: 'driver',
  },
  {
    id: 'act-3',
    title: 'Trip in transit',
    description: 'Trip #TRP-4092 dispatched (Kannur Port → Kozhikode) by driver Marcus Chen.',
    timeAgo: '58 mins ago',
    icon: 'departure_board',
    iconBgClass: 'bg-primary-container text-on-primary-container border-primary/20',
    iconColorClass: 'text-primary',
    metaHighlight: 'LIVE TRACKING',
    metaBadgeVariant: 'primary',
    linkTo: '/admin/trips',
    actionLabel: 'Track Trip',
    category: 'trip',
  },
  {
    id: 'act-4',
    title: 'Trip closed with OTP',
    description: 'Trip #TRP-4067 safely delivered at Kochi Distribution Center.',
    timeAgo: '1 hour ago',
    icon: 'check_circle',
    iconBgClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    iconColorClass: 'text-emerald-500',
    metaHighlight: 'OTP VERIFIED',
    metaBadgeVariant: 'success',
    linkTo: '/admin/trips',
    actionLabel: 'View Trip Details',
    category: 'trip',
  },
];

export const RecentActivityFeed: React.FC<RecentActivityFeedProps> = ({
  activities = DEFAULT_ACTIVITIES,
  maxItems = 4,
  showAuditLink = true,
}) => {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState<ActivityCategory>('all');

  const rawActivities = activities.length > 0 ? activities : DEFAULT_ACTIVITIES;

  // Filter activities by category
  const filteredActivities = rawActivities.filter((act) => {
    if (activeCategory === 'all') return true;
    if (activeCategory === 'trip') return act.category === 'trip' || act.category === 'driver';
    return act.category === activeCategory;
  });

  // Keep dashboard view compact and scannable
  const displayedActivities = filteredActivities.slice(0, maxItems);

  const getBadgeStyle = (meta?: string, variant?: string) => {
    const text = (meta || '').toUpperCase();
    if (variant === 'success' || text.includes('PUBLISHED') || text.includes('VERIFIED') || text.includes('COMPLETED') || text.includes('ACCEPTED')) {
      return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
    }
    if (variant === 'warning' || text.includes('DRAFT') || text.includes('AWAITING') || text.includes('PENDING') || text.includes('DECLINED')) {
      return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30';
    }
    if (variant === 'info' || text.includes('ASSIGNED')) {
      return 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30';
    }
    if (variant === 'primary' || text.includes('LIVE') || text.includes('TRANSIT')) {
      return 'bg-primary/15 text-primary border-primary/30';
    }
    return 'bg-surface-container-high text-on-surface-variant border-border';
  };

  const counts = {
    all: rawActivities.length,
    statement: rawActivities.filter((a) => a.category === 'statement').length,
    trip: rawActivities.filter((a) => a.category === 'trip' || a.category === 'driver').length,
    order: rawActivities.filter((a) => a.category === 'order').length,
  };

  const handleItemClick = (act: ActivityEvent) => {
    if (act.linkTo) {
      navigate(act.linkTo);
    }
  };

  return (
    <div className="bg-surface-container rounded-2xl shadow-xs border border-border overflow-hidden flex flex-col min-w-0 transition-all duration-200">
      {/* Header */}
      <div className="p-4 sm:p-5 pb-3 sm:pb-3.5 flex flex-col gap-3 border-b border-border">
        <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-[17px] font-headline-sm font-semibold text-on-surface">
                Recent Operations Activity
              </h2>
              <span className="font-telemetry-num text-xs font-semibold px-2 py-0.5 rounded-full bg-surface-container-high border border-border text-on-surface-variant">
                {rawActivities.length} Events
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Live operational stream of dispatches, OTP closures, driver assignments, and statement verifications
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-high border border-border text-on-surface-variant text-[11px] font-medium shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Telemetry</span>
            </div>

            {showAuditLink && (
              <button
                type="button"
                onClick={() => navigate('/admin/audit-logs')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-border text-on-surface text-xs font-semibold shadow-xs hover:border-primary/40 transition-all cursor-pointer"
                title="Open comprehensive operations audit log & event trail"
              >
                <span className="material-symbols-outlined text-[16px] text-primary">manage_search</span>
                <span>Audit Log</span>
                <span className="material-symbols-outlined text-[14px] text-on-surface-variant">arrow_forward</span>
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {[
            { id: 'all', label: 'All Activities', count: counts.all, icon: 'hub' },
            { id: 'statement', label: 'Monthly Statements', count: counts.statement, icon: 'receipt_long' },
            { id: 'trip', label: 'Trips & Fleet', count: counts.trip, icon: 'local_shipping' },
            { id: 'order', label: 'Freight Orders', count: counts.order, icon: 'assignment' },
          ].map((tab) => {
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id as ActivityCategory)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold transition-all duration-150 shrink-0 select-none cursor-pointer ${
                  isActive
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface border border-border/70'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">{tab.icon}</span>
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    isActive ? 'bg-white/25 text-white' : 'bg-surface-container-highest text-outline'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Activity List Stream - Clean, compact preview */}
      <div className="p-3 sm:p-4 flex flex-col gap-1.5 relative">
        {displayedActivities.length === 0 ? (
          <div className="py-8 px-4 flex flex-col items-center justify-center text-center">
            <div className="w-10 h-10 rounded-2xl bg-surface-container-high border border-border flex items-center justify-center text-on-surface-variant mb-2">
              <span className="material-symbols-outlined text-[20px]">filter_list_off</span>
            </div>
            <p className="text-xs font-semibold text-on-surface">No activities in this category</p>
            <p className="text-[11px] text-on-surface-variant mt-0.5 max-w-xs">
              No matching operations events found for the selected filter.
            </p>
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className="mt-2.5 px-3 py-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Reset to All Activities
            </button>
          </div>
        ) : (
          displayedActivities.map((act, idx) => {
            const hasLink = Boolean(act.linkTo);
            const isLast = idx === displayedActivities.length - 1;

            return (
              <div
                key={act.id}
                onClick={() => handleItemClick(act)}
                className={`group relative flex items-start gap-3 p-2.5 sm:p-3 rounded-xl transition-all duration-150 border border-transparent ${
                  hasLink
                    ? 'hover:bg-surface-container-high/70 hover:border-border hover:shadow-xs cursor-pointer'
                    : 'hover:bg-surface-container-high/40'
                }`}
                title={hasLink ? `Click to ${act.actionLabel || 'inspect record'}` : undefined}
              >
                {/* Left Timeline Icon Node */}
                <div className="relative flex flex-col items-center shrink-0">
                  <div
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${act.iconBgClass} ${act.iconColorClass} flex items-center justify-center shrink-0 border shadow-2xs group-hover:scale-105 transition-transform duration-150`}
                  >
                    <span className="material-symbols-outlined text-[17px] sm:text-[18px]">
                      {act.icon}
                    </span>
                  </div>
                  {/* Vertical connecting line */}
                  {!isLast && (
                    <span className="w-px flex-1 bg-border/40 my-1 group-hover:bg-primary/30 transition-colors" />
                  )}
                </div>

                {/* Content Details */}
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      <span className="text-xs sm:text-[13px] font-headline-sm font-semibold text-on-surface group-hover:text-primary transition-colors truncate">
                        {act.title}
                      </span>
                      {act.metaHighlight && (
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[9px] font-bold border tracking-wide shrink-0 ${getBadgeStyle(
                            act.metaHighlight,
                            act.metaBadgeVariant
                          )}`}
                        >
                          {act.metaHighlight}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="text-[11px] text-outline font-telemetry-num shrink-0 hover:text-on-surface transition-colors cursor-help"
                        title={act.timestamp ? new Date(act.timestamp).toLocaleString() : undefined}
                      >
                        {act.timeAgo}
                      </span>
                      {hasLink && (
                        <span className="text-primary opacity-0 group-hover:opacity-100 transition-all duration-150 flex items-center gap-0.5 text-xs font-semibold shrink-0">
                          <span className="hidden sm:inline text-[11px]">
                            {act.actionLabel || 'View'}
                          </span>
                          <span className="material-symbols-outlined text-[15px] group-hover:translate-x-0.5 transition-transform">
                            arrow_forward
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-on-surface-variant mt-0.5 leading-snug line-clamp-1">
                    {act.description}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer info & redirection bar */}
      <div className="px-4 py-2.5 bg-surface-container-low/60 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-on-surface-variant">
        <div className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[15px] text-outline">history</span>
          <span>
            Showing {Math.min(displayedActivities.length, maxItems)} of {rawActivities.length} recent events
          </span>
        </div>

        {showAuditLink && (
          <button
            type="button"
            onClick={() => navigate('/admin/audit-logs')}
            className="inline-flex items-center gap-1 font-semibold text-primary hover:text-primary/80 transition-colors cursor-pointer self-start sm:self-auto text-xs"
          >
            <span>View Full Audit Log</span>
            <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
          </button>
        )}
      </div>
    </div>
  );
};
