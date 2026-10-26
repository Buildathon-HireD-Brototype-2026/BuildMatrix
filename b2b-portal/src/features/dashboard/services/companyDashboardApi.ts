import { api } from '../../../services/api';

export interface OngoingTrip {
  id: number | string;
  trip_number?: string | null;
  order_id?: number | null;
  order_number?: string | null;
  pickup_location?: string | null;
  drop_location?: string | null;
  eta?: string | null;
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
  vehicle_type?: string | null;
  status: string;
  trip_id?: number | null;
  trip_number?: string | null;
  trip_status?: string | null;
  closing_otp?: string | null;
  created_at?: string;
}

export interface LatestStatement {
  id: number | string;
  month: number;
  year: number;
  total_trips: number;
  total_amount: number;
  total_expenses: number;
  net_amount: number;
  status: string;
  created_at?: string;
}

export interface CompanyDashboardData {
  activeTripsCount: number;
  pendingOrdersCount: number;
  completedThisMonth: number;
  unbilledAmount: number;
  ongoingTrips: OngoingTrip[];
  recentOrders: RecentOrder[];
  latestStatement: LatestStatement | null;
}

export const companyDashboardApi = {
  getDashboardData: async (): Promise<CompanyDashboardData> => {
    const [ordersRes, tripsRes, stmtsRes] = await Promise.all([
      api.get('/company/orders').catch(() => ({ data: { data: { orders: [] } } })),
      api.get('/company/trips').catch(() => ({ data: { data: [] } })),
      api.get('/company/statements').catch(() => ({ data: { data: [] } })),
    ]);

    const rawOrders = ordersRes.data?.data?.orders || ordersRes.data?.data || ordersRes.data || [];
    const ordersList: RecentOrder[] = Array.isArray(rawOrders) ? rawOrders : [];

    const rawTrips = tripsRes.data?.data || tripsRes.data || [];
    const tripsList: any[] = Array.isArray(rawTrips) ? rawTrips : [];

    const rawStmts = stmtsRes.data?.data || stmtsRes.data || [];
    const stmtsList: LatestStatement[] = Array.isArray(rawStmts) ? rawStmts : [];

    const activeTrips: OngoingTrip[] = tripsList
      .filter((t: any) => t && t.status === 'ongoing')
      .map((t: any) => ({
        id: t.id,
        trip_number: t.trip_number || null,
        order_id: t.order_id || null,
        order_number: t.order_number || null,
        pickup_location: t.pickup_location || null,
        drop_location: t.drop_location || null,
        eta: t.eta || null,
        driver_name: t.driver_name || null,
        vehicle_type: t.vehicle_type || null,
        status: t.status,
        closing_otp: t.closing_otp || null,
      }));

    const pendingOrders = ordersList.filter((o: any) => o && o.status === 'received');

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const completedTrips = tripsList.filter((t: any) => {
      if (!t || (t.status !== 'completed' && t.status !== 'closed')) return false;
      const dateStr = t.end_time || t.completed_at || t.updated_at || t.created_at;
      if (!dateStr) return true;
      const d = new Date(dateStr);
      return !isNaN(d.getTime()) ? d.getMonth() === currentMonth && d.getFullYear() === currentYear : true;
    });

    // Unbilled freight: Net amount from unbilled statement or sum of completed trips this month
    const latestStmt = stmtsList[0] || null;
    const unbilledAmount =
      latestStmt && (latestStmt.status === 'draft' || latestStmt.status === 'pending_second_verification')
        ? Number(latestStmt.net_amount) || Number(latestStmt.total_amount) || 0
        : completedTrips.reduce((acc: number, t: any) => acc + (Number(t.trip_amount) || 0), 0);

    const verifiedStatement =
      stmtsList.find((s: any) => s && (s.status === 'verified' || s.status === 'published' || s.status === 'sent')) ||
      latestStmt ||
      null;

    return {
      activeTripsCount: activeTrips.length,
      pendingOrdersCount: pendingOrders.length,
      completedThisMonth: completedTrips.length,
      unbilledAmount,
      ongoingTrips: activeTrips,
      recentOrders: ordersList.slice(0, 5),
      latestStatement: verifiedStatement,
    };
  },
};
