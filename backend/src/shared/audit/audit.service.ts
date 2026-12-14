import { Injectable, Logger } from '@nestjs/common';
import { pool } from '../database/pool';
import { AuditLogParams, AuditLogEntry, AuditLogFilter } from './audit.model';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  async log(params: AuditLogParams): Promise<AuditLogEntry | null> {
    try {
      const userId = params.userId ? Number(params.userId) : null;
      const entityId = Number(params.entityId);

      const query = `
        INSERT INTO audit_logs (
          user_id, action, entity_type, entity_id, previous_value, new_value, metadata, ip_address
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `;

      const values = [
        userId,
        params.action,
        params.entityType,
        entityId,
        params.previousValue ? JSON.stringify(params.previousValue) : null,
        params.newValue ? JSON.stringify(params.newValue) : null,
        params.metadata ? JSON.stringify(params.metadata) : null,
        params.ipAddress || null,
      ];

      const res = await pool.query(query, values);
      const row = res.rows[0];

      this.logger.log(
        `[AUDIT] Action: ${params.action} | Entity: ${params.entityType}#${params.entityId} | User: ${userId || 'System'}`,
      );

      return {
        id: Number(row.id),
        user_id: row.user_id ? Number(row.user_id) : null,
        action: row.action,
        entity_type: row.entity_type,
        entity_id: Number(row.entity_id),
        previous_value: row.previous_value,
        new_value: row.new_value,
        metadata: row.metadata,
        ip_address: row.ip_address,
        created_at: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
      };
    } catch (error: any) {
      this.logger.error(`[AUDIT_ERROR] Failed to record audit log: ${error.message}`, error.stack);
      return null;
    }
  }

  async getLogs(filter: AuditLogFilter = {}): Promise<AuditLogEntry[]> {
    const conditions: string[] = [];
    const params: any[] = [];

    if (filter.entityType) {
      params.push(filter.entityType);
      conditions.push(`a.entity_type = $${params.length}`);
    }

    if (filter.entityId) {
      params.push(filter.entityId);
      conditions.push(`a.entity_id = $${params.length}`);
    }

    if (filter.userId) {
      params.push(filter.userId);
      conditions.push(`a.user_id = $${params.length}`);
    }

    if (filter.action) {
      params.push(filter.action);
      conditions.push(`a.action = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = filter.limit && filter.limit > 0 ? filter.limit : 100;
    const offset = filter.offset && filter.offset > 0 ? filter.offset : 0;

    params.push(limit);
    const limitPlaceholder = `$${params.length}`;
    params.push(offset);
    const offsetPlaceholder = `$${params.length}`;

    const query = `
      SELECT 
        a.id,
        a.user_id,
        u.name AS user_name,
        u.email AS user_email,
        a.action,
        a.entity_type,
        a.entity_id,
        a.previous_value,
        a.new_value,
        a.metadata,
        a.ip_address,
        a.created_at,
        du.name AS resolved_driver_name
      FROM audit_logs a
      LEFT JOIN users u ON a.user_id = u.id
      LEFT JOIN drivers d ON (
        (a.entity_type IN ('driver', 'wallet') AND a.entity_id = d.id) OR
        (a.metadata IS NOT NULL AND (a.metadata->>'driver_id') ~ '^[0-9]+$' AND (a.metadata->>'driver_id')::bigint = d.id) OR
        (a.new_value IS NOT NULL AND (a.new_value->>'driver_id') ~ '^[0-9]+$' AND (a.new_value->>'driver_id')::bigint = d.id)
      )
      LEFT JOIN users du ON d.user_id = du.id
      ${whereClause}
      ORDER BY a.created_at DESC
      LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}
    `;

    const res = await pool.query(query, params);
    return res.rows.map((row: any) => {
      let metadata = row.metadata;
      if (row.resolved_driver_name) {
        if (!metadata) {
          metadata = { driver_name: row.resolved_driver_name };
        } else if (typeof metadata === 'object' && !metadata.driver_name) {
          metadata = { ...metadata, driver_name: row.resolved_driver_name };
        }
      }
      return {
        id: Number(row.id),
        user_id: row.user_id ? Number(row.user_id) : null,
        user_name: row.user_name || null,
        user_email: row.user_email || null,
        action: row.action,
        entity_type: row.entity_type,
        entity_id: Number(row.entity_id),
        previous_value: row.previous_value,
        new_value: row.new_value,
        metadata,
        ip_address: row.ip_address,
        created_at: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
      };
    });
  }

  async getLogsForEntity(entityType: string, entityId: number): Promise<AuditLogEntry[]> {
    return this.getLogs({ entityType, entityId });
  }
}
