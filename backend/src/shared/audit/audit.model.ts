export interface AuditLogParams {
  userId?: number | string | null;
  action: string;
  entityType: 'company' | 'trip' | 'order' | 'statement' | 'invoice' | 'driver' | string;
  entityId: number | string;
  previousValue?: Record<string, any> | null;
  newValue?: Record<string, any> | null;
  metadata?: Record<string, any> | null;
  ipAddress?: string | null;
}

export interface AuditLogEntry {
  id: number;
  user_id: number | null;
  user_name?: string | null;
  user_email?: string | null;
  action: string;
  entity_type: string;
  entity_id: number;
  previous_value: Record<string, any> | null;
  new_value: Record<string, any> | null;
  metadata: Record<string, any> | null;
  ip_address: string | null;
  created_at: string;
}

export interface AuditLogFilter {
  entityType?: string;
  entityId?: number;
  userId?: number;
  action?: string;
  limit?: number;
  offset?: number;
}
