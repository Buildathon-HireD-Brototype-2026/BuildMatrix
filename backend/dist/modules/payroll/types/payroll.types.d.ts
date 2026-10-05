export interface DriverPayoutCalculation {
    tripId: number;
    driverId: number;
    companyId: number;
    tripAmount: number;
    appliedRate: number;
    driverAmount: number;
    companyAmount: number;
}
