import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import type { TestProject } from 'vitest/node';
import { runMigrations } from '../src/db/migrate.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === 'object') resolve(address.port);
        else reject(new Error('porta livre não encontrada'));
      });
    });
  });
}

// Um Postgres 17 embutido por execução da suíte, descartado no final.
export default async function setup(project: TestProject) {
  const dir = await mkdtemp(join(tmpdir(), 'pg-test-'));
  const port = await freePort();
  const pg = new EmbeddedPostgres({
    databaseDir: dir,
    port,
    user: 'postgres',
    password: 'postgres',
    persistent: false,
    // Independe do LANG: a imagem não gera o locale en_US.UTF-8.
    initdbFlags: ['--locale=C', '--encoding=UTF8'],
    onLog: () => {},
  });

  await pg.initialise();
  await pg.start();
  await pg.createDatabase('app');

  const url = `postgres://postgres:postgres@localhost:${port}/app`;
  await runMigrations(url);
  project.provide('databaseUrl', url);

  return async () => {
    await pg.stop();
    await rm(dir, { recursive: true, force: true });
  };
}
