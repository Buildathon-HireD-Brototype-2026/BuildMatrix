import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';

@Injectable()
export class HealthRepository {
  async pingDatabase(): Promise<boolean> {
    try {
      await pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }
}
