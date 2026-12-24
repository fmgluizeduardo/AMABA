// Cria ou atualiza as tabelas quando o site é ligado no seu computador.
/**
 * Executado quando o servidor liga. No seu computador, cria ou atualiza as tabelas sozinho.
 * Na Vercel isso já acontece durante a publicação (veja "buildCommand" em vercel.json).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.VERCEL || !process.env.DATABASE_URL) return;
  const { drizzle } = await import('drizzle-orm/node-postgres');
  const { migrate } = await import('drizzle-orm/node-postgres/migrator');
  const { Client } = await import('pg');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    await migrate(drizzle(client), { migrationsFolder: 'drizzle' });
  } catch (error) {
    console.error('Não foi possível atualizar as tabelas:', (error as Error).message);
  } finally {
    await client.end().catch(() => {});
  }
}
