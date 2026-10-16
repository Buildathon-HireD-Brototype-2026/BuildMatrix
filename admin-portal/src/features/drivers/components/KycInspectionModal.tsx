import React, { useState, useEffect } from 'react';
import type { AdminKycDossier } from '../types';
import { driverKycService } from '../services/driverKyc.service';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';

interface KycInspectionModalProps {
  dossier: AdminKycDossier;
  onClose: () => void;
  onActionComplete: () => void;
}

export const KycInspectionModal: React.FC<KycInspectionModalProps> = ({
  dossier,
  onClose,
  onActionComplete,
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'personal' | 'selfie' | 'documents' | 'nominee'>('all');
  const [isApproving, setIsApproving] = useState<boolean>(false);
  const [showApproveModal, setShowApproveModal] = useState<boolean>(false);
  const [sendPhoneAlert, setSendPhoneAlert] = useState<boolean>(true);
  const [customNotificationMessage, setCustomNotificationMessage] = useState<string>('');
  const [isCustomizingAlert, setIsCustomizingAlert] = useState<boolean>(false);
  const [approveError, setApproveError] = useState<string | null>(null);
  const [toastNotification, setToastNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [showRejectForm, setShowRejectForm] = useState<boolean>(false);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [rejectedFields, setRejectedFields] = useState<string[]>([]);
  const [isSubmittingReject, setIsSubmittingReject] = useState<boolean>(false);
  const [sendRejectAlert, setSendRejectAlert] = useState<boolean>(true);
  const [enlargedImage, setEnlargedImage] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    if (toastNotification) {
      const timer = setTimeout(() => setToastNotification(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastNotification]);

  const getDoc = (type: string) => {
    return dossier.documents?.find((d) => d.document_type === type);
  };

  const driverId = Number(dossier.driver_id || (dossier as any).id);

  const handleConfirmApprove = async () => {
    if (!driverId || isNaN(driverId)) {
      setApproveError('Error: Invalid or missing driver ID on this dossier.');
      return;
    }

    setApproveError(null);
    setIsApproving(true);
    try {
      await driverKycService.approveDriverKyc(driverId, {
        send_notification: sendPhoneAlert,
        custom_message: customNotificationMessage.trim() || undefined,
        note: customNotificationMessage.trim() || 'Approved via Admin KYC Inspection',
      });
      setShowApproveModal(false);
      setToastNotification({
        message: `Driver ${dossier.name} successfully approved & activated! Phone alert dispatched.`,
        type: 'success',
      });
      setTimeout(() => {
        onActionComplete();
        onClose();
      }, 1400);
    } catch (err: any) {
      setApproveError(`Approval failed: ${err.message || 'Unknown error'}`);
    } finally {
      setIsApproving(false);
    }
  };

  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isManualReason, setIsManualReason] = useState<boolean>(false);

  const labelsMap: Record<string, string> = {
    driving_licence: 'Driving Licence',
    identity_card: 'Identity Card (Aadhaar/Voter)',
    pan_card: 'PAN Card',
    police_clearance: 'Police Clearance Certificate (PCC)',
    selfie: 'Profile Live Selfie',
    personal_details: 'Personal Information',
    nominee_details: 'Nominee & Emergency Contact',
  };

  const generateAutoReason = (fields: string[]): string => {
    if (fields.length === 0) return '';
    const failedNames = fields.map((f) => labelsMap[f] || f).join(', ');
    return `The following item(s) did not pass verification: ${failedNames}. Please review the guidelines, upload clear and valid documentation, and re-submit your dossier.`;
  };

  const toggleRejectedField = (field: string) => {
    setRejectError(null);
    const updated = rejectedFields.includes(field)
      ? rejectedFields.filter((f) => f !== field)
      : [...rejectedFields, field];

    setRejectedFields(updated);

    // Real-time auto-fill into textarea when checkboxes are clicked!
    if (!isManualReason) {
      setRejectionReason(generateAutoReason(updated));
    }
  };

  const handleConfirmReject = async () => {
    setRejectError(null);
    let finalReason = rejectionReason.trim();
    let finalFields = [...rejectedFields];

    // If neither document is checked nor reason typed
    if (!finalReason && finalFields.length === 0) {
      setRejectError('Please select at least one failed document or enter an explanation note.');
      return;
    }

    // Auto-generate clear explanation if admin selected documents without typing text
    if (!finalReason && finalFields.length > 0) {
      finalReason = generateAutoReason(finalFields);
    }

    // Default to personal_details if reason provided but no specific checkbox checked
    if (finalFields.length === 0) {
      finalFields = ['personal_details'];
    }

    if (!driverId || isNaN(driverId)) {
      setRejectError('Error: Invalid or missing driver ID on this dossier.');
      return;
    }

    setIsSubmittingReject(true);
    try {
      await driverKycService.rejectDriverKyc(driverId, {
        rejection_reason: finalReason,
        reason: finalReason,
        rejected_fields: finalFields,
      });
      setShowRejectForm(false);
      setToastNotification({
        message:
          dossier.status === 'active'
            ? `Driver ${dossier.name}'s verification was revoked. Driver removed from active fleet.`
            : `Driver ${dossier.name} dossier rejected. Compliance feedback dispatched.`,
        type: 'success',
      });
      setTimeout(() => {
        onActionComplete();
        onClose();
      }, 1400);
    } catch (err: any) {
      setRejectError(`Rejection submission failed: ${err.message || 'Unknown error'}`);
    } finally {
      setIsSubmittingReject(false);
    }
  };

  const dl = getDoc('driving_licence');
  const idDoc = getDoc('identity_card');
  const pan = getDoc('pan_card');
  const pcc = getDoc('police_clearance');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-surface border border-border rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-scale-in">
        {/* Modal Header */}
        <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container/40">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-xl">
              {dossier.name ? dossier.name.charAt(0).toUpperCase() : 'D'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-on-surface">{dossier.name}</h2>
                <Badge
                  variant={
                    dossier.status === 'active'
                      ? 'success'
                      : dossier.status === 'rejected'
                      ? 'error'
                      : dossier.status === 'under_review'
                      ? 'warning'
                      : 'secondary'
                  }
                >
                  {dossier.status === 'active' ? 'ACTIVE & COMPLIANT' : dossier.status.toUpperCase()}
                </Badge>
              </div>
              <p className="text-xs text-on-surface-variant">
                Driver ID #{driverId || '—'} • User #{dossier.user_id} • Phone: {dossier.phone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {dossier.status === 'blocked' || dossier.status === 'suspended' ? (
              <>
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                  <span className="material-symbols-outlined text-[15px]">block</span>
                  Blocked / Suspended
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={async () => {
                    try {
                      await driverKycService.unblockDriver(driverId);
                      setToastNotification({
                        message: `Driver ${dossier.name} successfully unblocked and restored to active status!`,
                        type: 'success',
                      });
                      setTimeout(() => {
                        onActionComplete();
                        onClose();
                      }, 1200);
                    } catch (err: any) {
                      setApproveError(`Failed to unblock: ${err.message || 'Unknown error'}`);
                    }
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                  leftIcon={<span className="material-symbols-outlined text-[15px]">lock_open</span>}
                >
                  Allow / Unblock Driver
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onClose}
                  className="text-xs"
                >
                  Close
                </Button>
              </>
            ) : dossier.status === 'active' ? (
              <>
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <span className="material-symbols-outlined text-[15px]">verified</span>
                  Active Fleet Member
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const reason = window.prompt(`Enter reason for blocking driver ${dossier.name}:`, 'Administrative block / safety violation');
                    if (reason !== null) {
                      try {
                        await driverKycService.blockDriver(driverId, reason);
                        setToastNotification({
                          message: `Driver ${dossier.name} has been blocked and sessions revoked.`,
                          type: 'success',
                        });
                        setTimeout(() => {
                          onActionComplete();
                          onClose();
                        }, 1200);
                      } catch (err: any) {
                        setApproveError(`Failed to block driver: ${err.message || 'Unknown error'}`);
                      }
                    }
                  }}
                  className="border-error/40 text-error hover:bg-error/10 text-xs"
                  leftIcon={<span className="material-symbols-outlined text-[15px]">block</span>}
                >
                  Block Driver
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onClose}
                  className="text-xs"
                >
                  Close
                </Button>
              </>
            ) : dossier.status === 'rejected' ? (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isApproving}
                  onClick={() => {
                    setApproveError(null);
                    setShowApproveModal(true);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                  leftIcon={<span className="material-symbols-outlined text-[15px]">check_circle</span>}
                >
                  Re-evaluate &amp; Approve
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onClose}
                  className="text-xs"
                >
                  Close
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setRejectError(null);
                    setRejectionReason('');
                    setRejectedFields([]);
                    setIsManualReason(false);
                    setShowRejectForm(true);
                  }}
                  className="border-error/40 text-error hover:bg-error/10"
                  leftIcon={<span className="material-symbols-outlined text-[16px]">close</span>}
                >
                  Reject Dossier
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isApproving}
                  onClick={() => {
                    setApproveError(null);
                    setShowApproveModal(true);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  leftIcon={<span className="material-symbols-outlined text-[16px]">check_circle</span>}
                >
                  Approve &amp; Activate
                </Button>
              </>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-variant rounded-lg transition-colors ml-1 cursor-pointer"
              aria-label="Close inspection modal"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>

        {/* Active Driver Notice Banner */}
        {dossier.status === 'active' && (
          <div className="bg-emerald-500/10 border-b border-emerald-500/20 py-2.5 px-4 sm:px-6 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-medium">
              <span className="material-symbols-outlined text-[18px]">verified</span>
              <span>
                <strong>KYC Verified &amp; Compliant:</strong> This driver has completed onboarding verification and is currently active in the fleet.
              </span>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Fleet
            </span>
          </div>
        )}

        {/* Blocked Driver Notice Banner */}
        {(dossier.status === 'blocked' || dossier.status === 'suspended') && (
          <div className="bg-rose-500/10 border-b border-rose-500/20 py-2.5 px-4 sm:px-6 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-medium">
              <span className="material-symbols-outlined text-[18px]">block</span>
              <span>
                <strong>Account Blocked / Suspended:</strong> This driver has been blocked by fleet administration. Mobile app login and dispatch assignments are disabled.
                {dossier.rejection_reason && ` Reason: "${dossier.rejection_reason}"`}
              </span>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/15 px-2.5 py-0.5 rounded-full">
              Access Revoked
            </span>
          </div>
        )}

        {/* Existing Rejection Notice if any */}
        {dossier.rejection_reason && (
          <div className="bg-error/10 border-b border-error/20 p-3 px-6 flex items-start gap-3">
            <span className="material-symbols-outlined text-error text-[20px] mt-0.5">warning</span>
            <div>
              <p className="text-xs font-bold text-error">Current Rejection Reason on File:</p>
              <p className="text-xs text-on-surface">{dossier.rejection_reason}</p>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-border bg-surface px-6 overflow-x-auto">
          {[
            { key: 'all', label: 'Complete Dossier' },
            { key: 'personal', label: '1. Personal' },
            { key: 'selfie', label: '2. Selfie' },
            { key: 'documents', label: '3. Documents (4)' },
            { key: 'nominee', label: '4. Nominee' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* SECTION 1: PERSONAL INFORMATION */}
          {(activeTab === 'all' || activeTab === 'personal') && (
            <div className="bg-surface-container/30 border border-border rounded-xl p-5">
              <h3 className="text-sm font-bold text-on-surface uppercase tracking-wider mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[18px]">person</span>
                1. Personal Identification
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-on-surface-variant block mb-1">Full Legal Name</span>
                  <span className="font-semibold text-on-surface text-sm">{dossier.name || '—'}</span>
                </div>
                <div>
                  <span className="text-on-surface-variant block mb-1">Verified Mobile (Login)</span>
                  <span className="font-semibold text-on-surface text-sm">{dossier.phone || '—'}</span>
                </div>
                <div>
                  <span className="text-on-surface-variant block mb-1">Email Address</span>
                  <span className="font-semibold text-on-surface text-sm">{dossier.email || '—'}</span>
                </div>
                <div>
                  <span className="text-on-surface-variant block mb-1">Date of Birth (Indian Standard)</span>
                  <span className="font-semibold text-on-surface">
                    {(() => {
                      if (!dossier.date_of_birth) return '—';
                      const raw = dossier.date_of_birth.substring(0, 10);
                      const parts = raw.split('-');
                      if (parts.length === 3) {
                        const formatted = `${parts[2]}/${parts[1]}/${parts[0]}`;
                        const birthYear = parseInt(parts[0], 10);
                        const age = new Date().getFullYear() - birthYear;
                        return `${formatted} (${age} yrs)`;
                      }
                      return raw;
                    })()}
                  </span>
                </div>
                <div>
                  <span className="text-on-surface-variant block mb-1">Gender</span>
                  <span className="font-semibold text-on-surface uppercase">{dossier.gender || '—'}</span>
                </div>
                <div>
                  <span className="text-on-surface-variant block mb-1">KYC Step Completed</span>
                  <span className="font-semibold text-on-surface">Step {dossier.kyc_current_step || 1} of 5</span>
                </div>
                <div className="sm:col-span-2 md:col-span-3">
                  <span className="text-on-surface-variant block mb-1">Residential Address</span>
                  {(() => {
                    if (!dossier.address) return <span className="font-semibold text-on-surface">—</span>;
                    try {
                      const parsed = JSON.parse(dossier.address);
                      if (typeof parsed === 'object' && parsed !== null) {
                        return (
                          <div className="bg-surface p-3.5 rounded-xl border border-border/80 text-xs space-y-2 shadow-sm">
                            <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-border/40">
                              <div className="flex items-center gap-1.5 text-primary font-bold text-[11px]">
                                <span>🇮🇳</span>
                                <span>Registered Service Region & Address</span>
                              </div>
                              {parsed.pincode && (
                                <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-mono font-bold text-[11px] border border-primary/20">
                                  PIN: {parsed.pincode}
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs pt-1">
                              <div>
                                <span className="text-on-surface-variant text-[11px] block">District / City:</span>
                                <span className="font-semibold text-on-surface text-sm">{parsed.district || parsed.city || '—'}</span>
                              </div>
                              <div>
                                <span className="text-on-surface-variant text-[11px] block">State / UT:</span>
                                <span className="font-semibold text-on-surface text-sm">{parsed.state || '—'}</span>
                              </div>
                              <div>
                                <span className="text-on-surface-variant text-[11px] block">PIN Code:</span>
                                <span className="font-mono font-bold text-primary text-sm">{parsed.pincode || '—'}</span>
                              </div>
                            </div>
                            {parsed.formatted && (
                              <div className="text-[11px] text-on-surface-variant pt-2 border-t border-border/40 flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-primary text-[14px]">location_on</span>
                                <span className="font-medium text-on-surface">Full Composite Address:</span>
                                <span className="text-on-surface font-semibold">{parsed.formatted}</span>
                              </div>
                            )}
                          </div>
                        );
                      }
                    } catch {}
                    return <span className="font-semibold text-on-surface">{dossier.address}</span>;
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: PROFILE SELFIE */}
          {(activeTab === 'all' || activeTab === 'selfie') && (
            <div className="bg-surface-container/30 border border-border rounded-xl p-5">
              <h3 className="text-sm font-bold text-on-surface uppercase tracking-wider mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[18px]">photo_camera</span>
                2. Live Driver Profile Selfie
              </h3>
              <div className="flex flex-col sm:flex-row items-center gap-6">
                {dossier.selfie_view_url || dossier.selfie_url ? (
                  <div className="relative group cursor-pointer" onClick={() => setEnlargedImage({ url: dossier.selfie_view_url || dossier.selfie_url || '', title: 'Driver Live Selfie' })}>
                    <img
                      src={dossier.selfie_view_url || dossier.selfie_url || ''}
                      alt="Driver Selfie"
                      className="w-40 h-48 rounded-2xl object-cover border-2 border-primary/40 shadow-md group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl flex items-center justify-center text-white text-xs font-bold gap-1">
                      <span className="material-symbols-outlined text-[18px]">zoom_in</span> Click to Enlarge
                    </div>
                  </div>
                ) : (
                  <div className="w-40 h-48 rounded-2xl border-2 border-dashed border-border flex flex-col items-center justify-center text-on-surface-variant gap-2">
                    <span className="material-symbols-outlined text-[32px]">no_photography</span>
                    <span className="text-xs">Selfie not uploaded</span>
                  </div>
                )}
                <div className="text-xs space-y-2 text-on-surface-variant">
                  <p className="font-semibold text-on-surface text-sm">Selfie Verification Checklist:</p>
                  <p className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-emerald-500 text-[16px]">check_circle</span>
                    Good lighting with clear facial contours
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-emerald-500 text-[16px]">check_circle</span>
                    No sunglasses, masks, or face occlusions
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-emerald-500 text-[16px]">check_circle</span>
                    Full head and face centered within frame
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: 4 CORE DOCUMENTS */}
          {(activeTab === 'all' || activeTab === 'documents') && (
            <div className="bg-surface-container/30 border border-border rounded-xl p-5 space-y-6">
              <h3 className="text-sm font-bold text-on-surface uppercase tracking-wider flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[18px]">badge</span>
                3. Four Core KYC Documents
              </h3>

              {/* 3.1 DRIVING LICENCE */}
              <div className="bg-surface border border-border rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[20px]">directions_car</span>
                    <h4 className="font-bold text-on-surface text-sm">3.1 Driving Licence (DL)</h4>
                  </div>
                  <Badge variant={dl ? 'success' : 'error'}>
                    {dl ? `NO: ${dl.document_number || 'UPLOADED'}` : 'MISSING'}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-on-surface-variant">
                  <p><span className="font-semibold text-on-surface">Expiry Date:</span> {dl?.expiry_date ? dl.expiry_date.substring(0, 10) : 'Not specified'}</p>
                  <p><span className="font-semibold text-on-surface">Status:</span> {dl?.status || 'Pending'}</p>
                </div>

                {/* Licensed Vehicle Categories */}
                {(() => {
                  const cats: string[] = Array.isArray(dossier.license_types) && dossier.license_types.length > 0
                    ? dossier.license_types
                    : [];
                  const META: Record<string, { label: string; code: string; emoji: string }> = {
                    car:           { label: 'Car',           code: 'LMV',  emoji: '🚗' },
                    bike:          { label: 'Bike',          code: 'MCWG', emoji: '🏍️' },
                    heavy_vehicle: { label: 'Heavy Vehicle', code: 'HMV',  emoji: '🚛' },
                    three_wheeler: { label: 'Three Wheeler', code: '3W',   emoji: '🛺' },
                  };
                  return (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-on-surface">Licensed Vehicle Categories</p>
                      {cats.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {cats.map((c) => {
                            const m = META[c] ?? { label: c.toUpperCase(), code: c.toUpperCase(), emoji: '🚙' };
                            return (
                              <span
                                key={c}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-primary/10 text-primary border border-primary/20"
                              >
                                <span>{m.emoji}</span>
                                <span>{m.label}</span>
                                <span className="ml-0.5 px-1 py-0.5 rounded text-[10px] font-bold bg-primary text-on-primary">{m.code}</span>
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-on-surface-variant italic">Not specified</p>
                      )}
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {dl?.front_view_url || dl?.document_url ? (
                    <div
                      className="border border-border rounded-lg overflow-hidden cursor-pointer group"
                      onClick={() => setEnlargedImage({ url: dl.front_view_url || dl.document_url, title: 'Driving Licence - Front' })}
                    >
                      <img src={dl.front_view_url || dl.document_url} alt="DL Front" className="w-full h-36 object-cover group-hover:scale-105 transition-transform" />
                      <div className="p-2 bg-surface-container text-xs font-semibold text-center text-on-surface">Licence Front Photo</div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-border rounded-lg h-36 flex items-center justify-center text-xs text-on-surface-variant">
                      Front Photo Missing
                    </div>
                  )}

                  {dl?.back_view_url || dl?.back_document_url ? (
                    <div
                      className="border border-border rounded-lg overflow-hidden cursor-pointer group"
                      onClick={() => setEnlargedImage({ url: dl.back_view_url || dl.back_document_url!, title: 'Driving Licence - Back' })}
                    >
                      <img src={dl.back_view_url || dl.back_document_url!} alt="DL Back" className="w-full h-36 object-cover group-hover:scale-105 transition-transform" />
                      <div className="p-2 bg-surface-container text-xs font-semibold text-center text-on-surface">Licence Back Photo</div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-border rounded-lg h-36 flex items-center justify-center text-xs text-on-surface-variant">
                      Back Photo Not Provided
                    </div>
                  )}
                </div>
              </div>

              {/* 3.2 IDENTITY CARD (Aadhaar / Voter) */}
              <div className="bg-surface border border-border rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[20px]">fingerprint</span>
                    <h4 className="font-bold text-on-surface text-sm">3.2 Identity Proof (Aadhaar / Voter ID)</h4>
                  </div>
                  <Badge variant={idDoc ? 'success' : 'error'}>
                    {idDoc ? `ID: ${idDoc.document_number || 'UPLOADED'}` : 'MISSING'}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {idDoc?.front_view_url || idDoc?.document_url ? (
                    <div
                      className="border border-border rounded-lg overflow-hidden cursor-pointer group"
                      onClick={() => setEnlargedImage({ url: idDoc.front_view_url || idDoc.document_url, title: 'Identity Card - Front' })}
                    >
                      <img src={idDoc.front_view_url || idDoc.document_url} alt="ID Front" className="w-full h-36 object-cover group-hover:scale-105 transition-transform" />
                      <div className="p-2 bg-surface-container text-xs font-semibold text-center text-on-surface">Identity Front Photo</div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-border rounded-lg h-36 flex items-center justify-center text-xs text-on-surface-variant">
                      Front Photo Missing
                    </div>
                  )}

                  {idDoc?.back_view_url || idDoc?.back_document_url ? (
                    <div
                      className="border border-border rounded-lg overflow-hidden cursor-pointer group"
                      onClick={() => setEnlargedImage({ url: idDoc.back_view_url || idDoc.back_document_url!, title: 'Identity Card - Back' })}
                    >
                      <img src={idDoc.back_view_url || idDoc.back_document_url!} alt="ID Back" className="w-full h-36 object-cover group-hover:scale-105 transition-transform" />
                      <div className="p-2 bg-surface-container text-xs font-semibold text-center text-on-surface">Identity Back Photo</div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-border rounded-lg h-36 flex items-center justify-center text-xs text-on-surface-variant">
                      Back Photo Not Provided
                    </div>
                  )}
                </div>
              </div>

              {/* 3.3 PAN CARD */}
              <div className="bg-surface border border-border rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[20px]">credit_card</span>
                    <h4 className="font-bold text-on-surface text-sm">3.3 PAN Card</h4>
                  </div>
                  <Badge variant={pan ? 'success' : 'error'}>
                    {pan ? `PAN: ${pan.document_number || 'UPLOADED'}` : 'MISSING'}
                  </Badge>
                </div>

                <div className="pt-2">
                  {pan?.front_view_url || pan?.document_url ? (
                    <div
                      className="border border-border rounded-lg overflow-hidden cursor-pointer group max-w-sm"
                      onClick={() => setEnlargedImage({ url: pan.front_view_url || pan.document_url, title: 'PAN Card' })}
                    >
                      <img src={pan.front_view_url || pan.document_url} alt="PAN Front" className="w-full h-36 object-cover group-hover:scale-105 transition-transform" />
                      <div className="p-2 bg-surface-container text-xs font-semibold text-center text-on-surface">PAN Card Front Photo</div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-border rounded-lg h-36 flex items-center justify-center text-xs text-on-surface-variant">
                      PAN Card Photo Missing
                    </div>
                  )}
                </div>
              </div>

              {/* 3.4 POLICE CLEARANCE CERTIFICATE (PCC) - STRICTLY MANDATORY */}
              <div className="bg-surface border-2 border-primary/30 rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-error text-[22px]">security</span>
                    <div>
                      <h4 className="font-bold text-on-surface text-sm">3.4 Police Clearance Certificate (PCC)</h4>
                      <p className="text-[11px] font-bold text-error uppercase tracking-wider">* STRICTLY MANDATORY COMPLIANCE DOCUMENT</p>
                    </div>
                  </div>
                  <Badge variant={pcc ? 'success' : 'error'}>
                    {pcc ? 'PCC ATTACHED' : 'MISSING (CRITICAL)'}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-on-surface-variant">
                  <p><span className="font-semibold text-on-surface">Certificate / Ref No:</span> {pcc?.document_number || 'Not specified'}</p>
                  <p><span className="font-semibold text-on-surface">Issue Date:</span> {pcc?.issue_date ? pcc.issue_date.substring(0, 10) : 'Not specified'}</p>
                </div>

                <div className="pt-2">
                  {pcc?.front_view_url || pcc?.document_url ? (
                    <div
                      className="border border-border rounded-lg overflow-hidden cursor-pointer group max-w-sm"
                      onClick={() => setEnlargedImage({ url: pcc.front_view_url || pcc.document_url, title: 'Police Clearance Certificate (PCC)' })}
                    >
                      <img src={pcc.front_view_url || pcc.document_url} alt="PCC Document" className="w-full h-44 object-cover group-hover:scale-105 transition-transform" />
                      <div className="p-2 bg-surface-container text-xs font-semibold text-center text-on-surface">PCC Document / Photo</div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-error/50 bg-error/5 rounded-lg h-36 flex flex-col items-center justify-center text-xs text-error gap-1">
                      <span className="material-symbols-outlined text-[24px]">warning</span>
                      <span>PCC Document Missing — Cannot Approve</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: NOMINEE RECORD */}
          {(activeTab === 'all' || activeTab === 'nominee') && (
            <div className="bg-surface-container/30 border border-border rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-on-surface uppercase tracking-wider flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[18px]">family_restroom</span>
                4. Nominee & Emergency Contact
              </h3>

              {(() => {
                const relationship =
                  dossier.nominee_relationship ||
                  (dossier as any).nominee_relation ||
                  (dossier as any).nomineeRelationship ||
                  (dossier as any).nomineeRelation ||
                  '';

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                    <div>
                      <span className="text-on-surface-variant block mb-1">Nominee Full Name</span>
                      <span className="font-semibold text-on-surface text-sm">{dossier.nominee_name || '—'}</span>
                    </div>
                    <div>
                      <span className="text-on-surface-variant block mb-1">Relationship</span>
                      {relationship ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                          {relationship}
                        </span>
                      ) : (
                        <span className="font-semibold text-on-surface text-sm">—</span>
                      )}
                    </div>
                    <div>
                      <span className="text-on-surface-variant block mb-1">Nominee Contact / Emergency Phone</span>
                      <span className="font-mono font-bold text-primary text-sm">
                        {dossier.nominee_phone || (dossier as any).nomineePhone || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-on-surface-variant block mb-1">Date of Birth</span>
                      <span className="font-semibold text-on-surface text-sm">
                        {(() => {
                          if (!dossier.nominee_dob) return '—';
                          const raw = dossier.nominee_dob.substring(0, 10);
                          const parts = raw.split('-');
                          if (parts.length === 3) {
                            const formatted = `${parts[2]}/${parts[1]}/${parts[0]}`;
                            const birthYear = parseInt(parts[0], 10);
                            const age = new Date().getFullYear() - birthYear;
                            return `${formatted} (${age} yrs)`;
                          }
                          return raw;
                        })()}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {dossier.nominee_id_view_url || dossier.nominee_id_url ? (
                <div className="pt-2">
                  <span className="text-xs font-semibold text-on-surface block mb-2">Nominee ID Proof:</span>
                  <div
                    className="border border-border rounded-xl overflow-hidden cursor-pointer group max-w-sm bg-surface shadow-sm hover:border-primary/50 transition-all"
                    onClick={() => setEnlargedImage({ url: dossier.nominee_id_view_url || dossier.nominee_id_url!, title: 'Nominee ID Proof' })}
                  >
                    <img
                      src={dossier.nominee_id_view_url || dossier.nominee_id_url!}
                      alt="Nominee ID"
                      className="w-full h-40 object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="p-2.5 bg-surface-container/60 border-t border-border flex items-center justify-between text-xs font-semibold text-on-surface">
                      <span>Nominee Identity Document</span>
                      <span className="text-primary text-[11px] font-bold group-hover:underline flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">zoom_in</span> Click to Enlarge
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-border flex items-center justify-between bg-surface-container/20">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>

          <div className="flex items-center gap-2">
            {dossier.status === 'active' ? (
              <>
                <span className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium mr-1">
                  <span className="material-symbols-outlined text-[17px]">verified</span>
                  Already Approved &amp; Active
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setRejectError(null);
                    setRejectionReason('');
                    setRejectedFields([]);
                    setIsManualReason(false);
                    setShowRejectForm(true);
                  }}
                  className="border-error/40 text-error hover:bg-error/10 text-xs"
                  leftIcon={<span className="material-symbols-outlined text-[16px]">block</span>}
                >
                  Revoke KYC / Suspend
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onClose}
                  className="text-xs"
                >
                  Done
                </Button>
              </>
            ) : dossier.status === 'rejected' ? (
              <>
                <span className="hidden sm:flex items-center gap-1.5 text-xs text-error font-medium mr-1">
                  <span className="material-symbols-outlined text-[17px]">cancel</span>
                  Application Rejected
                </span>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isApproving}
                  onClick={() => {
                    setApproveError(null);
                    setShowApproveModal(true);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                  leftIcon={<span className="material-symbols-outlined text-[16px]">check_circle</span>}
                >
                  Re-evaluate &amp; Approve Driver
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setRejectError(null);
                    setRejectionReason('');
                    setRejectedFields([]);
                    setIsManualReason(false);
                    setShowRejectForm(true);
                  }}
                  className="border-error/40 text-error hover:bg-error/10"
                >
                  Reject Dossier
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isApproving}
                  onClick={() => {
                    setApproveError(null);
                    setShowApproveModal(true);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  leftIcon={<span className="material-symbols-outlined text-[16px]">check_circle</span>}
                >
                  Approve &amp; Activate Driver
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* REJECTION FORM SUB-MODAL */}
      {showRejectForm && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-2.5 sm:p-5 bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-surface border border-border rounded-2xl w-full max-w-xl max-h-[92vh] sm:max-h-[88vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-scale-in">
            {/* Modal Header (Sticky) */}
            <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between shrink-0 bg-surface-container/40">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-error/10 text-error flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">cancel</span>
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-on-surface">
                    {dossier.status === 'active' ? 'Revoke KYC / Suspend Driver' : 'Reject Driver Dossier'}
                  </h3>
                  <p className="text-[11px] text-on-surface-variant hidden sm:block">
                    {dossier.status === 'active'
                      ? 'Suspend driver fleet privileges and require updated documentation'
                      : 'Notify driver with structured compliance feedback'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowRejectForm(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-variant transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {dossier.status === 'active'
                  ? "Provide a compliance reason for revoking this active driver's approval. The driver will be removed from active dispatch and instructed via app notification to re-submit valid credentials."
                  : "Provide a clear reason for rejecting this driver's application. The explanation and marked documents will be displayed directly on the driver's mobile app so they can make corrections and re-submit."}
              </p>

              {/* Quick Reason Suggestions */}
              <div>
                <span className="text-[11px] text-on-surface-variant font-semibold block mb-1.5">
                  Quick Reason Suggestions:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(dossier.status === 'active'
                    ? [
                        'Driver license expired or invalid',
                        'Failed periodic compliance check',
                        'Critical details mismatch reported',
                        'Suspended due to safety or policy violation',
                      ]
                    : [
                        'Document scan is blurry or unreadable',
                        'Document has expired',
                        'Details mismatch with submitted info',
                        'Incomplete document / missing back side',
                      ]
                  ).map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setIsManualReason(true);
                        setRejectError(null);
                        setRejectionReason((prev) => {
                          const trimmed = prev.trim();
                          if (!trimmed) {
                            const base = rejectedFields.length > 0 ? `${generateAutoReason(rejectedFields)}\nSpecific Reason: ` : '';
                            return `${base}${chip}.`;
                          }
                          return `${trimmed}. ${chip}.`;
                        });
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-full bg-surface-container border border-border text-on-surface-variant hover:text-on-surface hover:border-primary/50 active:scale-95 transition-all"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Explanation Field */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-on-surface flex items-center gap-2">
                    <span>{dossier.status === 'active' ? 'Revocation Reason Note' : 'Rejection Explanation Note'}</span>
                    {rejectedFields.length > 0 && !isManualReason && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 font-bold border border-emerald-500/20 flex items-center gap-1">
                        <span className="material-symbols-outlined text-[12px]">auto_awesome</span>
                        Auto-Filled
                      </span>
                    )}
                  </label>
                  {isManualReason && rejectedFields.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsManualReason(false);
                        setRejectionReason(generateAutoReason(rejectedFields));
                        setRejectError(null);
                      }}
                      className="text-[10px] text-primary hover:underline font-semibold flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[12px]">refresh</span>
                      Reset to Auto-filled
                    </button>
                  )}
                </div>
                <textarea
                  value={rejectionReason}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRejectionReason(val);
                    setRejectError(null);
                    if (!val.trim()) {
                      setIsManualReason(false);
                      if (rejectedFields.length > 0) {
                        setRejectionReason(generateAutoReason(rejectedFields));
                      }
                    } else {
                      setIsManualReason(true);
                    }
                  }}
                  placeholder="Check any failed document(s) below to automatically generate this note, or type your own custom explanation."
                  rows={3}
                  className="w-full text-xs p-3 rounded-lg border border-border bg-surface text-on-surface focus:outline-none focus:border-primary resize-none transition-colors"
                />
              </div>

              {/* Failed Document Checkboxes */}
              <div>
                <label className="text-xs font-bold text-on-surface block mb-2">
                  Select Failed Document(s) to Flag for Resubmission:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {[
                    { id: 'driving_licence', label: 'Driving Licence' },
                    { id: 'identity_card', label: 'Identity Card (Aadhaar/Voter)' },
                    { id: 'pan_card', label: 'PAN Card' },
                    { id: 'police_clearance', label: 'Police Clearance (PCC)' },
                    { id: 'selfie', label: 'Profile Live Selfie' },
                    { id: 'personal_details', label: 'Personal Information' },
                    { id: 'nominee_details', label: 'Nominee & Emergency Contact' },
                  ].map((item) => (
                    <label
                      key={item.id}
                      onClick={() => toggleRejectedField(item.id)}
                      className={`flex items-center gap-2.5 p-2.5 sm:p-3 rounded-xl border cursor-pointer select-none transition-all active:scale-[0.99] ${
                        rejectedFields.includes(item.id)
                          ? 'border-error bg-error/10 text-error font-semibold shadow-sm'
                          : 'border-border text-on-surface hover:bg-surface-variant'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={rejectedFields.includes(item.id)}
                        onChange={() => {}}
                        className="accent-error w-4 h-4 rounded"
                      />
                      <span className="text-xs">{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Driver Notification Preview for Rejection */}
              <div className="rounded-xl border border-error/30 bg-error/5 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-error text-[20px]">smartphone</span>
                    <span className="text-xs font-bold text-on-surface uppercase tracking-wide">
                      Driver Phone Notification Alert
                    </span>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-error/20 text-error font-medium">
                    Push & SMS Alert
                  </span>
                </div>

                {/* Notification Preview */}
                <div className="bg-surface-container-highest/90 border border-border/80 rounded-xl p-3.5 shadow-md flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-error text-white flex items-center justify-center shrink-0 shadow">
                    <span className="material-symbols-outlined text-[18px]">directions_car</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[11px] text-on-surface-variant mb-0.5">
                      <span className="font-semibold text-on-surface">HIRED Driver App</span>
                      <span>Just now</span>
                    </div>
                    <p className="text-xs font-bold text-error">
                      KYC Documents Need Attention ⚠️
                    </p>
                    <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed break-words">
                      {rejectionReason.trim()
                        ? `Hi ${dossier.name}, your KYC was not approved: ${rejectionReason.trim().slice(0, 100)}${rejectionReason.length > 100 ? '…' : ''} Please open the app to review and resubmit.`
                        : `Hi ${dossier.name}, some of your KYC documents were not approved. Please open the app to review and resubmit.`}
                    </p>
                  </div>
                </div>

                {/* Send alert toggle */}
                <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={sendRejectAlert}
                    onChange={(e) => setSendRejectAlert(e.target.checked)}
                    className="rounded border-border w-4 h-4 cursor-pointer accent-error"
                  />
                  <span>Send Instant Push Alert & SMS to <strong className="font-mono">{dossier.phone}</strong></span>
                </label>
              </div>

              {/* Inline Error Message */}
              {rejectError && (
                <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs flex items-center gap-2 animate-fade-in">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span className="flex-1 font-medium">{rejectError}</span>
                </div>
              )}
            </div>

            {/* Modal Footer (Sticky) */}
            <div className="p-3.5 sm:p-4 border-t border-border flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0 bg-surface-container/20">
              <Button variant="ghost" size="sm" onClick={() => setShowRejectForm(false)} className="w-full sm:w-auto">
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={isSubmittingReject}
                onClick={handleConfirmReject}
                className="bg-error hover:bg-error/90 text-white w-full sm:w-auto shadow-sm"
                leftIcon={<span className="material-symbols-outlined text-[18px]">{dossier.status === 'active' ? 'block' : 'cancel'}</span>}
              >
                {dossier.status === 'active' ? 'Confirm Revocation & Suspend' : 'Confirm Rejection & Send Alert'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* APPROVAL & PHONE ALERT SUB-MODAL */}
      {showApproveModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-2.5 sm:p-5 bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-surface border border-emerald-500/30 rounded-2xl w-full max-w-lg max-h-[92vh] sm:max-h-[88vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-scale-in">
            {/* Modal Header (Sticky) */}
            <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between shrink-0 bg-surface-container/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 shadow-sm">
                  <span className="material-symbols-outlined text-[24px]">verified_user</span>
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-on-surface">Approve Driver Dossier</h3>
                  <p className="text-xs text-on-surface-variant">Activate fleet status & dispatch mobile notification</p>
                </div>
              </div>
              <button
                onClick={() => setShowApproveModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-surface-variant text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
              {/* Driver Identity Card */}
              <div className="p-3.5 rounded-xl bg-surface-container border border-border flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center text-sm shrink-0">
                    {dossier.name ? dossier.name.charAt(0).toUpperCase() : 'D'}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-on-surface flex items-center gap-2 flex-wrap">
                      <span className="truncate">{dossier.name}</span>
                      <Badge variant="success">READY FOR ACTIVATION</Badge>
                    </div>
                    <div className="text-xs text-on-surface-variant flex items-center gap-2 mt-0.5 flex-wrap">
                      <span>ID #{driverId}</span>
                      <span>•</span>
                      <span className="font-mono">{dossier.phone}</span>
                      <span>•</span>
                      <span>Step 5/5 Dossier</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Verification & Access Unlocks Checklist */}
              <div className="space-y-2 bg-surface-container-low/70 rounded-xl p-3.5 border border-border/60">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Compliance & Access Impact:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="flex items-start gap-2 p-2 rounded-lg bg-surface-container/60 border border-border/50">
                    <span className="material-symbols-outlined text-emerald-400 text-[18px] shrink-0">bolt</span>
                    <span className="text-on-surface">Account elevated to <strong className="text-emerald-400 font-semibold">ACTIVE</strong> fleet driver</span>
                  </div>
                  <div className="flex items-start gap-2 p-2 rounded-lg bg-surface-container/60 border border-border/50">
                    <span className="material-symbols-outlined text-emerald-400 text-[18px] shrink-0">lock_open</span>
                    <span className="text-on-surface">Immediately unlocks mobile Trips & Wallet</span>
                  </div>
                </div>
              </div>

              {/* Phone Alert / Notification Card (Customizable) */}
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-emerald-400 text-[20px]">smartphone</span>
                    <span className="text-xs font-bold text-on-surface uppercase tracking-wide">
                      Driver Phone Notification Alert
                    </span>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-medium">
                    Push & SMS Alert
                  </span>
                </div>

                {/* Simulated Phone Lockscreen / In-App Notification Preview */}
                <div className="bg-surface-container-highest/90 border border-border/80 rounded-xl p-3.5 shadow-md flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow">
                    <span className="material-symbols-outlined text-[18px]">directions_car</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[11px] text-on-surface-variant mb-0.5">
                      <span className="font-semibold text-on-surface">HIRED Driver App</span>
                      <span>Just now</span>
                    </div>
                    <p className="text-xs font-bold text-emerald-400">
                      KYC Application Approved! 🎉
                    </p>
                    <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed break-words">
                      {customNotificationMessage.trim() || `Welcome aboard, ${dossier.name}! Your KYC documents have been verified. You can now go online to accept trips and receive payouts.`}
                    </p>
                  </div>
                </div>

                {/* Customization Controls */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={sendPhoneAlert}
                        onChange={(e) => setSendPhoneAlert(e.target.checked)}
                        className="rounded border-border text-emerald-500 focus:ring-emerald-500 w-4 h-4 cursor-pointer accent-emerald-500"
                      />
                      <span>Send Instant Push Alert & SMS to <strong className="font-mono">{dossier.phone}</strong></span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCustomizingAlert(!isCustomizingAlert)}
                      className="text-xs text-emerald-400 hover:text-emerald-300 underline font-medium cursor-pointer"
                    >
                      {isCustomizingAlert ? 'Hide custom message' : 'Customise notification'}
                    </button>
                  </div>

                  {isCustomizingAlert && (
                    <div className="space-y-2 pt-2 animate-fade-in">
                      <textarea
                        value={customNotificationMessage}
                        onChange={(e) => setCustomNotificationMessage(e.target.value)}
                        placeholder={`Enter custom message to show on driver's phone notification...`}
                        rows={2}
                        className="w-full text-xs p-2.5 rounded-lg bg-surface border border-border text-on-surface focus:outline-none focus:border-emerald-500 placeholder:text-on-surface-variant/50"
                      />
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className="text-[10px] text-on-surface-variant self-center mr-1">Quick presets:</span>
                        <button
                          type="button"
                          onClick={() => setCustomNotificationMessage(`Welcome aboard ${dossier.name}! Your KYC documents are verified. Open HIRED app to begin trips.`)}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-surface-container border border-border text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                        >
                          Standard
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomNotificationMessage(`Hi ${dossier.name}, congratulations! You are approved for high-priority rides in your assigned fleet zone.`)}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-surface-container border border-border text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                        >
                          Priority Fleet
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomNotificationMessage(`Approved! Please review the safety guidelines in the app and go online to start accepting bookings.`)}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-surface-container border border-border text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                        >
                          Safety First
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Inline Error Message */}
              {approveError && (
                <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs flex items-center gap-2 animate-fade-in">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span className="flex-1 font-medium">{approveError}</span>
                </div>
              )}
            </div>

            {/* Modal Footer (Sticky) */}
            <div className="p-3.5 sm:p-4 border-t border-border flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0 bg-surface-container/30">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowApproveModal(false)}
                disabled={isApproving}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={isApproving}
                onClick={handleConfirmApprove}
                className="bg-emerald-600 hover:bg-emerald-500 text-white w-full sm:w-auto shadow-lg shadow-emerald-500/20 font-semibold"
                leftIcon={<span className="material-symbols-outlined text-[18px]">check_circle</span>}
              >
                Confirm Approval & Send Alert
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING TOAST NOTIFICATION */}
      {toastNotification && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[100] max-w-sm sm:max-w-md w-[calc(100%-2rem)] sm:w-auto px-4 sm:px-5 py-3 rounded-2xl bg-surface-container/95 dark:bg-surface-container-high/95 backdrop-blur-md border border-emerald-500/40 text-on-surface shadow-2xl flex items-center gap-3.5 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
            toastNotification.type === 'success'
              ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
              : 'bg-error/15 border border-error/30 text-error'
          }`}>
            <span className="material-symbols-outlined text-[18px]">
              {toastNotification.type === 'success' ? 'check' : 'error'}
            </span>
          </div>
          <span className="text-xs sm:text-sm font-semibold text-on-surface">
            {toastNotification.message}
          </span>
        </div>
      )}

      {/* ENLARGED IMAGE VIEWER MODAL */}
      {enlargedImage && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/85" onClick={() => setEnlargedImage(null)}>
          <div className="relative max-w-3xl max-h-[90vh] bg-surface rounded-xl overflow-hidden shadow-2xl p-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-3 border-b border-border">
              <h4 className="text-sm font-bold text-on-surface">{enlargedImage.title}</h4>
              <button onClick={() => setEnlargedImage(null)} className="text-on-surface-variant hover:text-on-surface">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <img src={enlargedImage.url} alt={enlargedImage.title} className="max-h-[75vh] w-auto mx-auto object-contain p-2" />
          </div>
        </div>
      )}
    </div>
  );
};
