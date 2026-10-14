import { z } from 'zod';
import { api } from '../../../services/api';
import { toOrderRequest } from '../order.schema';
import type { CompanyOrder, CompanyOrderList, OrderValues } from '../types';

const orderResponseSchema = z.object({
  id: z.number().int().positive(),
  company_id: z.number().int().positive(),
  pickup_location: z.string(),
  drop_location: z.string(),
  requested_date: z.string(),
  requested_time: z.string(),
  scheduled_at: z.string().nullish(),
  vehicle_type: z.string().nullish(),
  contact_person: z.string().nullish(),
  contact_phone: z.string().nullish(),
  notes: z.string().nullish(),
  status: z.enum(['received', 'accepted', 'rejected', 'cancelled']),
  rejection_reason: z.string().nullish(),
  estimated_amount: z.union([z.number(), z.string().transform(val => Number(val))]).nullish(),
  estimated_duration_minutes: z.union([z.number(), z.string().transform(val => Number(val))]).nullish(),
  estimated_distance_km: z.union([z.number(), z.string().transform(val => Number(val))]).nullish(),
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
    const { data } = await api.post<unknown>('/company/orders', toOrderRequest(values, estimate));
    const result = createResponseSchema.safeParse(data);
    if (!result.success) throw new Error('We could not confirm the order response. Check My Orders before submitting again.');
    return result.data.data;
  },
  async list(page = 1, signal?: AbortSignal): Promise<CompanyOrderList> {
    const { data } = await api.get<unknown>('/company/orders', { params: { page, limit: 20 }, signal });
    const result = listResponseSchema.safeParse(data);
    if (!result.success) throw new Error('The order list response was invalid. Please try again.');
    return result.data.data;
  },
  async getById(orderId: number, signal?: AbortSignal): Promise<CompanyOrder> {
    const { data } = await api.get<unknown>(`/company/orders/${orderId}`, { signal });
    const result = createResponseSchema.safeParse(data);
    if (!result.success) throw new Error('We could not confirm the order details. Please try again.');
    return result.data.data;
  },
};
