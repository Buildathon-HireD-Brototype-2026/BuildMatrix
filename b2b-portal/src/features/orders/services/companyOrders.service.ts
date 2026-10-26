import { z } from 'zod';
import { api } from '../../../services/api';
import { toOrderRequest } from '../order.schema';
import type { CompanyOrder, CompanyOrderList, OrderValues } from '../types';

export class UncertainOrderCreationError extends Error {
  readonly isUncertain = true;
  constructor(message: string) {
    super(message);
    this.name = 'UncertainOrderCreationError';
  }
}

const numericField = z.union([
  z.number(),
  z.string().transform((val, ctx) => {
    const num = Number(val);
    if (Number.isNaN(num)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid number' });
      return z.NEVER;
    }
    return num;
  }),
]);

const orderResponseSchema = z.object({
  id: z.number().int().positive(),
  order_number: z.string().nullish(),
  company_id: z.number().int().positive(),
  pickup_location: z.string(),
  drop_location: z.string(),
  requested_date: z.string(),
  requested_time: z.string(),
  scheduled_at: z.string().nullish(),
  vehicle_type: z.string().nullish(),
  passenger_count: z.number().int().positive().nullish(),
  contact_person: z.string().nullish(),
  contact_phone: z.string().nullish(),
  receiver_phone: z.string().nullish(),
  notes: z.string().nullish(),
  status: z.enum(['received', 'accepted', 'rejected', 'cancelled']),
  rejection_reason: z.string().nullish(),
  estimated_amount: numericField.nullish(),
  estimated_duration_minutes: numericField.nullish(),
  estimated_distance_km: numericField.nullish(),
  trip_id: z.number().nullish(),
  trip_number: z.string().nullish(),
  trip_status: z.string().nullish(),
  closing_otp: z.string().nullish(),
  source: z.enum(['portal', 'admin']).nullish(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});
const createResponseSchema = z.object({ success: z.literal(true), data: orderResponseSchema });
const listResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    orders: z.array(orderResponseSchema), total: z.number().int().nonnegative(),
    page: z.number().int().positive(), limit: z.number().int().positive(), totalPages: z.number().int().nonnegative(),
  }),
});

import { RouteEstimate } from './routeEstimate.service';

export const companyOrdersService = {
  async create(values: OrderValues, estimate?: RouteEstimate | null): Promise<CompanyOrder> {
    // Ownership is supplied by the authenticated backend, never by form data.
    const response = await api.post<unknown>('/company/orders', toOrderRequest(values, estimate));
    const result = createResponseSchema.safeParse(response.data);
    if (result.success) {
      return result.data.data;
    }

    // Resilient fallback for successful HTTP 201/200:
    // If the server answered 201 Created with success: true, the order was stored in the database.
    // Never treat a valid order creation as a failure just because a field like numeric decimal failed strict parsing.
    const isSuccessEnvelope = Boolean(
      response.data &&
      typeof response.data === 'object' &&
      'success' in response.data &&
      (response.data as any).success === true,
    );

    if (!isSuccessEnvelope) {
      throw new UncertainOrderCreationError('We could not confirm the order response. Check My Orders before submitting again.');
    }

    const rawData = response.data && typeof response.data === 'object' && 'data' in response.data
      ? (response.data as { data: any }).data
      : response.data;
    const rawId = rawData && typeof rawData === 'object' && typeof rawData.id === 'number' ? rawData.id : null;
    const rawCompanyId = rawData && typeof rawData === 'object' && typeof rawData.company_id === 'number' ? rawData.company_id : null;

    const hasValidId = Boolean(rawId && Number.isSafeInteger(rawId) && rawId > 0);
    const hasValidCompanyId = Boolean(rawCompanyId && Number.isSafeInteger(rawCompanyId) && rawCompanyId > 0);
    const hasValidStatus = Boolean(rawData && typeof rawData === 'object' && ['received', 'accepted', 'rejected', 'cancelled'].includes(rawData.status));

    if (hasValidId && hasValidCompanyId && hasValidStatus) {
      return {
        id: rawId!,
        order_number: rawData.order_number || undefined,
        company_id: rawCompanyId!,
        pickup_location: String(rawData.pickup_location || values.pickup_location),
        drop_location: String(rawData.drop_location || values.drop_location),
        requested_date: String(rawData.requested_date || values.requested_date),
        requested_time: String(rawData.requested_time || values.requested_time),
        scheduled_at: rawData.scheduled_at || null,
        vehicle_type: rawData.vehicle_type || values.vehicle_type || null,
        passenger_count: rawData.passenger_count != null ? Number(rawData.passenger_count) : null,
        contact_person: rawData.contact_person || null,
        contact_phone: rawData.contact_phone || null,
        receiver_phone: rawData.receiver_phone || null,
        notes: rawData.notes || values.notes || null,
        status: rawData.status,
        estimated_amount: rawData.estimated_amount != null ? Number(rawData.estimated_amount) : null,
        estimated_duration_minutes: rawData.estimated_duration_minutes != null ? Number(rawData.estimated_duration_minutes) : null,
        estimated_distance_km: rawData.estimated_distance_km != null ? Number(rawData.estimated_distance_km) : null,
        source: rawData.source || 'portal',
        created_at: rawData.created_at,
        updated_at: rawData.updated_at,
      };
    }

    throw new UncertainOrderCreationError('We could not confirm the order response. Check My Orders before submitting again.');
  },
  async list(
    pageOrParams: number | { page?: number; limit?: number; status?: string; from_date?: string; to_date?: string } = 1,
    limitOrSignal: number | AbortSignal = 20,
    signal?: AbortSignal
  ): Promise<CompanyOrderList> {
    let page = 1;
    let limit = 20;
    let status: string | undefined;
    let from_date: string | undefined;
    let to_date: string | undefined;
    let actualSignal: AbortSignal | undefined;

    if (typeof pageOrParams === 'object' && pageOrParams !== null) {
      page = pageOrParams.page ?? 1;
      limit = pageOrParams.limit ?? 20;
      status = pageOrParams.status;
      from_date = pageOrParams.from_date;
      to_date = pageOrParams.to_date;
      if (limitOrSignal instanceof AbortSignal) {
        actualSignal = limitOrSignal;
      } else if (signal instanceof AbortSignal) {
        actualSignal = signal;
      }
    } else {
      page = typeof pageOrParams === 'number' ? pageOrParams : 1;
      if (limitOrSignal instanceof AbortSignal) {
        actualSignal = limitOrSignal;
        limit = 20;
      } else if (typeof limitOrSignal === 'number') {
        limit = limitOrSignal;
        actualSignal = signal;
      }
    }

    const params: Record<string, any> = { page, limit };
    if (status) params.status = status;
    if (from_date) params.from_date = from_date;
    if (to_date) params.to_date = to_date;

    const { data } = await api.get<unknown>('/company/orders', { params, signal: actualSignal });
    const result = listResponseSchema.safeParse(data);
    if (!result.success) throw new Error('The order list response was invalid. Please try again.');
    return result.data.data;
  },
  async getById(orderId: number | string, signal?: AbortSignal): Promise<CompanyOrder> {
    const { data } = await api.get<unknown>(`/company/orders/${orderId}`, { signal });
    const result = createResponseSchema.safeParse(data);
    if (!result.success) throw new Error('We could not confirm the order details. Please try again.');
    return result.data.data;
  },
  async update(orderId: number | string, values: OrderValues, estimate?: RouteEstimate | null): Promise<CompanyOrder> {
    const payload = toOrderRequest(values, estimate);
    const response = await api.patch<unknown>(`/company/orders/${orderId}`, payload);
    const result = createResponseSchema.safeParse(response.data);
    if (result.success) {
      return result.data.data;
    }

    const rawData = response.data && typeof response.data === 'object' && 'data' in response.data
      ? (response.data as { data: any }).data
      : response.data;
    if (rawData && typeof rawData === 'object' && 'id' in rawData) {
      return rawData as CompanyOrder;
    }

    throw new Error('Could not confirm order update. Please check the order details.');
  },
};
