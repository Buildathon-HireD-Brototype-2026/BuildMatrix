export interface HealthData {
  status: string;
  uptime: number;
  timestamp: string;
  environment: string;
}

export interface HealthResponse {
  success: boolean;
  message: string;
  data: HealthData;
}
