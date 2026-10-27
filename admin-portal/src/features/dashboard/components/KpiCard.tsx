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
    <div className="bg-surface-container rounded-2xl p-4 sm:p-5 shadow-xs border border-border flex flex-col justify-between hover-lift transition-all duration-200 hover:border-primary/30 hover:bg-surface-container-high/70 group relative overflow-hidden">
      {/* Subtle top edge gradient bar on hover */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-primary/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

      <div>
        {/* Top Header: Title & Icon */}
        <div className="flex items-start justify-between gap-3">
          <span className="font-label-md text-on-surface-variant font-semibold text-xs sm:text-[13px] leading-tight">
            {title}
          </span>
          <div
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs transition-transform duration-200 group-hover:scale-105 border border-border/40 ${iconContainerClass}`}
          >
            <span className="material-symbols-outlined text-[19px] sm:text-[22px]">{icon}</span>
          </div>
        </div>

        {/* Primary Metric Value & Status Pill Badge */}
        <div className="flex items-center flex-wrap gap-2.5 mt-2.5 sm:mt-3">
          <span
            className={`text-2xl sm:text-[32px] leading-none font-headline-xl font-bold tracking-tight text-on-surface ${
              isTelemetryNum ? 'font-telemetry-num' : ''
            }`}
          >
            {value}
          </span>
          {trendBadge && <div className="shrink-0">{trendBadge}</div>}
        </div>
      </div>

      {/* Untruncated Subtitle Footer */}
      {subtitle && (
        <div className="mt-4 pt-2.5 border-t border-border/50">
          <span className="text-[11px] sm:text-xs text-on-surface-variant font-normal leading-relaxed block">
            {subtitle}
          </span>
        </div>
      )}
    </div>
  );
};
