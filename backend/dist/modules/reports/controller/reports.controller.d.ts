import { ReportsService } from '../service/reports.service';
export declare class ReportsController {
    private readonly reportsService;
    constructor(reportsService: ReportsService);
    getDashboardMetrics(): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/reports.model").SystemMetrics;
    }>;
}
