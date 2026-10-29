import {
  CheckCircle2,
  CircleAlert,
  Clock,
  CreditCard,
  FileText,
  ListChecks,
  LoaderCircle,
  Receipt,
  RefreshCw,
  Search,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile } from '../../profile/services/companyProfile.service';
import { companyInvoicesService } from '../services/companyInvoices.service';
import type { CompanyInvoice } from '../types';
import { errorMessage } from '../../../utils/errors';
import '../../../assets/orders-list.css';
import '../../../assets/billing.css';

type InvoicesState =
  | { status: 'loading' }
  | { status: 'ready'; invoices: CompanyInvoice[] }
  | { status: 'error'; message: string };

export function formatPaymentStatus(status?: string | null): string {
  if (!status) return '—';
  const s = status.toLowerCase();
  if (s === 'payment_submitted' || s === 'in_progress' || s === 'in-progress') {
    return 'In Progress';
  }
  if (s === 'paid') return 'Paid';
  if (s === 'pending') return 'Pending';
  if (s === 'unpaid') return 'Unpaid';
  if (s === 'overdue') return 'Overdue';
  if (s === 'partial') return 'Partial';
  if (s === 'rejected' || s === 'declined') return 'Payment Proof Declined';
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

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

export function InvoicesPage() {
  const { session } = useAuth();
  const [state, setState] = useState<InvoicesState>({ status: 'loading' });
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'unpaid' | 'in_progress' | 'overdue'>('all');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    setState({ status: 'loading' });

    companyInvoicesService
      .list(controller.signal)
      .then((invoices) => {
        if (isMounted) {
          setState({ status: 'ready', invoices });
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

  const filteredInvoices = useMemo(() => {
    if (state.status !== 'ready') return [];
    return state.invoices.filter((inv) => {
      const matchesSearch =
        !searchTerm.trim() ||
        inv.invoice_number.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
        String(inv.id).includes(searchTerm.trim());

      const invStatus = (inv.payment_status || '').toLowerCase();
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'in_progress' && (invStatus === 'in_progress' || invStatus === 'payment_submitted')) ||
        invStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [state, searchTerm, statusFilter]);

  // KPI Calculations
  const totalInvoiced = useMemo(() => {
    if (state.status !== 'ready') return 0;
    return state.invoices.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
  }, [state]);

  const pendingAmount = useMemo(() => {
    if (state.status !== 'ready') return 0;
    return state.invoices
      .filter((inv) => inv.payment_status !== 'paid')
      .reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
  }, [state]);

  if (!session || !canAccessCompanyProfile(session.user)) {
    return (
      <div className="orders-page billing-page-container">
        <div className="portal-page-heading">
          <div>
            <p className="portal-eyebrow">Financial Accounts</p>
            <h1>My Invoices</h1>
          </div>
        </div>
        <section className="company-orders-state" aria-labelledby="invoices-unauth-heading">
          <CircleAlert size={32} aria-hidden="true" />
          <h2 id="invoices-unauth-heading">Company invoices unavailable</h2>
          <p>Please sign in with a verified corporate account to access your invoices.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="orders-page billing-page-container">
      <div className="portal-page-heading">
        <div>
          <p className="portal-eyebrow">Financial Accounts</p>
          <h1>My Invoices</h1>
          <p className="portal-page-description">
            Track corporate invoices, payment due dates, tax breakdowns, and settlement history.
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="billing-kpi-grid">
        <div className="billing-kpi-card is-highlight">
          <div className="billing-kpi-card-header">
            <span>Total Invoiced</span>
            <TrendingUp size={18} />
          </div>
          <div className="billing-kpi-value">{formatCurrency(totalInvoiced)}</div>
          <div className="billing-kpi-subtitle">Total invoiced billing volume</div>
        </div>

        <div className="billing-kpi-card">
          <div className="billing-kpi-card-header">
            <span>Outstanding Balance</span>
            <Clock size={18} />
          </div>
          <div className="billing-kpi-value" style={{ color: pendingAmount > 0 ? '#d97706' : 'inherit' }}>
            {formatCurrency(pendingAmount)}
          </div>
          <div className="billing-kpi-subtitle">Unpaid or pending invoices</div>
        </div>

        <div className="billing-kpi-card is-success">
          <div className="billing-kpi-card-header">
            <span>Total Invoices</span>
            <ListChecks size={18} />
          </div>
          <div className="billing-kpi-value">
            {state.status === 'ready' ? state.invoices.length : '—'}
          </div>
          <div className="billing-kpi-subtitle">Issued invoices</div>
        </div>
      </div>

      {/* Responsive Toolbar */}
      <div className="billing-toolbar">
        <div className="billing-toolbar-left">
          <div className="billing-search-box">
            <Search size={16} className="billing-search-icon" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search by invoice number (e.g. INV-2026)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="billing-search-input"
              aria-label="Search invoices"
            />
          </div>

          <div className="billing-filter-group" role="tablist" aria-label="Filter invoices by status">
            {(['all', 'paid', 'unpaid', 'in_progress', 'overdue'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`billing-filter-btn${statusFilter === tab ? ' is-active' : ''}`}
                aria-selected={statusFilter === tab}
              >
                {tab === 'in_progress' ? 'In Progress' : tab}
              </button>
            ))}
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

      {/* Main States */}
      {state.status === 'loading' && (
        <section
          className="company-orders-state"
          role="region"
          aria-label="Loading invoices"
          style={{ minHeight: '300px' }}
        >
          <LoaderCircle size={36} className="spin" aria-hidden="true" />
          <h2>Loading invoices...</h2>
          <p>Retrieving payment records and corporate invoices.</p>
        </section>
      )}

      {state.status === 'error' && (
        <section
          className="company-orders-state"
          role="alert"
          aria-labelledby="invoices-error-title"
          style={{ minHeight: '300px' }}
        >
          <CircleAlert size={36} aria-hidden="true" style={{ color: 'var(--error, #ef4444)' }} />
          <h2 id="invoices-error-title">Couldn't load your invoices</h2>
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

      {state.status === 'ready' && filteredInvoices.length === 0 && (
        <section
          className="company-orders-state"
          role="region"
          aria-label="No invoices found"
          style={{ minHeight: '300px' }}
        >
          <Receipt size={36} aria-hidden="true" />
          <h2>No invoices found</h2>
          <p>
            {searchTerm || statusFilter !== 'all'
              ? 'No invoices match your current search or status filter criteria.'
              : 'There are no corporate invoices issued to your account yet.'}
          </p>
          {(searchTerm || statusFilter !== 'all') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('all');
              }}
              className="company-orders-button"
              style={{ marginTop: '14px' }}
            >
              Clear filters
            </button>
          )}
        </section>
      )}

      {/* Invoices List */}
      {state.status === 'ready' && filteredInvoices.length > 0 && (
        <ul className="billing-cards-list" aria-label="Corporate Invoices">
          {filteredInvoices.map((inv) => (
            <li key={inv.id}>
              <article className="billing-card" aria-labelledby={`inv-title-${inv.id}`}>
                <div className="billing-card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '8px',
                        background: 'color-mix(in srgb, var(--primary) 12%, var(--surface))',
                        color: 'var(--primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <CreditCard size={18} />
                    </div>
                    <div>
                      <h2 id={`inv-title-${inv.id}`} className="billing-card-title">
                        {inv.invoice_number}
                      </h2>
                      <div className="billing-card-period">
                        Issued on {formatDate(inv.issue_date)}
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const isInvRejected =
                      (inv.payment_status === 'pending' || inv.payment_status === 'unpaid') &&
                      Boolean((inv as any).payment_notes && (inv as any).payment_reference);

                    return (
                      <span
                        className={`billing-badge ${
                          isInvRejected
                            ? 'billing-badge-rejected'
                            : `billing-badge-${inv.payment_status}`
                        }`}
                      >
                        {inv.payment_status === 'paid' && <CheckCircle2 size={13} />}
                        {(inv.payment_status === 'in_progress' || inv.payment_status === 'payment_submitted') && (
                          <Clock size={13} />
                        )}
                        {isInvRejected && <XCircle size={13} />}
                        {isInvRejected
                          ? 'Payment Declined'
                          : formatPaymentStatus(inv.payment_status)}
                      </span>
                    );
                  })()}
                </div>

                <div className="billing-card-body">
                  <div className="billing-meta-item">
                    <span className="billing-meta-label">Total Amount</span>
                    <span className="billing-meta-value highlight">
                      {formatCurrency(inv.total_amount)}
                    </span>
                  </div>

                  <div className="billing-meta-item">
                    <span className="billing-meta-label">Payment Status</span>
                    <span className="billing-meta-value">
                      {(inv.payment_status === 'pending' || inv.payment_status === 'unpaid') &&
                      Boolean((inv as any).payment_notes && (inv as any).payment_reference) ? (
                        <span style={{ color: '#ef4444', fontWeight: 600 }}>Payment Proof Declined</span>
                      ) : (
                        formatPaymentStatus(inv.payment_status)
                      )}
                    </span>
                  </div>

                  <div className="billing-meta-item">
                    <span className="billing-meta-label">Issue Date</span>
                    <span className="billing-meta-value">{formatDate(inv.issue_date)}</span>
                  </div>

                  <div className="billing-meta-item">
                    <span className="billing-meta-label">Due Date</span>
                    <span className="billing-meta-value">{formatDate(inv.due_date)}</span>
                  </div>
                </div>

                <div className="billing-card-footer">
                  {inv.statement_id && (
                    <Link
                      to={`/billing/statements/${inv.statement_id}`}
                      style={{
                        fontSize: '12px',
                        color: 'var(--on-surface-variant)',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      Linked to {inv.statement_number ? `Statement ${inv.statement_number}` : `Statement #${inv.statement_id}`}
                    </Link>
                  )}
                  <Link
                    to={`/billing/invoices/${inv.invoice_number || inv.id}`}
                    className="company-orders-button"
                    aria-label={`View details for Invoice ${inv.invoice_number}`}
                  >
                    <FileText size={14} />
                    View details for Invoice {inv.invoice_number}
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
