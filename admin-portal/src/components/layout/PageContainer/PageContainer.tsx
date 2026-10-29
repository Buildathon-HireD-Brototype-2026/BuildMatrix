import React, { ReactNode } from 'react';

export interface PageContainerProps {
  children: ReactNode;
  className?: string;
  maxWidthClass?: string;
}

export const PageContainer: React.FC<PageContainerProps> = ({
  children,
  className = '',
  maxWidthClass = 'w-full max-w-full',
}) => {
  return (
    <div
      className={`w-full min-h-[calc(100vh-4rem)] bg-background py-4 px-3 sm:py-6 sm:px-6 lg:py-6 lg:px-8 flex flex-col items-center min-w-0 ${className}`}
    >
      <div className={`w-full ${maxWidthClass} flex flex-col gap-4 sm:gap-6 min-w-0`}>
        {children}
      </div>
    </div>
  );
};
