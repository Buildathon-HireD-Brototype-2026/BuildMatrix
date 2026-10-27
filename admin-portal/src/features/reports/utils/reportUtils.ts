import {
  BillingIssueReportItem,
  CompanyPerformanceReportItem,
  DateRangePreset,
  DriverDelayReportItem,
  DriverPayoutReportItem,
  DriverWorkReportItem,
  OrderReportItem,
  TripReportItem,
} from '../types';

/**
 * Calculates start and end date strings (YYYY-MM-DD) from a preset
 */
export function getDateRangeFromPreset(preset: DateRangePreset): { startDate?: string; endDate?: string } {
  const now = new Date();
  const formatYMD = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  if (preset === 'today') {
    const todayStr = formatYMD(now);
    return { startDate: todayStr, endDate: todayStr };
  }

  if (preset === 'this_week') {
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    // Monday as start of week (in JS Sunday is 0)
    const diff = (day === 0 ? -6 : 1) - day;
    startOfWeek.setDate(startOfWeek.getDate() + diff);
    return { startDate: formatYMD(startOfWeek), endDate: formatYMD(now) };
  }

  if (preset === 'this_month') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return { startDate: formatYMD(startOfMonth), endDate: formatYMD(now) };
  }

  return {};
}

/**
 * Download a CSV file in the browser using Blob URL
 */
export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
): void {
  const sanitize = (val: string | number | null | undefined): string => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const csvRows = [
    headers.map((h) => sanitize(h)).join(','),
    ...rows.map((r) => r.map((c) => sanitize(c)).join(',')),
  ];

  const blob = new Blob(['\uFEFF' + csvRows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportBillingIssuesCsv(data: BillingIssueReportItem[]): void {
  const headers = [
    'Trip ID',
    'Trip Number',
    'Company',
    'Trip Amount (INR)',
    'Billed Amount (INR)',
    'Discrepancy (INR)',
    'Discrepancy Reason',
    'Status',
    'Invoice Number',
    'Created At',
  ];
  const rows = data.map((item) => [
    item.trip_id,
    item.trip_number,
    item.company_name,
    item.trip_amount,
    item.billed_amount,
    item.discrepancy_amount,
    item.discrepancy_reason,
    item.status,
    item.invoice_number || 'N/A',
    item.created_at || '',
  ]);
  exportToCsv(`hired-billing-issues-${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
}

export function exportDriverDelaysCsv(data: DriverDelayReportItem[]): void {
  const headers = [
    'Driver ID',
    'Driver Name',
    'Phone',
    'Assigned Trips',
    'Delayed Trips',
    'Avg Delay (Minutes)',
    'On-Time Fulfillment %',
  ];
  const rows = data.map((item) => [
    item.driver_id,
    item.driver_name,
    item.driver_phone,
    item.assigned_trips,
    item.delayed_trips,
    item.avg_delay_minutes,
    `${item.on_time_percentage}%`,
  ]);
  exportToCsv(`hired-driver-delays-${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
}

export function exportCompanyPerformanceCsv(data: CompanyPerformanceReportItem[]): void {
  const headers = [
    'Company ID',
    'Company Name',
    'Total Orders',
    'Accepted %',
    'Closed Trips',
    'On-Time Fulfillment %',
    'Total Spend (INR)',
  ];
  const rows = data.map((item) => [
    item.company_id,
    item.company_name,
    item.total_orders,
    `${item.accepted_percentage}%`,
    item.closed_trips,
    `${item.on_time_fulfillment_percentage}%`,
    item.total_spend,
  ]);
  exportToCsv(`hired-company-performance-${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
}

export function exportDriverPayoutsCsv(data: DriverPayoutReportItem[]): void {
  const headers = [
    'Driver ID',
    'Driver Name',
    'Phone',
    'Closed Trips',
    'Total Earned (INR)',
    'Pending Payouts (INR)',
    'Credited Payouts (INR)',
    'Wallet Balance (INR)',
  ];
  const rows = data.map((item) => [
    item.driver_id,
    item.driver_name,
    item.driver_phone,
    item.closed_trips,
    item.total_earned,
    item.pending_payouts,
    item.credited_payouts,
    item.wallet_balance,
  ]);
  exportToCsv(`hired-driver-payouts-${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
}

export function exportTripReportCsv(data: TripReportItem[]): void {
  const headers = [
    'Trip #',
    'Company',
    'Driver',
    'Route',
    'Amount (INR)',
    'Status',
    'Distance (km)',
    'Duration (mins)',
    'Start Time',
    'End Time',
    'Created At',
  ];
  const rows = data.map((item) => [
    item.trip_number,
    item.company_name,
    item.driver_name,
    item.route,
    item.trip_amount,
    item.status,
    item.distance_km,
    item.duration_minutes ?? 'N/A',
    item.start_time || 'Not started',
    item.end_time || 'Active / In transit',
    item.created_at,
  ]);
  exportToCsv(`hired-trip-report-${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
}

export function exportOrderReportCsv(data: OrderReportItem[]): void {
  const headers = [
    'Order #',
    'Company',
    'Source Channel',
    'Pickup Location',
    'Drop Location',
    'Requested Schedule',
    'Vehicle Type',
    'Passengers',
    'Estimated Fare (INR)',
    'Status',
    'Rejection Reason',
    'Fulfillment Trip #',
    'Created At',
  ];
  const rows = data.map((item) => [
    item.order_number,
    item.company_name,
    item.source === 'portal' ? 'B2B Client (Portal)' : 'Admin Manual Booking',
    item.pickup_location,
    item.drop_location,
    `${item.requested_date} ${item.requested_time}`,
    item.vehicle_type,
    item.passenger_count,
    item.estimated_amount,
    item.status,
    item.rejection_reason || 'N/A',
    item.trip_number || 'Pending Assignment',
    item.created_at,
  ]);
  exportToCsv(`hired-order-report-${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
}

export function exportDriverWorkCsv(data: DriverWorkReportItem[]): void {
  const headers = [
    'Driver ID',
    'Driver Name',
    'Phone',
    'Trips Completed',
    'Total Fares (INR)',
    'Driver Earnings (INR)',
    'Total Distance (km)',
    'Active Duty Days',
    'Total Hours Online',
  ];
  const rows = data.map((item) => [
    item.driver_id,
    item.driver_name,
    item.driver_phone,
    item.trips_completed,
    item.total_fares,
    item.total_driver_earnings,
    item.total_distance_km,
    item.active_days,
    item.total_hours_online,
  ]);
  exportToCsv(`hired-driver-work-${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
}
