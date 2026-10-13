import React, { ReactNode } from 'react';

export interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'inbox',
  title,
  description,
  action,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center p-6 sm:p-12 text-center bg-surface-container rounded-2xl border border-border ${className}`}
    >
      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-primary-container text-on-primary-container flex items-center justify-center mb-4 border border-border">
        <span className="material-symbols-outlined text-[24px] sm:text-[28px]">{icon}</span>
      </div>
      <h3 className="font-headline-sm text-base sm:text-headline-sm text-on-surface font-semibold">
        {title}
      </h3>
      {description && (
        <p className="font-body-md text-xs sm:text-body-md text-on-surface-variant max-w-sm mt-1.5 mb-5 sm:mb-6">
          {description}
        </p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
};
