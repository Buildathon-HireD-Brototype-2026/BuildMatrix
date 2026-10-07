export interface ApiResponse<T> {
  success: boolean;
  statusCode?: number;
  message?: string;
  data: T;
  timestamp?: string;
  error?: {
    code?: string;
    message?: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface BaseEntity {
  id: string | number;
  createdAt?: string;
  updatedAt?: string;
}

export type StatusVariant = 'active' | 'pending' | 'completed' | 'cancelled' | 'danger' | 'warning' | 'info';
