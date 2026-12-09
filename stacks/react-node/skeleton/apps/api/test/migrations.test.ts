import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, expect, inject, test } from 'vitest';
import { migrationsFolder } from '../src/db/migrate.js';

interface Journal {
  entries: { idx: number; when: number; tag: string }[];
}

const client = new pg.Client({ connectionString: inject('databaseUrl') });
beforeAll(() => client.connect());
afterAll(() => client.end());

test('todas as migrations do journal foram aplicadas', async () => {
  const journal = JSON.parse(
    await readFile(join(migrationsFolder, 'meta/_journal.json'), 'utf8'),
  ) as Journal;

  const { rows } = await client.query<{ created_at: string }>(
    'select created_at from drizzle.__drizzle_migrations order by created_at',
  );

  expect(rows.map((r) => Number(r.created_at))).toEqual(
    journal.entries.map((e) => e.when),
  );
});
