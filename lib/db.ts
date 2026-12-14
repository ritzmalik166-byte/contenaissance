import mysql from "mysql2/promise";
import { getMysqlConnectionConfig } from "@/lib/db-config";

const globalForDb = globalThis as unknown as {
  mysqlPool?: mysql.Pool;
};

function getPool(): mysql.Pool {
  if (!globalForDb.mysqlPool) {
    globalForDb.mysqlPool = mysql.createPool({
      ...getMysqlConnectionConfig(),
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return globalForDb.mysqlPool;
}

export async function query<T = unknown>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const [rows] = await getPool().query(sql, params);
  return rows as T[];
}

export async function queryOne<T = unknown>(
  sql: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function pingDatabase(): Promise<boolean> {
  await getPool().query("SELECT 1");
  return true;
}