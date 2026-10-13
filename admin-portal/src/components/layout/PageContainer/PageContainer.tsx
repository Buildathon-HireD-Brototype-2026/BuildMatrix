import React, { ReactNode } from 'react';

export interface PageContainerProps {
  children: ReactNode;
  className?: string;
  maxWidthClass?: string;
}

export const PageContainer: React.FC<PageContainerProps> = ({
  children,
  className = '',
  maxWidthClass = 'max-w-[1240px]',
}) => {
  return (
    <div
      className={`w-full min-h-screen bg-background py-4 px-3.5 sm:py-6 sm:px-6 lg:py-8 lg:px-10 flex flex-col items-center min-w-0 ${className}`}
    >
      <div className={`w-full ${maxWidthClass} flex flex-col gap-5 sm:gap-8 min-w-0`}>
        {children}
      </div>
    </div>
  );
};
