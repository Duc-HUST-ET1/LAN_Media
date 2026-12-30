import { sqlNow, type Database } from './Database.js';
import { sql as initialSchema } from './migrations/InitialSchema.js';

// Append new migrations here; never edit one that has already been applied to a database.
const migrations = [
  { version: '001_initial_schema', sql: initialSchema },
];

export async function runMigrations(database: Database): Promise<void> {
  await database.execute(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT NOT NULL PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (${sqlNow})
  )`);

  const applied = await database.query<{ version: string }>('SELECT version FROM schema_migrations');
  const appliedVersions = new Set(applied.map((row) => row.version));

  for (const migration of migrations) {
    if (appliedVersions.has(migration.version)) continue;
    await database.executeScript(`${migration.sql}\nINSERT INTO schema_migrations (version) VALUES ('${migration.version}');`);
    console.log(`Database migration applied: ${migration.version}`);
  }
}
