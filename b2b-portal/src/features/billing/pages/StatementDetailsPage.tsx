import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  FileSpreadsheet,
  LoaderCircle,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile } from '../../profile/services/companyProfile.service';
import { companyStatementsService } from '../services/companyStatements.service';
import type { StatementDetails, StatementTrip } from '../types';
import { errorMessage } from '../../../utils/errors';
import '../../../assets/order-details.css';
import '../../../assets/orders-list.css';
import '../../../assets/billing.css';

const MONTH_NAMES = [
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

type StatementDetailsState =
  | { status: 'loading' }
  | { status: 'ready'; statement: StatementDetails }
  | { status: 'forbidden' }
  | { status: 'not_found' }
  | { status: 'error'; message: string };

function formatDate(dateStr?: string | Date | null): string {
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

function formatCurrency(amount: number | string | undefined): string {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function StatementDetailsPage() {
  const { session } = useAuth();
  const { statementId } = useParams<{ statementId: string }>();
  const [state, setState] = useState<StatementDetailsState>({ status: 'loading' });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!statementId) return;

    const controller = new AbortController();
    let isMounted = true;

    setState({ status: 'loading' });

    companyStatementsService
      .getById(statementId, controller.signal)
      .then((statement) => {
        if (!isMounted) return;

        // Cross-company verification guard
        if (
          session?.user?.company_id &&
          statement.company_id &&
          Number(statement.company_id) !== Number(session.user.company_id)
        ) {
          setState({ status: 'forbidden' });
          return;
        }

        // Eligibility verification guard: only published statements can be accessed by company
        if (statement.status !== 'published') {
          setState({ status: 'not_found' });
          return;
        }

        setState({ status: 'ready', statement });
      })
      .catch((err) => {
        if (!isMounted || controller.signal.aborted) return;
        const status = err.response?.status;
        if (status === 404) {
          setState({ status: 'not_found' });
        } else if (status === 403) {
          setState({ status: 'forbidden' });
        } else {
          setState({
            status: 'error',
            message: errorMessage(err),
          });
        }
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [statementId, retryCount, session]);

  if (!session || !canAccessCompanyProfile(session.user)) {
    return (
      <div className="order-details-container billing-page-container">
        <section className="company-orders-state" aria-labelledby="statement-auth-heading">
          <CircleAlert size={32} aria-hidden="true" />
          <h2 id="statement-auth-heading">Company account required</h2>
          <p>Please sign in with a verified corporate account to access statement details.</p>
        </section>
      </div>
    );
  }

  if (state.status === 'loading') {
    return (
      <div className="order-details-container billing-page-container">
        <div style={{ marginBottom: '20px' }}>
          <Link to="/billing/statements" className="portal-back-link">
            <ArrowLeft size={16} />
            Back to Statements
          </Link>
        </div>
        <section
          className="company-orders-state"
          role="region"
          aria-label="Loading statement details"
          style={{ minHeight: '350px' }}
        >
          <LoaderCircle size={36} className="spin" aria-hidden="true" />
          <h2>Loading statement details...</h2>
          <p>Fetching itemized audit breakdowns and consolidated trips.</p>
        </section>
      </div>
    );
  }

  if (state.status === 'forbidden') {
    return (
      <div className="order-details-container billing-page-container">
        <div style={{ marginBottom: '20px' }}>
          <Link to="/billing/statements" className="portal-back-link">
            <ArrowLeft size={16} />
            Back to Statements
          </Link>
        </div>
        <section
          className="company-orders-state"
          role="region"
          aria-labelledby="stmt-forbidden-heading"
          style={{ minHeight: '350px' }}
        >
          <CircleAlert size={40} aria-hidden="true" style={{ color: 'var(--error, #ef4444)' }} />
          <h2 id="stmt-forbidden-heading">Access restricted</h2>
          <p>This statement is either pending audit verification or belongs to another organization.</p>
        </section>
      </div>
    );
  }

  if (state.status === 'not_found') {
    return (
      <div className="order-details-container billing-page-container">
        <div style={{ marginBottom: '20px' }}>
          <Link to="/billing/statements" className="portal-back-link">
            <ArrowLeft size={16} />
            Back to Statements
          </Link>
        </div>
        <section
          className="company-orders-state"
          role="region"
          aria-labelledby="stmt-notfound-heading"
          style={{ minHeight: '350px' }}
        >
          <CircleAlert size={40} aria-hidden="true" />
          <h2 id="stmt-notfound-heading">Statement not found</h2>
          <p>The requested monthly statement could not be located.</p>
        </section>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="order-details-container billing-page-container">
        <div style={{ marginBottom: '20px' }}>
          <Link to="/billing/statements" className="portal-back-link">
            <ArrowLeft size={16} />
            Back to Statements
          </Link>
        </div>
        <section
          className="company-orders-state"
          role="alert"
          aria-labelledby="stmt-error-heading"
          style={{ minHeight: '350px' }}
        >
          <CircleAlert size={40} aria-hidden="true" style={{ color: 'var(--error, #ef4444)' }} />
          <h2 id="stmt-error-heading">Couldn't load statement details</h2>
          <p>{state.message}</p>
          <button
            onClick={() => setRetryCount((c) => c + 1)}
            className="company-orders-button"
            style={{ marginTop: '14px' }}
          >
            <RefreshCw size={14} />
            Try again
          </button>
        </section>
      </div>
    );
  }

  const { statement } = state;
  const periodName = `${MONTH_NAMES[statement.month]} ${statement.year}`;
  const trips = statement.trips || [];

  return (
    <div className="order-details-container billing-page-container">
      <div style={{ marginBottom: '20px' }}>
        <Link to="/billing/statements" className="portal-back-link">
          <ArrowLeft size={16} />
          Back to Statements
        </Link>
      </div>

      {/* Heading */}
      <div className="billing-details-heading">
        <div>
          <div className="billing-details-title-row">
            <h1 className="billing-details-title">
              {statement.statement_number ? `Statement ${statement.statement_number}` : `Statement #${statement.id}`}
            </h1>
            <span className={`billing-badge billing-badge-${statement.status}`}>
              <CheckCircle2 size={13} />
              {statement.status}
            </span>
          </div>
          <p style={{ fontSize: '14px', color: 'var(--on-surface-variant)', marginTop: '4px', margin: 0 }}>
            Billing Period: <strong>{periodName}</strong> • Generated on {formatDate(statement.created_at)}
          </p>
        </div>

        <button
          onClick={() => setRetryCount((c) => c + 1)}
          className="company-orders-button"
          type="button"
        >
          <RefreshCw size={14} aria-hidden="true" />
          Refresh Details
        </button>
      </div>

      {/* Financial Summary Cards */}
      <div className="billing-summary-grid">
        <div className="billing-summary-box highlight">
          <span className="billing-summary-label">Net Statement Total</span>
          <span className="billing-summary-amount">
            {formatCurrency(statement.net_amount || statement.total_amount)}
          </span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            Total payable after audit verification
          </span>
        </div>

        <div className="billing-summary-box">
          <span className="billing-summary-label">Agreed Trip Fare</span>
          <span className="billing-summary-amount">{formatCurrency(statement.total_amount)}</span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            Base transportation fares for {statement.total_trips || trips.length} trips
          </span>
        </div>

        <div className="billing-summary-box">
          <span className="billing-summary-label">Driver Payout Share</span>
          <span className="billing-summary-amount" style={{ color: 'var(--secondary, #0284c7)' }}>
            {formatCurrency(statement.total_driver_share)}
          </span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            {statement.driver_share_percent ? `${statement.driver_share_percent}% Tariff Rate` : 'Allocated driver earnings'}
          </span>
        </div>

        <div className="billing-summary-box">
          <span className="billing-summary-label">Platform Share</span>
          <span className="billing-summary-amount" style={{ color: 'var(--primary, #2563eb)' }}>
            {formatCurrency(statement.total_platform_share)}
          </span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            {statement.platform_share_percent ? `${statement.platform_share_percent}% Margin Rate` : 'Platform operational margin'}
          </span>
        </div>

        <div className="billing-summary-box">
          <span className="billing-summary-label">Operational Reimbursables</span>
          <span className="billing-summary-amount">{formatCurrency(statement.total_expenses)}</span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            Verified FASTag tolls, fuel & parking
          </span>
        </div>
      </div>

      {/* Included Trips Section */}
      <section
        className="billing-card"
        role="region"
        aria-label="Included Trips in Statement"
        style={{ marginTop: '24px' }}
      >
        <div className="billing-card-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Truck size={20} style={{ color: 'var(--primary)' }} />
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>
              Included Trips ({trips.length})
            </h2>
          </div>
          <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>
            Reconciled trips executed in {periodName}
          </span>
        </div>

        {trips.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--on-surface-variant)' }}>
            <FileSpreadsheet size={32} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
            <p>No trip line items recorded for this statement period.</p>
          </div>
        ) : (
          <div className="billing-table-wrapper">
            <table className="billing-table">
              <thead>
                <tr>
                  <th>Trip #</th>
                  <th>Order #</th>
                  <th>Route (Pickup & Drop)</th>
                  <th>Vehicle</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right' }}>Driver Share</th>
                  <th style={{ textAlign: 'right' }}>Platform Share</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {trips.map((trip: StatementTrip) => (
                  <tr key={trip.id || trip.trip_number}>
                    <td style={{ fontWeight: 600 }}>
                      <Link
                        to={`/trips/${trip.trip_number || trip.id}`}
                        style={{ color: 'var(--primary)', textDecoration: 'none' }}
                      >
                        {trip.trip_number || `TRP-${trip.id}`}
                      </Link>
                    </td>
                    <td>{trip.order_number || '—'}</td>
                    <td style={{ maxWidth: '320px' }}>
                      <div style={{ fontSize: '12px' }}>
                        <strong>From:</strong> {trip.pickup_location || '—'}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '2px' }}>
                        <strong>To:</strong> {trip.drop_location || '—'}
                      </div>
                    </td>
                    <td>{trip.vehicle_type || 'Commercial Vehicle'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      {formatCurrency(trip.statement_trip_amount || trip.trip_amount)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 600, color: 'var(--secondary, #0284c7)' }}>
                        {formatCurrency(trip.driver_share_amount)}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)' }}>
                        {(trip.applied_rate ?? trip.driver_share_percent) || 30}%
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 600, color: 'var(--primary, #2563eb)' }}>
                        {formatCurrency(trip.platform_share_amount)}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)' }}>
                        {trip.platform_share_percent || (100 - Number((trip.applied_rate ?? trip.driver_share_percent) || 30))}%
                      </div>
                    </td>
                    <td>
                      <span className="billing-badge billing-badge-verified">
                        {trip.status || 'completed'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
