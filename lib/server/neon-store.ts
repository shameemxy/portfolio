import { neon } from "@neondatabase/serverless";
import { sqlStore, type Db } from "./sql-store";
import type { Store } from "./store";

export function neonStore(databaseUrl: string): Store {
  const sql = neon(databaseUrl);
  const db: Db = {
    query: async (text, params = []) => (await sql.query(text, params)) as Record<string, unknown>[],
    transaction: async (statements) =>
      (await sql.transaction(
        statements.map(([text, params = []]) => sql.query(text, params)),
        { isolationLevel: "ReadCommitted" },
      )) as Record<string, unknown>[][],
  };
  return sqlStore(db);
}
