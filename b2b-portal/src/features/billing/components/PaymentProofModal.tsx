import { useState, useRef, useEffect } from 'react';
import {
  X,
  UploadCloud,
  FileCheck,
  FileText,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Trash2,
  Eye,
  ExternalLink,
  Download,
  RotateCcw,
} from 'lucide-react';
import { companyInvoicesService } from '../services/companyInvoices.service';
import type { CompanyInvoiceDetails } from '../types';
import { errorMessage } from '../../../utils/errors';

interface PaymentProofModalProps {
  invoice: CompanyInvoiceDetails;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedInvoice: CompanyInvoiceDetails) => void;
  lastUpdated?: number;
}

export function PaymentProofModal({
  invoice,
  isOpen,
  onClose,
  onSuccess,
  lastUpdated,
}: PaymentProofModalProps) {
  const isRejected =
    (invoice.payment_status === 'pending' || invoice.payment_status === 'unpaid') &&
    Boolean(invoice.payment_notes && invoice.payment_reference);
  const isPaymentSubmitted =
    invoice.payment_status === 'payment_submitted' || invoice.payment_status === 'in_progress';

  const [utrNumber, setUtrNumber] = useState(invoice.payment_reference || '');
  const [paymentDate, setPaymentDate] = useState(
    invoice.payment_date
      ? String(invoice.payment_date).slice(0, 10)
      : new Date().toISOString().slice(0, 10),
  );
  // Do not prefill client remarks with admin's rejection notes
  const [paymentNotes, setPaymentNotes] = useState(
    isRejected ? '' : (invoice.payment_notes || ''),
  );
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [serverReceiptBlobUrl, setServerReceiptBlobUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Manage object URL for newly selected file
  useEffect(() => {
    if (!file) {
      setFilePreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setFilePreview(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  // Clean up server receipt blob url if any
  useEffect(() => {
    return () => {
      if (serverReceiptBlobUrl) {
        URL.revokeObjectURL(serverReceiptBlobUrl);
      }
    };
  }, [serverReceiptBlobUrl]);

  // Synchronize form inputs whenever modal opens or invoice details change
  useEffect(() => {
    if (!isOpen) {
      setFile(null);
      setError(null);
      return;
    }
    setUtrNumber(invoice.payment_reference || '');
    setPaymentDate(
      invoice.payment_date
        ? String(invoice.payment_date).slice(0, 10)
        : new Date().toISOString().slice(0, 10),
    );
    setPaymentNotes(isRejected ? '' : (invoice.payment_notes || ''));
    setFile(null);
    setError(null);
  }, [isOpen, invoice.id, invoice.payment_reference, invoice.payment_date, invoice.payment_notes, isRejected]);

  if (!isOpen) return null;

  const handleFileSelect = (selectedFile?: File | null) => {
    if (!selectedFile) return;
    setError(null);

    // Validate size (5MB max)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (selectedFile.size > MAX_SIZE) {
      setError('Receipt file size exceeds 5MB. Please choose a smaller file.');
      return;
    }

    // Validate type
    const validExtensions = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'];
    const fileName = selectedFile.name.toLowerCase();
    const isValidExt = validExtensions.some((ext) => fileName.endsWith(ext));
    if (!isValidExt) {
      setError('Invalid file format. Please upload a PDF, PNG, or JPG receipt.');
      return;
    }

    setFile(selectedFile);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUtr = utrNumber.trim();
    if (!trimmedUtr) {
      setError('Transaction ID / Number is required.');
      return;
    }
    if (!paymentDate) {
      setError('Payment date is required.');
      return;
    }

    // Prepare FormData
    const formData = new FormData();
    formData.append('utr_number', trimmedUtr);
    formData.append('payment_date', paymentDate);
    formData.append('paid_amount', String(invoice.total_amount || 0));
    if (paymentNotes.trim()) {
      formData.append('payment_notes', paymentNotes.trim());
    }
    if (file) {
      formData.append('receipt', file);
    }

    setSubmitting(true);
    try {
      const updated = await companyInvoicesService.submitPaymentProof(invoice.id, formData);
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      setError(errorMessage(err) || 'Failed to submit payment proof. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewServerReceipt = async () => {
    try {
      const blobUrl = await companyInvoicesService.viewReceiptBlob(invoice.id, lastUpdated);
      setServerReceiptBlobUrl(blobUrl);
      setLightboxOpen(true);
    } catch {
      window.open(companyInvoicesService.getReceiptUrl(invoice.id, lastUpdated), '_blank');
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const totalFormatted = `₹${Number(invoice.total_amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const isImageFile = Boolean(
    file && (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(file.name)),
  );
  const isPdfFile = Boolean(
    file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)),
  );

  const hasServerReceipt = Boolean(invoice.payment_receipt_url || invoice.payment_receipt_name);
  const isServerReceiptImage = Boolean(
    invoice.payment_receipt_name && /\.(png|jpe?g|webp|gif)$/i.test(invoice.payment_receipt_name),
  );

  return (
    <>
      <div className="payment-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="payment-modal-dialog">
          <div className="payment-modal-header">
            <div>
              <h2 id="modal-title" className="payment-modal-title">
                {isRejected
                  ? 'Resubmit Payment Proof'
                  : isPaymentSubmitted
                  ? 'Update Payment Proof'
                  : 'Submit Payment Proof'}
              </h2>
              <p className="payment-modal-subtitle">
                {isRejected
                  ? `Correct and resubmit bank remittance for Invoice ${invoice.invoice_number} (Payable: ${totalFormatted})`
                  : `Record corporate offline transfer for Invoice ${invoice.invoice_number} (Payable: ${totalFormatted})`}
              </p>
            </div>
            <button
              type="button"
              className="payment-modal-close"
              onClick={onClose}
              aria-label="Close dialog"
              disabled={submitting}
            >
              <X size={20} />
            </button>
          </div>

          {isRejected && (
            <div
              style={{
                margin: '14px 24px 0 24px',
                background: 'color-mix(in srgb, #ef4444 10%, var(--surface))',
                border: '1px solid color-mix(in srgb, #ef4444 35%, var(--border))',
                borderRadius: '10px',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
              }}
            >
              <AlertCircle size={20} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#ef4444' }}>
                  Previous Submission Declined by Finance Administrator
                </div>
                <div style={{ fontSize: '12px', color: 'var(--on-surface)', marginTop: '4px' }}>
                  <strong>Admin Reason: </strong>"{invoice.payment_notes}"
                </div>
                <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
                  Please verify that your Transaction ID / Number matches the bank counterfoil and upload a clearer receipt if requested.
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="payment-modal-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="payment-modal-form">
            <div className="payment-form-row">
              <div className="payment-form-group">
                <label htmlFor="utr_number" className="payment-form-label">
                  Transaction ID / Number <span className="required-star">*</span>
                </label>
                <input
                  id="utr_number"
                  type="text"
                  className="payment-form-input"
                  placeholder="e.g. HDFC20261026001234"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  required
                  disabled={submitting}
                  autoFocus
                />
                <span className="payment-form-hint">Bank transaction ID or NEFT/RTGS reference</span>
              </div>

              <div className="payment-form-group">
                <label htmlFor="payment_date" className="payment-form-label">
                  Payment Date <span className="required-star">*</span>
                </label>
                <input
                  id="payment_date"
                  type="date"
                  className="payment-form-input"
                  value={paymentDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                  disabled={submitting}
                />
              </div>
            </div>

            {/* File Upload / Document Preview Section */}
            <div className="payment-form-group">
              <label className="payment-form-label">
                Payment Advice / Transaction Slip (PDF, PNG, JPG max 5MB)
              </label>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg"
                style={{ display: 'none' }}
                onChange={(e) => {
                  handleFileSelect(e.target.files?.[0]);
                  e.target.value = '';
                }}
                disabled={submitting}
              />

              {/* State A: Newly selected document with live visual preview */}
              {file ? (
                <div className="payment-document-preview-box">
                  <div className="payment-document-card">
                    {/* Visual Document Preview Thumbnail */}
                    {isImageFile && filePreview ? (
                      <div
                        className="payment-thumb-wrapper"
                        onClick={() => setLightboxOpen(true)}
                        title="Click to view full preview"
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => (e.key === 'Enter' ? setLightboxOpen(true) : null)}
                      >
                        <img
                          src={filePreview}
                          alt={file.name}
                          className="payment-preview-img"
                        />
                        <div className="payment-thumb-overlay" aria-hidden="true">
                          <Eye size={18} />
                        </div>
                      </div>
                    ) : (
                      <div className="payment-pdf-badge-wrapper">
                        <FileText size={32} style={{ color: '#ef4444' }} />
                        <span className="pdf-tag">PDF</span>
                      </div>
                    )}

                    {/* Document Meta Info */}
                    <div className="payment-doc-info">
                      <div className="payment-doc-header">
                        <span className="payment-doc-name" title={file.name}>
                          {file.name}
                        </span>
                        <span className="payment-doc-status">
                          <CheckCircle2 size={13} style={{ color: 'var(--success, #10b981)' }} />
                          Ready
                        </span>
                      </div>
                      <div className="payment-doc-meta-row">
                        <span className="payment-doc-size">{formatFileSize(file.size)}</span>
                        <span className="payment-doc-divider">•</span>
                        <span className="payment-doc-type">
                          {isImageFile ? 'Image Receipt' : isPdfFile ? 'PDF Document' : 'Document Slip'}
                        </span>
                      </div>

                      {/* Action buttons */}
                      <div className="payment-doc-actions">
                        {isImageFile && filePreview && (
                          <button
                            type="button"
                            className="payment-doc-action-btn"
                            onClick={() => setLightboxOpen(true)}
                            title="Preview uploaded image"
                          >
                            <Eye size={13} />
                            Preview
                          </button>
                        )}
                        {isPdfFile && filePreview && (
                          <button
                            type="button"
                            className="payment-doc-action-btn"
                            onClick={() => window.open(filePreview, '_blank')}
                            title="Open PDF in new tab"
                          >
                            <ExternalLink size={13} />
                            Preview PDF
                          </button>
                        )}
                        <button
                          type="button"
                          className="payment-doc-action-btn"
                          onClick={() => fileInputRef.current?.click()}
                          title="Choose different file"
                        >
                          <UploadCloud size={13} />
                          Replace
                        </button>
                        <button
                          type="button"
                          className="payment-doc-action-btn danger"
                          onClick={() => setFile(null)}
                          title="Remove attached file"
                        >
                          <Trash2 size={13} />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : hasServerReceipt ? (
                /* State B: Invoice already has an uploaded receipt on server, show it with replace option */
                <div className="payment-document-preview-box">
                  <div className="payment-existing-receipt-banner">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                      {isServerReceiptImage ? (
                        <div
                          className="payment-thumb-wrapper small"
                          onClick={handleViewServerReceipt}
                          title="Click to view existing receipt"
                          role="button"
                          tabIndex={0}
                        >
                          <img
                            src={companyInvoicesService.getReceiptUrl(invoice.id, lastUpdated)}
                            alt="Current Receipt"
                            className="payment-preview-img"
                            onError={(e) => {
                              // If image fails to load directly, fallback to icon
                              (e.currentTarget as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div className="payment-thumb-overlay" aria-hidden="true">
                            <Eye size={14} />
                          </div>
                        </div>
                      ) : (
                        <div className="payment-pdf-badge-wrapper small">
                          <FileText size={22} style={{ color: '#ef4444' }} />
                        </div>
                      )}

                      <div style={{ minWidth: 0, overflow: 'hidden' }}>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--on-surface)' }} className="truncate">
                          {invoice.payment_receipt_name || 'Bank Transaction Receipt'}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)' }}>
                          Attached bank slip on record
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                      <button
                        type="button"
                        className="payment-doc-action-btn"
                        onClick={handleViewServerReceipt}
                      >
                        <Eye size={13} />
                        View
                      </button>
                      <button
                        type="button"
                        className="payment-doc-action-btn"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <UploadCloud size={13} />
                        Replace Slip
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* State C: Empty dropzone */
                <div
                  className={`payment-dropzone ${dragOver ? 'drag-over' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                  }}
                >
                  <UploadCloud size={32} className="payment-dropzone-icon" />
                  <div className="payment-dropzone-text">
                    <strong>Click to upload</strong> or drag and drop transaction slip
                  </div>
                  <div className="payment-dropzone-sub">
                    Supports PDF, PNG, JPG, WEBP (maximum 5MB)
                  </div>
                </div>
              )}
            </div>

            <div className="payment-form-group">
              <label htmlFor="payment_notes" className="payment-form-label">
                Remarks / Notes <span style={{ color: 'var(--on-surface-variant)', fontWeight: 400 }}>(Optional)</span>
              </label>
              <textarea
                id="payment_notes"
                rows={2}
                className="payment-form-textarea"
                placeholder="Additional transfer notes, bank branch, or payment remarks..."
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                disabled={submitting}
              />
            </div>

            <div className="payment-modal-actions">
              <button
                type="button"
                className="company-orders-button"
                style={{ background: 'var(--surface-container, rgba(255,255,255,0.06))', border: '1px solid var(--border)' }}
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="company-orders-button"
                style={{
                  background: isRejected ? '#ef4444' : 'var(--primary, #6366f1)',
                  color: '#ffffff',
                  fontWeight: 600,
                }}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    {isRejected
                      ? 'Resubmitting Proof...'
                      : isPaymentSubmitted
                      ? 'Updating Payment Proof...'
                      : 'Submitting Payment Proof...'}
                  </>
                ) : isRejected ? (
                  <>
                    <RotateCcw size={16} />
                    Resubmit for Verification
                  </>
                ) : isPaymentSubmitted ? (
                  <>
                    <CheckCircle2 size={16} />
                    Update Payment Proof
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    Submit Payment Proof
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* High-Resolution Document Preview Lightbox Modal */}
      {lightboxOpen && (filePreview || serverReceiptBlobUrl) && (
        <div
          className="billing-lightbox-overlay"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Document Preview"
        >
          <div
            className="billing-lightbox-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="billing-lightbox-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileCheck size={18} style={{ color: 'var(--success, #10b981)' }} />
                <span style={{ fontWeight: 600, fontSize: '14px', color: 'var(--on-surface)' }}>
                  {file?.name || invoice.payment_receipt_name || 'Payment Receipt Preview'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <a
                  href={filePreview || serverReceiptBlobUrl || '#'}
                  download={file?.name || invoice.payment_receipt_name || 'receipt'}
                  className="company-orders-button"
                  style={{ padding: '4px 10px', fontSize: '12px', textDecoration: 'none' }}
                >
                  <Download size={13} />
                  Download
                </a>
                <button
                  type="button"
                  className="payment-modal-close"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close Preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="billing-lightbox-body">
              {file?.type === 'application/pdf' ||
              /\.pdf$/i.test(file?.name || invoice.payment_receipt_name || '') ? (
                <iframe
                  src={filePreview || serverReceiptBlobUrl || ''}
                  title="Document Preview"
                  className="billing-lightbox-img"
                  style={{ width: '100%', minHeight: '480px', border: 'none' }}
                />
              ) : (
                <img
                  src={filePreview || serverReceiptBlobUrl || ''}
                  alt="Document Full Preview"
                  className="billing-lightbox-img"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
