import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../Sidebar';
import { Navbar } from '../Navbar';

export interface AdminLayoutProps {
  children?: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showLoginToast, setShowLoginToast] = useState(false);
  const [isToastVisible, setIsToastVisible] = useState(false);
  const location = useLocation();

  const dismissToast = React.useCallback(() => {
    setIsToastVisible(false);
    setTimeout(() => {
      setShowLoginToast(false);
    }, 400);
  }, []);

  useEffect(() => {
    const hasLoginFlag =
      sessionStorage.getItem('show_login_toast') === 'true' || Boolean(location.state?.loginSuccess);

    if (hasLoginFlag) {
      sessionStorage.removeItem('show_login_toast');
      setShowLoginToast(true);
      const enterTimer = requestAnimationFrame(() => {
        setIsToastVisible(true);
      });
      if (location.state?.loginSuccess) {
        window.history.replaceState({}, document.title);
      }
      return () => cancelAnimationFrame(enterTimer);
    }
  }, [location.state]);

  // Auto-dismiss the success popup after 2.5 seconds
  useEffect(() => {
    if (showLoginToast && isToastVisible) {
      const timer = setTimeout(() => {
        dismissToast();
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [showLoginToast, isToastVisible, dismissToast]);

  return (
    <div className="min-h-screen bg-background text-on-surface flex overflow-x-hidden relative">
      {/* Top Center Success Toast Notification */}
      {showLoginToast && (
        <div
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-[100] max-w-sm sm:max-w-md w-[calc(100%-2rem)] sm:w-auto px-4 sm:px-5 py-3 rounded-2xl bg-surface-container/95 dark:bg-surface-container-high/95 backdrop-blur-md border border-emerald-500/40 text-on-surface shadow-2xl flex items-center gap-3.5 transition-all duration-400 ease-out transform ${
            isToastVisible
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 -translate-y-5 scale-95 pointer-events-none'
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0 shadow-sm">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div className="flex flex-col min-w-0 pr-1">
            <span className="text-xs sm:text-sm font-bold text-on-surface leading-snug">
              Login Successful
            </span>
            <span className="text-[11px] sm:text-xs text-on-surface-variant leading-snug truncate">
              Welcome back to Command Center
            </span>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            className="p-1 rounded-lg text-outline hover:text-on-surface transition-colors ml-auto cursor-pointer"
            aria-label="Dismiss notification"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Sidebar Navigation */}
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 pl-0 transition-[padding] duration-200">
        {/* Top App Navbar */}
        <Navbar
          isSidebarOpen={isSidebarOpen}
          onMenuToggle={() => setIsSidebarOpen((prev) => !prev)}
        />

        {/* Routed Page Container */}
        <main className="w-full pt-16 bg-background min-h-screen min-w-0">
          {children || <Outlet />}
        </main>
      </div>
    </div>
  );
};
