import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { driversRosterApi } from '../services/driversRosterApi';
import type { DriverRosterItem, DriverRosterEffectiveStatus } from '../types';
import { DriverCalendarModal } from '../components/DriverCalendarModal';
import { ROUTES } from '../../../app/config';

export const DriverRosterPage: React.FC = () => {
  const navigate = useNavigate();

  // State: selected date (default to today YYYY-MM-DD)
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });

  const [roster, setRoster] = useState<DriverRosterItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | DriverRosterEffectiveStatus>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Calendar Modal state
  const [modalDriverId, setModalDriverId] = useState<number | null>(null);
  const [modalDriverName, setModalDriverName] = useState<string>('');

  // Fetch roster data
  const fetchRoster = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await driversRosterApi.getRoster({
        date: selectedDate,
        district: districtFilter !== 'all' ? districtFilter : undefined,
        search: searchQuery.trim() || undefined,
      });
      setRoster(data || []);
    } catch (err: any) {
      console.error('Failed to fetch driver roster:', err);
      setError(err?.message || 'Unable to load driver roster. Please retry.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedDate, districtFilter, searchQuery]);

  useEffect(() => {
    fetchRoster();
  }, [fetchRoster]);

  // Date navigation handlers
  const handlePrevDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleToday = () => {
    setSelectedDate(new Date().toISOString().split('T')[0]);
  };

  // Distinct districts from roster
  const districts = useMemo(() => {
    const set = new Set<string>();
    roster.forEach((r) => {
      if (r.district) set.add(r.district);
      else if (r.city) set.add(r.city);
    });
    return Array.from(set).sort();
  }, [roster]);

  // KPI Metrics calculation
  const metrics = useMemo(() => {
    let available = 0;
    let booked = 0;
    let leave = 0;
    let offDuty = 0;

    roster.forEach((item) => {
      if (item.effective_status === 'available') available++;
      else if (item.effective_status === 'booked') booked++;
      else if (item.effective_status === 'leave') leave++;
      else offDuty++;
    });

    return {
      total: roster.length,
      available,
      booked,
      leave,
      offDuty,
    };
  }, [roster]);

  // Filtered roster items
  const filteredRoster = useMemo(() => {
    return roster.filter((item) => {
      if (statusFilter !== 'all' && item.effective_status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [roster, statusFilter]);

  // Formatted date string (e.g. Wednesday, 15 October 2026)
  const formattedDate = useMemo(() => {
    try {
      const parts = selectedDate.split('-');
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return d.toLocaleDateString('en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return selectedDate;
    }
  }, [selectedDate]);

  const getStatusBadge = (status: DriverRosterEffectiveStatus, label: string) => {
    switch (status) {
      case 'available':
        return <Badge variant="success" dot>{label}</Badge>;
      case 'booked':
        return <Badge variant="error" dot pulseDot>{label}</Badge>;
      case 'leave':
        return <Badge variant="warning" dot>{label}</Badge>;
      case 'unavailable':
        return <Badge variant="neutral" dot>{label}</Badge>;
      case 'off_duty':
      default:
        return <Badge variant="neutral">{label}</Badge>;
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'DR';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <PageContainer>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline-lg text-xl sm:text-2xl font-bold text-on-surface">
            Driver Availability & Dispatch Roster
          </h1>
          <p className="font-body-md text-xs sm:text-sm text-on-surface-variant mt-1">
            Answer instantly: Which driver is available, booked, or on leave for any date and time?
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(ROUTES.ADMIN.TRIPS)}
            leftIcon={<span className="material-symbols-outlined text-[18px]">route</span>}
          >
            Manage Trips
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchRoster}
            leftIcon={<span className="material-symbols-outlined text-[18px]">refresh</span>}
          >
            Refresh
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        {/* Date Selector Toolbar */}
        <div className="bg-surface border border-border rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrevDay}
              className="w-9 h-9 rounded-xl border border-border hover:bg-surface-container flex items-center justify-center text-on-surface transition-colors cursor-pointer"
              title="Previous Day"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_left</span>
            </button>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-container-low border border-border">
              <span className="material-symbols-outlined text-primary text-[20px]">calendar_today</span>
              <span className="font-headline-sm text-sm sm:text-base font-bold text-on-surface">
                {formattedDate}
              </span>
            </div>
            <button
              onClick={handleNextDay}
              className="w-9 h-9 rounded-xl border border-border hover:bg-surface-container flex items-center justify-center text-on-surface transition-colors cursor-pointer"
              title="Next Day"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_right</span>
            </button>
            <button
              onClick={handleToday}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-border hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
            >
              Today
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label className="text-xs font-medium text-on-surface-variant flex items-center gap-1.5">
              <span>Jump to date:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </label>
          </div>
        </div>

        {/* KPI Summary Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {/* Total Active */}
          <div className="bg-surface border border-border rounded-2xl p-4 shadow-sm">
            <div className="flex items-center justify-between text-on-surface-variant mb-1">
              <span className="text-xs font-medium">Active Drivers</span>
              <span className="material-symbols-outlined text-[18px]">group</span>
            </div>
            <div className="text-2xl font-bold text-on-surface">{metrics.total}</div>
            <p className="text-[11px] text-on-surface-variant mt-1">Total in roster</p>
          </div>

          {/* Available */}
          <div
            onClick={() => setStatusFilter(statusFilter === 'available' ? 'all' : 'available')}
            className={`border rounded-2xl p-4 shadow-sm cursor-pointer transition-all ${
              statusFilter === 'available'
                ? 'bg-emerald-500/15 border-emerald-500 ring-2 ring-emerald-500/20'
                : 'bg-surface border-border hover:border-emerald-500/40'
            }`}
          >
            <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 mb-1">
              <span className="text-xs font-semibold">Available</span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            </div>
            <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
              {metrics.available}
            </div>
            <p className="text-[11px] text-on-surface-variant mt-1">Ready for assignment</p>
          </div>

          {/* Booked on Trips */}
          <div
            onClick={() => setStatusFilter(statusFilter === 'booked' ? 'all' : 'booked')}
            className={`border rounded-2xl p-4 shadow-sm cursor-pointer transition-all ${
              statusFilter === 'booked'
                ? 'bg-rose-500/15 border-rose-500 ring-2 ring-rose-500/20'
                : 'bg-surface border-border hover:border-rose-500/40'
            }`}
          >
            <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 mb-1">
              <span className="text-xs font-semibold">Booked on Trips</span>
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            </div>
            <div className="text-2xl font-bold text-rose-700 dark:text-rose-300">
              {metrics.booked}
            </div>
            <p className="text-[11px] text-on-surface-variant mt-1">Assigned / In transit</p>
          </div>

          {/* On Leave */}
          <div
            onClick={() => setStatusFilter(statusFilter === 'leave' ? 'all' : 'leave')}
            className={`border rounded-2xl p-4 shadow-sm cursor-pointer transition-all ${
              statusFilter === 'leave'
                ? 'bg-amber-500/15 border-amber-500 ring-2 ring-amber-500/20'
                : 'bg-surface border-border hover:border-amber-500/40'
            }`}
          >
            <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 mb-1">
              <span className="text-xs font-semibold">On Leave</span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            </div>
            <div className="text-2xl font-bold text-amber-700 dark:text-amber-300">
              {metrics.leave}
            </div>
            <p className="text-[11px] text-on-surface-variant mt-1">Marked unavailable</p>
          </div>

          {/* Off Duty */}
          <div
            onClick={() => setStatusFilter(statusFilter === 'off_duty' ? 'all' : 'off_duty')}
            className={`border rounded-2xl p-4 shadow-sm cursor-pointer transition-all ${
              statusFilter === 'off_duty'
                ? 'bg-surface-container-high border-outline ring-2 ring-outline/20'
                : 'bg-surface border-border hover:border-outline/40'
            }`}
          >
            <div className="flex items-center justify-between text-on-surface-variant mb-1">
              <span className="text-xs font-medium">Off Duty</span>
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
            </div>
            <div className="text-2xl font-bold text-on-surface">{metrics.offDuty}</div>
            <p className="text-[11px] text-on-surface-variant mt-1">No shift scheduled</p>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-surface border border-border rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            {[
              { id: 'all', label: 'All Drivers' },
              { id: 'available', label: `Available (${metrics.available})` },
              { id: 'booked', label: `Booked (${metrics.booked})` },
              { id: 'leave', label: `On Leave (${metrics.leave})` },
              { id: 'off_duty', label: `Off Duty (${metrics.offDuty})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id as any)}
                className={`px-3 py-1.5 text-xs font-medium rounded-xl whitespace-nowrap transition-colors cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-primary text-on-primary font-bold shadow-sm'
                    : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search & District Dropdown */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {districts.length > 0 && (
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="all">All Districts</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}

            <div className="relative flex-1 sm:w-64">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Search driver or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-border bg-surface text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
        </div>

        {/* Roster Cards List */}
        {isLoading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <span className="w-9 h-9 border-3 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-on-surface-variant font-medium">Fetching roster status...</p>
          </div>
        ) : error ? (
          <div className="p-6 bg-error-container/20 border border-error/30 rounded-2xl text-center text-error space-y-2">
            <span className="material-symbols-outlined text-[32px]">error</span>
            <p className="text-sm font-semibold">{error}</p>
            <Button size="sm" variant="outline" onClick={fetchRoster}>
              Retry
            </Button>
          </div>
        ) : filteredRoster.length === 0 ? (
          <div className="p-12 bg-surface border border-border rounded-2xl text-center space-y-2 text-on-surface-variant">
            <span className="material-symbols-outlined text-[40px] text-outline">event_busy</span>
            <h4 className="font-headline-sm text-sm font-bold text-on-surface">No Drivers Match Filter</h4>
            <p className="text-xs max-w-sm mx-auto">
              No drivers found for {formattedDate} with the current status or district filter.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setStatusFilter('all');
                setDistrictFilter('all');
                setSearchQuery('');
              }}
            >
              Clear Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRoster.map((item) => {
              const hasTrips = item.trips && item.trips.length > 0;
              const hasShift = Boolean(item.shift);

              return (
                <div
                  key={item.driver_id}
                  className="bg-surface border border-border rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
                >
                  {/* Top section: Avatar, Name, Status Badge */}
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary font-bold text-sm flex items-center justify-center shrink-0 border border-primary/20">
                          {getInitials(item.name)}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-headline-sm text-sm font-bold text-on-surface truncate">
                            {item.name}
                          </h4>
                          <p className="text-xs text-on-surface-variant font-mono">
                            {item.phone}
                          </p>
                        </div>
                      </div>
                      {getStatusBadge(item.effective_status, item.status_label)}
                    </div>

                    {/* Driver details (License & Location) */}
                    <div className="text-xs text-on-surface-variant space-y-1 bg-surface-container-low p-2.5 rounded-xl border border-border/60">
                      {item.license_number && (
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          <span className="material-symbols-outlined text-[14px]">badge</span>
                          <span>{item.license_number}</span>
                        </div>
                      )}
                      {(item.district || item.city) && (
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="material-symbols-outlined text-[14px]">location_on</span>
                          <span className="truncate">
                            {[item.city, item.district, item.pincode].filter(Boolean).join(', ')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Middle section: Shift Hours & Booked Trips */}
                  <div className="space-y-2 text-xs">
                    {/* Shift timings */}
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-on-surface-variant flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px] text-primary">schedule</span>
                        Shift Hours:
                      </span>
                      {hasShift && item.shift ? (
                        <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded text-[11px]">
                          {item.shift.start_time.slice(0, 5)} - {item.shift.end_time.slice(0, 5)}
                        </span>
                      ) : (
                        <span className="text-[11px] text-on-surface-variant/70 italic">
                          No shift scheduled
                        </span>
                      )}
                    </div>

                    {/* Booked trips pills */}
                    {hasTrips && (
                      <div className="space-y-1.5 pt-1 border-t border-border/60">
                        <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">route</span>
                          Booked Trips ({item.trips.length}):
                        </span>
                        <div className="space-y-1">
                          {item.trips.map((tr) => (
                            <div
                              key={tr.id}
                              onClick={() => navigate(ROUTES.ADMIN.TRIP_DETAILS(tr.id))}
                              className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs flex items-center justify-between cursor-pointer hover:bg-rose-500/20 transition-colors"
                            >
                              <div className="min-w-0">
                                <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                                  {tr.trip_number || `TRP-${tr.id}`}
                                </span>
                                {tr.requested_time && (
                                  <span className="ml-2 font-mono text-[10px] text-on-surface-variant">
                                    ⏱ {tr.requested_time}
                                  </span>
                                )}
                              </div>
                              <span className="material-symbols-outlined text-[16px] text-rose-500">
                                open_in_new
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom section: Actions */}
                  <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
                    <button
                      onClick={() => {
                        setModalDriverId(item.driver_id);
                        setModalDriverName(item.name);
                      }}
                      className="text-xs font-semibold text-primary hover:text-primary/80 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">calendar_month</span>
                      Month Calendar
                    </button>

                    {item.effective_status === 'available' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Available for dispatch
                      </span>
                    ) : item.effective_status === 'booked' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        Trip active
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Driver Monthly Calendar Modal */}
      <DriverCalendarModal
        isOpen={modalDriverId !== null}
        driverId={modalDriverId}
        driverName={modalDriverName}
        onClose={() => setModalDriverId(null)}
      />
    </PageContainer>
  );
};
