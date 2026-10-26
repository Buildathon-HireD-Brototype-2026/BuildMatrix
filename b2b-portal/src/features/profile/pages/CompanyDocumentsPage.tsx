import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  FileText,
  LoaderCircle,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  AlertTriangle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile, companyProfileService } from '../services/companyProfile.service';
import { companyDocumentsService } from '../services/companyDocuments.service';
import type { CompanyDocument, CompanyProfile } from '../types';
import '../../../assets/profile.css';

interface StatutoryDocConfig {
  type: string;
  label: string;
  category: string;
  required: boolean;
  icon: typeof FileText;
}

const STATUTORY_DOCUMENTS: StatutoryDocConfig[] = [
  {
    type: 'incorporation_certificate',
    label: 'Certificate of Incorporation',
    category: 'Corporate Registration',
    required: true,
    icon: Award,
  },
  {
    type: 'tax_id',
    label: 'Tax ID / GST Certificate',
    category: 'Taxation & Regulatory',
    required: true,
    icon: FileText,
  },
  {
    type: 'trade_license',
    label: 'Trade / Logistics License',
    category: 'Logistics Operating License',
    required: true,
    icon: ShieldCheck,
  },
  {
    type: 'insurance_policy',
    label: 'Transit / Commercial Insurance',
    category: 'Risk & Insurance',
    required: true,
    icon: Shield,
  },
  {
    type: 'service_agreement',
    label: 'Master Service Agreement (MSA)',
    category: 'Legal Contract',
    required: true,
    icon: Briefcase,
  },
  {
    type: 'pan_card',
    label: 'Company PAN Card',
    category: 'Tax Identification',
    required: true,
    icon: CreditCard,
  },
];

export function CompanyDocumentsPage() {
  const { session } = useAuth();
  const user = session?.user;

  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [documents, setDocuments] = useState<CompanyDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modal State
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<string>('incorporation_certificate');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Submit Review state
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Auto-dismiss notice toast
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [notice]);

  const loadData = useCallback(async () => {
    if (!user || !canAccessCompanyProfile(user)) return;
    setIsLoading(true);
    setError(null);
    try {
      const [profileData, docsData] = await Promise.all([
        companyProfileService.get(user),
        companyDocumentsService.getDocuments(user.company_id),
      ]);
      setProfile(profileData);
      setDocuments(docsData);
    } catch (err: any) {
      console.error('[LoadDocuments Error]:', err);
      setError(err?.response?.data?.message || err?.message || 'Failed to load company documents.');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const companyStatus = (profile?.status || 'onboarding').toLowerCase();

  // Document map by type
  const documentsByType = useMemo(() => {
    const map = new Map<string, CompanyDocument>();
    for (const doc of documents) {
      map.set(doc.document_type, doc);
    }
    return map;
  }, [documents]);

  // Statistics
  const stats = useMemo(() => {
    const totalRequired = STATUTORY_DOCUMENTS.length;
    const uploaded = documents.length;
    const verified = documents.filter((d) => d.verification_status === 'verified').length;
    const pending = documents.filter((d) => d.verification_status === 'pending').length;
    const rejected = documents.filter((d) => d.verification_status === 'rejected').length;
    return { totalRequired, uploaded, verified, pending, rejected };
  }, [documents]);

  const handleOpenUpload = (type?: string) => {
    setSelectedType(type || 'incorporation_certificate');
    setSelectedFile(null);
    setExpiryDate('');
    setNotes('');
    setUploadError(null);
    setIsUploadModalOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate 10MB limit
      if (file.size > 10 * 1024 * 1024) {
        setUploadError('File size exceeds the 10MB limit.');
        return;
      }
      setSelectedFile(file);
      setUploadError(null);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Please select a file to upload.');
      return;
    }

    setIsSubmitting(true);
    setUploadError(null);

    try {
      await companyDocumentsService.uploadDocument(
        selectedFile,
        selectedType,
        expiryDate || undefined,
        notes || undefined,
        user?.company_id,
      );
      setIsUploadModalOpen(false);
      setNotice('Document uploaded successfully!');
      // Reload profile to refresh onboarding status (auto-moves to under_review)
      await loadData();
    } catch (err: any) {
      console.error('[Upload Document Error]:', err);
      setUploadError(
        err?.response?.data?.message || err?.message || 'Failed to upload document. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (docId: number) => {
    if (!window.confirm('Are you sure you want to delete this document?')) return;
    try {
      await companyDocumentsService.deleteDocument(docId, user?.company_id);
      setNotice('Document deleted successfully.');
      await loadData();
    } catch (err: any) {
      console.error('[Delete Document Error]:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to delete document.');
    }
  };

  const handleDownload = async (docId: number, filename?: string) => {
    try {
      await companyDocumentsService.downloadDocument(docId, filename, user?.company_id);
    } catch (err: any) {
      console.error('[Download Document Error]:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to download document.');
    }
  };

  const handleSubmitForReview = async () => {
    if (documents.length === 0) {
      alert('Please upload at least one compliance document before submitting for review.');
      return;
    }
    setIsSubmittingReview(true);
    try {
      await companyDocumentsService.submitForReview(user?.company_id);
      setNotice('Compliance documents submitted for review successfully!');
      await loadData();
    } catch (err: any) {
      console.error('[Submit for Review Error]:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to submit documents for review.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  if (!user || !canAccessCompanyProfile(user)) {
    return (
      <>
        <div className="portal-page-heading">
          <div>
            <p className="portal-eyebrow">Company account</p>
            <h1>Company Documents</h1>
          </div>
        </div>
        <section className="company-profile-state">
          <ShieldAlert size={36} aria-hidden="true" />
          <h2>Access Restricted</h2>
          <p>Please sign in with an enterprise company account linked to a valid company profile.</p>
          <Link to="/login" className="company-profile-button secondary">
            Go to Login
          </Link>
        </section>
      </>
    );
  }

  const isVerified = companyStatus === 'verified' || companyStatus === 'active';
  const isUnderReview = companyStatus === 'under_review';
  const isOnboarding = companyStatus === 'onboarding';

  return (
    <>
      {/* Page Heading & Header Actions */}
      <div className="portal-page-heading">
        <div>
          <p className="portal-eyebrow">Compliance & KYC</p>
          <h1>Company Compliance Documents</h1>
          <p className="portal-page-description">
            Submit statutory business documents to complete verification and enable transport order booking.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <Link to="/profile" className="company-profile-button secondary">
            <ArrowLeft size={16} aria-hidden="true" />
            Profile Details
          </Link>
          <button
            type="button"
            className="company-profile-button"
            onClick={() => handleOpenUpload()}
          >
            <Plus size={16} aria-hidden="true" />
            Upload Document
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {notice && (
        <div className="alert success company-profile-notice" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          {notice}
        </div>
      )}

      {/* Lifecycle Stepper */}
      <div className="doc-lifecycle-stepper" aria-label="Onboarding Lifecycle">
        <div
          className={`doc-step-card ${isOnboarding ? 'active' : ''} ${
            isUnderReview || isVerified ? 'completed' : ''
          }`}
        >
          <span className="doc-step-num">
            {isUnderReview || isVerified ? '✓' : '1'}
          </span>
          <div className="doc-step-info">
            <h4>1. Upload Documents</h4>
            <p>Upload registration & statutory certificates</p>
          </div>
        </div>

        <div
          className={`doc-step-card ${isUnderReview ? 'active' : ''} ${
            isVerified ? 'completed' : ''
          }`}
        >
          <span className="doc-step-num">
            {isVerified ? '✓' : '2'}
          </span>
          <div className="doc-step-info">
            <h4>2. Admin Review</h4>
            <p>Verification by operations compliance</p>
          </div>
        </div>

        <div className={`doc-step-card ${isVerified ? 'completed active' : ''}`}>
          <span className="doc-step-num">
            {isVerified ? '✓' : '3'}
          </span>
          <div className="doc-step-info">
            <h4>3. Order Creation Enabled</h4>
            <p>Account verified to schedule & create orders</p>
          </div>
        </div>
      </div>

      {/* Dynamic Status Notification Banner */}
      {isOnboarding && (
        <div className="doc-status-banner onboarding">
          <Clock size={24} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1 }}>
            <h3>Account in Onboarding</h3>
            <p>
              Your account status is currently <strong>Onboarding</strong>. Please upload your company's
              statutory compliance documents below. Once uploaded, submit for review to enable order creation.
            </p>
            {documents.length > 0 && (
              <div style={{ marginTop: '12px' }}>
                <button
                  type="button"
                  className="company-profile-button"
                  onClick={handleSubmitForReview}
                  disabled={isSubmittingReview}
                >
                  {isSubmittingReview ? 'Submitting...' : 'Submit Documents for Review'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {isUnderReview && (
        <div className="doc-status-banner under_review">
          <Clock size={24} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <h3>Documents Under Review</h3>
            <p>
              Your compliance documents have been submitted and are currently <strong>Under Review</strong> by our
              operations compliance team. Once approved, transport order creation will be unlocked automatically.
            </p>
          </div>
        </div>
      )}

      {isVerified && (
        <div className="doc-status-banner verified">
          <FileCheck2 size={24} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <div>
              <h3>Company Verified & Active</h3>
              <p>
                Your company is fully <strong>Verified</strong>. You have unrestricted access to create transport orders,
                request fleet drivers, and manage shipments.
              </p>
            </div>
            <Link to="/orders/create" className="company-profile-button" style={{ marginLeft: '16px' }}>
              Create Order Now
            </Link>
          </div>
        </div>
      )}

      {/* Document Statistics Grid */}
      <div className="doc-stats-grid">
        <div className="doc-stat-card">
          <span>Required Statutory</span>
          <strong>{stats.totalRequired}</strong>
        </div>
        <div className="doc-stat-card">
          <span>Documents Uploaded</span>
          <strong>{stats.uploaded}</strong>
        </div>
        <div className="doc-stat-card">
          <span>Verified & Approved</span>
          <strong style={{ color: '#059669' }}>{stats.verified}</strong>
        </div>
        <div className="doc-stat-card">
          <span>Pending Review</span>
          <strong style={{ color: stats.pending > 0 ? '#d97706' : 'inherit' }}>
            {stats.pending}
          </strong>
        </div>
      </div>

      {/* Loading & Error States */}
      {isLoading && (
        <section className="company-profile-state" aria-busy="true">
          <LoaderCircle className="spinner" size={32} />
          <p>Loading compliance records...</p>
        </section>
      )}

      {error && !isLoading && (
        <section className="company-profile-state">
          <AlertTriangle size={36} color="var(--error)" />
          <h2>Couldn't load compliance documents</h2>
          <p>{error}</p>
          <button type="button" className="company-profile-button secondary" onClick={loadData}>
            <RefreshCw size={16} />
            Try again
          </button>
        </section>
      )}

      {/* Statutory Documents Cards Grid */}
      {!isLoading && !error && (
        <div className="doc-grid">
          {STATUTORY_DOCUMENTS.map((item) => {
            const Icon = item.icon;
            const doc = documentsByType.get(item.type);
            const isUploaded = Boolean(doc);
            const status = doc?.verification_status || 'missing';

            return (
              <div key={item.type} className="doc-card">
                <div>
                  <div className="doc-card-header">
                    <span className="doc-card-icon">
                      <Icon size={22} />
                    </span>
                    <div className="doc-card-meta">
                      <h4>{item.label}</h4>
                      <span className="doc-card-tag">{item.category}</span>
                    </div>
                    <span className={`doc-pill ${status}`}>
                      {status === 'verified' && '✓ Verified'}
                      {status === 'pending' && '⏱ Pending'}
                      {status === 'rejected' && '✕ Rejected'}
                      {status === 'missing' && 'Missing'}
                    </span>
                  </div>

                  <div className="doc-card-body">
                    {isUploaded ? (
                      <>
                        <p>{doc?.original_filename || 'Uploaded Document'}</p>
                        <span>
                          {doc?.file_size ? `${Math.round(doc.file_size / 1024)} KB` : 'Document file'}
                          {doc?.created_at ? ` • ${new Date(doc.created_at).toLocaleDateString()}` : ''}
                        </span>
                        {doc?.notes && status === 'rejected' && (
                          <div className="doc-rejection-notes">
                            <strong>Reason for rejection:</strong> {doc.notes}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <p style={{ color: 'var(--on-surface-variant)' }}>Document not uploaded yet</p>
                        <span>Mandatory statutory record for enterprise onboarding</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="doc-card-actions">
                  {isUploaded && (
                    <button
                      type="button"
                      className="company-profile-button secondary"
                      style={{ padding: '8px 12px', minHeight: '34px', fontSize: '12px' }}
                      onClick={() => handleDownload(doc!.id, doc!.original_filename)}
                      title="Download file"
                    >
                      <Download size={14} />
                      Download
                    </button>
                  )}

                  {isUploaded && status !== 'verified' && (
                    <button
                      type="button"
                      className="company-profile-button secondary"
                      style={{ padding: '8px 12px', minHeight: '34px', fontSize: '12px', color: '#dc2626' }}
                      onClick={() => handleDelete(doc!.id)}
                      title="Delete document"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}

                  {!isUploaded && (
                    <button
                      type="button"
                      className="company-profile-button"
                      style={{ padding: '8px 14px', minHeight: '34px', fontSize: '12px' }}
                      onClick={() => handleOpenUpload(item.type)}
                    >
                      <Upload size={14} />
                      Upload
                    </button>
                  )}

                  {isUploaded && status === 'rejected' && (
                    <button
                      type="button"
                      className="company-profile-button"
                      style={{ padding: '8px 14px', minHeight: '34px', fontSize: '12px' }}
                      onClick={() => handleOpenUpload(item.type)}
                    >
                      <Upload size={14} />
                      Re-upload
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Document Modal */}
      {isUploadModalOpen && (
        <div className="doc-modal-overlay" role="dialog" aria-modal="true">
          <div className="doc-modal-dialog">
            <div className="doc-modal-header">
              <h3>Upload Compliance Document</h3>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--on-surface-variant)' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit}>
              <div className="doc-modal-body">
                {uploadError && (
                  <div className="alert error" style={{ padding: '10px 14px', fontSize: '13px' }}>
                    <AlertTriangle size={16} />
                    {uploadError}
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                    Document Type *
                  </label>
                  <select
                    value={selectedType}
                    onChange={(e) => setSelectedType(e.target.value)}
                    style={{
                      width: '100%',
                      height: '40px',
                      borderRadius: '8px',
                      padding: '0 12px',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-container-high)',
                      color: 'var(--on-surface)',
                    }}
                  >
                    {STATUTORY_DOCUMENTS.map((d) => (
                      <option key={d.type} value={d.type}>
                        {d.label}
                      </option>
                    ))}
                    <option value="other">Supplemental Document</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                    Document File * (PDF, JPG, PNG up to 10MB)
                  </label>
                  <label className="doc-dropzone" style={{ display: 'block' }}>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={handleFileChange}
                      style={{ display: 'none' }}
                    />
                    <Upload size={28} style={{ color: 'var(--primary)', margin: '0 auto' }} />
                    <p>{selectedFile ? selectedFile.name : 'Choose a file or drag here'}</p>
                    <small>
                      {selectedFile
                        ? `${Math.round(selectedFile.size / 1024)} KB selected`
                        : 'Allowed formats: PDF, PNG, JPG (Max 10MB)'}
                    </small>
                  </label>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                    Document Expiry Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    style={{
                      width: '100%',
                      height: '40px',
                      borderRadius: '8px',
                      padding: '0 12px',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-container-high)',
                      color: 'var(--on-surface)',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                    Notes or Reference Number (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. GSTIN: 32ABCDE1234F1Z5 or Registration #"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    style={{
                      width: '100%',
                      height: '40px',
                      borderRadius: '8px',
                      padding: '0 12px',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-container-high)',
                      color: 'var(--on-surface)',
                    }}
                  />
                </div>
              </div>

              <div className="doc-modal-footer">
                <button
                  type="button"
                  className="company-profile-button secondary"
                  onClick={() => setIsUploadModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="company-profile-button"
                  disabled={isSubmitting || !selectedFile}
                >
                  {isSubmitting ? 'Uploading...' : 'Upload Document'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
