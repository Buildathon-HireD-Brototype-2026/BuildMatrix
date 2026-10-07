import React from 'react';
import hiredLogoImg from '../../assets/logo/hired-logo.png';

export interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  badge?: string;
  showBadge?: boolean;
}

/**
 * HireD Brand Logo Component for B2B Portal
 * Formatted to match the official HireD Driver Portal logo layout:
 * Elegant rounded frame container, subtle border, polished surface, and crisp brand graphic.
 */
export const HireDLogo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  badge = 'B2B',
  showBadge = true,
}) => {
  const sizeMap = {
    sm: {
      imgH: 'h-4 sm:h-5',
      wrapPadding: 'px-2 py-0.5',
      rounded: 'rounded-lg',
      badgeText: 'text-[10px] px-1.5 py-0.5',
    },
    md: {
      imgH: 'h-6 sm:h-6.5',
      wrapPadding: 'px-2.5 py-1',
      rounded: 'rounded-xl',
      badgeText: 'text-[11px] px-2 py-0.5',
    },
    lg: {
      imgH: 'h-8 sm:h-9',
      wrapPadding: 'px-3.5 py-1.5',
      rounded: 'rounded-xl',
      badgeText: 'text-xs px-2.5 py-0.5',
    },
    xl: {
      imgH: 'h-10 sm:h-11',
      wrapPadding: 'px-4 py-2',
      rounded: 'rounded-2xl',
      badgeText: 'text-xs px-3 py-1',
    },
  };

  const config = sizeMap[size] || sizeMap.md;

  return (
    <div className={`portal-brand-logo-container inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Official Driver-Portal Logo Frame: Rounded sides, 1px border, high-contrast surface */}
      <div
        className={`portal-logo-frame inline-flex items-center justify-center bg-white dark:bg-surface-container-high border border-border/80 dark:border-white/10 shadow-sm ${config.wrapPadding} ${config.rounded} transition-all duration-200`}
      >
        <img
          src={hiredLogoImg}
          alt="HireD"
          className={`${config.imgH} w-auto object-contain max-w-none`}
          loading="eager"
        />
      </div>

      {showBadge && badge && (
        <span
          className={`portal-logo-badge brand-badge rounded-full bg-primary-container text-on-primary-container font-label-sm ${config.badgeText} tracking-wider uppercase font-bold border border-primary/20 shadow-xs`}
        >
          {badge}
        </span>
      )}
    </div>
  );
};
