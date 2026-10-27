import React, { ButtonHTMLAttributes, ReactNode } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'destructive' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  children?: ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  children,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-headline-sm font-semibold rounded-xl transition-all duration-150 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer border border-transparent active:scale-[0.98] shrink-0';

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'h-8 px-3 text-xs gap-1.5',
    md: 'h-10 px-4 text-xs sm:text-sm gap-2',
    lg: 'h-12 px-6 text-sm sm:text-base gap-2.5',
  };

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-gradient-to-r from-primary to-indigo-600 hover:from-primary/95 hover:to-indigo-500 text-white shadow-sm shadow-primary/25 hover:shadow-md hover:shadow-primary/30',
    secondary:
      'bg-surface-container hover:bg-surface-container-high text-on-surface border-border shadow-xs hover:border-border/80',
    outline:
      'bg-transparent border-border hover:bg-surface-container-high text-on-surface hover:border-primary/40',
    destructive:
      'bg-error-container hover:bg-error text-on-error-container hover:text-white border-border shadow-xs',
    ghost:
      'bg-transparent hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface',
  };

  return (
    <button
      className={cn(baseClasses, sizeClasses[size], variantClasses[variant], className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
      ) : leftIcon ? (
        <span className="inline-flex shrink-0 items-center justify-center">{leftIcon}</span>
      ) : null}
      <span className="truncate inline-flex items-center gap-1.5">{children}</span>
      {!isLoading && rightIcon ? (
        <span className="inline-flex shrink-0 items-center justify-center">{rightIcon}</span>
      ) : null}
    </button>
  );
};
