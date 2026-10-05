import React from 'react';
import { Trip } from '../../../types/trip.types';
import { Badge } from '../../../components/common/Badge';
import { getTripStatusBadgeConfig } from '../../../utils/statusHelpers';

export interface ActiveTripsTableProps {
  trips?: Trip[];
  totalActiveCount?: number;
}

const DEFAULT_ACTIVE_TRIPS: Trip[] = [
  {
    id: 'trp-1',
    tripNumber: '#TRP-4092',
    companyName: 'Apex Logistics',
    origin: 'Newark Port',
    destination: 'Allentown Hub',
    driverName: 'Marcus Chen',
    status: 'ON_TIME',
    eta: '42 mins',
    progressPercent: 65,
  },
  {
    id: 'trp-2',
    tripNumber: '#TRP-4088',
    companyName: 'Swiftway Carrier',
    origin: 'JFK Cargo',
    destination: 'Brooklyn Yard',
    driverName: 'Sarah Jenkins',
    status: 'AT_RISK',
    eta: '35 mins',
    progressPercent: 82,
  },
  {
    id: 'trp-3',
    tripNumber: '#TRP-4081',
    companyName: 'Metro Haulage',
    origin: 'Philadelphia',
    destination: 'Baltimore Hub',
    driverName: 'David Ross',
    status: 'DELAYED',
    eta: '+2h 10m',
    progressPercent: 30,
  },
  {
    id: 'trp-4',
    tripNumber: '#TRP-4075',
    companyName: 'Vertex Express',
    origin: 'Boston Port',
    destination: 'Worcester DC',
    driverName: 'Amara Okafor',
    status: 'ON_TIME',
    eta: '1h 15m',
    progressPercent: 45,
  },
  {
    id: 'trp-5',
    tripNumber: '#TRP-4069',
    companyName: 'Horizon Foods',
    origin: 'Dallas DFW',
    destination: 'Fort Worth Central',
    driverName: 'Elena Rostova',
    status: 'ON_TIME',
    eta: '20 mins',
    progressPercent: 90,
  },
];

export const ActiveTripsTable: React.FC<ActiveTripsTableProps> = ({
  trips = DEFAULT_ACTIVE_TRIPS,
  totalActiveCount = 48,
}) => {
  return (
    <div className="bg-surface-container rounded-2xl shadow-sm border border-border overflow-hidden flex flex-col min-w-0">
      {/* Header */}
      <div className="p-5 sm:p-6 pb-4 flex items-center justify-between border-b border-border gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex flex-col min-w-0">
          <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
            Active Trips
          </h2>
          <p className="text-xs sm:text-[13px] text-on-surface-variant mt-0.5">
            Real-time fleet transit & route progression
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high border border-border text-on-surface-variant text-[11px] sm:text-[12px] font-medium shrink-0">
          <span className="w-2 h-2 rounded-full bg-tertiary" />
          <span>
            {trips.length} of {totalActiveCount} shown
          </span>
        </div>
      </div>

      {/* Table Container with self-contained horizontal scroll */}
      <div className="overflow-x-auto w-full min-w-0">
        <table className="w-full text-left font-body-md text-[13px] min-w-[700px]">
          <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase tracking-wider text-[11px] border-b border-border">
            <tr>
              <th scope="col" className="py-3.5 px-6 font-semibold">
                Trip ID
              </th>
              <th scope="col" className="py-3.5 px-4 font-semibold">
                Company
              </th>
              <th scope="col" className="py-3.5 px-4 font-semibold">
                Route
              </th>
              <th scope="col" className="py-3.5 px-4 font-semibold">
                Driver
              </th>
              <th scope="col" className="py-3.5 px-4 font-semibold">
                Status
              </th>
              <th scope="col" className="py-3.5 px-4 font-semibold">
                ETA
              </th>
              <th scope="col" className="py-3.5 px-6 font-semibold">
                Progress
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {trips.map((trip) => {
              const badge = getTripStatusBadgeConfig(trip.status);
              const progressColor =
                trip.status === 'DELAYED'
                  ? 'bg-error'
                  : trip.status === 'AT_RISK'
                  ? 'bg-amber-400'
                  : 'bg-tertiary';

              return (
                <tr
                  key={trip.id || trip.tripNumber}
                  className="hover:bg-surface-container-high/40 transition-colors"
                >
                  <td className="py-4 px-6 font-telemetry-num font-semibold text-on-surface">
                    {trip.tripNumber}
                  </td>
                  <td className="py-4 px-4 text-on-surface font-medium">{trip.companyName}</td>
                  <td className="py-4 px-4 text-on-surface-variant">
                    <div className="flex items-center gap-1.5">
                      <span>{trip.origin}</span>
                      <span className="material-symbols-outlined text-[14px] text-outline">
                        trending_flat
                      </span>
                      <span className="text-on-surface font-medium">{trip.destination}</span>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-on-surface">
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-outline">
                        account_circle
                      </span>
                      <span>{trip.driverName}</span>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <Badge
                      dot
                      className={`${badge.bgClass} ${badge.textClass}`}
                    >
                      {badge.label}
                    </Badge>
                  </td>
                  <td className="py-4 px-4 text-on-surface font-medium">{trip.eta}</td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="w-24 bg-surface-container-high rounded-full h-1.5 overflow-hidden border border-border">
                        <div
                          className={`${progressColor} h-1.5 rounded-full`}
                          style={{ width: `${trip.progressPercent}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-label-sm text-outline">
                        {trip.progressPercent}%
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
