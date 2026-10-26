export interface SystemMetrics {
  totalOrders: number;
  totalTrips: number;
  activeDrivers: number;
  activeCompanies: number;
  totalRevenue: number;
  totalDriverPayouts: number;
  activeTripsCount?: number;
  pendingOrdersCount?: number;
  availableDriversCount?: number;
  openStatementsAmount?: number;
}
