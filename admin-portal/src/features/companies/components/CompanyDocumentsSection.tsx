import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '../../../components/common/Button';
import { EmptyState } from '../../../components/common/EmptyState';
import { Modal } from '../../../components/common/Modal';
import { companiesApi } from '../services/companiesApi';
import { CompanyDocument } from '../types';
import { formatDate, formatFileSize } from '../../../utils/formatters';
import { UploadCompanyDocumentModal } from './UploadCompanyDocumentModal';
import { ReviewDocumentModal } from './ReviewDocumentModal';
import { ReplaceCompanyDocumentModal } from './ReplaceCompanyDocumentModal';

export interface CompanyDocumentsSectionProps {
  companyId: number | string;
  companyName?: string;
}

const TOTAL_STATUTORY_TYPES = 6;

const DOCUMENT_TYPE_CONFIG: Record<
  string,
  { label: string; icon: string; category: string; isStatutory: boolean }
> = {
  incorporation_certificate: {
    label: 'Certificate of Incorporation',
    icon: 'workspace_premium',
    category: 'Corporate Registration',
    isStatutory: true,
  },
  tax_id: {
    label: 'Tax ID / GST Registration',
    icon: 'receipt_long',
    category: 'Tax & GST',
    isStatutory: true,
  },
  trade_license: {
    label: 'Trade / Operating License',
    icon: 'badge',
    category: 'Logistics License',
    isStatutory: true,
  },
  insurance_policy: {
    label: 'Commercial Insurance Policy',
    icon: 'security',
    category: 'Risk & Insurance',
    isStatutory: true,
  },
  service_agreement: {
    label: 'Service Agreement / MSA',
    icon: 'handshake',
    category: 'Contract & Legal',
    isStatutory: true,
  },
  pan_card: {
    label: 'Company PAN Card',
    icon: 'assignment_ind',
    category: 'Identification',
    isStatutory: true,
  },
  other: {
    label: 'Supplemental Compliance Record',
    icon: 'folder_open',
    category: 'Supplemental Document',
    isStatutory: false,
  },
};

export const CompanyDocumentsSection: React.FC<CompanyDocumentsSectionProps> = ({
  companyId,
  companyName,
}) => {
  const [documents, setDocuments] = useState<CompanyDocument[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Modal States
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [reviewingDoc, setReviewingDoc] = useState<CompanyDocument | null>(null);
  const [replacingDoc, setReplacingDoc] = useState<CompanyDocument | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<CompanyDocument | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Downloading State tracker (by docId)
  const [downloadingDocId, setDownloadingDocId] = useState<number | null>(null);

  // Section Toast Notification
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchDocuments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await companiesApi.getDocuments(companyId);
      setDocuments(data || []);
    } catch (err: unknown) {
      console.error('[FetchCompanyDocuments Error]:', err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to fetch compliance documents.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // Auto-dismiss toast
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const handleUploadSuccess = (newDoc: CompanyDocument) => {
    setDocuments((prev) => [newDoc, ...prev.filter((d) => d.id !== newDoc.id)]);
    setToastMessage({
      text: `Document "${newDoc.original_filename || 'Compliance Document'}" uploaded successfully!`,
      type: 'success',
    });
  };

  const handleReplaceSuccess = (newDoc: CompanyDocument, oldDocId: number) => {
    setDocuments((prev) => [newDoc, ...prev.filter((d) => d.id !== oldDocId && d.id !== newDoc.id)]);
    setToastMessage({
      text: `Updated document uploaded & submitted for verification!`,
      type: 'success',
    });
  };

  const handleReviewSuccess = (updatedDoc: CompanyDocument) => {
    setDocuments((prev) =>
      prev.map((doc) => (doc.id === updatedDoc.id ? updatedDoc : doc))
    );
    setToastMessage({
      text: `Document status updated to "${updatedDoc.verification_status}"!`,
      type: 'success',
    });
  };

  const handleDownload = async (doc: CompanyDocument) => {
    setDownloadingDocId(doc.id);
    try {
      await companiesApi.downloadDocument(companyId, doc.id, doc.original_filename);
    } catch (err: unknown) {
      console.error('[Download error]:', err);
      setToastMessage({
        text: err instanceof Error ? err.message : 'Failed to download document file.',
        type: 'error',
      });
    } finally {
      setDownloadingDocId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingDoc) return;
    setIsDeleting(true);
    try {
      await companiesApi.deleteDocument(companyId, deletingDoc.id);
      setDocuments((prev) => prev.filter((d) => d.id !== deletingDoc.id));
      setToastMessage({
        text: 'Document deleted successfully!',
        type: 'success',
      });
      setDeletingDoc(null);
    } catch (err: unknown) {
      console.error('[DeleteDocument Error]:', err);
      setToastMessage({
        text: err instanceof Error ? err.message : 'Failed to delete document.',
        type: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Helper for expiry status calculation
  const getExpiryInfo = (expiryDateStr?: string | Date) => {
    if (!expiryDateStr) return null;
    const expiry = new Date(expiryDateStr);
    if (isNaN(expiry.getTime())) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expCopy = new Date(expiry);
    expCopy.setHours(0, 0, 0, 0);

    const diffDays = Math.ceil((expCopy.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return {
        status: 'expired' as const,
        label: `Expired ${Math.abs(diffDays)} day${Math.abs(diffDays) > 1 ? 's' : ''} ago`,
        date: formatDate(String(expiryDateStr)),
      };
    }
    if (diffDays <= 30) {
      return {
        status: 'expiring_soon' as const,
        label: `Expiring in ${diffDays} day${diffDays !== 1 ? 's' : ''}`,
        date: formatDate(String(expiryDateStr)),
      };
    }
    return {
      status: 'valid' as const,
      label: `Expires on ${formatDate(String(expiryDateStr))}`,
      date: formatDate(String(expiryDateStr)),
    };
  };

  // Helper for status badge
  const renderStatusBadge = (status: CompanyDocument['verification_status']) => {
    switch (status) {
      case 'verified':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <span className="material-symbols-outlined text-[14px]">lock</span>
            Verified
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/15 border border-red-500/30 text-red-400">
            <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
            Rejected
          </span>
        );
      case 'pending':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-400">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            Pending Review
          </span>
        );
    }
  };

  // Helper to extract custom title and notes
  const parseDocumentInfo = (doc: CompanyDocument) => {
    const config = DOCUMENT_TYPE_CONFIG[doc.document_type] || DOCUMENT_TYPE_CONFIG.other;
    let displayTitle = config.label;
    let cleanNotes = doc.notes || '';

    if (doc.document_type === 'other' && doc.notes) {
      const match = doc.notes.match(/^\[Title:\s*(.+?)\](?:\s*\|\s*(.*))?$/);
      if (match) {
        displayTitle = match[1].trim();
        cleanNotes = match[2]?.trim() || '';
      }
    }

    return {
      title: displayTitle,
      category: config.category,
      icon: config.icon,
      isStatutory: config.isStatutory,
      cleanNotes,
    };
  };

  // Stats computation
  const statutoryDocs = useMemo(
    () => documents.filter((d) => d.document_type !== 'other'),
    [documents]
  );
  const supplementalDocs = useMemo(
    () => documents.filter((d) => d.document_type === 'other'),
    [documents]
  );

  const verifiedStatutoryCount = useMemo(
    () => statutoryDocs.filter((d) => d.verification_status === 'verified').length,
    [statutoryDocs]
  );
  const pendingStatutoryCount = useMemo(
    () => statutoryDocs.filter((d) => d.verification_status === 'pending').length,
    [statutoryDocs]
  );
  const rejectedStatutoryCount = useMemo(
    () => statutoryDocs.filter((d) => d.verification_status === 'rejected').length,
    [statutoryDocs]
  );

  return (
    <div className="p-5 sm:p-6 bg-surface-container rounded-2xl border border-border shadow-sm flex flex-col gap-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[110] max-w-sm sm:max-w-md w-[calc(100%-2rem)] sm:w-auto px-4 sm:px-5 py-3 rounded-2xl bg-surface-container/95 dark:bg-surface-container-high/95 backdrop-blur-md border text-on-surface shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
              toastMessage.type === 'success'
                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-500'
                : 'bg-red-500/15 border border-red-500/30 text-red-500'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {toastMessage.type === 'success' ? 'check' : 'error'}
            </span>
          </div>
          <span className="text-xs sm:text-sm font-semibold text-on-surface leading-tight">
            {toastMessage.text}
          </span>
        </div>
      )}

      {/* Header with Title, Stats Badges, and Upload Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-8 h-8 rounded-lg bg-primary-container/20 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">folder_shared</span>
            </div>
            <h2 className="font-headline-sm text-lg font-bold text-on-surface">
              Compliance & Legal Documents
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-surface-container-high text-on-surface-variant border border-border">
              {documents.length} Total ({statutoryDocs.length}/{TOTAL_STATUTORY_TYPES} Statutory)
            </span>
          </div>
          <p className="text-xs text-on-surface-variant">
            Hybrid compliance model: 6 mandatory statutory records (1 per company) + flexible supplemental attachments.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
          {documents.length > 0 && (
            <div className="hidden lg:flex items-center gap-2 mr-2">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${
                  verifiedStatutoryCount === TOTAL_STATUTORY_TYPES
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-primary/10 text-primary border-primary/20'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">checklist</span>
                Statutory: {verifiedStatutoryCount}/{TOTAL_STATUTORY_TYPES} Verified
              </span>

              {pendingStatutoryCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md">
                  <span className="material-symbols-outlined text-[14px]">schedule</span>
                  {pendingStatutoryCount} Pending
                </span>
              )}

              {rejectedStatutoryCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded-md">
                  <span className="material-symbols-outlined text-[14px]">close</span>
                  {rejectedStatutoryCount} Action Required
                </span>
              )}

              {supplementalDocs.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary bg-secondary-container/15 border border-secondary/20 px-2 py-0.5 rounded-md">
                  <span className="material-symbols-outlined text-[14px]">attachment</span>
                  +{supplementalDocs.length} Supplemental
                </span>
              )}
            </div>
          )}

          <Button
            variant="primary"
            size="sm"
            leftIcon={<span className="material-symbols-outlined text-[18px]">upload_file</span>}
            onClick={() => setIsUploadModalOpen(true)}
          >
            Upload Document
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        /* Loading Skeleton Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="p-5 rounded-2xl bg-surface-container-low border border-border flex flex-col gap-4 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-surface-container-high" />
                  <div className="flex flex-col gap-2">
                    <div className="w-32 h-4 bg-surface-container-high rounded" />
                    <div className="w-20 h-3 bg-surface-container-high rounded" />
                  </div>
                </div>
                <div className="w-20 h-6 bg-surface-container-high rounded-full" />
              </div>
              <div className="w-full h-12 bg-surface-container-high/60 rounded-xl" />
              <div className="flex items-center justify-between pt-2 border-t border-border/50">
                <div className="w-24 h-4 bg-surface-container-high rounded" />
                <div className="w-36 h-8 bg-surface-container-high rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        /* Error State */
        <div className="p-6 rounded-2xl bg-surface-container-low border border-red-500/30 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-400 flex items-center justify-center">
            <span className="material-symbols-outlined text-[28px]">error_outline</span>
          </div>
          <div>
            <h3 className="text-sm font-bold text-on-surface mb-1">Failed to Load Documents</h3>
            <p className="text-xs text-on-surface-variant max-w-md">{error}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchDocuments}
            leftIcon={<span className="material-symbols-outlined text-[16px]">refresh</span>}
          >
            Retry Loading
          </Button>
        </div>
      ) : documents.length === 0 ? (
        /* Empty State */
        <div className="py-8">
          <EmptyState
            icon="description"
            title="No Documents Uploaded Yet"
            description="No compliance or legal documents have been uploaded for this company. Upload Certificate of Incorporation, GST ID, PAN Card, or supplemental agreements."
            action={
              <Button
                variant="primary"
                size="md"
                leftIcon={<span className="material-symbols-outlined text-[18px]">upload_file</span>}
                onClick={() => setIsUploadModalOpen(true)}
              >
                Upload First Document
              </Button>
            }
          />
        </div>
      ) : (
        /* Document Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documents.map((doc) => {
            const { title, category, icon, isStatutory, cleanNotes } = parseDocumentInfo(doc);
            const expiryInfo = getExpiryInfo(doc.expiry_date);
            const isDownloadingThis = downloadingDocId === doc.id;
            const isVerified = doc.verification_status === 'verified';
            const isRejected = doc.verification_status === 'rejected';

            return (
              <div
                key={doc.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 shadow-sm group ${
                  isRejected
                    ? 'bg-surface-container-low border-red-500/40 hover:border-red-500/60'
                    : isVerified
                    ? 'bg-surface-container-low border-emerald-500/20 hover:border-emerald-500/40'
                    : 'bg-surface-container-low border-border/80 hover:border-primary/40'
                }`}
              >
                {/* Top: Classification & Status Badge */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                        isVerified
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : isRejected
                          ? 'bg-red-500/15 text-red-400'
                          : isStatutory
                          ? 'bg-primary-container/20 text-primary'
                          : 'bg-secondary-container/20 text-secondary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[22px]">
                        {icon}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm font-bold text-on-surface truncate" title={title}>
                          {title}
                        </h4>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${
                            isStatutory
                              ? 'bg-primary/10 text-primary border border-primary/20'
                              : 'bg-secondary/10 text-secondary border border-secondary/20'
                          }`}
                        >
                          {isStatutory ? 'Mandatory' : 'Supplemental'}
                        </span>
                      </div>
                      <span className="text-[11px] text-on-surface-variant font-medium">
                        {category}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0">{renderStatusBadge(doc.verification_status)}</div>
                </div>

                {/* File Metadata Details */}
                <div className="p-3 rounded-xl bg-surface-container-high/60 border border-border/60 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0 text-on-surface font-mono font-medium">
                      <span className="material-symbols-outlined text-outline text-[16px]">
                        attach_file
                      </span>
                      <span className="truncate" title={doc.original_filename || 'Attachment'}>
                        {doc.original_filename || 'Document File'}
                      </span>
                    </div>
                    {doc.file_size !== undefined && doc.file_size !== null && (
                      <span className="text-[11px] text-on-surface-variant font-mono shrink-0">
                        {formatFileSize(doc.file_size)}
                      </span>
                    )}
                  </div>

                  {/* Upload Date & Expiry Row */}
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] pt-1.5 border-t border-border/40">
                    <span className="text-on-surface-variant">
                      Uploaded {doc.created_at ? formatDate(String(doc.created_at)) : '—'}
                    </span>

                    {/* Expiry Pill */}
                    {expiryInfo ? (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-md ${
                          expiryInfo.status === 'expired'
                            ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                            : expiryInfo.status === 'expiring_soon'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            : 'bg-surface-container text-on-surface-variant border border-border'
                        }`}
                        title={expiryInfo.date}
                      >
                        <span className="material-symbols-outlined text-[13px]">
                          {expiryInfo.status === 'expired'
                            ? 'warning'
                            : expiryInfo.status === 'expiring_soon'
                            ? 'schedule'
                            : 'event'}
                        </span>
                        {expiryInfo.label}
                      </span>
                    ) : (
                      <span className="text-outline">No Expiry</span>
                    )}
                  </div>
                </div>

                {/* Notes / Rejection Remarks Callout if any */}
                {(isRejected || cleanNotes) && (
                  <div
                    className={`p-2.5 rounded-xl text-xs flex items-start gap-2 ${
                      isRejected
                        ? 'bg-red-500/10 border border-red-500/30 text-red-300'
                        : 'bg-surface-container border border-border/70 text-on-surface-variant'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[16px] shrink-0 mt-0.5 ${
                        isRejected ? 'text-red-400' : 'text-primary'
                      }`}
                    >
                      {isRejected ? 'report' : 'comment'}
                    </span>
                    <div className="min-w-0">
                      {isRejected && (
                        <strong className="block text-red-400 font-semibold mb-0.5">
                          Rejection Reason (Action Required):
                        </strong>
                      )}
                      <p className="break-words line-clamp-2 leading-snug">
                        {isRejected ? doc.notes : cleanNotes}
                      </p>
                    </div>
                  </div>
                )}

                {/* Action Buttons Toolbar */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Download */}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownload(doc)}
                      isLoading={isDownloadingThis}
                      leftIcon={
                        <span className="material-symbols-outlined text-[16px]">download</span>
                      }
                    >
                      Download
                    </Button>

                    {/* Verification Status Action */}
                    {isVerified ? (
                      /* Verified Documents are Locked */
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setReviewingDoc(doc)}
                        leftIcon={<span className="material-symbols-outlined text-[16px]">visibility</span>}
                      >
                        Details
                      </Button>
                    ) : (
                      /* Pending or Rejected Documents can be Verified */
                      <Button
                        variant={isRejected ? 'secondary' : 'ghost'}
                        size="sm"
                        onClick={() => setReviewingDoc(doc)}
                        leftIcon={
                          <span className="material-symbols-outlined text-[16px]">
                            {isRejected ? 'rule' : 'verified'}
                          </span>
                        }
                      >
                        {isRejected ? 'Re-review' : 'Verify / Reject'}
                      </Button>
                    )}

                    {/* Fix / Replace Action (For Rejected or Pending documents) */}
                    {!isVerified && (
                      <Button
                        variant={isRejected ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={() => setReplacingDoc(doc)}
                        leftIcon={
                          <span className="material-symbols-outlined text-[16px]">
                            {isRejected ? 'replay' : 'edit'}
                          </span>
                        }
                      >
                        {isRejected ? 'Fix & Re-upload' : 'Replace File'}
                      </Button>
                    )}
                  </div>

                  {/* Delete Button */}
                  <button
                    type="button"
                    onClick={() => setDeletingDoc(doc)}
                    className="w-8 h-8 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    title="Delete document"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Document Modal */}
      <UploadCompanyDocumentModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        companyId={companyId}
        companyName={companyName}
        existingDocuments={documents}
        onSuccess={handleUploadSuccess}
      />

      {/* Replace Document Modal */}
      <ReplaceCompanyDocumentModal
        isOpen={!!replacingDoc}
        onClose={() => setReplacingDoc(null)}
        document={replacingDoc}
        companyId={companyId}
        companyName={companyName}
        onSuccess={handleReplaceSuccess}
      />

      {/* Review / Status Update Modal */}
      <ReviewDocumentModal
        isOpen={!!reviewingDoc}
        onClose={() => setReviewingDoc(null)}
        document={reviewingDoc}
        companyId={companyId}
        onSuccess={handleReviewSuccess}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingDoc}
        onClose={() => !isDeleting && setDeletingDoc(null)}
        title="Delete Compliance Document"
        subtitle="This action is permanent and cannot be undone."
        maxWidth="md"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setDeletingDoc(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              isLoading={isDeleting}
              leftIcon={<span className="material-symbols-outlined text-[18px]">delete_forever</span>}
            >
              Delete Document
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-3">
            <span className="material-symbols-outlined text-red-400 text-[24px] shrink-0 mt-0.5">
              warning
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-bold text-on-surface">
                Are you sure you want to delete this document?
              </p>
              <p className="text-xs text-on-surface-variant">
                Document{' '}
                <strong className="text-on-surface">
                  {deletingDoc?.original_filename || `#${deletingDoc?.id}`}
                </strong>{' '}
                will be permanently purged from the company records and compliance logs.
              </p>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};
