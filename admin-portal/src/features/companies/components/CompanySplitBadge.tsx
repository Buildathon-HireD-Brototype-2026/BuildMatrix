import React from 'react';

export interface CompanySplitBadgeProps {
  driverShare: number;
  companyShare: number;
  showBar?: boolean;
  className?: string;
}

export const CompanySplitBadge: React.FC<CompanySplitBadgeProps> = ({
  driverShare = 30,
  companyShare = 70,
  showBar = false,
  className = '',
}) => {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-center gap-2 font-mono text-xs">
        <span className="inline-flex items-center gap-1 text-primary font-semibold">
          <span className="material-symbols-outlined text-[14px]">person</span>
          {driverShare}%
        </span>
        <span className="text-outline text-[11px]">/</span>
        <span className="inline-flex items-center gap-1 text-secondary font-semibold">
          <span className="material-symbols-outlined text-[14px]">corporate_fare</span>
          {companyShare}%
        </span>
      </div>

      {showBar && (
        <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden flex">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${driverShare}%` }}
            title={`Driver: ${driverShare}%`}
          />
          <div
            className="h-full bg-secondary transition-all duration-300"
            style={{ width: `${companyShare}%` }}
            title={`Platform: ${companyShare}%`}
          />
        </div>
      )}
    </div>
  );
};
