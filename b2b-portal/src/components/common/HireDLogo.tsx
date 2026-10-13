import React from 'react';
import hiredLogoImg from '../../assets/logo/hired-logo.png';

export interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  badge?: string;
  showBadge?: boolean;
  framed?: boolean;
}

/**
 * HireD Brand Logo Component for B2B Portal
 */
export const HireDLogo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  badge = '',
  showBadge = false,
  framed = false,
}) => {
  const sizeMap = {
    sm: {
      imgH: 'h-6',
      wrapPadding: 'px-2 py-0.5',
      rounded: 'rounded-lg',
      badgeText: 'text-[9px] px-1.5 py-0.5',
    },
    md: {
      imgH: 'h-7.5',
      wrapPadding: 'px-2.5 py-1',
      rounded: 'rounded-xl',
      badgeText: 'text-[10px] px-2 py-0.5',
    },
    lg: {
      imgH: 'h-10 sm:h-11',
      wrapPadding: 'px-3.5 py-1.5',
      rounded: 'rounded-xl',
      badgeText: 'text-xs px-2.5 py-0.5',
    },
    xl: {
      imgH: 'h-12 sm:h-14',
      wrapPadding: 'px-4 py-2',
      rounded: 'rounded-2xl',
      badgeText: 'text-xs px-3 py-1',
    },
  };

  const config = sizeMap[size] || sizeMap.md;

  const imageElement = (
    <img
      src={hiredLogoImg}
      alt="HireD"
      className={`${config.imgH} w-auto object-contain max-w-none`}
      loading="eager"
    />
  );

  return (
    <div className={`portal-brand-logo-container flex items-center justify-center gap-2.5 select-none ${className}`}>
      {framed ? (
        <div
          className={`portal-logo-frame inline-flex items-center justify-center bg-white dark:bg-surface-container-high border border-border/80 dark:border-white/10 shadow-sm ${config.wrapPadding} ${config.rounded} transition-all duration-200`}
        >
          {imageElement}
        </div>
      ) : (
        imageElement
      )}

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
