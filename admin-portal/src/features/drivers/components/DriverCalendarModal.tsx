import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { driversRosterApi } from '../services/driversRosterApi';
import type { DriverCalendarMonth, DriverCalendarDay } from '../types';

interface DriverCalendarModalProps {
  isOpen: boolean;
  driverId: number | null;
  driverName?: string;
  onClose: () => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const DriverCalendarModal: React.FC<DriverCalendarModalProps> = ({
  isOpen,
  driverId,
  driverName,
  onClose,
}) => {
  const [currentYear, setCurrentYear] = useState<number>(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(() => new Date().getMonth() + 1); // 1-12
  const [calendarData, setCalendarData] = useState<DriverCalendarMonth | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<DriverCalendarDay | null>(null);

  // Load calendar data whenever driverId, year, or month changes
  useEffect(() => {
    if (!isOpen || !driverId) return;

    const monthStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
    setIsLoading(true);
    setError(null);

    driversRosterApi
      .getDriverCalendar(driverId, monthStr)
      .then((data) => {
        setCalendarData(data);
        // Default select today if in current month, or the 1st day
        const todayStr = new Date().toISOString().split('T')[0];
        const todayMatch = data.days?.find((d) => d.date === todayStr);
        setSelectedDay(todayMatch || (data.days && data.days.length > 0 ? data.days[0] : null));
      })
      .catch((err) => {
        console.error('Failed to load driver calendar:', err);
        setError('Failed to load monthly calendar data. Please try again.');
      })
      .finally(() => setIsLoading(false));
  }, [isOpen, driverId, currentYear, currentMonth]);

  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentYear((y) => y - 1);
      setCurrentMonth(12);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentYear((y) => y + 1);
      setCurrentMonth(1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth() + 1);
  };

  // Compute calendar grid layout: first day offset
  const firstDayOfWeek = useMemo(() => {
    const firstDate = new Date(currentYear, currentMonth - 1, 1);
    return firstDate.getDay(); // 0 = Sunday
  }, [currentYear, currentMonth]);

  // Aggregate monthly statistics
  const stats = useMemo(() => {
    if (!calendarData?.days) return { availableDays: 0, bookedDays: 0, leaveDays: 0, totalTrips: 0 };
    let availableDays = 0;
    let bookedDays = 0;
    let leaveDays = 0;
    let totalTrips = 0;

    calendarData.days.forEach((d) => {
      if (d.effective_status === 'available') availableDays++;
      if (d.effective_status === 'booked') bookedDays++;
      if (d.effective_status === 'leave') leaveDays++;
      if (d.trips && d.trips.length > 0) totalTrips += d.trips.length;
    });

    return { availableDays, bookedDays, leaveDays, totalTrips };
  }, [calendarData]);

  if (!isOpen) return null;

  const todayStr = new Date().toISOString().split('T')[0];

  const getStatusBadgeVariant = (status: string): 'success' | 'error' | 'warning' | 'neutral' => {
    switch (status) {
      case 'available':
        return 'success';
      case 'booked':
        return 'error';
      case 'leave':
        return 'warning';
      default:
        return 'neutral';
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="5xl"
      zIndex="z-[70]"
      title={`${driverName || calendarData?.driver?.name || 'Driver'} - Monthly Availability`}
      subtitle="Shift schedule, assigned trips, and leave records"
      titleIcon={
        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-[24px]">calendar_month</span>
        </div>
      }
      footer={
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-3 text-xs text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Available Shift
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Booked on Trip
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> On Leave
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Off Duty
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Month Toolbar & Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container-low p-3.5 rounded-xl border border-border">
          {/* Month Selector */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg border border-border hover:bg-surface-container-high text-on-surface transition-colors cursor-pointer"
              title="Previous Month"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
            <div className="font-headline-sm text-base font-bold text-on-surface min-w-[150px] text-center">
              {MONTH_NAMES[currentMonth - 1]} {currentYear}
            </div>
            <button
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg border border-border hover:bg-surface-container-high text-on-surface transition-colors cursor-pointer"
              title="Next Month"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </button>
            <button
              onClick={handleJumpToToday}
              className="ml-2 px-2.5 py-1 text-xs font-medium rounded-lg border border-border hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
            >
              Today
            </button>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {stats.availableDays} Working Days
            </div>
            <div className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {stats.totalTrips} Assigned Trips
            </div>
            <div className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs font-semibold text-amber-700 dark:text-amber-300">
              {stats.leaveDays} Leaves Taken
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-error-container/20 text-error rounded-xl text-xs flex items-center gap-2 border border-error/20">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-on-surface-variant font-medium">Loading availability schedule...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Calendar Grid (2 cols on desktop) */}
            <div className="lg:col-span-2 space-y-2">
              {/* Day headers */}
              <div className="grid grid-cols-7 gap-1 text-center font-label-sm text-xs font-semibold text-on-surface-variant py-1">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="py-1">
                    {wd}
                  </div>
                ))}
              </div>

              {/* Day cells */}
              <div className="grid grid-cols-7 gap-1.5">
                {/* Blank padding for offset */}
                {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                  <div key={`blank-${idx}`} className="h-20 sm:h-22 rounded-xl bg-surface-container-lowest/40 border border-transparent" />
                ))}

                {/* Actual Month Days */}
                {calendarData?.days?.map((day) => {
                  const isToday = day.date === todayStr;
                  const isSelected = selectedDay?.date === day.date;
                  const hasTrips = day.trips && day.trips.length > 0;
                  const hasSlots = day.slots && day.slots.length > 0;

                  let statusBorder = 'border-border';
                  let statusBg = 'bg-surface hover:bg-surface-container-low';
                  if (day.effective_status === 'available') {
                    statusBg = 'bg-emerald-500/5 hover:bg-emerald-500/10';
                    statusBorder = 'border-emerald-500/30';
                  } else if (day.effective_status === 'booked') {
                    statusBg = 'bg-rose-500/5 hover:bg-rose-500/10';
                    statusBorder = 'border-rose-500/30';
                  } else if (day.effective_status === 'leave') {
                    statusBg = 'bg-amber-500/5 hover:bg-amber-500/10';
                    statusBorder = 'border-amber-500/30';
                  }

                  if (isSelected) {
                    statusBorder = 'ring-2 ring-primary border-primary';
                  }

                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`h-20 sm:h-22 p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${statusBg} ${statusBorder}`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                            isToday ? 'bg-primary text-on-primary' : 'text-on-surface'
                          }`}
                        >
                          {day.day_number}
                        </span>
                        {day.effective_status !== 'off_duty' && (
                          <span
                            className={`w-2 h-2 rounded-full ${
                              day.effective_status === 'available'
                                ? 'bg-emerald-500'
                                : day.effective_status === 'booked'
                                ? 'bg-rose-500'
                                : 'bg-amber-500'
                            }`}
                          />
                        )}
                      </div>

                      <div className="space-y-1 overflow-hidden w-full">
                        {hasTrips ? (
                          <div className="truncate text-[10px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/15 px-1 rounded">
                            {day.trips.length} {day.trips.length === 1 ? 'Trip' : 'Trips'}
                          </div>
                        ) : hasSlots ? (
                          <div
                            className={`truncate text-[10px] font-medium px-1 rounded ${
                              day.effective_status === 'leave'
                                ? 'text-amber-600 dark:text-amber-400 bg-amber-500/15'
                                : 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15'
                            }`}
                          >
                            {day.effective_status === 'leave'
                              ? 'On Leave'
                              : `${day.slots[0].start_time.slice(0, 5)} - ${day.slots[0].end_time.slice(0, 5)}`}
                          </div>
                        ) : (
                          <span className="text-[10px] text-on-surface-variant/60 block truncate">
                            Off Duty
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Day Inspector Panel */}
            <div className="bg-surface-container-low rounded-xl border border-border p-4 flex flex-col h-full">
              {selectedDay ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between border-b border-border pb-3">
                    <div>
                      <h4 className="font-headline-sm text-sm font-bold text-on-surface">
                        {new Date(selectedDay.date).toLocaleDateString('en-US', {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </h4>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        Status on this date
                      </p>
                    </div>
                    <Badge variant={getStatusBadgeVariant(selectedDay.effective_status)}>
                      {selectedDay.status_label}
                    </Badge>
                  </div>

                  {/* Shifts breakdown */}
                  <div>
                    <h5 className="text-xs font-semibold text-on-surface mb-2 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-primary">schedule</span>
                      Availability Shifts ({selectedDay.slots?.length || 0})
                    </h5>
                    {selectedDay.slots && selectedDay.slots.length > 0 ? (
                      <div className="space-y-2">
                        {selectedDay.slots.map((slot, sIdx) => (
                          <div
                            key={sIdx}
                            className="p-2.5 rounded-lg bg-surface border border-border text-xs flex items-center justify-between"
                          >
                            <span className="font-mono font-medium text-on-surface">
                              {slot.start_time.slice(0, 5)} - {slot.end_time.slice(0, 5)}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                slot.status === 'available'
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                  : slot.status === 'leave'
                                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                  : 'bg-surface-container-high text-on-surface-variant'
                              }`}
                            >
                              {slot.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 bg-surface rounded-lg border border-border/60 text-xs text-on-surface-variant text-center">
                        No shift published (Off Duty)
                      </div>
                    )}
                  </div>

                  {/* Trips breakdown */}
                  <div>
                    <h5 className="text-xs font-semibold text-on-surface mb-2 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-rose-500">route</span>
                      Booked Trips ({selectedDay.trips?.length || 0})
                    </h5>
                    {selectedDay.trips && selectedDay.trips.length > 0 ? (
                      <div className="space-y-2">
                        {selectedDay.trips.map((trip) => (
                          <div
                            key={trip.id}
                            className="p-3 rounded-lg bg-surface border border-border text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between font-mono font-bold text-on-surface">
                              <span>{trip.trip_number || `TRP-${trip.id}`}</span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary">
                                {trip.trip_status}
                              </span>
                            </div>
                            {trip.order_number && (
                              <p className="text-on-surface-variant text-[11px] font-medium font-mono">
                                Order: {trip.order_number}
                              </p>
                            )}
                            {(trip.pickup_location || trip.drop_location) && (
                              <div className="text-[11px] text-on-surface-variant flex flex-col gap-0.5">
                                {trip.pickup_location && (
                                  <span className="truncate">📍 Pickup: {trip.pickup_location}</span>
                                )}
                                {trip.drop_location && (
                                  <span className="truncate">🏁 Drop: {trip.drop_location}</span>
                                )}
                              </div>
                            )}
                            {(trip.requested_time || trip.scheduled_at) && (
                              <p className="text-[10px] font-mono text-on-surface-variant">
                                ⏱ Time: {trip.requested_time || trip.scheduled_at}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 bg-surface rounded-lg border border-border/60 text-xs text-on-surface-variant text-center">
                        No trips booked for this day
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-on-surface-variant text-xs">
                  <span className="material-symbols-outlined text-[32px] text-outline mb-2">touch_app</span>
                  Select a day on the calendar to inspect shift timings and trip schedules.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
