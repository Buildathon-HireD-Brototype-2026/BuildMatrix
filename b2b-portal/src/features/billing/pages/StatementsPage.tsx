import {
  CheckCircle2,
  CircleAlert,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  Receipt,
  RefreshCw,
  Search,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile } from '../../profile/services/companyProfile.service';
import { companyStatementsService } from '../services/companyStatements.service';
import type { MonthlyStatement } from '../types';
import { errorMessage } from '../../../utils/errors';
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

type StatementsState =
  | { status: 'loading' }
  | { status: 'ready'; statements: MonthlyStatement[] }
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

export function StatementsPage() {
  const { session } = useAuth();
  const [state, setState] = useState<StatementsState>({ status: 'loading' });
  const [searchTerm, setSearchTerm] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    setState({ status: 'loading' });

    companyStatementsService
      .list(controller.signal)
      .then((statements) => {
        if (isMounted) {
          setState({ status: 'ready', statements });
        }
      })
      .catch((err) => {
        if (!isMounted || controller.signal.aborted) return;
        setState({
          status: 'error',
          message: errorMessage(err),
        });
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [retryCount]);

  const filteredStatements = useMemo(() => {
    if (state.status !== 'ready') return [];
    return state.statements.filter((s) => {
      const period = `${MONTH_NAMES[s.month]} ${s.year}`.toLowerCase();
      const idStr = String(s.id).toLowerCase();
      const q = searchTerm.toLowerCase().trim();
      if (!q) return true;
      return period.includes(q) || idStr.includes(q);
    });
  }, [state, searchTerm]);

  // Financial KPI totals
  const totalBilled = useMemo(() => {
    if (state.status !== 'ready') return 0;
    return state.statements.reduce((sum, s) => sum + Number(s.net_amount || s.total_amount || 0), 0);
  }, [state]);

  const totalTrips = useMemo(() => {
    if (state.status !== 'ready') return 0;
    return state.statements.reduce((sum, s) => sum + Number(s.total_trips || 0), 0);
  }, [state]);

  if (!session || !canAccessCompanyProfile(session.user)) {
    return (
      <div className="orders-page billing-page-container">
        <div className="portal-page-heading">
          <div>
            <p className="portal-eyebrow">Financial Accounts</p>
            <h1>My Statements</h1>
          </div>
        </div>
        <section className="company-orders-state" aria-labelledby="statements-unauth-heading">
          <CircleAlert size={32} aria-hidden="true" />
          <h2 id="statements-unauth-heading">Company statements unavailable</h2>
          <p>Please sign in with a verified corporate account linked to a company to access monthly statements.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="orders-page billing-page-container">
      <div className="portal-page-heading">
        <div>
          <p className="portal-eyebrow">Financial Accounts</p>
          <h1>My Statements</h1>
          <p className="portal-page-description">
            View verified monthly billing statements, audited dispatch settlements, and itemized trip reconciliations.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="billing-kpi-grid">
        <div className="billing-kpi-card is-highlight">
          <div className="billing-kpi-card-header">
            <span>Total Verified Billing</span>
            <TrendingUp size={18} />
          </div>
          <div className="billing-kpi-value">{formatCurrency(totalBilled)}</div>
          <div className="billing-kpi-subtitle">Across all verified billing periods</div>
        </div>

        <div className="billing-kpi-card is-success">
          <div className="billing-kpi-card-header">
            <span>Consolidated Trips</span>
            <Receipt size={18} />
          </div>
          <div className="billing-kpi-value">{totalTrips} Trips</div>
          <div className="billing-kpi-subtitle">Completed dispatches reconciled</div>
        </div>

        <div className="billing-kpi-card">
          <div className="billing-kpi-card-header">
            <span>Verified Statements</span>
            <CheckCircle2 size={18} />
          </div>
          <div className="billing-kpi-value">
            {state.status === 'ready' ? state.statements.length : '—'}
          </div>
          <div className="billing-kpi-subtitle">Ready for corporate payment</div>
        </div>
      </div>

      {/* Responsive Toolbar */}
      <div className="billing-toolbar">
        <div className="billing-toolbar-left">
          <div className="billing-search-box">
            <Search size={16} className="billing-search-icon" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search by period (e.g. September) or Statement #..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="billing-search-input"
              aria-label="Search statements"
            />
          </div>
        </div>

        <button
          onClick={() => setRetryCount((c) => c + 1)}
          className="company-orders-button billing-toolbar-action"
          type="button"
        >
          <RefreshCw size={14} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {/* Main Content States */}
      {state.status === 'loading' && (
        <section
          className="company-orders-state"
          role="region"
          aria-label="Loading statements"
          style={{ minHeight: '300px' }}
        >
          <LoaderCircle size={36} className="spin" aria-hidden="true" />
          <h2>Loading statements...</h2>
          <p>Retrieving verified monthly statements for your company.</p>
        </section>
      )}

      {state.status === 'error' && (
        <section
          className="company-orders-state"
          role="alert"
          aria-labelledby="statements-error-title"
          style={{ minHeight: '300px' }}
        >
          <CircleAlert size={36} aria-hidden="true" style={{ color: 'var(--error, #ef4444)' }} />
          <h2 id="statements-error-title">Couldn't load your statements</h2>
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
      )}

      {state.status === 'ready' && filteredStatements.length === 0 && (
        <section
          className="company-orders-state"
          role="region"
          aria-labelledby="statements-empty-title"
          style={{ minHeight: '300px' }}
        >
          <FileSpreadsheet size={40} aria-hidden="true" style={{ opacity: 0.6 }} />
          <h2 id="statements-empty-title">No statements found</h2>
          <p>
            {searchTerm
              ? 'No monthly statements match your search criteria.'
              : 'Verified monthly billing statements will appear here once dual-admin audit verification is complete.'}
          </p>
        </section>
      )}

      {state.status === 'ready' && filteredStatements.length > 0 && (
        <ul className="billing-list" role="list" aria-label="Company statements list">
          {filteredStatements.map((stmt) => (
            <li key={stmt.id}>
              <article className="billing-card" aria-labelledby={`stmt-title-${stmt.id}`}>
                <div className="billing-card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '8px',
                        backgroundColor: 'rgba(2, 132, 199, 0.1)',
                        color: 'var(--primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Receipt size={18} />
                    </div>
                    <div>
                      <h2 id={`stmt-title-${stmt.id}`} className="billing-card-title">
                        {stmt.statement_number ? `Statement ${stmt.statement_number}` : `Statement #${stmt.id}`}
                      </h2>
                      <div className="billing-card-period">
                        {MONTH_NAMES[stmt.month]} {stmt.year}
                      </div>
                    </div>
                  </div>

                  <span className={`billing-badge billing-badge-${stmt.status}`}>
                    <CheckCircle2 size={13} />
                    {stmt.status}
                  </span>
                </div>

                <div className="billing-card-body">
                  <div className="billing-meta-item">
                    <span className="billing-meta-label">Total Amount</span>
                    <span className="billing-meta-value highlight">
                      {formatCurrency(stmt.net_amount || stmt.total_amount)}
                    </span>
                  </div>

                  <div className="billing-meta-item">
                    <span className="billing-meta-label">Trips Included</span>
                    <span className="billing-meta-value">{stmt.total_trips || 0} Trips</span>
                  </div>

                  <div className="billing-meta-item">
                    <span className="billing-meta-label">Operational Expenses</span>
                    <span className="billing-meta-value">{formatCurrency(stmt.total_expenses)}</span>
                  </div>

                  <div className="billing-meta-item">
                    <span className="billing-meta-label">Issued On</span>
                    <span className="billing-meta-value">{formatDate(stmt.created_at)}</span>
                  </div>
                </div>

                <div className="billing-card-footer">
                  <Link
                    to={`/billing/statements/${stmt.id}`}
                    className="company-orders-button"
                    aria-label={`View details for ${stmt.statement_number ? `Statement ${stmt.statement_number}` : `Statement #${stmt.id}`}`}
                  >
                    <FileText size={14} />
                    View details for {stmt.statement_number ? `Statement ${stmt.statement_number}` : `Statement #${stmt.id}`}
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
