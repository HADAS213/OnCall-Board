import { pool } from './pool';
import { schemaSql } from './schema';

export async function initDb(): Promise<void> {
  await pool.query(schemaSql);
}