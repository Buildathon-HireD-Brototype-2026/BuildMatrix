import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile } from '../../profile/services/companyProfile.service';
import { companyInvoicesService } from '../services/companyInvoices.service';
import type { CompanyInvoiceDetails, InvoiceItem } from '../types';
import { errorMessage } from '../../../utils/errors';
import '../../../assets/order-details.css';
import '../../../assets/orders-list.css';
import '../../../assets/billing.css';

type InvoiceDetailsState =
  | { status: 'loading' }
  | { status: 'ready'; invoice: CompanyInvoiceDetails }
  | { status: 'not_found' }
  | { status: 'forbidden' }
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

export function InvoiceDetailsPage() {
  const { session } = useAuth();
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const [state, setState] = useState<InvoiceDetailsState>({ status: 'loading' });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!invoiceId) return;

    const controller = new AbortController();
    let isMounted = true;

    setState({ status: 'loading' });

    companyInvoicesService
      .getById(invoiceId, controller.signal)
      .then((invoice) => {
        if (!isMounted) return;

        // Cross-company verification guard
        if (
          session?.user?.company_id &&
          invoice.company_id &&
          Number(invoice.company_id) !== Number(session.user.company_id)
        ) {
          setState({ status: 'forbidden' });
          return;
        }

        setState({ status: 'ready', invoice });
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
  }, [invoiceId, retryCount, session]);

  if (!session || !canAccessCompanyProfile(session.user)) {
    return (
      <div className="order-details-container billing-page-container">
        <section className="company-orders-state" aria-labelledby="invoice-auth-heading">
          <CircleAlert size={32} aria-hidden="true" />
          <h2 id="invoice-auth-heading">Company account required</h2>
          <p>Please sign in with a verified corporate account to access invoice details.</p>
        </section>
      </div>
    );
  }

  if (state.status === 'loading') {
    return (
      <div className="order-details-container billing-page-container">
        <div style={{ marginBottom: '20px' }}>
          <Link to="/billing/invoices" className="portal-back-link">
            <ArrowLeft size={16} />
            Back to Invoices
          </Link>
        </div>
        <section
          className="company-orders-state"
          role="region"
          aria-label="Loading invoice details"
          style={{ minHeight: '350px' }}
        >
          <LoaderCircle size={36} className="spin" aria-hidden="true" />
          <h2>Loading invoice details...</h2>
          <p>Fetching itemized billing records and payment information.</p>
        </section>
      </div>
    );
  }

  if (state.status === 'forbidden') {
    return (
      <div className="order-details-container billing-page-container">
        <div style={{ marginBottom: '20px' }}>
          <Link to="/billing/invoices" className="portal-back-link">
            <ArrowLeft size={16} />
            Back to Invoices
          </Link>
        </div>
        <section
          className="company-orders-state"
          role="region"
          aria-labelledby="inv-forbidden-heading"
          style={{ minHeight: '350px' }}
        >
          <CircleAlert size={40} aria-hidden="true" style={{ color: 'var(--error, #ef4444)' }} />
          <h2 id="inv-forbidden-heading">Access restricted</h2>
          <p>This invoice belongs to another company account.</p>
        </section>
      </div>
    );
  }

  if (state.status === 'not_found') {
    return (
      <div className="order-details-container billing-page-container">
        <div style={{ marginBottom: '20px' }}>
          <Link to="/billing/invoices" className="portal-back-link">
            <ArrowLeft size={16} />
            Back to Invoices
          </Link>
        </div>
        <section
          className="company-orders-state"
          role="region"
          aria-labelledby="inv-notfound-heading"
          style={{ minHeight: '350px' }}
        >
          <CircleAlert size={40} aria-hidden="true" />
          <h2 id="inv-notfound-heading">Invoice not found</h2>
          <p>The requested invoice could not be located in your records.</p>
        </section>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="order-details-container billing-page-container">
        <div style={{ marginBottom: '20px' }}>
          <Link to="/billing/invoices" className="portal-back-link">
            <ArrowLeft size={16} />
            Back to Invoices
          </Link>
        </div>
        <section
          className="company-orders-state"
          role="alert"
          aria-labelledby="inv-error-heading"
          style={{ minHeight: '350px' }}
        >
          <CircleAlert size={40} aria-hidden="true" style={{ color: 'var(--error, #ef4444)' }} />
          <h2 id="inv-error-heading">Couldn't load invoice details</h2>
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

  const { invoice } = state;
  const items = invoice.items || [];

  return (
    <div className="order-details-container billing-page-container">
      <div style={{ marginBottom: '20px' }}>
        <Link to="/billing/invoices" className="portal-back-link">
          <ArrowLeft size={16} />
          Back to Invoices
        </Link>
      </div>

      {/* Heading */}
      <div className="billing-details-heading">
        <div>
          <div className="billing-details-title-row">
            <h1 className="billing-details-title">
              {invoice.invoice_number}
            </h1>
            <span className={`billing-badge billing-badge-${invoice.payment_status}`}>
              {invoice.payment_status === 'paid' && <CheckCircle2 size={13} />}
              {invoice.payment_status}
            </span>
          </div>
          <p style={{ fontSize: '14px', color: 'var(--on-surface-variant)', marginTop: '4px', margin: 0 }}>
            Issued on {formatDate(invoice.issue_date)} • Due on {formatDate(invoice.due_date)}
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

      {/* Linked Statement Card if available */}
      {invoice.statement_id && (
        <div className="billing-linked-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Receipt size={20} style={{ color: 'var(--primary)', flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--on-surface)' }}>
                Linked Statement #{invoice.statement_id}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
                This invoice was generated from monthly settlement Statement #{invoice.statement_id}
              </div>
            </div>
          </div>
          <Link
            to={`/billing/statements/${invoice.statement_id}`}
            className="company-orders-button"
            style={{ padding: '6px 14px', fontSize: '12px' }}
          >
            <ExternalLink size={13} />
            View Associated Statement
          </Link>
        </div>
      )}

      {/* Financial Breakdown Cards */}
      <div className="billing-summary-grid">
        <div className="billing-summary-box highlight">
          <span className="billing-summary-label">Total Payable</span>
          <span className="billing-summary-amount">{formatCurrency(invoice.total_amount)}</span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            Payment Status: <strong style={{ textTransform: 'capitalize' }}>{invoice.payment_status}</strong>
          </span>
        </div>

        <div className="billing-summary-box">
          <span className="billing-summary-label">Subtotal</span>
          <span className="billing-summary-amount">{formatCurrency(invoice.subtotal)}</span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            Base amount before taxes
          </span>
        </div>

        <div className="billing-summary-box">
          <span className="billing-summary-label">Taxes & Levies</span>
          <span className="billing-summary-amount">{formatCurrency(invoice.tax_amount)}</span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            GST & Toll surcharges
          </span>
        </div>
      </div>

      {/* Line Items Table */}
      <section
        className="billing-card"
        role="region"
        aria-label="Invoice Line Items"
        style={{ marginTop: '24px' }}
      >
        <div className="billing-card-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileSpreadsheet size={20} style={{ color: 'var(--primary)' }} />
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>
              Invoice Items ({items.length})
            </h2>
          </div>
          <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>
            Itemized breakdown of charges
          </span>
        </div>

        {items.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--on-surface-variant)' }}>
            <FileText size={32} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
            <p>No line items available for this invoice.</p>
          </div>
        ) : (
          <div className="billing-table-wrapper">
            <table className="billing-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Description</th>
                  <th style={{ textAlign: 'center' }}>Qty</th>
                  <th style={{ textAlign: 'right' }}>Unit Price</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item: InvoiceItem, idx: number) => (
                  <tr key={item.id || idx}>
                    <td style={{ color: 'var(--on-surface-variant)', width: '40px' }}>{idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>{item.description}</td>
                    <td style={{ textAlign: 'center' }}>{item.quantity || 1}</td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(item.unit_price)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      {formatCurrency(item.amount || Number(item.quantity || 1) * Number(item.unit_price || 0))}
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
