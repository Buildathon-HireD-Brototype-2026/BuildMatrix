import React from 'react';

export interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const HireDLogo: React.FC<LogoProps> = ({ className = '', size = 'md' }) => {
  const sizeClasses = {
    sm: 'h-6 text-sm',
    md: 'h-8 text-base',
    lg: 'h-10 text-lg',
  };

  return (
    <div className={`flex items-center gap-2 select-none ${className}`}>
      <div
        className={`${sizeClasses[size]} aspect-square rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white font-bold shadow-md`}
      >
        H
      </div>
      <span className="font-headline-sm font-bold tracking-tight text-on-surface">HireD</span>
      <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm text-[11px] tracking-wider uppercase font-semibold">
        OPS
      </span>
    </div>
  );
};
