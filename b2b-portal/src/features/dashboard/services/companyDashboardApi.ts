import { api } from '../../../services/api';

export interface OngoingTrip {
  id: number | string;
  trip_number?: string | null;
  order_id?: number | null;
  order_number?: string | null;
  pickup_location?: string | null;
  drop_location?: string | null;
  eta?: string | null;
  scheduled_at?: string | null;
  driver_name?: string | null;
  vehicle_type?: string | null;
  status: string;
  closing_otp?: string | null;
}

export interface RecentOrder {
  id: number;
  order_number?: string | null;
  company_id?: number;
  pickup_location: string;
  drop_location: string;
  requested_date: string;
  requested_time: string;
  scheduled_at?: string | null;
  vehicle_type?: string | null;
  passenger_count?: number | null;
  status: string;
  trip_id?: number | null;
  trip_number?: string | null;
  trip_status?: string | null;
  closing_otp?: string | null;
  estimated_amount?: number | null;
  created_at?: string;
}

export interface LatestStatement {
  id: number | string;
  month: number;
  year: number;
  total_trips: number;
  total_amount: number | string;
  total_expenses: number | string;
  net_amount: number | string;
  status: string;
  created_at?: string;
}

export interface LatestInvoice {
  id: number | string;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  total_amount: number | string;
  payment_status: string;
}

export interface CompanyDashboardData {
  // 6 Required PRD KPIs
  totalOrdersCount: number;
  pendingOrdersCount: number;
  activeTripsCount: number;
  completedTripsCount: number;
  pendingStatementsCount: number;
  pendingInvoicesCount: number;

  // Operational & Settlement Telemetry
  completedThisMonth: number;
  unbilledAmount: number;

  // Data Collections
  ongoingTrips: OngoingTrip[];
  recentOrders: RecentOrder[];
  latestStatement: LatestStatement | null;
  latestInvoice: LatestInvoice | null;
}

export const companyDashboardApi = {
  getDashboardData: async (signal?: AbortSignal): Promise<CompanyDashboardData> => {
    const [ordersRes, tripsRes, stmtsRes, invoicesRes] = await Promise.all([
      api.get('/company/orders', { signal }).catch(() => ({ data: { data: { orders: [], total: 0 } } })),
      api.get('/company/trips', { signal }).catch(() => ({ data: { data: [] } })),
      api.get('/company/statements', { signal }).catch(() => ({ data: { data: [] } })),
      api.get('/company/invoices', { signal }).catch(() => ({ data: { data: [] } })),
    ]);

    // Parse orders
    const rawOrdersData = ordersRes.data?.data || ordersRes.data || {};
    const ordersList: RecentOrder[] = Array.isArray(rawOrdersData.orders)
      ? rawOrdersData.orders
      : Array.isArray(rawOrdersData)
      ? rawOrdersData
      : [];
    const totalOrdersCount =
      typeof rawOrdersData.total === 'number' && Number.isFinite(rawOrdersData.total)
        ? rawOrdersData.total
        : ordersList.length;

    // Parse trips
    const rawTrips = tripsRes.data?.data || tripsRes.data || [];
    const tripsList: any[] = Array.isArray(rawTrips) ? rawTrips : [];

    // Parse statements
    const rawStmts = stmtsRes.data?.data || stmtsRes.data || [];
    const stmtsList: LatestStatement[] = Array.isArray(rawStmts) ? rawStmts : [];

    // Parse invoices
    const rawInvoices = invoicesRes.data?.data || invoicesRes.data || [];
    const invoicesList: any[] = Array.isArray(rawInvoices) ? rawInvoices : [];

    // 1. Filter Ongoing & Active Trips
    const ongoingTrips: OngoingTrip[] = tripsList
      .filter((t: any) => t && t.status === 'ongoing')
      .map((t: any) => ({
        id: t.id,
        trip_number: t.trip_number || null,
        order_id: t.order_id || null,
        order_number: t.order_number || null,
        pickup_location: t.pickup_location || null,
        drop_location: t.drop_location || null,
        eta: t.eta || null,
        scheduled_at: t.scheduled_at || null,
        driver_name: t.driver_name || null,
        vehicle_type: t.vehicle_type || null,
        status: t.status,
        closing_otp: t.closing_otp || null,
      }));

    // 2. Compute 6 PRD KPI values
    const pendingOrdersCount = ordersList.filter((o: any) => o && o.status === 'received').length;
    const activeTripsCount = ongoingTrips.length;
    const completedTripsList = tripsList.filter(
      (t: any) => t && (t.status === 'completed' || t.status === 'closed'),
    );
    const completedTripsCount = completedTripsList.length;

    // Pending Statements: statements under draft or verification (not yet verified or published)
    const pendingStatementsCount = stmtsList.filter(
      (s: any) =>
        s &&
        s.status !== 'verified' &&
        s.status !== 'published' &&
        s.status !== 'sent',
    ).length;

    // Pending Invoices: unpaid, partial, or overdue
    const pendingInvoicesCount = invoicesList.filter(
      (inv: any) => inv && inv.payment_status !== 'paid',
    ).length;

    // Completed Trips in Current Calendar Month
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const completedThisMonth = completedTripsList.filter((t: any) => {
      const dateStr = t.end_time || t.completed_at || t.updated_at || t.created_at;
      if (!dateStr) return true;
      const d = new Date(dateStr);
      return !isNaN(d.getTime()) ? d.getMonth() === currentMonth && d.getFullYear() === currentYear : true;
    }).length;

    // Unbilled Amount: Latest draft/pending statement net amount or sum of unbilled trips
    const latestStmt = stmtsList[0] || null;
    const unbilledAmount =
      latestStmt && (latestStmt.status === 'draft' || latestStmt.status === 'pending_second_verification')
        ? Number(latestStmt.net_amount) || Number(latestStmt.total_amount) || 0
        : completedTripsList.reduce((acc: number, t: any) => acc + (Number(t.trip_amount) || 0), 0);

    // Latest Verified Statement
    const verifiedStatement =
      stmtsList.find((s: any) => s && (s.status === 'verified' || s.status === 'published' || s.status === 'sent')) ||
      latestStmt ||
      null;

    // Latest Invoice
    const latestInvoice: LatestInvoice | null = invoicesList[0]
      ? {
          id: invoicesList[0].id,
          invoice_number: invoicesList[0].invoice_number,
          issue_date: invoicesList[0].issue_date,
          due_date: invoicesList[0].due_date,
          total_amount: invoicesList[0].total_amount,
          payment_status: invoicesList[0].payment_status,
        }
      : null;

    return {
      totalOrdersCount,
      pendingOrdersCount,
      activeTripsCount,
      completedTripsCount,
      pendingStatementsCount,
      pendingInvoicesCount,
      completedThisMonth,
      unbilledAmount,
      ongoingTrips,
      recentOrders: ordersList.slice(0, 10),
      latestStatement: verifiedStatement,
      latestInvoice,
    };
  },
};
