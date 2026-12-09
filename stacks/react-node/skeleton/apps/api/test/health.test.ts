import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, inject, test } from 'vitest';
import { buildApp } from '../src/app.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await buildApp({ databaseUrl: inject('databaseUrl') });
});
afterAll(() => app.close());

describe('GET /api/ping', () => {
  test('responde ok com o banco de pé', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/ping' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok', database: 'ok' });
  });

  test('método fora do contrato responde 404', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/ping' });
    expect(res.statusCode).toBe(404);
  });

  test('rota sem o prefixo /api responde 404', async () => {
    const res = await app.inject({ method: 'GET', url: '/ping' });
    expect(res.statusCode).toBe(404);
  });
});
