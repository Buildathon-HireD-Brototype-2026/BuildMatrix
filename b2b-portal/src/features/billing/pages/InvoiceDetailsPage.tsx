import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  CircleAlert,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileCheck,
  FileEdit,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile } from '../../profile/services/companyProfile.service';
import { companyInvoicesService } from '../services/companyInvoices.service';
import { PaymentProofModal } from '../components/PaymentProofModal';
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

export function InvoiceDetailsPage() {
  const { session } = useAuth();
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const [state, setState] = useState<InvoiceDetailsState>({ status: 'loading' });
  const [retryCount, setRetryCount] = useState(0);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [receiptBlobUrl, setReceiptBlobUrl] = useState<string | null>(null);
  const [isReceiptLightboxOpen, setIsReceiptLightboxOpen] = useState(false);
  const [isDownloadingReceipt, setIsDownloadingReceipt] = useState(false);

  useEffect(() => {
    return () => {
      if (receiptBlobUrl) {
        URL.revokeObjectURL(receiptBlobUrl);
      }
    };
  }, [receiptBlobUrl]);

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
  const isPaid = invoice.payment_status === 'paid';
  const isPaymentSubmitted = invoice.payment_status === 'payment_submitted' || invoice.payment_status === 'in_progress';
  const isRejected =
    (invoice.payment_status === 'pending' || invoice.payment_status === 'unpaid') &&
    Boolean(invoice.payment_notes && invoice.payment_reference);

  const isReceiptImage = Boolean(
    invoice.payment_receipt_name && /\.(png|jpe?g|webp|gif)$/i.test(invoice.payment_receipt_name),
  );

  const handleViewReceipt = async () => {
    try {
      const blobUrl = await companyInvoicesService.viewReceiptBlob(invoice.id);
      setReceiptBlobUrl(blobUrl);
      setIsReceiptLightboxOpen(true);
    } catch {
      window.open(companyInvoicesService.getReceiptUrl(invoice.id), '_blank');
    }
  };

  const handleDownloadReceipt = async () => {
    try {
      setIsDownloadingReceipt(true);
      await companyInvoicesService.downloadReceipt(
        invoice.id,
        invoice.payment_receipt_name || `receipt-${invoice.invoice_number}.pdf`,
      );
    } catch {
      window.open(companyInvoicesService.getReceiptUrl(invoice.id), '_blank');
    } finally {
      setIsDownloadingReceipt(false);
    }
  };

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
            <span
              className={`billing-badge ${
                isRejected
                  ? 'billing-badge-rejected'
                  : `billing-badge-${invoice.payment_status}`
              }`}
            >
              {isPaid && <CheckCircle2 size={13} />}
              {isPaymentSubmitted && <Clock size={13} />}
              {isRejected && <XCircle size={13} />}
              {isRejected
                ? 'Payment Declined (Action Required)'
                : formatPaymentStatus(invoice.payment_status)}
            </span>
          </div>
          <p style={{ fontSize: '14px', color: 'var(--on-surface-variant)', marginTop: '4px', margin: 0 }}>
            Issued on {formatDate(invoice.issue_date)} • Due on {formatDate(invoice.due_date)}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Header Action: If not paid and not rejected, show Submit / Update Payment Proof */}
          {!isPaid && !isRejected && (
            <button
              onClick={() => setIsPaymentModalOpen(true)}
              className="company-orders-button"
              style={{
                background: 'var(--primary, #6366f1)',
                color: '#ffffff',
                border: 'none',
                fontWeight: 600,
                boxShadow: '0 2px 8px rgba(99, 102, 241, 0.25)',
              }}
              type="button"
            >
              {isPaymentSubmitted ? (
                <>
                  <CreditCard size={15} aria-hidden="true" />
                  Update Payment Proof
                </>
              ) : (
                <>
                  <CreditCard size={15} aria-hidden="true" />
                  Submit Payment Proof
                </>
              )}
            </button>
          )}

          {/* Print / Save Tax Invoice */}
          <button
            onClick={() => window.print()}
            className="company-orders-button"
            type="button"
            title="Print or export tax invoice"
          >
            <Printer size={14} aria-hidden="true" />
            Print / Save Invoice
          </button>

          <button
            onClick={() => setRetryCount((c) => c + 1)}
            className="company-orders-button"
            type="button"
          >
            <RefreshCw size={14} aria-hidden="true" />
            Refresh Details
          </button>
        </div>
      </div>

      {/* Prominent Rejection Banner if Finance Administrator Declined Payment */}
      {isRejected && (
        <section
          className="billing-rejection-banner"
          role="alert"
          aria-label="Payment Proof Declined Alert"
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', flex: 1, minWidth: '280px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(239, 68, 68, 0.15)',
                color: '#ef4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={22} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: '#ef4444' }}>
                  Payment Proof Declined by Finance Administrator
                </h2>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    background: '#ef4444',
                    color: '#ffffff',
                    padding: '2px 8px',
                    borderRadius: '4px',
                  }}
                >
                  Action Required
                </span>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--on-surface-variant)', margin: '4px 0 8px 0' }}>
                Your previously submitted payment advice was reviewed and declined. Please check the reason below, rectify the details (e.g. transaction number or bank slip), and resubmit for verification.
              </p>
              <div className="billing-rejection-reason-box">
                <strong style={{ color: '#ef4444' }}>Admin Remark: </strong>
                <span>"{invoice.payment_notes}"</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsPaymentModalOpen(true)}
            className="company-orders-button"
            style={{
              background: '#ef4444',
              color: '#ffffff',
              border: 'none',
              fontWeight: 600,
              padding: '8px 16px',
              fontSize: '13px',
              alignSelf: 'center',
              boxShadow: '0 2px 8px rgba(239, 68, 68, 0.3)',
              flexShrink: 0,
            }}
          >
            <RotateCcw size={14} />
            Resubmit Payment Proof
          </button>
        </section>
      )}

      {/* Offline Payment Confirmation & Reconciliation Card */}
      {(isPaymentSubmitted || invoice.payment_reference) && (
        <section
          className={`billing-card billing-payment-card ${isRejected ? 'rejected' : ''}`}
          role="region"
          aria-label="Payment Submission Details"
          style={{ marginTop: '20px' }}
        >
          <div className="billing-card-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {isRejected ? (
                <XCircle
                  size={22}
                  style={{
                    color: '#ef4444',
                    flexShrink: 0,
                  }}
                />
              ) : (
                <Building2
                  size={22}
                  style={{
                    color: isPaid ? 'var(--success, #10b981)' : 'var(--warning, #f59e0b)',
                    flexShrink: 0,
                  }}
                />
              )}
              <div>
                <h2 style={{ fontSize: '17px', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>
                  {isPaid
                    ? 'Payment Settled & Reconciled'
                    : isRejected
                    ? 'Payment Proof Declined (Requires Resubmission)'
                    : 'Payment Proof Submitted (In Progress)'}
                </h2>
                <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
                  {isPaid
                    ? 'Payment verified and settled by platform finance administrators.'
                    : isRejected
                    ? 'The previously submitted bank payment proof was declined. Review the administrator remarks below and click Resubmit Proof.'
                    : 'Transaction details submitted via corporate banking. Platform administrators are reviewing the bank receipt.'}
                </span>
              </div>
            </div>

            {!isPaid && (
              <button
                type="button"
                onClick={() => setIsPaymentModalOpen(true)}
                className="company-orders-button"
                style={{
                  fontSize: '12px',
                  padding: '6px 14px',
                  background: isRejected ? '#ef4444' : undefined,
                  color: isRejected ? '#ffffff' : undefined,
                  border: isRejected ? 'none' : undefined,
                  fontWeight: isRejected ? 600 : undefined,
                }}
              >
                {isRejected ? (
                  <>
                    <RotateCcw size={13} />
                    Resubmit Proof
                  </>
                ) : (
                  <>
                    <FileEdit size={13} />
                    Edit Details
                  </>
                )}
              </button>
            )}
          </div>

          <div className="billing-payment-grid">
            <div className="billing-payment-item">
              <span className="billing-payment-label">Transaction ID / Number</span>
              <span className="billing-payment-value font-mono" style={{ fontWeight: 700, color: isRejected ? '#ef4444' : 'var(--on-surface)' }}>
                {invoice.payment_reference || '—'}
                {isRejected && (
                  <span style={{ fontSize: '11px', marginLeft: '6px', fontWeight: 600, color: '#ef4444' }}>
                    (Declined)
                  </span>
                )}
              </span>
            </div>

            <div className="billing-payment-item">
              <span className="billing-payment-label">Payment Date</span>
              <span className="billing-payment-value">
                {formatDate(invoice.payment_date)}
              </span>
            </div>

            <div className="billing-payment-item">
              <span className="billing-payment-label">Transferred Amount</span>
              <span className="billing-payment-value" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                {formatCurrency(invoice.paid_amount || invoice.total_amount)}
              </span>
            </div>

            <div className="billing-payment-item">
              <span className="billing-payment-label">Submission Date</span>
              <span className="billing-payment-value">
                {formatDate(invoice.payment_submitted_at)}
              </span>
            </div>

            {invoice.payment_method && (
              <div className="billing-payment-item">
                <span className="billing-payment-label">Payment Mode</span>
                <span className="billing-payment-value">
                  {invoice.payment_method}
                </span>
              </div>
            )}

            {invoice.bank_name && (
              <div className="billing-payment-item">
                <span className="billing-payment-label">Bank Name</span>
                <span className="billing-payment-value">
                  {invoice.bank_name}
                </span>
              </div>
            )}
          </div>

          {/* Attached Receipt Link & Document Preview Card */}
          {Boolean(invoice.payment_receipt_url || invoice.payment_receipt_name) && (
            <div className="billing-receipt-preview-card">
              <div className="billing-receipt-preview-left">
                {isReceiptImage ? (
                  <div
                    className="billing-receipt-thumb-box"
                    onClick={handleViewReceipt}
                    title="Click to view full receipt"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => (e.key === 'Enter' ? handleViewReceipt() : null)}
                  >
                    <img
                      src={companyInvoicesService.getReceiptUrl(invoice.id)}
                      alt="Bank Transaction Receipt"
                      className="billing-receipt-thumb-img"
                      onError={(e) => {
                        (e.currentTarget as HTMLElement).style.display = 'none';
                      }}
                    />
                    <div className="billing-receipt-thumb-hover" aria-hidden="true">
                      <Eye size={16} />
                    </div>
                  </div>
                ) : (
                  <div className="billing-receipt-pdf-box">
                    <FileText size={28} style={{ color: '#ef4444' }} />
                    <span className="pdf-tag">PDF</span>
                  </div>
                )}

                <div className="billing-receipt-meta">
                  <div className="billing-receipt-title" title={invoice.payment_receipt_name || 'Bank Transaction Receipt'}>
                    {invoice.payment_receipt_name || 'Bank Transaction Receipt'}
                  </div>
                  <div className="billing-receipt-sub">
                    Uploaded bank counterfoil / transfer confirmation slip
                  </div>
                  <span className="billing-receipt-pill">
                    {isReceiptImage ? 'Image Receipt' : 'PDF Document'}
                  </span>
                </div>
              </div>

              <div className="billing-receipt-actions">
                <button
                  type="button"
                  onClick={handleViewReceipt}
                  className="company-orders-button"
                  style={{ padding: '6px 14px', fontSize: '12px' }}
                >
                  <Eye size={13} />
                  View Receipt
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReceipt}
                  disabled={isDownloadingReceipt}
                  className="company-orders-button"
                  style={{ padding: '6px 14px', fontSize: '12px' }}
                >
                  <Download size={13} />
                  {isDownloadingReceipt ? 'Downloading...' : 'Download Slip'}
                </button>
              </div>
            </div>
          )}

          {invoice.payment_notes && (
            <div
              className="billing-payment-notes"
              style={{
                background: isRejected
                  ? 'color-mix(in srgb, #ef4444 8%, transparent)'
                  : undefined,
                borderTop: isRejected ? '1px dashed #ef4444' : undefined,
              }}
            >
              {isRejected ? (
                <div>
                  <strong style={{ color: '#ef4444' }}>Admin Rejection Remark:</strong>{' '}
                  <span style={{ color: 'var(--on-surface)' }}>{invoice.payment_notes}</span>
                </div>
              ) : (
                <div>
                  <strong>Notes:</strong> {invoice.payment_notes}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Linked Statement Card if available */}
      {invoice.statement_id && (
        <div className="billing-linked-banner" style={{ marginTop: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Receipt size={20} style={{ color: 'var(--primary)', flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--on-surface)' }}>
                Linked Monthly Settlement Statement #{invoice.statement_id}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
                This tax invoice was generated from finalized monthly statement #{invoice.statement_id}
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
      <div className="billing-summary-grid" style={{ marginTop: '24px' }}>
        <div className="billing-summary-box highlight">
          <span className="billing-summary-label">Total Payable</span>
          <span className="billing-summary-amount">{formatCurrency(invoice.total_amount)}</span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            Payment Status:{' '}
            <strong
              style={{
                color: isRejected ? '#ef4444' : isPaid ? '#10b981' : undefined,
                fontWeight: 700,
              }}
            >
              {isRejected
                ? 'Declined (Action Required)'
                : formatPaymentStatus(invoice.payment_status)}
            </strong>
          </span>
        </div>

        <div className="billing-summary-box">
          <span className="billing-summary-label">Subtotal</span>
          <span className="billing-summary-amount">{formatCurrency(invoice.subtotal)}</span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            {items.length} billable freight item{items.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="billing-summary-box">
          <span className="billing-summary-label">Expenses & Surcharges</span>
          <span className="billing-summary-amount">{formatCurrency(invoice.tax_amount)}</span>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
            FASTag tolls, permits & GST surcharges
          </span>
        </div>
      </div>

      {/* Corporate Multi-Tenant Details */}
      <div className="billing-grid-cards">
        <div className="billing-card">
          <div className="billing-card-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Building2 size={18} style={{ color: 'var(--primary)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>
                Billed Corporate Account
              </h3>
            </div>
            <span style={{ fontSize: '11px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
              CLIENT ENTITY
            </span>
          </div>

          <div className="billing-meta-list">
            <div className="billing-meta-row">
              <span className="billing-meta-label">Company Name</span>
              <span className="billing-meta-value">{invoice.company?.name || `Company #${invoice.company_id}`}</span>
            </div>
            {invoice.company?.email && (
              <div className="billing-meta-row">
                <span className="billing-meta-label">Billing Email</span>
                <span className="billing-meta-value font-mono">{invoice.company.email}</span>
              </div>
            )}
            {invoice.company?.phone && (
              <div className="billing-meta-row">
                <span className="billing-meta-label">Phone</span>
                <span className="billing-meta-value font-mono">{invoice.company.phone}</span>
              </div>
            )}
            {invoice.company?.address && (
              <div className="billing-meta-row">
                <span className="billing-meta-label">Billing Address</span>
                <span className="billing-meta-value" style={{ maxWidth: '65%' }}>
                  {invoice.company.address}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="billing-card">
          <div className="billing-card-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Receipt size={18} style={{ color: 'var(--primary)' }} />
              <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>
                Settlement & Invoice Details
              </h3>
            </div>
            <span style={{ fontSize: '11px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
              INVOICE RECORD
            </span>
          </div>

          <div className="billing-meta-list">
            <div className="billing-meta-row">
              <span className="billing-meta-label">Invoice Number</span>
              <span className="billing-meta-value font-mono highlight">{invoice.invoice_number}</span>
            </div>
            <div className="billing-meta-row">
              <span className="billing-meta-label">Issue Date</span>
              <span className="billing-meta-value">{formatDate(invoice.issue_date)}</span>
            </div>
            <div className="billing-meta-row">
              <span className="billing-meta-label">Payment Due Date</span>
              <span className="billing-meta-value">{formatDate(invoice.due_date)}</span>
            </div>
            {invoice.statement && (
              <div className="billing-meta-row">
                <span className="billing-meta-label">Settlement Period</span>
                <span className="billing-meta-value">
                  {invoice.statement.month}/{invoice.statement.year} ({invoice.statement.total_trips || 0} Trips)
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Itemized Freight Services Breakdown */}
      <section
        className="billing-card"
        role="region"
        aria-label="Itemized Services"
        style={{ marginTop: '24px' }}
      >
        <div className="billing-card-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileSpreadsheet size={18} style={{ color: 'var(--primary)' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>
              Itemized Freight Dispatches & Charges
            </h3>
          </div>
          <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>
            {items.length} line item{items.length === 1 ? '' : 's'}
          </span>
        </div>

        {items.length === 0 ? (
          <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--on-surface-variant)' }}>
            No itemized charges found for this invoice.
          </div>
        ) : (
          <div className="billing-table-wrapper" style={{ marginTop: '16px' }}>
            <table className="billing-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', width: '50px' }}>#</th>
                  <th style={{ textAlign: 'left' }}>Description</th>
                  <th style={{ textAlign: 'center', width: '90px' }}>Quantity</th>
                  <th style={{ textAlign: 'right', width: '130px' }}>Rate</th>
                  <th style={{ textAlign: 'right', width: '140px' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item: InvoiceItem, idx: number) => (
                  <tr key={item.id || idx}>
                    <td style={{ color: 'var(--on-surface-variant)', width: '50px', fontWeight: 600 }}>{idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>{item.description}</td>
                    <td style={{ textAlign: 'center' }}>{Number(item.quantity || 1).toFixed(2)}</td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(item.unit_price)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      {formatCurrency(item.amount || Number(item.quantity || 1) * Number(item.unit_price || 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} style={{ borderBottom: 'none' }}></td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                    Subtotal:
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--on-surface)' }}>
                    {formatCurrency(invoice.subtotal)}
                  </td>
                </tr>
                {Number(invoice.tax_amount || 0) > 0 && (
                  <tr>
                    <td colSpan={3} style={{ borderBottom: 'none' }}></td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                      Route Expenses & GST:
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--on-surface)' }}>
                      {formatCurrency(invoice.tax_amount)}
                    </td>
                  </tr>
                )}
                <tr className="grand-total">
                  <td colSpan={3} style={{ borderBottom: 'none' }}></td>
                  <td style={{ textAlign: 'right', fontWeight: 800 }}>
                    Total Payable:
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 800 }}>
                    {formatCurrency(invoice.total_amount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Payment Proof Submission Modal */}
      <PaymentProofModal
        invoice={invoice}
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onSuccess={(updated) => {
          setState({
            status: 'ready',
            invoice: {
              ...invoice,
              ...updated,
            },
          });
        }}
      />

      {/* High-Resolution Document Preview Lightbox Modal */}
      {isReceiptLightboxOpen && receiptBlobUrl && (
        <div
          className="billing-lightbox-overlay"
          onClick={() => setIsReceiptLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Payment Receipt Full Preview"
        >
          <div
            className="billing-lightbox-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="billing-lightbox-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileCheck size={18} style={{ color: 'var(--success, #10b981)' }} />
                <span style={{ fontWeight: 600, fontSize: '14px', color: 'var(--on-surface)' }}>
                  {invoice.payment_receipt_name || 'Bank Transaction Receipt'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <a
                  href={receiptBlobUrl}
                  download={invoice.payment_receipt_name || `receipt-${invoice.invoice_number}.png`}
                  className="company-orders-button"
                  style={{ padding: '4px 10px', fontSize: '12px', textDecoration: 'none' }}
                >
                  <Download size={13} />
                  Download
                </a>
                <button
                  type="button"
                  className="payment-modal-close"
                  onClick={() => setIsReceiptLightboxOpen(false)}
                  aria-label="Close Preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="billing-lightbox-body">
              <img
                src={receiptBlobUrl}
                alt="Payment Receipt Preview"
                className="billing-lightbox-img"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
