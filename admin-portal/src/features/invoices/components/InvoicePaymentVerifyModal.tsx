import React, { useState, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { InvoiceStatusBadge } from './InvoiceStatusBadge';
import { TaxInvoice } from '../types';
import { taxInvoicesApi } from '../services/taxInvoicesApi';

interface InvoicePaymentVerifyModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: TaxInvoice | null;
  onSuccess: (updatedInvoice: TaxInvoice) => void;
}

export const InvoicePaymentVerifyModal: React.FC<InvoicePaymentVerifyModalProps> = ({
  isOpen,
  onClose,
  invoice,
  onSuccess,
}) => {
  const [action, setAction] = useState<'approve' | 'reject'>('approve');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Receipt preview state
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [isReceiptImage, setIsReceiptImage] = useState<boolean>(false);
  const [loadingReceipt, setLoadingReceipt] = useState<boolean>(false);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const [copiedUtr, setCopiedUtr] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || !invoice) {
      setNotes('');
      setError(null);
      setAction('approve');
      setReceiptUrl(null);
      setIsReceiptImage(false);
      setIsZoomed(false);
      return;
    }

    // Determine receipt preview if attached
    if (invoice.payment_receipt_path) {
      const receiptPath = invoice.payment_receipt_path.toLowerCase();
      const isImg = receiptPath.endsWith('.jpg') || receiptPath.endsWith('.jpeg') || receiptPath.endsWith('.png') || receiptPath.endsWith('.webp');
      setIsReceiptImage(isImg);

      setLoadingReceipt(true);
      taxInvoicesApi
        .getReceiptBlobUrl(invoice.id)
        .then(({ url, contentType }) => {
          setReceiptUrl(url);
          if (contentType.startsWith('image/')) {
            setIsReceiptImage(true);
          }
        })
        .catch(() => {
          // If blob fetch fails, keep receiptUrl null; fallback to download button
          setReceiptUrl(null);
        })
        .finally(() => {
          setLoadingReceipt(false);
        });
    }
  }, [isOpen, invoice]);

  if (!isOpen || !invoice) return null;

  const isRejected =
    (invoice.payment_status === 'pending' || (invoice.payment_status as string) === 'unpaid') &&
    Boolean(invoice.payment_notes && invoice.payment_reference);

  const formatCurrency = (val: number | string | undefined | null) =>
    `₹${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleCopyUtr = () => {
    if (invoice.payment_reference) {
      navigator.clipboard.writeText(invoice.payment_reference);
      setCopiedUtr(true);
      setTimeout(() => setCopiedUtr(false), 2000);
    }
  };

  const handleDownloadReceipt = async () => {
    try {
      setDownloading(true);
      const ext = invoice.payment_receipt_path?.split('.').pop() || 'pdf';
      await taxInvoicesApi.downloadReceipt(invoice.id, `Receipt-${invoice.invoice_number}.${ext}`);
    } catch (err: any) {
      setError(err?.message || 'Failed to download receipt file.');
    } finally {
      setDownloading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (action === 'reject' && (!notes || notes.trim().length < 5)) {
      setError('Please provide a mandatory rejection reason (minimum 5 characters) explaining why this payment was declined.');
      return;
    }

    try {
      setSubmitting(true);
      const updated = await taxInvoicesApi.verifyPayment(invoice.id, {
        action,
        notes: notes.trim() || undefined,
      });
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to verify invoice payment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="3xl"
        title="Audit & Verify Bank Payment"
        subtitle={`Audit corporate remittance metadata and verify offline transfer proof for ${invoice.invoice_number}`}
        titleIcon={<span className="material-symbols-outlined text-primary text-[24px]">verified_user</span>}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="bg-error-container text-on-error-container p-3.5 rounded-xl border border-error/20 text-xs flex items-start gap-2.5">
              <span className="material-symbols-outlined text-error text-[20px] shrink-0">error</span>
              <span className="font-medium">{error}</span>
            </div>
          )}

          {/* Rejection State Notice */}
          {isRejected && (
            <div className="bg-error-container/20 text-on-error-container p-4 rounded-xl border border-error/30 text-xs flex items-start gap-3">
              <span className="material-symbols-outlined text-error text-[22px] shrink-0 mt-0.5">
                cancel
              </span>
              <div className="flex-1">
                <p className="font-bold text-sm text-error">
                  Payment Proof Declined (Awaiting Client Resubmission)
                </p>
                <p className="mt-1 text-on-surface">
                  <strong>Rejection Reason: </strong>"{invoice.payment_notes}"
                </p>
                {invoice.payment_verified_at && (
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    Declined on {new Date(invoice.payment_verified_at).toLocaleString('en-IN')}{invoice.verified_by_name ? ` by ${invoice.verified_by_name}` : ''}.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Resubmission / Client Remarks Banner */}
          {invoice.payment_notes && !isRejected && (
            <div className="bg-primary/5 text-on-surface p-3.5 rounded-xl border border-primary/20 text-xs flex items-start gap-2.5">
              <span className="material-symbols-outlined text-primary text-[18px] shrink-0 mt-0.5">notes</span>
              <div>
                <span className="font-bold block text-on-surface">Client Remarks on Resubmission:</span>
                <span className="text-on-surface-variant mt-0.5 block">{invoice.payment_notes}</span>
              </div>
            </div>
          )}

          {/* Invoice Summary Card */}
          <div className="bg-surface-variant/30 rounded-xl p-4 border border-border">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">
                  Invoice Number
                </span>
                <span className="font-mono font-bold text-base text-on-surface">
                  {invoice.invoice_number}
                </span>
              </div>
              <div className="sm:text-right">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">
                  Current Status
                </span>
                <InvoiceStatusBadge status={isRejected ? 'rejected' : invoice.payment_status} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 text-xs">
              <div>
                <span className="text-on-surface-variant text-[11px] block">Corporate Client</span>
                <span className="font-semibold text-on-surface text-sm">{invoice.company_name}</span>
                {invoice.company_email && (
                  <span className="text-on-surface-variant text-[11px] block truncate">{invoice.company_email}</span>
                )}
              </div>
              <div>
                <span className="text-on-surface-variant text-[11px] block">Subtotal & Expenses</span>
                <span className="font-mono text-on-surface">
                  {formatCurrency(invoice.subtotal_amount)} + {formatCurrency(invoice.tax_amount)} (Expenses)
                </span>
              </div>
              <div className="sm:text-right">
                <span className="text-on-surface-variant text-[11px] block">Total Invoiced Amount</span>
                <span className="font-mono font-bold text-base text-primary">
                  {formatCurrency(invoice.total_amount)}
                </span>
              </div>
            </div>
          </div>

          {/* Bank Payment Remittance Metadata */}
          <div className="bg-surface rounded-xl p-4 border border-border shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">account_balance</span>
                <h4 className="font-bold text-sm text-on-surface">Client Remittance Details</h4>
              </div>
              {invoice.payment_reference && (
                <button
                  type="button"
                  onClick={handleCopyUtr}
                  className="text-xs text-primary hover:text-primary/80 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {copiedUtr ? 'check' : 'content_copy'}
                  </span>
                  {copiedUtr ? 'Copied' : 'Copy Txn ID'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="bg-surface-variant/40 p-3 rounded-lg border border-border/50">
                <span className="text-[10px] font-semibold text-on-surface-variant block uppercase tracking-wider">
                  Transaction ID / Number
                </span>
                <span className="font-mono font-bold text-on-surface text-xs block mt-0.5 break-all">
                  {invoice.payment_reference || 'N/A'}
                </span>
              </div>

              <div className="bg-surface-variant/40 p-3 rounded-lg border border-border/50">
                <span className="text-[10px] font-semibold text-on-surface-variant block uppercase tracking-wider">
                  Bank Name
                </span>
                <span className="font-semibold text-on-surface text-xs block mt-0.5">
                  {invoice.payment_bank_name || 'N/A'}
                </span>
              </div>

              <div className="bg-surface-variant/40 p-3 rounded-lg border border-border/50">
                <span className="text-[10px] font-semibold text-on-surface-variant block uppercase tracking-wider">
                  Payment Date
                </span>
                <span className="font-semibold text-on-surface text-xs block mt-0.5">
                  {invoice.payment_date
                    ? new Date(invoice.payment_date).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'N/A'}
                </span>
              </div>

              <div className="bg-surface-variant/40 p-3 rounded-lg border border-border/50">
                <span className="text-[10px] font-semibold text-on-surface-variant block uppercase tracking-wider">
                  Remitted Amount
                </span>
                <span className="font-mono font-bold text-teal-600 dark:text-teal-400 text-xs block mt-0.5">
                  {formatCurrency(invoice.paid_amount || invoice.total_amount)}
                </span>
              </div>
            </div>
          </div>

          {/* Receipt Proof Preview Section */}
          <div className="bg-surface rounded-xl p-4 border border-border shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">attachment</span>
                <h4 className="font-bold text-sm text-on-surface">Payment Proof / Receipt Document</h4>
              </div>
              {invoice.payment_receipt_path && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleDownloadReceipt}
                  disabled={downloading}
                  leftIcon={
                    <span className="material-symbols-outlined text-[16px]">
                      {downloading ? 'hourglass_top' : 'download'}
                    </span>
                  }
                >
                  {downloading ? 'Downloading...' : 'Download Receipt'}
                </Button>
              )}
            </div>

            {loadingReceipt ? (
              <div className="p-8 text-center bg-surface-variant/20 rounded-xl">
                <span className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin inline-block mb-2" />
                <p className="text-xs text-on-surface-variant">Loading receipt preview...</p>
              </div>
            ) : invoice.payment_receipt_path ? (
              <div className="space-y-3">
                {isReceiptImage && receiptUrl ? (
                  <div className="relative group rounded-xl border border-border overflow-hidden bg-surface-variant/20 max-h-72 flex items-center justify-center p-2">
                    <img
                      src={receiptUrl}
                      alt="Bank Receipt Slip"
                      className="max-h-64 object-contain rounded-lg cursor-pointer hover:opacity-95 transition-all shadow-sm"
                      onClick={() => setIsZoomed(true)}
                    />
                    <button
                      type="button"
                      onClick={() => setIsZoomed(true)}
                      className="absolute bottom-4 right-4 bg-black/75 hover:bg-black text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-md backdrop-blur-xs cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">zoom_in</span>
                      Enlarge / Lightbox
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3.5 p-4 rounded-xl border border-border bg-surface-variant/20">
                    <div className="w-12 h-12 rounded-lg bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[28px]">picture_as_pdf</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-xs text-on-surface truncate">
                        Bank Transfer Advice Slip / Receipt
                      </p>
                      <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">
                        {invoice.payment_receipt_path}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleDownloadReceipt}
                      disabled={downloading}
                    >
                      View / Download
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 text-center bg-surface-variant/20 rounded-xl border border-dashed border-border text-on-surface-variant text-xs">
                <span className="material-symbols-outlined text-[28px] opacity-60 mb-1 block">
                  receipt_long
                </span>
                No receipt attachment was uploaded with this submission. Verify payment via Transaction ID in your bank feed.
              </div>
            )}
          </div>

          {/* Verification Decision Controls */}
          <div className="bg-surface rounded-xl p-4 border border-border shadow-xs space-y-4">
            <h4 className="font-bold text-sm text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">gavel</span>
              Verification Decision
            </h4>

            {/* Toggle Action */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAction('approve')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                  action === 'approve'
                    ? 'border-teal-500 bg-teal-500/10 text-teal-800 dark:text-teal-200 ring-2 ring-teal-500/30'
                    : 'border-border bg-surface hover:bg-surface-variant/30 text-on-surface'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    action === 'approve'
                      ? 'bg-teal-600 text-white'
                      : 'bg-surface-variant text-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">check</span>
                </div>
                <div>
                  <span className="font-bold text-xs block">Confirm & Mark as Paid</span>
                  <span className="text-[11px] opacity-80 block">Payment matches bank credit</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAction('reject')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                  action === 'reject'
                    ? 'border-error bg-error-container/20 text-on-error-container ring-2 ring-error/30'
                    : 'border-border bg-surface hover:bg-surface-variant/30 text-on-surface'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    action === 'reject'
                      ? 'bg-error text-on-error'
                      : 'bg-surface-variant text-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </div>
                <div>
                  <span className="font-bold text-xs block">Reject Payment Proof</span>
                  <span className="text-[11px] opacity-80 block">Invalid Transaction ID or slip</span>
                </div>
              </button>
            </div>

            {/* Notes / Reason input */}
            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1">
                {action === 'approve'
                  ? 'Verification Notes (Optional)'
                  : 'Mandatory Rejection Reason *'}
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  action === 'approve'
                    ? 'e.g., Verified against HDFC corporate statement, Transaction ID matched.'
                    : 'e.g., Transaction ID does not match amount in bank account. Please resubmit correct advice slip.'
                }
                rows={3}
                className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
              />
              {action === 'reject' && (
                <p className="text-[11px] text-error mt-1 flex items-center gap-1 font-medium">
                  <span className="material-symbols-outlined text-[14px]">info</span>
                  This reason will be recorded in the audit trail and returned to the client portal.
                </p>
              )}
            </div>
          </div>

          {/* Action Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>

            {action === 'approve' ? (
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={submitting}
                className="bg-teal-600 hover:bg-teal-700 text-white font-bold"
                leftIcon={
                  <span className="material-symbols-outlined text-[18px]">
                    {submitting ? 'hourglass_top' : 'check_circle'}
                  </span>
                }
              >
                {submitting ? 'Verifying...' : 'Approve & Mark as Paid'}
              </Button>
            ) : (
              <Button
                type="submit"
                variant="destructive"
                size="md"
                disabled={submitting}
                className="bg-error text-on-error font-bold"
                leftIcon={
                  <span className="material-symbols-outlined text-[18px]">
                    {submitting ? 'hourglass_top' : 'cancel'}
                  </span>
                }
              >
                {submitting ? 'Rejecting...' : 'Reject Payment Proof'}
              </Button>
            )}
          </div>
        </form>
      </Modal>

      {/* Lightbox Modal for Image Proof */}
      {isZoomed && receiptUrl && (
        <div
          className="fixed inset-0 z-60 bg-black/90 flex flex-col items-center justify-center p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setIsZoomed(false)}
        >
          <div className="max-w-4xl max-h-[90vh] relative" onClick={(e) => e.stopPropagation()}>
            <img
              src={receiptUrl}
              alt="Enlarged Receipt"
              className="max-h-[85vh] max-w-full rounded-xl object-contain shadow-2xl"
            />
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleDownloadReceipt}
                className="bg-black/60 text-white border-white/20 hover:bg-black/80"
                leftIcon={<span className="material-symbols-outlined text-[16px]">download</span>}
              >
                Download
              </Button>
              <button
                type="button"
                onClick={() => setIsZoomed(false)}
                className="w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black cursor-pointer border border-white/20"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
