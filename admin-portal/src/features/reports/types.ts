export interface ReportMetric {
  id: string;
  name: string;
  category: 'OPERATIONS' | 'FINANCIAL' | 'FLEET' | 'SLA';
  value: number;
  period: string;
}
