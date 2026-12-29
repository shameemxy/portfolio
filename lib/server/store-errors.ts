let toldAboutSchema = false;

/** Postgres code 42P01: the schema has not been applied to the database yet. */
export function isMissingTable(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "42P01";
}

/** Only the kind of error is logged: database messages can carry connection details. */
export function logStoreError(what: string, error: unknown): void {
  if (isMissingTable(error)) {
    if (!toldAboutSchema) console.error("Database tables are missing: run db/schema.sql in the Neon SQL editor.");
    toldAboutSchema = true;
    return;
  }
  console.error(`${what}:`, error instanceof Error ? error.name : "unknown error");
}
