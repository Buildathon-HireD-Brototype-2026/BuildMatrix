import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trip } from '../../trips/types';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { EditTripEtaModal } from '../../trips/components/EditTripEtaModal';
import { getTripStatusBadgeConfig } from '../../../utils/statusHelpers';

export interface ActiveTripsTableProps {
  trips?: Trip[];
  totalActiveCount?: number;
  onTripUpdated?: () => void;
}

export const ActiveTripsTable: React.FC<ActiveTripsTableProps> = ({
  trips = [],
  totalActiveCount,
  onTripUpdated,
}) => {
  const navigate = useNavigate();
  const [selectedTripForEta, setSelectedTripForEta] = useState<Trip | null>(null);

  const getElapsedTime = (startTime?: string | null, createdAt?: string | null): string => {
    const time = startTime || createdAt;
    if (!time) return 'Just started';
    const start = new Date(time).getTime();
    if (isNaN(start)) return 'Just started';
    const elapsedMinutes = Math.max(0, Math.floor((Date.now() - start) / 60000));
    if (elapsedMinutes < 1) return '< 1m';
    if (elapsedMinutes < 60) return `${elapsedMinutes}m`;
    const hours = Math.floor(elapsedMinutes / 60);
    const mins = elapsedMinutes % 60;
    if (hours >= 24) {
      const days = Math.floor(hours / 24);
      const remHours = hours % 24;
      return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
    }
    return `${hours}h ${mins}m`;
  };

  const getDynamicEta = (trip: Trip): string => {
    if (trip.eta) {
      if (trip.eta.includes('T') || trip.eta.includes('-')) {
        const d = new Date(trip.eta);
        if (!isNaN(d.getTime())) {
          return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
      }
      return trip.eta;
    }
    if (trip.estimated_duration_minutes) {
      return `${trip.estimated_duration_minutes}m`;
    }
    return 'In Transit';
  };

  const displayCount = totalActiveCount !== undefined ? totalActiveCount : trips.length;

  return (
    <div className="bg-surface-container rounded-2xl shadow-sm border border-border overflow-hidden flex flex-col min-w-0">
      {/* Header */}
      <div className="p-5 sm:p-6 pb-4 flex items-center justify-between border-b border-border gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
              Active Trips Radar
            </h2>
            <Badge variant="live" dot pulseDot>
              LIVE
            </Badge>
          </div>
          <p className="text-xs sm:text-[13px] text-on-surface-variant mt-0.5">
            Real-time fleet transit, route telemetry, and ETA progression
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high border border-border text-on-surface-variant text-[11px] sm:text-[12px] font-medium shrink-0">
          <span className="w-2 h-2 rounded-full bg-tertiary" />
          <span>
            {trips.length} active of {displayCount} dispatches
          </span>
        </div>
      </div>

      {/* Table Container with self-contained horizontal scroll */}
      <div className="overflow-x-auto w-full min-w-0">
        {trips.length === 0 ? (
          <div className="py-12 px-6 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-surface-container-high border border-border flex items-center justify-center text-on-surface-variant mb-3">
              <span className="material-symbols-outlined text-[24px]">radar</span>
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-on-surface">
              No active trips in transit
            </h3>
            <p className="text-xs text-on-surface-variant max-w-sm mt-1">
              All dispatches are currently completed or scheduled for upcoming departure.
            </p>
          </div>
        ) : (
          <table className="w-full text-left font-body-md text-[13px] min-w-[880px]">
            <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase tracking-wider text-[11px] border-b border-border">
              <tr>
                <th scope="col" className="py-3.5 px-6 font-semibold">
                  Trip #
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Company Name
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Route (Pickup → Drop)
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Assigned Driver
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Elapsed Time
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Dynamic ETA
                </th>
                <th scope="col" className="py-3.5 px-6 font-semibold text-center w-[220px]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {trips.map((trip) => {
                const tripId = trip.id;
                const tripNum = trip.trip_number || trip.tripNumber || `#TRP-${tripId}`;
                const companyName = trip.company_name || trip.companyName || 'Corporate Partner';
                const origin = trip.pickup_location || trip.origin || 'Pickup Location';
                const dest = trip.drop_location || trip.destination || 'Drop Location';
                const driverName = trip.driver_name || trip.driverName || 'Unassigned';
                const elapsed = getElapsedTime(trip.start_time, trip.created_at);
                const eta = getDynamicEta(trip);
                const badge = getTripStatusBadgeConfig(trip.status);

                return (
                  <tr
                    key={trip.id || trip.tripNumber}
                    className="hover:bg-surface-container-high/40 transition-colors"
                  >
                    <td className="py-4 px-6">
                      <div className="flex flex-col">
                        <span className="font-telemetry-num font-semibold text-on-surface">
                          {tripNum}
                        </span>
                        <div className="mt-1">
                          <Badge dot className={`${badge.bgClass} ${badge.textClass}`}>
                            {badge.label}
                          </Badge>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4 text-on-surface font-medium truncate max-w-[180px]">
                      {companyName}
                    </td>

                    <td className="py-4 px-4 text-on-surface-variant max-w-[300px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="truncate max-w-[130px] text-on-surface-variant" title={origin}>
                          {origin}
                        </span>
                        <span className="material-symbols-outlined text-[14px] text-outline">
                          trending_flat
                        </span>
                        <span className="truncate max-w-[130px] text-on-surface font-medium" title={dest}>
                          {dest}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-4 text-on-surface">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-outline">
                          account_circle
                        </span>
                        <span className="truncate max-w-[140px]">{driverName}</span>
                      </div>
                    </td>

                    <td className="py-4 px-4 text-on-surface-variant font-telemetry-num text-xs">
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-high border border-border">
                        <span className="material-symbols-outlined text-[13px] text-outline">
                          timer
                        </span>
                        <span>{elapsed}</span>
                      </div>
                    </td>

                    <td className="py-4 px-4 font-telemetry-num font-semibold text-primary">
                      <div className="inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px] text-primary">
                          schedule
                        </span>
                        <span>{eta}</span>
                      </div>
                    </td>

                    <td className="py-4 px-6 text-center">
                      <div className="inline-flex items-center justify-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2.5 text-xs text-primary hover:bg-primary-container/40 font-semibold"
                          leftIcon={
                            <span className="material-symbols-outlined text-[16px] text-primary">
                              near_me
                            </span>
                          }
                          onClick={() => navigate(`/admin/trips/${tripId}`)}
                          title="View live GPS and tracking details"
                        >
                          Track
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 text-xs font-semibold"
                          leftIcon={
                            <span className="material-symbols-outlined text-[16px]">
                              edit_calendar
                            </span>
                          }
                          onClick={() => setSelectedTripForEta(trip)}
                          title="Manually override ETA or estimated duration"
                        >
                          Override ETA
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Manual ETA Override Modal */}
      {selectedTripForEta && (
        <EditTripEtaModal
          isOpen={Boolean(selectedTripForEta)}
          trip={selectedTripForEta}
          onClose={() => setSelectedTripForEta(null)}
          onSuccess={() => {
            setSelectedTripForEta(null);
            if (onTripUpdated) {
              onTripUpdated();
            }
          }}
        />
      )}
    </div>
  );
};
