import React from 'react';
import { TripStatusSummaryItem } from '../../../types/dashboard.types';

export interface TripStatusCardProps {
  items?: TripStatusSummaryItem[];
  totalRecorded?: number;
}

const DEFAULT_TRIP_SUMMARY: TripStatusSummaryItem[] = [
  {
    label: 'Active Dispatches',
    count: 48,
    percent: 29,
    colorClass: 'bg-primary',
    dotColorClass: 'bg-primary',
  },
  {
    label: 'Scheduled',
    count: 22,
    percent: 13,
    colorClass: 'bg-secondary',
    dotColorClass: 'bg-secondary',
  },
  {
    label: 'Completed',
    count: 84,
    percent: 51,
    colorClass: 'bg-tertiary',
    dotColorClass: 'bg-tertiary',
  },
  {
    label: 'Delayed / Exceptions',
    count: 4,
    percent: 3,
    colorClass: 'bg-error',
    dotColorClass: 'bg-error',
  },
  {
    label: 'Unassigned',
    count: 6,
    percent: 4,
    colorClass: 'bg-outline',
    dotColorClass: 'bg-outline',
  },
];

export const TripStatusCard: React.FC<TripStatusCardProps> = ({
  items = DEFAULT_TRIP_SUMMARY,
  totalRecorded = 164,
}) => {
  return (
    <div className="bg-surface-container rounded-2xl p-5 sm:p-6 shadow-sm border border-border flex flex-col justify-between gap-5 min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex flex-col min-w-0">
          <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
            Trip Status
          </h2>
          <p className="text-xs sm:text-[13px] text-on-surface-variant mt-0.5">
            Fleet operational distribution and progression breakdown
          </p>
        </div>
        <span className="font-telemetry-num font-semibold text-on-surface text-xs sm:text-[14px] bg-surface-container-high border border-border px-2.5 py-1 rounded-lg shrink-0">
          {totalRecorded} Recorded
        </span>
      </div>

      {/* Telemetry Breakdown Rows */}
      <div className="flex flex-col gap-3">
        {items.map((item) => (
          <div key={item.label} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs sm:text-[13px]">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-2 h-2 rounded-full ${item.dotColorClass} shrink-0`} />
                <span className="text-on-surface font-medium truncate">{item.label}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0 ml-2">
                <span
                  className={`font-telemetry-num font-semibold ${
                    item.colorClass.includes('error') ? 'text-error' : 'text-on-surface'
                  }`}
                >
                  {item.count}
                </span>
                <span className="text-on-surface-variant text-[11px] sm:text-[12px] w-8 sm:w-10 text-right">
                  {item.percent}%
                </span>
              </div>
            </div>
            <div className="w-full bg-surface-container-high rounded-full h-1.5 overflow-hidden">
              <div
                className={`${item.colorClass} h-1.5 rounded-full`}
                style={{ width: `${item.percent}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
