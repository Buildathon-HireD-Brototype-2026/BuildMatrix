import React, { useState, useRef, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { companiesApi } from '../services/companiesApi';
import { CompanyDocument } from '../types';
import { formatFileSize } from '../../../utils/formatters';

export interface ReplaceCompanyDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: CompanyDocument | null;
  companyId: number | string;
  companyName?: string;
  onSuccess: (newDocument: CompanyDocument, oldDocumentId: number) => void;
}

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  incorporation_certificate: 'Certificate of Incorporation',
  tax_id: 'Tax ID / GST Registration',
  trade_license: 'Trade / Operating License',
  insurance_policy: 'Insurance Policy',
  service_agreement: 'Service Agreement / MSA',
  pan_card: 'Company PAN Card',
  other: 'Other Compliance Document',
};

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];

export const ReplaceCompanyDocumentModal: React.FC<ReplaceCompanyDocumentModalProps> = ({
  isOpen,
  onClose,
  document,
  companyId,
  companyName,
  onSuccess,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (document) {
      setSelectedFile(null);
      // Format expiry date if exists
      if (document.expiry_date) {
        const d = new Date(document.expiry_date);
        if (!isNaN(d.getTime())) {
          setExpiryDate(d.toISOString().split('T')[0]);
        } else {
          setExpiryDate('');
        }
      } else {
        setExpiryDate('');
      }
      setNotes(document.notes || '');
      setFieldErrors({});
      setGeneralError(null);
      setIsDragging(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [document, isOpen]);

  if (!document) return null;

  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
    }
  };

  const validateFile = (file: File): string | null => {
    if (!file) return 'Please select a replacement document file.';

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return `File size (${formatFileSize(file.size)}) exceeds the maximum limit of 10 MB.`;
    }

    const ext = `.${file.name.split('.').pop()?.toLowerCase()}`;
    const isValidExt = ALLOWED_EXTENSIONS.includes(ext);
    const isValidMime = ALLOWED_MIME_TYPES.includes(file.type.toLowerCase()) || isValidExt;

    if (!isValidMime || !isValidExt) {
      return 'Invalid file type. Only PDF, JPG, and PNG files are accepted.';
    }

    return null;
  };

  const handleFileSelection = (file: File | null) => {
    if (!file) return;
    const error = validateFile(file);
    if (error) {
      setFieldErrors((prev) => ({ ...prev, file: error }));
      setSelectedFile(null);
    } else {
      setSelectedFile(file);
      setFieldErrors((prev) => ({ ...prev, file: '' }));
      setGeneralError(null);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    const errors: Record<string, string> = {};

    if (!selectedFile) {
      errors.file = 'Please upload a new document file to replace the existing one.';
    } else {
      const fileErr = validateFile(selectedFile);
      if (fileErr) errors.file = fileErr;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Upload new document
      const newDoc = await companiesApi.uploadDocument(companyId, {
        file: selectedFile!,
        document_type: document.document_type,
        expiry_date: expiryDate ? expiryDate : undefined,
        notes: notes.trim() ? notes.trim() : undefined,
      });

      // 2. Delete old document
      try {
        await companiesApi.deleteDocument(companyId, document.id);
      } catch (delErr) {
        console.warn('[ReplaceDocument] Old document deletion warning:', delErr);
      }

      onSuccess(newDoc, document.id);
      onClose();
    } catch (err: unknown) {
      console.error('[ReplaceDocument Error]:', err);
      if (err instanceof Error) {
        setGeneralError(err.message);
      } else {
        setGeneralError('Failed to replace document. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const docLabel = DOCUMENT_TYPE_LABELS[document.document_type] || document.document_type.replace(/_/g, ' ');

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Replace & Re-upload Document"
      subtitle={companyName ? `Upload a corrected or updated version of ${docLabel} for ${companyName}` : `Upload a corrected or updated version of ${docLabel}`}
      maxWidth="lg"
      footer={
        <>
          <Button variant="ghost" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            disabled={!selectedFile || isSubmitting}
            leftIcon={<span className="material-symbols-outlined text-[18px]">publish</span>}
          >
            Submit for Verification
          </Button>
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

        {/* Existing Document Info Box */}
        <div className="p-3.5 rounded-xl bg-surface-container-low border border-border flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-on-surface-variant">Current Document to Replace:</span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] ${
                document.verification_status === 'rejected'
                  ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                  : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
              }`}
            >
              {document.verification_status === 'rejected' ? 'Rejected' : 'Pending'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-xs">
            <span className="material-symbols-outlined text-primary text-[18px]">description</span>
            <span className="font-bold text-on-surface">{docLabel}</span>
            <span className="text-on-surface-variant font-mono truncate">
              ({document.original_filename || 'Attachment'})
            </span>
          </div>
          {document.notes && document.verification_status === 'rejected' && (
            <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300 flex items-start gap-1.5">
              <span className="material-symbols-outlined text-red-400 text-[16px] shrink-0 mt-0.5">
                report
              </span>
              <div>
                <strong className="text-red-400">Previous Rejection Reason: </strong>
                {document.notes}
              </div>
            </div>
          )}
        </div>

        {/* File Dropzone */}
        <div className="flex flex-col gap-1.5">
          <label className="font-label-md text-label-md text-on-surface-variant font-medium">
            New Document File (PDF, PNG, JPG up to 10MB) *
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/png,image/jpeg"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                handleFileSelection(e.target.files[0]);
              }
            }}
            className="hidden"
          />

          {!selectedFile ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`p-6 sm:p-7 rounded-2xl border-2 border-dashed transition-all flex flex-col items-center justify-center text-center cursor-pointer group ${
                isDragging
                  ? 'border-primary bg-primary/10 scale-[0.99]'
                  : fieldErrors.file
                  ? 'border-error/70 bg-error/5 hover:border-error'
                  : 'border-border hover:border-primary/60 bg-surface-container-low hover:bg-surface-container'
              }`}
            >
              <div className="w-11 h-11 rounded-2xl bg-primary-container/20 text-primary group-hover:scale-110 flex items-center justify-center transition-transform mb-2.5 shadow-inner">
                <span className="material-symbols-outlined text-[24px]">cloud_upload</span>
              </div>
              <p className="font-headline-sm text-sm font-semibold text-on-surface mb-1">
                Upload new file to replace previous version, or{' '}
                <span className="text-primary hover:underline">browse</span>
              </p>
              <p className="text-xs text-on-surface-variant max-w-xs">
                Supports PDF, JPG, PNG formats up to 10 MB
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-surface-container-low border border-primary/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">
                    {selectedFile.name.endsWith('.pdf') ? 'picture_as_pdf' : 'image'}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-on-surface truncate">{selectedFile.name}</p>
                  <p className="text-xs text-on-surface-variant font-mono">
                    {formatFileSize(selectedFile.size)} • {selectedFile.type || 'Document'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="w-8 h-8 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 flex items-center justify-center transition-colors cursor-pointer"
                  title="Remove file"
                >
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            </div>
          )}

          {fieldErrors.file && (
            <span className="font-label-sm text-label-sm text-error font-medium">{fieldErrors.file}</span>
          )}
        </div>

        {/* Expiry Date */}
        <div>
          <Input
            label="Expiry Date (Optional)"
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            helperText="Update if the new document has a revised expiration date"
            leftIcon={<span className="material-symbols-outlined text-[18px]">calendar_today</span>}
          />
        </div>

        {/* Notes / Fix Remarks */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="replace-doc-notes" className="font-label-md text-label-md text-on-surface-variant font-medium">
              Correction Notes / Remarks
            </label>
            <span className="text-xs text-outline font-medium">(Optional)</span>
          </div>
          <textarea
            id="replace-doc-notes"
            rows={2}
            placeholder="e.g. Uploaded high-resolution scan with visible official seal & signature"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full p-3 bg-surface-container-high rounded-xl text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary resize-none"
          />
        </div>
      </form>
    </Modal>
  );
};
