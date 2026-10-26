import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { useTheme } from '../../../hooks/useTheme';

export interface NavbarProps {
  onSearch?: (query: string) => void;
  onMenuToggle?: () => void;
  isSidebarOpen?: boolean;
  className?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  onMenuToggle,
  className = '',
}) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [unreadCount, setUnreadCount] = useState(3);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 lg:left-64 right-0 h-16 bg-surface-container-low/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-border z-30 flex items-center justify-between px-4 sm:px-6 lg:px-space-lg transition-[left] duration-200 ${className}`}
    >
      {/* Left section: Hamburger button for mobile */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onMenuToggle}
          aria-label="Toggle navigation menu"
          className="lg:hidden flex items-center justify-center w-9 h-9 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer shrink-0 border border-border"
        >
          <span className="material-symbols-outlined text-[22px]">menu</span>
        </button>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2 sm:gap-space-md shrink-0 ml-auto">
        {/* Theme Toggle Button */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          className="flex items-center justify-center w-9 h-9 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer border border-border"
        >
          {theme === 'dark' ? (
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          ) : (
            <span className="material-symbols-outlined text-[20px] text-amber-500">light_mode</span>
          )}
        </button>

        {/* Notifications */}
        <div className="relative" ref={notificationsRef}>
          <button
            type="button"
            onClick={() => setIsNotificationsOpen((prev) => !prev)}
            aria-label="Notifications"
            className="flex items-center justify-center w-9 h-9 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors relative cursor-pointer border border-border"
          >
            <span className="material-symbols-outlined text-[20px]">notifications</span>
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-rose-600 dark:bg-rose-500 text-white font-bold text-[10px] leading-none ring-2 ring-surface-container-low select-none shadow-xs">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-surface-container rounded-2xl shadow-xl border border-border p-4 flex flex-col gap-3 z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <div className="flex items-center gap-1.5">
                  <span className="font-headline-sm text-sm font-semibold text-on-surface">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setUnreadCount(0)}
                    className="text-[11px] font-label-sm text-primary cursor-pointer hover:underline bg-transparent border-0 p-0"
                  >
                    Mark all as read
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container-high/80 transition-colors border border-border">
                  <p className="text-on-surface font-medium">New expense claim #EXP-3 submitted</p>
                  <span className="text-outline text-[11px]">5 mins ago</span>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container-high/80 transition-colors border border-border">
                  <p className="text-on-surface font-medium">New order #ORD-8821 created</p>
                  <span className="text-outline text-[11px]">2 hours ago</span>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container-high/80 transition-colors border border-border">
                  <p className="text-on-surface font-medium">Monthly statement generated</p>
                  <span className="text-outline text-[11px]">18 mins ago</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Admin Profile Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setIsProfileOpen((prev) => !prev)}
            aria-label="User profile menu"
            className="flex items-center gap-2 pl-1 sm:pl-space-xs py-1 px-1.5 sm:px-2 rounded-xl hover:bg-surface-container transition-colors cursor-pointer"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user?.name || 'Profile'}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                  if (fallback) fallback.style.display = 'flex';
                }}
                className="w-8 h-8 rounded-full object-cover border border-border"
              />
            ) : null}
            <div
              style={{ display: user?.avatarUrl ? 'none' : 'flex' }}
              className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-inverse-primary text-white font-bold text-xs items-center justify-center shadow-xs shrink-0 select-none border border-primary/20"
            >
              {(() => {
                const name = user?.name?.trim() || 'Admin';
                const parts = name.split(/\s+/).filter(Boolean);
                if (parts.length >= 2) {
                  return (parts[0][0] + parts[1][0]).toUpperCase();
                }
                return name.substring(0, 2).toUpperCase();
              })()}
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="font-headline-sm text-body-md font-semibold text-on-surface leading-tight">
                {user?.name || 'Admin'}
              </span>
              <span className="font-label-sm text-label-sm text-on-surface-variant leading-tight">
                {user?.role === 'OPS_LEAD' ? 'Fleet Ops Lead' : user?.role || 'Admin'}
              </span>
            </div>
            <span className="material-symbols-outlined text-outline text-[18px]">expand_more</span>
          </button>

          {/* Profile Menu */}
          {isProfileOpen && (
            <div className="absolute right-0 mt-2 w-60 bg-surface-container rounded-2xl shadow-xl border border-border py-2 flex flex-col z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="px-4 py-2.5 border-b border-border flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-inverse-primary text-white font-bold text-sm flex items-center justify-center shadow-xs shrink-0 select-none border border-primary/20">
                  {(() => {
                    const name = user?.name?.trim() || 'Admin';
                    const parts = name.split(/\s+/).filter(Boolean);
                    if (parts.length >= 2) {
                      return (parts[0][0] + parts[1][0]).toUpperCase();
                    }
                    return name.substring(0, 2).toUpperCase();
                  })()}
                </div>
                <div className="flex flex-col min-w-0">
                  <p className="font-headline-sm text-sm font-semibold text-on-surface truncate">
                    {user?.name || 'Admin'}
                  </p>
                  <p className="text-xs text-on-surface-variant truncate">{user?.email}</p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-[10px] font-semibold uppercase w-max">
                    {user?.role === 'OPS_LEAD' ? 'Fleet Ops Lead' : user?.role || 'Admin'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-error hover:bg-error-container/30 transition-colors text-left font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
