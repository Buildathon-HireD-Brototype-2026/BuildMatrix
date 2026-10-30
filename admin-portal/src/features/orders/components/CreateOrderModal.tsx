import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { PlacesAutocomplete, PlaceCoords } from '../../../components/common/PlacesAutocomplete';
import { ordersApi } from '../services/ordersApi';
import { companiesApi } from '../../companies/services/companiesApi';
import { Company } from '../../companies/types';
import { AdminOrder, CreateManualOrderPayload } from '../types';
import {
  fetchRouteEstimate,
  formatDuration,
  RouteEstimate,
} from '../services/routeEstimate.service';
import {
  ManualOrderFormValues,
  initialManualOrderValues,
  manualOrderSchema,
  localPickupDate,
} from '../validation/order.schema';

export interface CreateOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (order: AdminOrder) => void;
}

const HOURS_12 = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

export function parse24to12(time24: string): { hour12: string; minute: string; period: 'AM' | 'PM' } {
  if (!time24) return { hour12: '', minute: '', period: 'AM' };
  const ampmMatch = time24.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    return {
      hour12: ampmMatch[1].padStart(2, '0'),
      minute: ampmMatch[2].padStart(2, '0'),
      period: ampmMatch[3].toUpperCase() as 'AM' | 'PM',
    };
  }
  const match = time24.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return { hour12: '', minute: '', period: 'AM' };
  const h24 = parseInt(match[1], 10);
  const minute = match[2];
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return {
    hour12: String(h12).padStart(2, '0'),
    minute,
    period,
  };
}

export function format12to24(hour12: string, minute: string, period: 'AM' | 'PM'): string {
  if (!hour12) return '';
  let h = parseInt(hour12, 10);
  if (isNaN(h) || h < 1 || h > 12) return '';
  const min = (minute || '00').padStart(2, '0');
  if (period === 'AM') {
    h = h === 12 ? 0 : h;
  } else {
    h = h === 12 ? 12 : h + 12;
  }
  return `${String(h).padStart(2, '0')}:${min}`;
}

type EtaState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; estimate: RouteEstimate }
  | { status: 'error' };

export const CreateOrderModal: React.FC<CreateOrderModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [values, setValues] = useState<ManualOrderFormValues>(initialManualOrderValues);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [companySearch, setCompanySearch] = useState('');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

  const [pickupCoords, setPickupCoords] = useState<PlaceCoords | null>(null);
  const [dropCoords, setDropCoords] = useState<PlaceCoords | null>(null);

  const [eta, setEta] = useState<EtaState>({ status: 'idle' });
  const etaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const etaAbort = useRef<AbortController | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentEstimate = eta.status === 'ready' ? eta.estimate : null;

  // Fetch verified/active companies whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setLoadingCompanies(true);
      companiesApi
        .getAll()
        .then((data) => {
          // Filter to only verified or active companies
          const eligible = data.filter(
            (c) => c.status === 'verified' || c.status === 'active'
          );
          setCompanies(eligible);
        })
        .catch((err) => {
          console.error('[CreateOrderModal] Failed to load companies:', err);
        })
        .finally(() => {
          setLoadingCompanies(false);
        });
    }
  }, [isOpen]);

  // Auto-fetch route estimate (distance & duration) when pickup & drop locations change
  useEffect(() => {
    const pickup = values.pickup_location.trim();
    const drop = values.drop_location.trim();

    if (etaTimer.current) clearTimeout(etaTimer.current);
    etaAbort.current?.abort();

    if (pickup.length < 5 || drop.length < 5) {
      setEta({ status: 'idle' });
      return;
    }

    setEta({ status: 'loading' });
    etaTimer.current = setTimeout(async () => {
      const controller = new AbortController();
      etaAbort.current = controller;
      const result = await fetchRouteEstimate(
        pickup,
        drop,
        { pickupCoords, dropCoords },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (result) {
        setEta({ status: 'ready', estimate: result });
      } else {
        setEta({ status: 'error' });
      }
    }, 1000);

    return () => {
      if (etaTimer.current) clearTimeout(etaTimer.current);
      etaAbort.current?.abort();
    };
  }, [values.pickup_location, values.drop_location, pickupCoords, dropCoords]);

  const resetForm = () => {
    setValues(initialManualOrderValues);
    setSelectedCompany(null);
    setCompanySearch('');
    setPickupCoords(null);
    setDropCoords(null);
    setEta({ status: 'idle' });
    if (etaTimer.current) clearTimeout(etaTimer.current);
    etaAbort.current?.abort();
    setFieldErrors({});
    setGeneralError(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSwapLocations = () => {
    setValues((prev) => ({
      ...prev,
      pickup_location: prev.drop_location,
      drop_location: prev.pickup_location,
    }));
    const tempCoords = pickupCoords;
    setPickupCoords(dropCoords);
    setDropCoords(tempCoords);

    if (fieldErrors.pickup_location || fieldErrors.drop_location) {
      setFieldErrors((prev) => ({
        ...prev,
        pickup_location: '',
        drop_location: '',
      }));
    }
  };

  const setField = (field: keyof ManualOrderFormValues, val: any) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  // Filter companies for the search dropdown
  const filteredCompanies = companies.filter((c) => {
    if (!companySearch.trim()) return true;
    const q = companySearch.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.email && c.email.toLowerCase().includes(q)) ||
      (c.contact_name && c.contact_name.toLowerCase().includes(q))
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    const validationResult = manualOrderSchema.safeParse(values);
    if (!validationResult.success) {
      const errors: Record<string, string> = {};
      validationResult.error.issues.forEach((issue) => {
        const pathKey = issue.path[0] as string;
        if (pathKey && !errors[pathKey]) {
          errors[pathKey] = issue.message;
        }
      });
      setFieldErrors(errors);
      return;
    }

    const validData = validationResult.data;
    if (currentEstimate && currentEstimate.duration_minutes < 1) {
      setGeneralError('Estimated trip duration must be at least 1 minute. Please select distinct pickup and drop locations.');
      return;
    }

    const scheduledAtDate = localPickupDate(validData.requested_date, validData.requested_time);

    setIsSubmitting(true);
    try {
      const payload: CreateManualOrderPayload = {
        company_id: validData.company_id,
        pickup_location: validData.pickup_location,
        drop_location: validData.drop_location,
        requested_date: validData.requested_date,
        requested_time: validData.requested_time,
        scheduled_at: scheduledAtDate ? `${validData.requested_date}T${validData.requested_time.slice(0, 5)}:00` : undefined,
        vehicle_type: validData.vehicle_type,
        passenger_count: validData.passenger_count,
        contact_person: validData.contact_person || undefined,
        contact_phone: validData.contact_phone || undefined,
        notes: validData.notes || undefined,
        estimated_amount: validData.estimated_amount,
        estimated_distance_km: currentEstimate?.distance_km,
        estimated_duration_minutes:
          currentEstimate?.duration_minutes && currentEstimate.duration_minutes >= 1
            ? currentEstimate.duration_minutes
            : undefined,
      };

      const createdOrder = await ordersApi.create(payload);
      resetForm();
      onSuccess(createdOrder);
      onClose();
    } catch (err: unknown) {
      console.error('[CreateOrderModal Error]:', err);
      if (err instanceof Error) {
        const msg = err.message;
        if (msg.includes('estimated_duration_minutes') || (msg.toLowerCase().includes('duration') && msg.includes('1'))) {
          setGeneralError('Estimated trip duration must be at least 1 minute. Please select distinct pickup and drop locations.');
        } else {
          setGeneralError(msg);
        }
      } else {
        setGeneralError('Failed to create order. Please verify input fields.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create Manual Order"
      subtitle="Book a transport order on behalf of an enterprise client (Admin Booking)."
      maxWidth="3xl"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-order-form"
            variant="primary"
            disabled={isSubmitting}
            leftIcon={
              isSubmitting ? (
                <span className="material-symbols-outlined text-[18px] animate-spin">
                  progress_activity
                </span>
              ) : (
                <span className="material-symbols-outlined text-[18px]">add_task</span>
              )
            }
          >
            {isSubmitting ? 'Creating Order…' : 'Submit & Create Order'}
          </Button>
        </div>
      }
    >
      <form
        id="create-order-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 text-left"
        noValidate
      >
        {generalError && (
          <div className="p-3.5 rounded-xl bg-error/10 border border-error/20 flex items-center gap-2.5 text-error text-xs font-medium animate-in fade-in">
            <span className="material-symbols-outlined text-[20px] shrink-0">error</span>
            <span>{generalError}</span>
          </div>
        )}

        {/* ─── 1. Client Company Selection ─── */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">domain</span>
              <span className="text-sm font-semibold text-on-surface">Client Company *</span>
            </div>
            {selectedCompany && (
              <span className="text-xs font-mono text-emerald-500 font-medium flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">verified</span>
                {selectedCompany.status.toUpperCase()}
              </span>
            )}
          </div>

          <div className="relative flex flex-col gap-1.5 w-full">
            <label htmlFor="manual-order-company" className="sr-only">
              Select Client Company
            </label>
            <div className="relative flex items-center w-full">
              <span className="absolute left-3 material-symbols-outlined text-outline text-[18px] pointer-events-none">
                search
              </span>
              <input
                id="manual-order-company"
                type="text"
                placeholder={
                  loadingCompanies
                    ? 'Loading verified companies…'
                    : 'Search company by name or email…'
                }
                value={
                  selectedCompany
                    ? `${selectedCompany.name} (${selectedCompany.email || 'No email'})`
                    : companySearch
                }
                onChange={(e) => {
                  setSelectedCompany(null);
                  setCompanySearch(e.target.value);
                  setField('company_id', '');
                }}
                onFocus={() => {
                  if (selectedCompany) {
                    setCompanySearch('');
                    setSelectedCompany(null);
                    setField('company_id', '');
                  }
                }}
                className={`w-full h-10 pl-9 pr-10 bg-surface-container-high rounded-lg text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
                  fieldErrors.company_id ? 'border-error focus:border-error focus:ring-error' : ''
                }`}
                disabled={loadingCompanies}
              />
              {selectedCompany && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCompany(null);
                    setCompanySearch('');
                    setField('company_id', '');
                  }}
                  className="absolute right-3 text-on-surface-variant hover:text-on-surface p-0.5 rounded transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
            </div>

            {/* Dropdown options when searching */}
            {!selectedCompany && companySearch.trim().length > 0 && (
              <ul className="absolute top-full left-0 right-0 mt-1 z-50 bg-surface-container-high border border-border rounded-xl shadow-xl max-h-48 overflow-y-auto divide-y divide-border/50 py-1">
                {filteredCompanies.length === 0 ? (
                  <li className="px-3 py-2 text-xs text-on-surface-variant text-center">
                    No verified or active company found matching "{companySearch}".
                  </li>
                ) : (
                  filteredCompanies.map((c) => (
                    <li
                      key={c.id}
                      onClick={() => {
                        setSelectedCompany(c);
                        setCompanySearch('');
                        setField('company_id', c.id);
                        if (!values.contact_person && c.contact_name) {
                          setField('contact_person', c.contact_name);
                        }
                        if (!values.contact_phone && c.phone) {
                          setField('contact_phone', c.phone);
                        }
                      }}
                      className="px-3 py-2 cursor-pointer hover:bg-surface-container-highest flex items-center justify-between text-xs transition-colors"
                    >
                      <div>
                        <p className="font-semibold text-on-surface">{c.name}</p>
                        <p className="text-[11px] text-on-surface-variant">{c.email}</p>
                      </div>
                      <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-surface-container border border-border capitalize">
                        {c.status}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            )}

            {fieldErrors.company_id && (
              <span className="font-label-sm text-label-sm text-error">{fieldErrors.company_id}</span>
            )}
          </div>
        </div>

        {/* ─── 2. Route & Schedule ─── */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">route</span>
              <span className="text-sm font-semibold text-on-surface">Route &amp; Schedule *</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <PlacesAutocomplete
                  id="manual-order-pickup"
                  label="Pickup Address"
                  required
                  pinType="pickup"
                  placeholder="e.g. Willingdon Island Terminal, Kochi"
                  value={values.pickup_location}
                  onChange={(addr, coords) => {
                    setField('pickup_location', addr);
                    setPickupCoords(coords || null);
                  }}
                  error={fieldErrors.pickup_location}
                  disabled={isSubmitting}
                />
              </div>

              <button
                type="button"
                onClick={handleSwapLocations}
                disabled={!values.pickup_location && !values.drop_location}
                className="mt-6 p-2 rounded-lg bg-surface-container border border-border hover:bg-surface-container-highest text-on-surface-variant transition-colors disabled:opacity-40"
                title="Swap pickup and drop locations"
              >
                <span className="material-symbols-outlined text-[18px]">swap_vert</span>
              </button>

              <div className="flex-1">
                <PlacesAutocomplete
                  id="manual-order-drop"
                  label="Drop Location"
                  required
                  pinType="drop"
                  placeholder="e.g. Infopark Phase 2, Kakkanad"
                  value={values.drop_location}
                  onChange={(addr, coords) => {
                    setField('drop_location', addr);
                    setDropCoords(coords || null);
                  }}
                  error={fieldErrors.drop_location}
                  disabled={isSubmitting}
                />
              </div>
            </div>

            {/* Route Estimation Card */}
            {eta.status === 'loading' && (
              <div
                className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-surface-container border border-border text-xs text-on-surface-variant animate-pulse"
                aria-live="polite"
              >
                <span className="material-symbols-outlined text-[18px] animate-spin text-primary">
                  progress_activity
                </span>
                <span className="font-medium">Calculating route distance &amp; duration…</span>
              </div>
            )}

            {eta.status === 'ready' && currentEstimate && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-primary/5 border border-primary/20 text-xs transition-all"
                role="status"
              >
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-primary text-[18px]">
                      distance
                    </span>
                    <span className="text-sm font-bold text-on-surface">
                      {currentEstimate.distance_km} km
                    </span>
                    <span className="text-[11px] text-on-surface-variant">distance</span>
                  </div>

                  <div className="h-4 w-px bg-border hidden sm:block" />

                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-primary text-[18px]">
                      schedule
                    </span>
                    <span className="text-sm font-bold text-on-surface">
                      {formatDuration(currentEstimate.duration_minutes)}
                    </span>
                    <span className="text-[11px] text-on-surface-variant">est. duration</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-[11px] text-on-surface-variant font-medium">
                  <span className="material-symbols-outlined text-[15px] text-outline">
                    navigation
                  </span>
                  <span>
                    {currentEstimate.source === 'straight_line'
                      ? 'Approximate route'
                      : 'Estimated via road network'}
                  </span>
                </div>
              </div>
            )}

            {eta.status === 'ready' && currentEstimate && currentEstimate.duration_minutes < 1 && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-amber-600 dark:text-amber-400 shrink-0">
                  warning
                </span>
                <span>Trip duration is less than 1 minute. Please select distinct pickup and drop locations.</span>
              </div>
            )}

            {eta.status === 'error' && (
              <p className="text-xs text-on-surface-variant italic px-1">
                Route estimate unavailable — you can still submit the order.
              </p>
            )}

            {/* Date and Time Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1">
              <Input
                label="Pickup Date *"
                type="date"
                min={todayStr}
                value={values.requested_date}
                onChange={(e) => setField('requested_date', e.target.value)}
                error={fieldErrors.requested_date}
                leftIcon={<span className="material-symbols-outlined text-[18px]">calendar_today</span>}
                required
                className="h-12 min-h-[48px] rounded-[10px] bg-surface-container-lowest text-sm font-semibold"
              />

              {/* 12-Hour Pickup Time Selector with AM/PM (Harmonized with B2B Theme) */}
              <div className="flex flex-col gap-1.5 w-full">
                <div className="flex items-center justify-between">
                  <label htmlFor="manual-order-time-hour" className="font-label-md text-xs sm:text-[13px] font-semibold text-on-surface-variant flex items-center gap-1">
                    <span>Pickup Time</span>
                    <span className="text-error">*</span>
                  </label>
                  {values.requested_time && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[11px] font-bold font-telemetry-num border border-primary/20">
                      <span className="material-symbols-outlined text-[13px]">schedule</span>
                      {parse24to12(values.requested_time).hour12}:{parse24to12(values.requested_time).minute} {parse24to12(values.requested_time).period}
                    </span>
                  )}
                </div>

                <div
                  className={`group flex items-center gap-1.5 h-12 min-h-[48px] px-3.5 bg-surface-container-lowest rounded-[10px] border transition-all duration-150 shadow-xs ${
                    fieldErrors.requested_time
                      ? 'border-error focus-within:border-error focus-within:ring-2 focus-within:ring-error/20'
                      : 'border-border hover:border-outline focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px] text-outline group-focus-within:text-primary transition-colors shrink-0">
                    schedule
                  </span>

                  {/* Hour Dropdown */}
                  <select
                    id="manual-order-time-hour"
                    aria-label="Pickup Hour (12-hour format)"
                    disabled={isSubmitting}
                    value={parse24to12(values.requested_time).hour12}
                    onChange={(e) => {
                      const newHour = e.target.value;
                      const current = parse24to12(values.requested_time);
                      const min = current.minute || '00';
                      setField('requested_time', newHour ? format12to24(newHour, min, current.period) : '');
                    }}
                    className="bg-transparent text-on-surface text-sm font-semibold focus:outline-none focus:bg-surface-container/60 cursor-pointer py-1.5 px-1.5 rounded-md hover:bg-surface-container/50 transition-colors"
                  >
                    <option value="" disabled className="bg-surface-container-lowest text-on-surface font-medium py-1">HH</option>
                    {HOURS_12.map((h) => (
                      <option key={h} value={h} className="bg-surface-container-lowest text-on-surface font-medium py-1">
                        {h}
                      </option>
                    ))}
                  </select>

                  <span className="text-on-surface-variant font-bold text-xs select-none">:</span>

                  {/* Minute Dropdown */}
                  <select
                    id="manual-order-time-minute"
                    aria-label="Pickup Minute"
                    disabled={isSubmitting}
                    value={parse24to12(values.requested_time).minute}
                    onChange={(e) => {
                      const newMin = e.target.value;
                      const current = parse24to12(values.requested_time);
                      const hour = current.hour12 || '12';
                      setField('requested_time', newMin ? format12to24(hour, newMin, current.period) : '');
                    }}
                    className="bg-transparent text-on-surface text-sm font-semibold focus:outline-none focus:bg-surface-container/60 cursor-pointer py-1.5 px-1.5 rounded-md hover:bg-surface-container/50 transition-colors"
                  >
                    <option value="" disabled className="bg-surface-container-lowest text-on-surface font-medium py-1">MM</option>
                    {MINUTES_60.map((m) => (
                      <option key={m} value={m} className="bg-surface-container-lowest text-on-surface font-medium py-1">
                        {m}
                      </option>
                    ))}
                  </select>

                  <div className="h-5 w-px bg-border/80 mx-1.5 shrink-0" />

                  {/* AM / PM Toggle Controls */}
                  <div className="inline-flex rounded-lg p-0.5 bg-surface-container-high/60 border border-border/80 shrink-0 ml-auto select-none">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        const current = parse24to12(values.requested_time);
                        const hour = current.hour12 || '12';
                        const min = current.minute || '00';
                        setField('requested_time', format12to24(hour, min, 'AM'));
                      }}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                        parse24to12(values.requested_time).period === 'AM' && values.requested_time
                          ? 'bg-primary text-on-primary shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest/50'
                      }`}
                    >
                      AM
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        const current = parse24to12(values.requested_time);
                        const hour = current.hour12 || '12';
                        const min = current.minute || '00';
                        setField('requested_time', format12to24(hour, min, 'PM'));
                      }}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                        parse24to12(values.requested_time).period === 'PM' && values.requested_time
                          ? 'bg-primary text-on-primary shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest/50'
                      }`}
                    >
                      PM
                    </button>
                  </div>
                </div>

                {fieldErrors.requested_time ? (
                  <span className="font-label-sm text-[11px] font-medium text-error flex items-center gap-1">
                    <span className="material-symbols-outlined text-[13px]">error</span>
                    {fieldErrors.requested_time}
                  </span>
                ) : (
                  <span className="font-label-sm text-[11px] text-on-surface-variant">
                    Time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'}. Choose a pickup time in 12-hour AM/PM format.
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ─── 3. Vehicle & Cargo Requirements ─── */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">local_shipping</span>
            <span className="text-sm font-semibold text-on-surface">Vehicle &amp; Passenger Specs</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5 w-full">
              <label htmlFor="manual-order-vehicle" className="font-label-md text-label-md text-on-surface-variant">
                Vehicle Type
              </label>
              <select
                id="manual-order-vehicle"
                value={values.vehicle_type}
                onChange={(e) => setField('vehicle_type', e.target.value)}
                className={`w-full h-10 px-3 bg-surface-container-high rounded-lg text-on-surface font-body-sm text-body-sm transition-colors border ${
                  fieldErrors.vehicle_type ? 'border-error' : 'border-border'
                } focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary`}
              >
                <option value="sedan">Sedan</option>
                <option value="suv">SUV</option>
                <option value="van">Van</option>
                <option value="bus">Bus</option>
                <option value="truck">Truck</option>
              </select>
              {fieldErrors.vehicle_type && (
                <span className="font-label-sm text-label-sm text-error">{fieldErrors.vehicle_type}</span>
              )}
            </div>

            <Input
              label="Passengers / Capacity"
              type="number"
              min={1}
              max={100}
              placeholder="e.g. 1"
              value={values.passenger_count}
              onChange={(e) => setField('passenger_count', e.target.value)}
              error={fieldErrors.passenger_count}
              leftIcon={<span className="material-symbols-outlined text-[18px]">groups</span>}
            />

            <Input
              label="Agreed Fare (₹) (Optional)"
              type="number"
              min={0}
              step="any"
              placeholder="e.g. 1500"
              value={values.estimated_amount}
              onChange={(e) => setField('estimated_amount', e.target.value)}
              error={fieldErrors.estimated_amount}
              helperText="Can also be set when accepting"
              leftIcon={<span className="material-symbols-outlined text-[18px]">currency_rupee</span>}
            />
          </div>
        </div>

        {/* ─── 4. Contact & Dispatch Details ─── */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">contacts</span>
            <span className="text-sm font-semibold text-on-surface">Contact Person &amp; Dispatch Details</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Caller / Contact Person"
              type="text"
              placeholder="e.g. Rahul Sharma"
              value={values.contact_person}
              onChange={(e) => setField('contact_person', e.target.value)}
              error={fieldErrors.contact_person}
              leftIcon={<span className="material-symbols-outlined text-[18px]">person</span>}
            />

            <Input
              label="Contact Phone"
              type="tel"
              placeholder="e.g. 9876543210"
              value={values.contact_phone}
              onChange={(e) => setField('contact_phone', e.target.value)}
              error={fieldErrors.contact_phone}
              leftIcon={<span className="material-symbols-outlined text-[18px]">phone</span>}
            />
          </div>

          <div className="flex flex-col gap-1.5 w-full mt-1">
            <div className="flex items-center justify-between">
              <label htmlFor="manual-order-notes" className="font-label-md text-label-md text-on-surface-variant">
                Dispatch / Special Instructions
              </label>
              <span className="text-xs text-outline font-medium">
                {values.notes.length}/1000 characters
              </span>
            </div>
            <textarea
              id="manual-order-notes"
              rows={3}
              maxLength={1000}
              placeholder="Special customer notes, fragile cargo requirements, or manual booking reference…"
              value={values.notes}
              onChange={(e) => setField('notes', e.target.value)}
              className="w-full p-3 bg-surface-container-high rounded-lg text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary resize-none"
            />
            {fieldErrors.notes && (
              <span className="font-label-sm text-label-sm text-error">{fieldErrors.notes}</span>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
};
