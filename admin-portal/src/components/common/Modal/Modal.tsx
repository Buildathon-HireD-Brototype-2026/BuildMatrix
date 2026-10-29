import React, { ReactNode, useEffect } from 'react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  titleIcon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl';
  bodyClassName?: string;
  zIndex?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  titleIcon,
  children,
  footer,
  maxWidth = 'md',
  bodyClassName,
  zIndex = 'z-50',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      const remainingModals = document.querySelectorAll('[data-modal-container]');
      if (remainingModals.length <= 1) {
        document.body.style.overflow = '';
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClasses: Record<string, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
    '5xl': 'max-w-5xl',
  };

  return (
    <div
      data-modal-container
      className={`fixed inset-0 ${zIndex} flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150`}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog Box */}
      <div
        className={`relative w-full ${maxWidthClasses[maxWidth]} bg-surface-container dark:bg-surface-container-high rounded-2xl border border-border shadow-2xl overflow-hidden flex flex-col z-10 transition-all max-h-[90vh] animate-modal-in`}
      >
        {/* Header */}
        {(title || subtitle) && (
          <div className="p-4 sm:p-5 pb-3 sm:pb-4 flex items-start justify-between border-b border-border bg-surface-container-low shrink-0">
            <div className="min-w-0 pr-2 flex items-start gap-3">
              {titleIcon && <div className="mt-0.5 shrink-0">{titleIcon}</div>}
              <div className="min-w-0">
                {title && (
                  <h3 className="font-headline-sm text-base sm:text-headline-sm text-on-surface font-semibold truncate">
                    {title}
                  </h3>
                )}
                {subtitle && (
                  <p className="font-body-sm text-xs text-on-surface-variant mt-0.5 break-words">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer shrink-0 border border-border/40"
              aria-label="Close modal"
            >
              <span className="material-symbols-outlined text-[19px]">close</span>
            </button>
          </div>
        )}

        {/* Body */}
        <div
          className={`flex-1 overflow-y-auto ${
            bodyClassName || 'p-4 sm:p-6 text-on-surface font-body-md text-xs sm:text-body-md'
          } scrollbar-thin`}
        >
          {children}
        </div>

        {/* Optional Footer */}
        {footer && (
          <div className="p-3.5 sm:p-4 bg-surface-container-low border-t border-border shrink-0 flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
