import React, { ReactNode, useEffect } from 'react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'md',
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
      document.body.style.overflow = '';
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
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog Box */}
      <div
        className={`relative w-full ${maxWidthClasses[maxWidth]} bg-surface-container rounded-2xl border border-border shadow-2xl overflow-hidden flex flex-col z-10 transition-all max-h-[90vh]`}
      >
        {/* Header */}
        {(title || subtitle) && (
          <div className="p-4 sm:p-5 pb-3 sm:pb-4 flex items-start justify-between border-b border-border">
            <div className="min-w-0 pr-2">
              {title && (
                <h3 className="font-headline-sm text-base sm:text-headline-sm text-on-surface font-semibold truncate">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="font-body-sm text-xs sm:text-body-sm text-on-surface-variant mt-0.5 break-words">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Close modal"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        )}

        {/* Body */}
        <div className="p-4 sm:p-6 text-on-surface font-body-md text-xs sm:text-body-md overflow-y-auto max-h-[65vh]">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="p-3 sm:p-4 px-4 sm:px-6 bg-surface-container-low border-t border-border flex items-center justify-end gap-2 sm:gap-3 flex-wrap">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
