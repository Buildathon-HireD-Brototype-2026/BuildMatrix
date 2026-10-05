import { SystemMetrics } from '../model/reports.model';
export declare class ReportsRepository {
    getMetrics(): Promise<SystemMetrics>;
}
