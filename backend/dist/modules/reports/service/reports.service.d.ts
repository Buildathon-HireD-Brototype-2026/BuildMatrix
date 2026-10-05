import { ReportsRepository } from '../repository/reports.repository';
import { SystemMetrics } from '../model/reports.model';
export declare class ReportsService {
    private readonly reportsRepository;
    constructor(reportsRepository: ReportsRepository);
    getDashboardMetrics(): Promise<SystemMetrics>;
}
