import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from '../db/schema.js';

export function createDb(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required.');
  }
  const sql = neon(databaseUrl);
  return drizzle(sql, { schema });
}

export type AppDb = ReturnType<typeof createDb>;
