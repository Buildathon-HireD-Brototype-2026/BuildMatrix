import { useEffect, useState } from 'react';
import { FileText, RefreshCw } from 'lucide-react';
import { companyTripsService } from '../services/companyTrips.service';
import type { TripReportResponse } from '../types';
import { errorMessage } from '../../../utils/errors';

type ReportState =
  | { status: 'loading' }
  | { status: 'ready'; report: TripReportResponse }
  | { status: 'error'; message: string };

const money = (value?: number | null) => value == null ? 'Not available' :
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value);
const dateTime = (value?: string | null) => value && !Number.isNaN(Date.parse(value))
  ? new Date(value).toLocaleString('en-IN') : 'Not recorded';
const safeUrl = (value?: string | null) => value && /^https?:\/\//i.test(value) ? value : undefined;

export function TripReportPanel({ tripId, completed, companyId }: {
  tripId: string; completed: boolean; companyId: number;
}) {
  const [state, setState] = useState<ReportState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!completed) return;
    const controller = new AbortController();
    setState({ status: 'loading' });
    companyTripsService.getReport(tripId, controller.signal).then(report => {
      if (controller.signal.aborted) return;
      if (!report || typeof report.is_closed !== 'boolean') throw new Error('The trip report could not be read. Please try again.');
      if (report.company_id != null && Number(report.company_id) !== companyId) throw new Error('This trip report is unavailable for your company.');
      setState({ status: 'ready', report });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ status: 'error', message: errorMessage(error) });
    });
    return () => controller.abort();
  }, [tripId, completed, companyId, attempt]);

  const report = state.status === 'ready' ? state.report : null;
  return (
    <section id="trip-report" className="order-details-card trip-report" aria-labelledby="report-heading">
      <h2 id="report-heading" className="order-card-title"><FileText size={18} aria-hidden="true" />Trip Report</h2>
      {!completed ? <p>Trip report is available after completion.</p> : state.status === 'loading' ? (
        <p role="status" aria-busy="true">Loading trip report...</p>
      ) : state.status === 'error' ? (
        <div><p role="alert">Couldn't load trip report. {state.message}</p>
          <button className="company-orders-button" onClick={() => setAttempt(value => value + 1)}><RefreshCw size={16} aria-hidden="true" />Retry report</button>
        </div>
      ) : report && !report.is_closed ? (
        <div><p>{report.message || 'The trip report is not available yet.'}</p>
          <button className="company-orders-button" onClick={() => setAttempt(value => value + 1)}>Refresh report</button>
        </div>
      ) : report && (
        <>
          <p className="trip-report-confirmation">{report.verification?.delivery_confirmed ? 'Delivery confirmed' : 'Trip completed'}</p>
          <dl className="trip-report-facts">
            <div><dt>Trip reference</dt><dd>{report.trip_number}</dd></div>
            <div><dt>Driver</dt><dd>{report.driver?.name || 'Not recorded'}</dd></div>
            <div><dt>Pickup</dt><dd>{report.route?.pickup_location || 'Not recorded'}</dd></div>
            <div><dt>Drop-off</dt><dd>{report.route?.drop_location || 'Not recorded'}</dd></div>
            <div><dt>Started at</dt><dd>{dateTime(report.timings?.start_time)}</dd></div>
            <div><dt>Completed at</dt><dd>{dateTime(report.completed_at || report.timings?.end_time)}</dd></div>
            <div><dt>Actual duration</dt><dd>{report.timings?.actual_duration_minutes == null ? 'Not recorded' : `${report.timings.actual_duration_minutes} minutes`}</dd></div>
            <div><dt>Agreed fare</dt><dd>{money(report.financials?.agreed_fare)}</dd></div>
            <div><dt>Route expenses</dt><dd>{money(report.financials?.total_expenses)}</dd></div>
          </dl>
          {!!report.financials?.expenses?.length && <ul className="trip-report-expenses">
            {report.financials.expenses.map(expense => <li key={expense.id}>
              <span>{expense.expense_type}: {money(Number(expense.amount))}</span>
              {expense.description && <span>{expense.description}</span>}
              {safeUrl(expense.receipt_url) && <a href={safeUrl(expense.receipt_url)} target="_blank" rel="noreferrer">View receipt</a>}
            </li>)}
          </ul>}
          {safeUrl(report.verification?.closure_selfie_url) && <a href={safeUrl(report.verification?.closure_selfie_url)} target="_blank" rel="noreferrer">View delivery proof</a>}
          {report.notes && <p>{report.notes}</p>}
        </>
      )}
    </section>
  );
}
