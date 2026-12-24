// Conexão com o banco de dados.
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { attachDatabasePool } from '@vercel/functions';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const shared = globalThis as typeof globalThis & { __motoraPool?: Pool };
const pool =
  shared.__motoraPool ??
  new Pool({
    connectionString: databaseUrl,
    max: 8,
    idleTimeoutMillis: 8000,
    connectionTimeoutMillis: 12000,
  });
if (!shared.__motoraPool) {
  shared.__motoraPool = pool;
  pool.on('error', (error) => console.error('Conexão com PostgreSQL:', error.message));
  if (process.env.VERCEL) attachDatabasePool(pool);
}
export const db = drizzle(pool);
