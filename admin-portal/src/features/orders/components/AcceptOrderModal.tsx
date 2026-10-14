import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { AdminOrder, AcceptOrderPayload } from '../types';
import { ordersApi, AssignableDriver } from '../services/ordersApi';

interface AcceptOrderModalProps {
  isOpen: boolean;
  order: AdminOrder | null;
  onClose: () => void;
  onSuccess: (order: AdminOrder) => void;
}

// ─── Helpers (outside component — no hooks) ──────────────────────────────────

interface ParsedAddress { pincode: string; district: string; state: string; city: string; }

function parseAddress(address: string): ParsedAddress {
  const parts = address.split(',').map(p => p.trim()).filter(Boolean);
  const pincode  = parts.find(p => /^\d{6}$/.test(p)) ?? '';
  const stateIdx = pincode
    ? parts.indexOf(pincode) - 1
    : parts.findIndex(p => p === 'India') - 1;
  const state    = stateIdx >= 0 ? parts[stateIdx] : '';
  const district = stateIdx > 0 ? parts[stateIdx - 1] : (parts[2] ?? parts[1] ?? '');
  const city     = parts[2] ?? parts[1] ?? parts[0] ?? '';
  return { pincode, district, state, city };
}

const PROXIMITY: Record<number, { label: string; className: string }> = {
  0: { label: 'Same area',     className: 'bg-primary/10 text-primary border border-primary/20' },
  1: { label: 'Same district', className: 'bg-tertiary/10 text-tertiary border border-tertiary/20' },
  2: { label: 'Same state',    className: 'bg-secondary/10 text-secondary border border-secondary/20' },
};

// ─── Component ────────────────────────────────────────────────────────────────

export const AcceptOrderModal: React.FC<AcceptOrderModalProps> = ({
  isOpen, order, onClose, onSuccess,
}) => {
  // ── All hooks first — no conditional returns before this block ──
  const [tripAmount,        setTripAmount]        = useState('');
  const [selectedDriverId,  setSelectedDriverId]  = useState('');
  const [notes,             setNotes]             = useState('');
  const [drivers,           setDrivers]           = useState<AssignableDriver[]>([]);
  const [isLoadingDrivers,  setIsLoadingDrivers]  = useState(false);
  const [isSubmitting,      setIsSubmitting]       = useState(false);
  const [error,             setError]             = useState<string | null>(null);
  const [driverSearch,      setDriverSearch]      = useState('');

  // Parse pickup address — safe when order is null (returns empty strings)
  const pickup = useMemo<ParsedAddress>(
    () => order ? parseAddress(order.pickup_location) : { pincode: '', district: '', state: '', city: '' },
    [order],
  );

  useEffect(() => {
    if (!isOpen || !order) return;
    setTripAmount(order.estimated_amount ? String(order.estimated_amount) : '');
    setSelectedDriverId('');
    setDriverSearch('');
    setNotes('');
    setError(null);
    setIsLoadingDrivers(true);
    ordersApi
      .getDrivers({ pincode: pickup.pincode, district: pickup.district, state: pickup.state })
      .then(data => setDrivers(data))
      .catch(() => setDrivers([]))
      .finally(() => setIsLoadingDrivers(false));
  }, [isOpen, order, pickup.pincode, pickup.district, pickup.state]);

  const filteredDrivers = useMemo(() => {
    const q = driverSearch.toLowerCase().trim();
    if (!q) return drivers;
    return drivers.filter(d =>
      (d.name     ?? '').toLowerCase().includes(q) ||
      (d.city     ?? '').toLowerCase().includes(q) ||
      (d.district ?? '').toLowerCase().includes(q) ||
      (d.pincode  ?? '').includes(q) ||
      (d.phone    ?? '').includes(q) ||
      String(d.id).includes(q),
    );
  }, [drivers, driverSearch]);

  const selectedDriver = useMemo(
    () => drivers.find(d => String(d.id) === selectedDriverId),
    [drivers, selectedDriverId],
  );

  const tierCounts = useMemo(() => ({
    exact:    drivers.filter(d => d.proximity_score === 0).length,
    district: drivers.filter(d => d.proximity_score === 1).length,
    state:    drivers.filter(d => d.proximity_score === 2).length,
  }), [drivers]);

  // ── Early return AFTER all hooks ──
  if (!order) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const payload: AcceptOrderPayload = {
        trip_amount: tripAmount ? Number(tripAmount) : undefined,
        driver_id:   selectedDriverId ? Number(selectedDriverId) : undefined,
        notes:       notes.trim() || undefined,
      };
      const result = await ordersApi.accept(order.id, payload);
      onSuccess(result.order);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to accept order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Accept Order #${order.id}`}
      subtitle="Approve this freight order and dispatch a linked trip."
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button
            type="button" variant="primary" onClick={handleSubmit} isLoading={isSubmitting}
            leftIcon={<span className="material-symbols-outlined text-[18px]">check_circle</span>}
          >
            Accept &amp; Create Trip
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Error */}
        {error && (
          <div className="p-3 text-xs bg-error-container text-on-error-container border border-error/20 rounded-xl flex items-center gap-2" role="alert">
            <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* Order summary */}
        <div className="p-3.5 bg-surface-container-high rounded-xl border border-border text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Company:</span>
            <span className="font-semibold text-on-surface">{order.company_name || `Company #${order.company_id}`}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-on-surface-variant shrink-0">Route:</span>
            <span className="font-semibold text-on-surface text-right truncate">
              {order.pickup_location} → {order.drop_location}
            </span>
          </div>
          {/* ETA row — read-only from what company submitted */}
          {(order.estimated_distance_km || order.estimated_duration_minutes) && (
            <div className="flex items-center gap-3 pt-1 border-t border-border mt-1">
              {order.estimated_distance_km && (
                <span className="flex items-center gap-1 text-on-surface-variant">
                  <span className="material-symbols-outlined text-[13px]">route</span>
                  <strong className="text-on-surface">{order.estimated_distance_km} km</strong>
                </span>
              )}
              {order.estimated_duration_minutes && (
                <span className="flex items-center gap-1 text-on-surface-variant">
                  <span className="material-symbols-outlined text-[13px]">schedule</span>
                  <strong className="text-on-surface">
                    {Math.floor(order.estimated_duration_minutes / 60) > 0
                      ? `${Math.floor(order.estimated_duration_minutes / 60)}h ${order.estimated_duration_minutes % 60}min`
                      : `${order.estimated_duration_minutes} min`}
                  </strong>
                </span>
              )}
              <span className="ml-auto text-[10px] text-on-surface-variant italic">system estimate · read-only</span>
            </div>
          )}
          {(pickup.district || pickup.state || pickup.pincode) && (
            <div className="flex gap-1.5 flex-wrap pt-0.5">
              {pickup.pincode  && <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[10px] font-mono">{pickup.pincode}</span>}
              {pickup.district && <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[10px]">{pickup.district}</span>}
              {pickup.state    && <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[10px]">{pickup.state}</span>}
            </div>
          )}
        </div>

        {/* Trip Amount — admin sets the real amount (estimate is the baseline) */}
        <div>
          <label htmlFor="accept-trip-amount" className="block text-xs font-semibold text-on-surface mb-1">
            Trip Amount (INR)
            {order.estimated_distance_km && order.estimated_duration_minutes && (
              <span className="ml-2 text-[10px] font-normal text-on-surface-variant">
                Baseline: {order.estimated_distance_km} km · {
                  Math.floor(order.estimated_duration_minutes / 60) > 0
                    ? `${Math.floor(order.estimated_duration_minutes / 60)}h ${order.estimated_duration_minutes % 60}min`
                    : `${order.estimated_duration_minutes} min`
                }
              </span>
            )}
          </label>
          <Input id="accept-trip-amount" type="number" min="0" step="0.01" placeholder="e.g. 1500.00"
            value={tripAmount} onChange={e => setTripAmount(e.target.value)} disabled={isSubmitting} />
          <p className="text-[11px] text-on-surface-variant mt-1">
            Admin decides the final trip fare. The estimated route is shown above as a reference baseline.
          </p>
        </div>

        {/* Driver Assignment */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-on-surface">
              Assign Driver <span className="font-normal text-on-surface-variant">(Optional)</span>
            </label>
            <div className="flex gap-1">
              {tierCounts.exact    > 0 && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">{tierCounts.exact} exact</span>}
              {tierCounts.district > 0 && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-tertiary/10 text-tertiary">{tierCounts.district} district</span>}
              {tierCounts.state    > 0 && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-secondary/10 text-secondary">{tierCounts.state} state</span>}
            </div>
          </div>

          {/* Search */}
          <div className="relative mb-2">
            <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[15px] text-on-surface-variant">search</span>
            <input
              type="text"
              placeholder="Search by name, pincode, district or phone…"
              value={driverSearch}
              onChange={e => setDriverSearch(e.target.value)}
              disabled={isLoadingDrivers || isSubmitting}
              className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-border bg-surface text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50"
            />
          </div>

          {/* Driver list */}
          <div className="max-h-56 overflow-y-auto rounded-xl border border-border divide-y divide-border">
            {/* Unassigned */}
            <div
              onClick={() => !isSubmitting && setSelectedDriverId('')}
              className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors text-xs
                ${selectedDriverId === '' ? 'bg-primary/10 text-primary' : 'hover:bg-surface-container text-on-surface-variant'}`}
            >
              <span className="material-symbols-outlined text-[18px] shrink-0">person_off</span>
              <span className="font-medium">Unassigned — assign driver later</span>
            </div>

            {isLoadingDrivers && (
              <div className="px-3 py-4 text-center text-xs text-on-surface-variant">
                <span className="material-symbols-outlined text-[16px] animate-spin align-middle mr-1">progress_activity</span>
                Loading drivers…
              </div>
            )}

            {!isLoadingDrivers && filteredDrivers.map(d => {
              const isSelected = String(d.id) === selectedDriverId;
              const prox       = d.proximity_score !== undefined ? PROXIMITY[d.proximity_score] : undefined;
              return (
                <div
                  key={d.id}
                  onClick={() => !isSubmitting && setSelectedDriverId(String(d.id))}
                  className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors
                    ${isSelected ? 'bg-primary/10' : 'hover:bg-surface-container'}`}
                >
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0
                    ${prox ? 'bg-primary/15 text-primary' : 'bg-surface-container-highest text-on-surface-variant'}`}>
                    {(d.name ?? `D${d.id}`).slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-xs font-semibold truncate ${isSelected ? 'text-primary' : 'text-on-surface'}`}>
                        {d.name ?? `Driver #${d.id}`}
                      </span>
                      {prox && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${prox.className} shrink-0`}>
                          {prox.label}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 mt-0.5 text-[10px] text-on-surface-variant flex-wrap">
                      {d.pincode  && <span className="font-mono">{d.pincode}</span>}
                      {d.district && <span>{d.district}</span>}
                      {d.state    && <span className="text-outline">{d.state}</span>}
                      {d.phone    && <span className="flex items-center gap-0.5"><span className="material-symbols-outlined text-[11px]">call</span>{d.phone}</span>}
                    </div>
                  </div>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0
                    ${d.status === 'active' ? 'bg-tertiary/10 text-tertiary' : 'bg-surface-container-highest text-on-surface-variant'}`}>
                    {d.status}
                  </span>
                </div>
              );
            })}

            {!isLoadingDrivers && filteredDrivers.length === 0 && driverSearch && (
              <div className="px-3 py-4 text-center text-xs text-on-surface-variant">
                No drivers match "{driverSearch}"
              </div>
            )}
          </div>

          {selectedDriver ? (
            <p className="text-[11px] text-on-surface-variant mt-1.5 flex items-center gap-1 flex-wrap">
              <span className="material-symbols-outlined text-[13px] text-primary">check_circle</span>
              <strong className="text-on-surface">{selectedDriver.name ?? `Driver #${selectedDriver.id}`}</strong>
              {selectedDriver.district && <> · {selectedDriver.district}</>}
              {selectedDriver.pincode  && <span className="font-mono">({selectedDriver.pincode})</span>}
              {' will be assigned to this trip.'}
            </p>
          ) : (
            <p className="text-[11px] text-on-surface-variant mt-1">Driver can be assigned later from the Trips module.</p>
          )}
        </div>

        {/* Notes */}
        <div>
          <label htmlFor="accept-notes" className="block text-xs font-semibold text-on-surface mb-1">
            Dispatch Instructions &amp; Internal Notes
          </label>
          <textarea
            id="accept-notes" rows={2}
            className="w-full p-2.5 text-xs rounded-xl border border-border bg-surface text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50 resize-none"
            placeholder="e.g. Priority dispatch, gate pass approved"
            value={notes} onChange={e => setNotes(e.target.value)} disabled={isSubmitting}
          />
        </div>
      </form>
    </Modal>
  );
};
