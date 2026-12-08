import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { databaseUrl } from '../config.js';
import { createDb } from './client.js';

// Mesmo caminho a partir de src/db/ (tsx, vitest) e de dist/db/ (build).
export const migrationsFolder = fileURLToPath(
  new URL('../../drizzle', import.meta.url),
);

export async function runMigrations(url: string): Promise<void> {
  const { db, pool } = createDb(url);
  try {
    await migrate(db, { migrationsFolder });
  } finally {
    await pool.end();
  }
}

// CLI: `pnpm db:migrate`.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await runMigrations(databaseUrl());
  console.log('migrations aplicadas');
}
