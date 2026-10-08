import React, { useState, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { companiesApi } from '../services/companiesApi';
import { CompanyDocument, CompanyDocumentStatus } from '../types';
import { formatDate, formatFileSize } from '../../../utils/formatters';

export interface ReviewDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: CompanyDocument | null;
  companyId: number | string;
  onSuccess: (updatedDocument: CompanyDocument) => void;
}

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  incorporation_certificate: 'Certificate of Incorporation',
  tax_id: 'Tax ID / GST Registration',
  trade_license: 'Trade / Operating License',
  insurance_policy: 'Insurance Policy',
  service_agreement: 'Service Agreement / Contract',
  pan_card: 'Company PAN Card',
  other: 'Other Compliance Document',
};

export const ReviewDocumentModal: React.FC<ReviewDocumentModalProps> = ({
  isOpen,
  onClose,
  document,
  companyId,
  onSuccess,
}) => {
  const isAlreadyVerified = document?.verification_status === 'verified';

  const [selectedStatus, setSelectedStatus] = useState<CompanyDocumentStatus>('verified');
  const [notes, setNotes] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  useEffect(() => {
    if (document) {
      if (document.verification_status === 'verified') {
        setSelectedStatus('verified');
      } else if (document.verification_status === 'rejected') {
        setSelectedStatus('rejected');
      } else {
        setSelectedStatus('verified');
      }
      setNotes(document.notes || '');
      setFieldErrors({});
      setGeneralError(null);
    }
  }, [document, isOpen]);

  if (!document) return null;

  const handleDownload = async () => {
    if (!document) return;
    setIsDownloading(true);
    try {
      await companiesApi.downloadDocument(companyId, document.id, document.original_filename);
    } catch (err: unknown) {
      console.error('[Download error]:', err);
      setGeneralError(err instanceof Error ? err.message : 'Failed to download document');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    // If already verified, status cannot be changed
    if (isAlreadyVerified) {
      onClose();
      return;
    }

    const errors: Record<string, string> = {};

    if (selectedStatus === 'rejected' && !notes.trim()) {
      errors.notes = 'Please provide a reason or note explaining why this document is being rejected.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const updated = await companiesApi.updateDocumentStatus(companyId, document.id, {
        status: selectedStatus,
        notes: notes.trim() ? notes.trim() : undefined,
      });

      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      console.error('[ReviewDocument error]:', err);
      if (err instanceof Error) {
        setGeneralError(err.message);
      } else {
        setGeneralError('Failed to update verification status. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const docLabel = DOCUMENT_TYPE_LABELS[document.document_type] || document.document_type.replace(/_/g, ' ');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isAlreadyVerified ? 'Verified Document Details' : 'Verify Compliance Document'}
      subtitle={`Review verification status and compliance remarks for #${document.id}`}
      maxWidth="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            {isAlreadyVerified ? 'Close' : 'Cancel'}
          </Button>
          {!isAlreadyVerified && (
            <Button
              variant={selectedStatus === 'rejected' ? 'destructive' : 'primary'}
              onClick={handleSubmit}
              isLoading={isSubmitting}
              leftIcon={
                <span className="material-symbols-outlined text-[18px]">
                  {selectedStatus === 'verified' ? 'verified' : 'cancel'}
                </span>
              }
            >
              {selectedStatus === 'verified' ? 'Approve & Verify' : 'Reject Document'}
            </Button>
          )}
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {generalError && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-600 dark:text-red-400 text-sm font-medium flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] shrink-0">error</span>
            <span className="leading-snug">{generalError}</span>
          </div>
        )}

        {/* Document Overview Summary Banner */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]">description</span>
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-on-surface truncate">{docLabel}</h4>
              <p className="text-xs text-on-surface-variant font-mono truncate">
                {document.original_filename || 'Compliance Attachment'}
                {document.file_size ? ` • ${formatFileSize(document.file_size)}` : ''}
              </p>
              {document.created_at && (
                <p className="text-[11px] text-outline mt-0.5">
                  Uploaded {formatDate(String(document.created_at))}
                </p>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownload}
            isLoading={isDownloading}
            leftIcon={<span className="material-symbols-outlined text-[16px]">download</span>}
          >
            Download File
          </Button>
        </div>

        {/* Already Verified Locked State */}
        {isAlreadyVerified ? (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <span className="material-symbols-outlined text-[20px]">lock</span>
            </div>
            <div className="flex flex-col gap-1">
              <h5 className="text-sm font-bold text-emerald-400">
                This document is verified and locked
              </h5>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Once a compliance document has been reviewed and marked as <strong>Verified</strong>, its verification status is permanently locked and cannot be downgraded.
              </p>
              {document.notes && (
                <div className="mt-2 p-2.5 rounded-lg bg-surface-container border border-border/80 text-xs text-on-surface">
                  <strong>Verification Note:</strong> {document.notes}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Status Selection Buttons */}
            <div className="flex flex-col gap-2">
              <label className="font-label-md text-label-md text-on-surface-variant font-medium">
                Verification Decision *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Verified Option */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatus('verified');
                    if (fieldErrors.notes) setFieldErrors((prev) => ({ ...prev, notes: '' }));
                  }}
                  className={`p-3.5 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer text-center ${
                    selectedStatus === 'verified'
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400 shadow-sm ring-1 ring-emerald-500'
                      : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
                  }`}
                >
                  <span className="material-symbols-outlined text-[26px] text-emerald-400">check_circle</span>
                  <span className="text-xs font-bold text-on-surface">Approve & Mark Verified</span>
                  <span className="text-[10px] text-on-surface-variant/80">Document meets all legal & regulatory compliance criteria (Locks permanently)</span>
                </button>

                {/* Rejected Option */}
                <button
                  type="button"
                  onClick={() => setSelectedStatus('rejected')}
                  className={`p-3.5 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer text-center ${
                    selectedStatus === 'rejected'
                      ? 'bg-red-500/15 border-red-500 text-red-400 shadow-sm ring-1 ring-red-500'
                      : 'bg-surface-container text-on-surface-variant border-border hover:bg-surface-container-high'
                  }`}
                >
                  <span className="material-symbols-outlined text-[26px] text-red-400">cancel</span>
                  <span className="text-xs font-bold text-on-surface">Reject Document</span>
                  <span className="text-[10px] text-on-surface-variant/80">Invalid, unreadable, or expired (Company can fix and re-upload)</span>
                </button>
              </div>
            </div>

            {/* Notes / Reason Field */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="review-doc-notes" className="font-label-md text-label-md text-on-surface-variant font-medium">
                  {selectedStatus === 'rejected' ? 'Rejection Reason *' : 'Review Remarks / Notes'}
                </label>
                {selectedStatus !== 'rejected' && (
                  <span className="text-xs text-outline font-medium">(Optional)</span>
                )}
              </div>
              <textarea
                id="review-doc-notes"
                rows={3}
                placeholder={
                  selectedStatus === 'rejected'
                    ? 'e.g. Scanned copy is blurry and unreadable, missing authorized signature, or expired.'
                    : 'e.g. Verified against MCA/GST portal on Oct 8, 2026'
                }
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  if (fieldErrors.notes) setFieldErrors((prev) => ({ ...prev, notes: '' }));
                }}
                className={`w-full p-3 bg-surface-container-high rounded-xl text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border focus:outline-none resize-none ${
                  fieldErrors.notes
                    ? 'border-error focus:border-error focus:ring-1 focus:ring-error'
                    : 'border-border focus:border-primary focus:ring-1 focus:ring-primary'
                }`}
              />
              {fieldErrors.notes && (
                <span className="font-label-sm text-label-sm text-error font-medium">{fieldErrors.notes}</span>
              )}
            </div>
          </>
        )}
      </form>
    </Modal>
  );
};
