import { Pool, type PoolClient } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __bolovyapaariPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!globalThis.__bolovyapaariPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not configured.");
    globalThis.__bolovyapaariPool = new Pool({ connectionString, max: 10 });
  }
  return globalThis.__bolovyapaariPool;
}

export async function inTransaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
