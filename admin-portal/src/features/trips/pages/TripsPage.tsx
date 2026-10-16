import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { DataTable, Column } from '../../../components/common/DataTable';
import { Pagination } from '../../../components/common/Pagination';
import { EmptyState } from '../../../components/common/EmptyState';
import { TripStatusBadge } from '../components/TripStatusBadge';
import { AssignTripDriverModal } from '../components/AssignTripDriverModal';
import { tripsApi } from '../services/tripsApi';
import { AdminTrip } from '../types';

function formatDuration(mins?: number | null): string | null {
  if (!mins || mins <= 0) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function formatTripDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
    }
  } catch {
    // fallback
  }
  return String(dateStr).slice(0, 10);
}

function formatTripTime(timeStr?: string | null): string {
  if (!timeStr) return '';
  return String(timeStr).slice(0, 5);
}

export const TripsPage: React.FC = () => {
  const navigate = useNavigate();

  const [trips, setTrips] = useState<AdminTrip[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ongoing' | 'assigned' | 'unassigned' | 'completed' | 'cancelled'>('all');

  // Pagination
  const PAGE_SIZE = 8;
  const [currentPage, setCurrentPage] = useState(1);

  // Modal states
  const [assigningTrip, setAssigningTrip] = useState<AdminTrip | null>(null);
  const [startingTripId, setStartingTripId] = useState<number | string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, debouncedSearch]);

  const loadTrips = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await tripsApi.getAll();
      setTrips(data);
    } catch (err: any) {
      console.error('Failed to load trips:', err);
      setError(err?.response?.data?.message || err?.message || 'Failed to load trips data.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  // KPI Metrics Calculation
  const metrics = useMemo(() => {
    const total = trips.length;
    let ongoing = 0;
    let assigned = 0;
    let unassigned = 0;
    let completed = 0;
    let cancelled = 0;
    let totalFare = 0;

    trips.forEach((t) => {
      const s = (t.status || '').toLowerCase();
      if (s === 'ongoing' || s === 'at_risk' || s === 'on_time') ongoing++;
      else if (s === 'assigned' || s === 'scheduled') assigned++;
      else if (s === 'unassigned') unassigned++;
      else if (s === 'completed') completed++;
      else if (s === 'cancelled') cancelled++;

      totalFare += Number(t.trip_amount || 0);
    });

    return { total, ongoing, assigned, unassigned, completed, cancelled, totalFare };
  }, [trips]);

  // Filtered & Searched Trips
  const filteredTrips = useMemo(() => {
    return trips.filter((trip) => {
      // Status match
      if (statusFilter !== 'all') {
        const s = (trip.status || '').toLowerCase();
        if (statusFilter === 'ongoing') {
          if (s !== 'ongoing' && s !== 'at_risk' && s !== 'on_time') return false;
        } else if (statusFilter === 'assigned') {
          if (s !== 'assigned' && s !== 'scheduled') return false;
        } else if (s !== statusFilter) {
          return false;
        }
      }

      // Search match
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.toLowerCase();
        const tripNum = (trip.trip_number || `TRP-${trip.id}`).toLowerCase();
        const orderNum = (trip.order_number || `ORD-${trip.order_id}`).toLowerCase();
        const comp = (trip.company_name || '').toLowerCase();
        const driver = (trip.driver_name || '').toLowerCase();
        const origin = (trip.pickup_location || trip.origin || '').toLowerCase();
        const dest = (trip.drop_location || trip.destination || '').toLowerCase();

        return (
          tripNum.includes(q) ||
          orderNum.includes(q) ||
          comp.includes(q) ||
          driver.includes(q) ||
          origin.includes(q) ||
          dest.includes(q)
        );
      }

      return true;
    });
  }, [trips, statusFilter, debouncedSearch]);

  // Paginated Trips
  const totalPages = Math.ceil(filteredTrips.length / PAGE_SIZE) || 1;
  const paginatedTrips = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredTrips.slice(start, start + PAGE_SIZE);
  }, [filteredTrips, currentPage, PAGE_SIZE]);

  const handleStartTrip = async (trip: AdminTrip) => {
    const id = trip.trip_number || trip.id;
    setStartingTripId(id);
    try {
      await tripsApi.startTrip(id);
      showToast(`Trip ${trip.trip_number || `TRP-${trip.id}`} is now In Transit.`);
      loadTrips();
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to start trip.');
    } finally {
      setStartingTripId(null);
    }
  };

  const columns: Column<AdminTrip>[] = [
    {
      key: 'trip_number',
      header: 'Trip / Ref #',
      render: (trip) => {
        const tripRef = trip.trip_number || `TRP-${trip.id}`;
        return (
          <div className="space-y-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/admin/trips/${tripRef}`);
              }}
              className="font-mono font-bold text-primary hover:underline flex items-center gap-1 text-xs sm:text-sm"
            >
              #{tripRef}
              <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
            </button>
            {trip.order_number && (
              <div className="text-[11px] text-on-surface-variant flex items-center gap-1 font-mono">
                <span>Order:</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/admin/orders/${trip.order_number}`);
                  }}
                  className="text-on-surface hover:text-primary hover:underline font-semibold"
                >
                  #{trip.order_number}
                </button>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'company',
      header: 'Client / Company',
      render: (trip) => (
        <div className="max-w-[160px]">
          <div className="font-semibold text-on-surface truncate text-xs sm:text-sm">
            {trip.company_name || 'Standard Client'}
          </div>
          {trip.vehicle_type && (
            <div className="text-[11px] text-on-surface-variant flex items-center gap-1 mt-0.5">
              <span className="material-symbols-outlined text-[13px]">directions_car</span>
              <span>{trip.vehicle_type}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'route',
      header: 'Corridor & Transit Route',
      render: (trip) => {
        const pickup = trip.pickup_location || trip.origin || '—';
        const drop = trip.drop_location || trip.destination || '—';
        const durationStr = formatDuration(trip.estimated_duration_minutes);

        return (
          <div className="space-y-1.5 min-w-[200px] max-w-[280px]">
            <div className="flex items-start gap-1.5 text-xs text-on-surface">
              <span className="material-symbols-outlined text-[14px] text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0">
                trip_origin
              </span>
              <span className="truncate font-medium" title={pickup}>
                {pickup}
              </span>
            </div>
            <div className="flex items-start gap-1.5 text-xs text-on-surface">
              <span className="material-symbols-outlined text-[14px] text-rose-500 dark:text-rose-400 mt-0.5 shrink-0">
                location_on
              </span>
              <span className="truncate font-medium" title={drop}>
                {drop}
              </span>
            </div>
            {(trip.estimated_distance_km || durationStr) && (
              <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant pl-4">
                {trip.estimated_distance_km && (
                  <span className="font-mono bg-surface-container-high px-1.5 py-0.5 rounded border border-border">
                    {trip.estimated_distance_km} km
                  </span>
                )}
                {durationStr && (
                  <span className="font-mono bg-surface-container-high px-1.5 py-0.5 rounded border border-border">
                    ~{durationStr}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'driver',
      header: 'Assigned Driver',
      render: (trip) => {
        if (!trip.driver_id && !trip.driver_name) {
          return (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setAssigningTrip(trip);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]">person_add</span>
              Assign Driver
            </button>
          );
        }

        const initials = trip.driver_name
          ? trip.driver_name.slice(0, 2).toUpperCase()
          : 'DR';

        return (
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="text-xs">
              <div className="font-semibold text-on-surface">
                {trip.driver_name || `Driver #${trip.driver_id}`}
              </div>
              {trip.driver_phone && (
                <div className="text-[11px] text-on-surface-variant font-mono">
                  {trip.driver_phone}
                </div>
              )}
            </div>
            {trip.status !== 'completed' && trip.status !== 'cancelled' && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setAssigningTrip(trip);
                }}
                title="Reassign Driver"
                className="p-1 text-on-surface-variant hover:text-primary rounded hover:bg-surface-container ml-1"
              >
                <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
              </button>
            )}
          </div>
        );
      },
    },
    {
      key: 'schedule',
      header: 'Schedule & Time',
      render: (trip) => {
        const dateStr = formatTripDate(trip.scheduled_at || trip.requested_date || trip.created_at);
        const timeStr = formatTripTime(trip.requested_time);

        return (
          <div className="text-xs space-y-0.5">
            <div className="font-medium text-on-surface">{dateStr}</div>
            {timeStr && (
              <div className="text-[11px] text-on-surface-variant font-mono">
                {timeStr}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'fare',
      header: 'Trip Fare',
      align: 'right',
      render: (trip) => {
        const fare = Number(trip.trip_amount || 0);
        return (
          <div className="text-right">
            <div className="font-mono font-bold text-xs sm:text-sm text-on-surface">
              ₹{fare.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (trip) => <TripStatusBadge status={trip.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (trip) => {
        const tripRef = trip.trip_number || `TRP-${trip.id}`;
        const isAssigned = (trip.status || '').toLowerCase() === 'assigned';
        const isStarting = startingTripId === (trip.trip_number || trip.id);

        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            {isAssigned && (
              <Button
                variant="outline"
                size="sm"
                isLoading={isStarting}
                onClick={() => handleStartTrip(trip)}
                leftIcon={<span className="material-symbols-outlined text-[15px] text-emerald-600">play_arrow</span>}
              >
                Start
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/admin/trips/${tripRef}`)}
            >
              Details
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <PageContainer>
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 p-3.5 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">
              Trips & Fleet Dispatch
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {metrics.ongoing} Live
            </span>
          </div>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px] mt-0.5">
            Real-time GPS transit monitoring, driver assignments, route telemetry, and delivery validation
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadTrips}
            isLoading={isLoading}
            leftIcon={<span className="material-symbols-outlined text-[18px]">refresh</span>}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-xl bg-surface-container/60 dark:bg-surface-container/30 border border-border">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="text-xs font-medium">Total Trips</span>
            <span className="material-symbols-outlined text-[18px] text-primary">route</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-on-surface mt-1 font-mono">
            {metrics.total}
          </div>
          <div className="text-[11px] text-on-surface-variant mt-0.5">Across all fleets</div>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
          <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
            <span className="text-xs font-semibold">In Transit</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1 font-mono">
            {metrics.ongoing}
          </div>
          <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">Live on corridor</div>
        </div>

        <div className="p-3.5 rounded-xl bg-sky-500/5 border border-sky-500/20">
          <div className="flex items-center justify-between text-sky-700 dark:text-sky-400">
            <span className="text-xs font-semibold">Scheduled / Assigned</span>
            <span className="material-symbols-outlined text-[18px] text-sky-600">schedule</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-sky-700 dark:text-sky-300 mt-1 font-mono">
            {metrics.assigned}
          </div>
          <div className="text-[11px] text-sky-600/80 dark:text-sky-400/80 mt-0.5">Ready for dispatch</div>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/20">
          <div className="flex items-center justify-between text-amber-700 dark:text-amber-400">
            <span className="text-xs font-semibold">Needs Driver</span>
            <span className="material-symbols-outlined text-[18px] text-amber-600">person_alert</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1 font-mono">
            {metrics.unassigned}
          </div>
          <div className="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-0.5">Unassigned trips</div>
        </div>

        <div className="col-span-2 lg:col-span-1 p-3.5 rounded-xl bg-surface-container/60 dark:bg-surface-container/30 border border-border">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="text-xs font-medium">Total Trip Value</span>
            <span className="material-symbols-outlined text-[18px] text-primary">payments</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-on-surface mt-1 font-mono">
            ₹{metrics.totalFare.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </div>
          <div className="text-[11px] text-on-surface-variant mt-0.5">Gross fare pipeline</div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {(
            [
              { id: 'all', label: 'All Trips', count: metrics.total },
              { id: 'ongoing', label: 'In Transit', count: metrics.ongoing },
              { id: 'assigned', label: 'Assigned', count: metrics.assigned },
              { id: 'unassigned', label: 'Unassigned', count: metrics.unassigned },
              { id: 'completed', label: 'Completed', count: metrics.completed },
              { id: 'cancelled', label: 'Cancelled', count: metrics.cancelled },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 ${
                statusFilter === tab.id
                  ? 'bg-primary text-on-primary shadow-sm font-semibold'
                  : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant border border-border'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  statusFilter === tab.id
                    ? 'bg-on-primary/20 text-on-primary'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-on-surface-variant text-[18px]">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search #TRP, #ORD, driver, route..."
            className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-surface-container dark:bg-surface-container/50 border border-border rounded-lg text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-on-surface-variant hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Table / Empty State */}
      {error ? (
        <div className="p-6 rounded-xl border border-error/30 bg-error/10 text-error flex flex-col items-center justify-center gap-2">
          <span className="material-symbols-outlined text-3xl">warning</span>
          <p className="font-semibold text-sm">{error}</p>
          <Button variant="secondary" size="sm" onClick={loadTrips}>
            Retry Loading Trips
          </Button>
        </div>
      ) : filteredTrips.length === 0 && !isLoading ? (
        <EmptyState
          icon="route"
          title="No Trips Found"
          description={
            searchQuery || statusFilter !== 'all'
              ? 'No trips matched your active filters and search query.'
              : 'There are no active or scheduled trips in the system right now.'
          }
          action={
            searchQuery || statusFilter !== 'all' ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
              >
                Clear All Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="border border-border rounded-xl bg-surface overflow-hidden shadow-sm">
          <DataTable
            columns={columns}
            data={paginatedTrips}
            keyExtractor={(item) => String(item.trip_number || item.id)}
            isLoading={isLoading}
            onRowClick={(item) => navigate(`/admin/trips/${item.trip_number || item.id}`)}
            className="cursor-pointer"
          />
          <div className="p-3 border-t border-border">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredTrips.length}
              pageSize={PAGE_SIZE}
              onPageChange={setCurrentPage}
              itemLabel="trips"
            />
          </div>
        </div>
      )}

      {/* Driver Assignment Modal */}
      {assigningTrip && (
        <AssignTripDriverModal
          isOpen={Boolean(assigningTrip)}
          trip={assigningTrip}
          onClose={() => setAssigningTrip(null)}
          onSuccess={(updatedTrip) => {
            showToast(`Driver assigned to ${updatedTrip.trip_number || `TRP-${updatedTrip.id}`} successfully.`);
            loadTrips();
          }}
        />
      )}
    </PageContainer>
  );
};
