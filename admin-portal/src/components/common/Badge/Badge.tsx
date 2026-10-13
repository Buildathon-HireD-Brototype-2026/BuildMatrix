import React, { ReactNode } from 'react';

export type BadgeVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'success'
  | 'warning'
  | 'error'
  | 'neutral'
  | 'live';

export interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  pulseDot?: boolean;
  children: ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  dot = false,
  pulseDot = false,
  children,
  className = '',
}) => {
  const variantStyles: Record<BadgeVariant, { container: string; dot: string }> = {
    primary: {
      container: 'bg-primary-container text-on-primary-container border border-primary/20',
      dot: 'bg-primary',
    },
    secondary: {
      container: 'bg-secondary-container text-on-secondary-container border border-secondary/20',
      dot: 'bg-secondary',
    },
    tertiary: {
      container: 'bg-tertiary-container text-on-tertiary-container border border-tertiary/20',
      dot: 'bg-tertiary',
    },
    success: {
      container: 'bg-tertiary-container text-on-tertiary-container border border-tertiary/20',
      dot: 'bg-tertiary',
    },
    warning: {
      container: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20',
      dot: 'bg-amber-500 dark:bg-amber-400',
    },
    error: {
      container: 'bg-error-container text-on-error-container border border-error/20',
      dot: 'bg-error',
    },
    neutral: {
      container: 'bg-surface-container-high text-on-surface-variant border border-border',
      dot: 'bg-outline',
    },
    live: {
      container: 'bg-surface-container text-tertiary border border-border',
      dot: 'bg-tertiary',
    },
  };

  const style = variantStyles[variant] || variantStyles.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label-sm text-[11px] font-semibold tracking-wide select-none ${style.container} ${className}`}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot} ${
            pulseDot ? 'animate-pulse' : ''
          }`}
        />
      )}
      <span>{children}</span>
    </span>
  );
};
