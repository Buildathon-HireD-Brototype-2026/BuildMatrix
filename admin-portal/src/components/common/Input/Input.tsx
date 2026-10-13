import { InputHTMLAttributes, forwardRef, ReactNode } from 'react';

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
          <label htmlFor={inputId} className="font-label-md text-label-md text-on-surface-variant">
            {label}
          </label>
        )}
        <div className="relative flex items-center w-full">
          {leftIcon && (
            <div className="absolute left-3 flex items-center pointer-events-none text-outline">
              {leftIcon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            className={`w-full h-10 bg-surface-container-high rounded-lg text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
              leftIcon ? 'pl-9' : 'px-3.5'
            } ${rightIcon ? 'pr-9' : 'px-3.5'} ${
              error ? 'border-error focus:border-error focus:ring-error' : ''
            } ${className}`}
            {...props}
          />
          {rightIcon && (
            <div className="absolute right-3 flex items-center text-outline">
              {rightIcon}
            </div>
          )}
        </div>
        {error ? (
          <span className="font-label-sm text-label-sm text-error">{error}</span>
        ) : helperText ? (
          <span className="font-label-sm text-label-sm text-on-surface-variant">{helperText}</span>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
