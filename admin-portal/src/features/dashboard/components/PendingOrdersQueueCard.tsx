import React, { useState } from 'react';
import { AdminOrder } from '../../orders/types';
import { Button } from '../../../components/common/Button';
import { OrderSourceBadge } from '../../orders/components/OrderSourceBadge';
import { AcceptOrderModal } from '../../orders/components/AcceptOrderModal';
import { RejectOrderModal } from '../../orders/components/RejectOrderModal';
import { formatCurrency } from '../../../utils/formatters';

export interface PendingOrdersQueueCardProps {
  orders?: AdminOrder[];
  onOrderActionCompleted?: () => void;
}

function formatScheduleDate(dateStr?: string | null): string {
  if (!dateStr) return 'Flexible';
  try {
    const str = String(dateStr).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const [y, m, d] = str.split('-').map(Number);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      if (months[m - 1]) return `${d} ${months[m - 1]} ${y}`;
    }
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

function formatScheduleTime(timeStr?: string | null): string {
  if (!timeStr) return '';
  try {
    const str = String(timeStr).trim();
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(str)) {
      const parts = str.split(':');
      const hours = parseInt(parts[0], 10);
      const minutes = parts[1];
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const h12 = hours % 12 || 12;
      return `${h12}:${minutes} ${ampm}`;
    }
    return timeStr;
  } catch {
    return timeStr;
  }
}

export const PendingOrdersQueueCard: React.FC<PendingOrdersQueueCardProps> = ({
  orders = [],
  onOrderActionCompleted,
}) => {
  const [selectedOrderForAccept, setSelectedOrderForAccept] = useState<AdminOrder | null>(null);
  const [selectedOrderForReject, setSelectedOrderForReject] = useState<AdminOrder | null>(null);

  return (
    <div className="bg-surface-container rounded-2xl shadow-sm border border-border overflow-hidden flex flex-col min-w-0">
      {/* Header */}
      <div className="p-5 sm:p-6 pb-4 flex items-center justify-between border-b border-border gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-[18px] font-headline-sm font-semibold text-on-surface">
              Pending Orders Inbox
            </h2>
            {orders.length > 0 && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm font-bold text-[11px]">
                {orders.length} Awaiting Review
              </span>
            )}
          </div>
          <p className="text-xs sm:text-[13px] text-on-surface-variant mt-0.5">
            Incoming dispatch requests from B2B portal awaiting fare confirmation and driver assignment
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high border border-border text-on-surface-variant text-[11px] sm:text-[12px] font-medium shrink-0">
          <span className="material-symbols-outlined text-[15px] text-secondary">
            pending_actions
          </span>
          <span>1-Click Dispatch Queue</span>
        </div>
      </div>

      {/* Content */}
      <div className="overflow-x-auto w-full min-w-0">
        {orders.length === 0 ? (
          <div className="py-10 px-6 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-surface-container-high border border-border flex items-center justify-center text-on-surface-variant mb-3">
              <span className="material-symbols-outlined text-[24px]">task_alt</span>
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-on-surface">
              No pending orders in queue
            </h3>
            <p className="text-xs text-on-surface-variant max-w-sm mt-1">
              All incoming requests have been accepted and dispatched or resolved.
            </p>
          </div>
        ) : (
          <table className="w-full text-left font-body-md text-[13px] min-w-[840px]">
            <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase tracking-wider text-[11px] border-b border-border">
              <tr>
                <th scope="col" className="py-3.5 px-6 font-semibold">
                  Order #
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Company
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Route
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Schedule
                </th>
                <th scope="col" className="py-3.5 px-4 font-semibold">
                  Vehicle / Est.
                </th>
                <th scope="col" className="py-3.5 px-6 font-semibold text-center w-[220px]">
                  Quick Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => {
                const orderNum = order.order_number || `#ORD-${order.id}`;
                const companyName = order.company_name || 'B2B Client';
                const estAmount = order.estimated_amount ? formatCurrency(Number(order.estimated_amount)) : 'Fare TBD';
                const formattedDate = formatScheduleDate(order.requested_date);
                const formattedTime = formatScheduleTime(order.requested_time);

                return (
                  <tr
                    key={order.id}
                    className="hover:bg-surface-container-high/40 transition-colors"
                  >
                    <td className="py-4 px-6">
                      <div className="flex flex-col gap-1">
                        <span className="font-telemetry-num font-semibold text-on-surface">
                          {orderNum}
                        </span>
                        <OrderSourceBadge source={order.source} />
                      </div>
                    </td>

                    <td className="py-4 px-4 text-on-surface font-medium truncate max-w-[180px]">
                      {companyName}
                    </td>

                    <td className="py-4 px-4 text-on-surface-variant max-w-[300px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="truncate max-w-[130px]" title={order.pickup_location}>
                          {order.pickup_location}
                        </span>
                        <span className="material-symbols-outlined text-[14px] text-outline">
                          trending_flat
                        </span>
                        <span className="truncate max-w-[130px] text-on-surface font-medium" title={order.drop_location}>
                          {order.drop_location}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-4 text-on-surface-variant text-xs">
                      <div className="flex flex-col">
                        <span className="font-medium text-on-surface">
                          {formattedDate}
                        </span>
                        {formattedTime && (
                          <span className="text-[11px] text-outline font-telemetry-num">{formattedTime}</span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex flex-col">
                        <span className="text-xs text-on-surface capitalize">
                          {order.vehicle_type || 'Standard'}
                        </span>
                        {order.estimated_amount ? (
                          <span className="text-xs font-telemetry-num font-semibold text-tertiary">
                            {estAmount}
                          </span>
                        ) : (
                          <span className="text-xs font-telemetry-num text-on-surface-variant font-medium">
                            Fare TBD
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-6 text-center">
                      <div className="inline-flex items-center justify-center gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          className="h-8 px-3 text-xs bg-primary hover:bg-primary/90 text-on-primary font-semibold border border-transparent shadow-xs transition-colors"
                          leftIcon={
                            <span className="material-symbols-outlined text-[16px] text-on-primary">
                              check_circle
                            </span>
                          }
                          onClick={() => setSelectedOrderForAccept(order)}
                          title="Review fare and assign driver to accept"
                        >
                          Accept
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-3 text-xs border border-error/50 text-error hover:bg-error-container/40 font-semibold shadow-xs transition-colors"
                          leftIcon={
                            <span className="material-symbols-outlined text-[16px] text-error">
                              cancel
                            </span>
                          }
                          onClick={() => setSelectedOrderForReject(order)}
                          title="Reject order and trigger client notification email"
                        >
                          Reject
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Accept Order Modal */}
      {selectedOrderForAccept && (
        <AcceptOrderModal
          isOpen={Boolean(selectedOrderForAccept)}
          order={selectedOrderForAccept}
          onClose={() => setSelectedOrderForAccept(null)}
          onSuccess={() => {
            setSelectedOrderForAccept(null);
            if (onOrderActionCompleted) {
              onOrderActionCompleted();
            }
          }}
        />
      )}

      {/* Reject Order Modal */}
      {selectedOrderForReject && (
        <RejectOrderModal
          isOpen={Boolean(selectedOrderForReject)}
          order={selectedOrderForReject}
          onClose={() => setSelectedOrderForReject(null)}
          onSuccess={() => {
            setSelectedOrderForReject(null);
            if (onOrderActionCompleted) {
              onOrderActionCompleted();
            }
          }}
        />
      )}
    </div>
  );
};
