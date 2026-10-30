import { InputHTMLAttributes, forwardRef, ReactNode } from 'react';
import { twMerge } from 'tailwind-merge';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftIcon, rightIcon, className = '', id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label htmlFor={inputId} className="font-label-md text-xs sm:text-[13px] font-semibold text-on-surface-variant">
            {label}
          </label>
        )}
        <div className="relative flex items-center w-full">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-outline">
              {leftIcon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            className={twMerge(
              'w-full h-10 bg-surface-container rounded-xl text-on-surface placeholder:text-outline font-body-sm text-xs sm:text-sm transition-all border border-border shadow-xs focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 [color-scheme:inherit]',
              leftIcon ? 'pl-10' : 'pl-3.5',
              rightIcon ? 'pr-10' : 'pr-3.5',
              error ? 'border-error focus:border-error focus:ring-error/20' : '',
              className
            )}
            {...props}
          />
          {rightIcon && (
            <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-outline">
              {rightIcon}
            </div>
          )}
        </div>
        {error ? (
          <span className="font-label-sm text-[11px] font-medium text-error flex items-center gap-1">
            <span className="material-symbols-outlined text-[13px]">error</span>
            {error}
          </span>
        ) : helperText ? (
          <span className="font-label-sm text-[11px] text-on-surface-variant">{helperText}</span>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
