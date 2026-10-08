import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { companiesApi } from '../services/companiesApi';
import { CompanyDocument, CompanyDocumentType } from '../types';
import { formatFileSize } from '../../../utils/formatters';

export interface UploadCompanyDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyId: number | string;
  companyName?: string;
  existingDocuments?: CompanyDocument[];
  onSuccess: (document: CompanyDocument) => void;
}

const STATUTORY_TYPES: { value: CompanyDocumentType; label: string; description: string; icon: string }[] = [
  {
    value: 'incorporation_certificate',
    label: 'Certificate of Incorporation',
    description: 'Ministry of Corporate Affairs (MCA) registration or certificate',
    icon: 'workspace_premium',
  },
  {
    value: 'tax_id',
    label: 'Tax ID / GST Registration',
    description: 'Goods & Services Tax (GST) certificate or corporate tax identification',
    icon: 'receipt_long',
  },
  {
    value: 'pan_card',
    label: 'Company PAN Card',
    description: 'Permanent Account Number card issued to the corporate entity',
    icon: 'assignment_ind',
  },
  {
    value: 'trade_license',
    label: 'Trade / Operating License',
    description: 'Municipal corporation trade or logistics operating permit',
    icon: 'badge',
  },
  {
    value: 'insurance_policy',
    label: 'Commercial Insurance Policy',
    description: 'Commercial liability, cargo, or transit insurance documentation',
    icon: 'security',
  },
  {
    value: 'service_agreement',
    label: 'Service Agreement / MSA',
    description: 'Executed master service agreement or enterprise logistics contract',
    icon: 'handshake',
  },
];

const SUPPLEMENTAL_TYPE: { value: CompanyDocumentType; label: string; description: string; icon: string } = {
  value: 'other',
  label: 'Other Compliance Document',
  description: 'Attach supplemental records like Bank Cancelled Cheques, Board Resolutions, or ISO Certifications',
  icon: 'folder_open',
};

const ALL_DOCUMENT_TYPES = [...STATUTORY_TYPES, SUPPLEMENTAL_TYPE];

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];

export const UploadCompanyDocumentModal: React.FC<UploadCompanyDocumentModalProps> = ({
  isOpen,
  onClose,
  companyId,
  companyName,
  existingDocuments = [],
  onSuccess,
}) => {
  // Existing statutory document types (excluding 'other' which is multi-upload)
  const existingStatutoryTypes = useMemo(
    () => new Set(existingDocuments.filter((d) => d.document_type !== 'other').map((d) => d.document_type)),
    [existingDocuments]
  );

  const availableStatutoryTypes = useMemo(
    () => STATUTORY_TYPES.filter((dt) => !existingStatutoryTypes.has(dt.value)),
    [existingStatutoryTypes]
  );

  const [selectedType, setSelectedType] = useState<CompanyDocumentType>('incorporation_certificate');
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const [customTitle, setCustomTitle] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen]);

  // Set default selected type to first available statutory type, or fallback to 'other'
  useEffect(() => {
    if (isOpen) {
      if (availableStatutoryTypes.length > 0) {
        setSelectedType(availableStatutoryTypes[0].value);
      } else {
        setSelectedType('other');
      }
      setIsDropdownOpen(false);
      setCustomTitle('');
      setSelectedFile(null);
      setExpiryDate('');
      setNotes('');
      setFieldErrors({});
      setGeneralError(null);
      setIsDragging(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [isOpen, availableStatutoryTypes]);

  const handleClose = () => {
    if (!isSubmitting) {
      setIsDropdownOpen(false);
      onClose();
    }
  };

  const validateFile = (file: File): string | null => {
    if (!file) return 'Please select a document file to upload.';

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

    if (!selectedType) {
      errors.document_type = 'Please select a document type.';
    } else if (selectedType !== 'other' && existingStatutoryTypes.has(selectedType)) {
      errors.document_type = 'This statutory document has already been uploaded. Each mandatory document can only be added once.';
    }

    if (selectedType === 'other' && !customTitle.trim()) {
      errors.custom_title = 'Please enter a document title (e.g. Bank Cancelled Cheque, Board Resolution, ISO 9001).';
    }

    if (!selectedFile) {
      errors.file = 'Please select or drop a file to upload.';
    } else {
      const fileErr = validateFile(selectedFile);
      if (fileErr) errors.file = fileErr;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);

    // Build notes: if customTitle is provided, prepend it cleanly
    const finalNotes =
      selectedType === 'other' && customTitle.trim()
        ? notes.trim()
          ? `[Title: ${customTitle.trim()}] ${notes.trim()}`
          : `[Title: ${customTitle.trim()}]`
        : notes.trim() || undefined;

    try {
      const uploadedDoc = await companiesApi.uploadDocument(companyId, {
        file: selectedFile!,
        document_type: selectedType,
        expiry_date: expiryDate ? expiryDate : undefined,
        notes: finalNotes,
      });

      onSuccess(uploadedDoc);
      handleClose();
    } catch (err: unknown) {
      console.error('[UploadDocument Error]:', err);
      if (err instanceof Error) {
        setGeneralError(err.message);
      } else {
        setGeneralError('Failed to upload compliance document. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return 'picture_as_pdf';
    if (['jpg', 'jpeg', 'png'].includes(ext || '')) return 'image';
    return 'description';
  };

  const activeDocConfig = ALL_DOCUMENT_TYPES.find((dt) => dt.value === selectedType) || SUPPLEMENTAL_TYPE;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Upload Compliance Document"
      subtitle={companyName ? `Attach official legal and compliance records for ${companyName}` : 'Attach official legal records'}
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
            leftIcon={<span className="material-symbols-outlined text-[18px]">cloud_upload</span>}
          >
            Upload Document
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

        {/* Custom Modern Dropdown Component */}
        <div className="flex flex-col gap-1.5" ref={dropdownRef}>
          <label className="font-label-md text-label-md text-on-surface-variant font-medium">
            Document Classification *
          </label>

          <div className="relative">
            {/* Dropdown Trigger Button */}
            <button
              type="button"
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              className={`w-full min-h-[48px] px-3.5 py-2 rounded-xl bg-surface-container-high border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                isDropdownOpen
                  ? 'border-primary ring-1 ring-primary shadow-sm bg-surface-container-highest'
                  : 'border-border hover:border-border-high hover:bg-surface-container-highest/80'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">
                    {activeDocConfig.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-on-surface truncate block">
                    {activeDocConfig.label}
                  </span>
                </div>
              </div>

              <span
                className={`material-symbols-outlined text-on-surface-variant transition-transform duration-200 text-[20px] shrink-0 ${
                  isDropdownOpen ? 'rotate-180 text-primary' : ''
                }`}
              >
                expand_more
              </span>
            </button>

            {/* Dropdown Menu Popover */}
            {isDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-1.5 z-50 rounded-2xl bg-surface-container border border-border shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150 max-h-72 overflow-y-auto divide-y divide-border/40">
                {/* Mandatory Statutory Section */}
                <div className="p-2 flex flex-col gap-1">
                  <div className="px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase text-on-surface-variant/70">
                    Mandatory Statutory Documents
                  </div>
                  {STATUTORY_TYPES.map((dt) => {
                    const isAlreadyAdded = existingStatutoryTypes.has(dt.value);
                    const isSelected = selectedType === dt.value;

                    return (
                      <button
                        key={dt.value}
                        type="button"
                        disabled={isAlreadyAdded}
                        onClick={() => {
                          setSelectedType(dt.value);
                          setIsDropdownOpen(false);
                          if (fieldErrors.document_type) {
                            setFieldErrors((prev) => ({ ...prev, document_type: '' }));
                          }
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-all ${
                          isAlreadyAdded
                            ? 'opacity-40 cursor-not-allowed bg-transparent'
                            : isSelected
                            ? 'bg-primary-container/20 text-primary font-semibold'
                            : 'hover:bg-surface-container-high text-on-surface cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`material-symbols-outlined text-[18px] shrink-0 ${
                              isSelected ? 'text-primary' : 'text-on-surface-variant'
                            }`}
                          >
                            {dt.icon}
                          </span>
                          <span className="text-xs sm:text-sm font-medium truncate">
                            {dt.label}
                          </span>
                        </div>

                        {isAlreadyAdded ? (
                          <span className="text-[10px] font-mono text-on-surface-variant px-2 py-0.5 rounded bg-surface-container-high shrink-0">
                            Already Uploaded
                          </span>
                        ) : isSelected ? (
                          <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
                            check
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {/* Supplemental Section */}
                <div className="p-2 flex flex-col gap-1 bg-surface-container-low/50">
                  <div className="px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase text-on-surface-variant/70">
                    Supplemental Records
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedType(SUPPLEMENTAL_TYPE.value);
                      setIsDropdownOpen(false);
                      if (fieldErrors.document_type) {
                        setFieldErrors((prev) => ({ ...prev, document_type: '' }));
                      }
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                      selectedType === SUPPLEMENTAL_TYPE.value
                        ? 'bg-secondary-container/20 text-secondary font-semibold'
                        : 'hover:bg-surface-container-high text-on-surface'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`material-symbols-outlined text-[18px] shrink-0 ${
                          selectedType === SUPPLEMENTAL_TYPE.value ? 'text-secondary' : 'text-on-surface-variant'
                        }`}
                      >
                        {SUPPLEMENTAL_TYPE.icon}
                      </span>
                      <span className="text-xs sm:text-sm font-medium truncate">
                        {SUPPLEMENTAL_TYPE.label}
                      </span>
                    </div>

                    {selectedType === SUPPLEMENTAL_TYPE.value && (
                      <span className="material-symbols-outlined text-secondary text-[18px] shrink-0">
                        check
                      </span>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {activeDocConfig?.description && (
            <p className="text-[11px] text-on-surface-variant/80 pl-1 mt-0.5">
              {activeDocConfig.description}
            </p>
          )}

          {fieldErrors.document_type && (
            <span className="font-label-sm text-label-sm text-error">{fieldErrors.document_type}</span>
          )}
        </div>

        {/* Custom Title Input when 'other' is selected */}
        {selectedType === 'other' && (
          <div className="flex flex-col gap-1.5 p-3.5 rounded-xl bg-surface-container-low border border-border">
            <label htmlFor="custom-doc-title" className="font-label-md text-label-md text-on-surface font-medium flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-[18px]">label</span>
              Document Title / Name *
            </label>
            <input
              id="custom-doc-title"
              type="text"
              placeholder="e.g. Bank Account Cancelled Cheque, Board Resolution, ISO 9001 Certificate"
              value={customTitle}
              onChange={(e) => {
                setCustomTitle(e.target.value);
                if (fieldErrors.custom_title) setFieldErrors((prev) => ({ ...prev, custom_title: '' }));
              }}
              className={`w-full h-10 px-3.5 bg-surface-container-high rounded-lg text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border focus:outline-none ${
                fieldErrors.custom_title
                  ? 'border-error focus:border-error focus:ring-1 focus:ring-error'
                  : 'border-border focus:border-primary focus:ring-1 focus:ring-primary'
              }`}
            />
            {fieldErrors.custom_title && (
              <span className="font-label-sm text-label-sm text-error font-medium">{fieldErrors.custom_title}</span>
            )}
            <p className="text-[11px] text-on-surface-variant">
              Enter a clear title to identify this document in the company records.
            </p>
          </div>
        )}

        {/* File Dropzone & Picker */}
        <div className="flex flex-col gap-1.5">
          <label className="font-label-md text-label-md text-on-surface-variant font-medium">
            Document File (PDF, PNG, JPG up to 10MB) *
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
                <span className="material-symbols-outlined text-[24px]">upload_file</span>
              </div>
              <p className="font-headline-sm text-sm font-semibold text-on-surface mb-1">
                Drag and drop your file here, or{' '}
                <span className="text-primary hover:underline">browse</span>
              </p>
              <p className="text-xs text-on-surface-variant max-w-xs">
                Supports PDF, JPG, PNG formats up to 10 MB in file size
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-surface-container-low border border-primary/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">
                    {getFileIcon(selectedFile.name)}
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

        {/* Expiry Date (Optional) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Input
              label="Expiry Date (Optional)"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              helperText="Set if document has a legal validity expiration"
              leftIcon={<span className="material-symbols-outlined text-[18px]">calendar_today</span>}
            />
          </div>

          <div className="flex flex-col justify-end">
            {expiryDate && (
              <div className="p-2.5 rounded-lg bg-surface-container-low border border-border text-xs text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[16px]">event_upcoming</span>
                <span>Document expires on <strong className="text-on-surface">{expiryDate}</strong></span>
              </div>
            )}
          </div>
        </div>

        {/* Admin Notes / Remarks (Optional) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="upload-doc-notes" className="font-label-md text-label-md text-on-surface-variant font-medium">
              Internal Notes / Remarks
            </label>
            <span className="text-xs text-outline font-medium">(Optional)</span>
          </div>
          <textarea
            id="upload-doc-notes"
            rows={2}
            placeholder="e.g. Verified against registry, valid for all southern region freight contracts"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full p-3 bg-surface-container-high rounded-xl text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary resize-none"
          />
        </div>
      </form>
    </Modal>
  );
};
