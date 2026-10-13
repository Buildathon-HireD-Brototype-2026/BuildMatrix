import React, { ReactNode } from 'react';

export interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: string;
  iconContainerClass?: string;
  iconColorClass?: string;
  trendBadge?: ReactNode;
  isTelemetryNum?: boolean;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  iconContainerClass = 'bg-primary-container text-on-primary-container',
  trendBadge,
  isTelemetryNum = false,
}) => {
  return (
    <div className="bg-surface-container rounded-2xl p-5 sm:p-6 shadow-sm border border-border flex flex-col justify-between transition-colors hover:bg-surface-container-high/60">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col min-w-0">
          <span className="font-label-md text-on-surface-variant font-medium text-xs sm:text-[13px] truncate">
            {title}
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span
              className={`text-2xl sm:text-[34px] leading-none font-headline-xl font-bold tracking-tight text-on-surface ${
                isTelemetryNum ? 'font-telemetry-num' : ''
              }`}
            >
              {value}
            </span>
          </div>
        </div>
        <div
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 ${iconContainerClass}`}
        >
          <span className="material-symbols-outlined text-[20px] sm:text-[24px]">{icon}</span>
        </div>
      </div>

      {(subtitle || trendBadge) && (
        <div className="flex items-center justify-between gap-2 mt-4 sm:mt-5 pt-3 border-t border-border flex-wrap sm:flex-nowrap">
          {subtitle && (
            <span className="text-xs sm:text-[13px] text-on-surface-variant font-normal truncate">
              {subtitle}
            </span>
          )}
          {trendBadge && <div className="shrink-0">{trendBadge}</div>}
        </div>
      )}
    </div>
  );
};
