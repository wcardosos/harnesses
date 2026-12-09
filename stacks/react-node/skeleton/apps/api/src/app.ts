import { createRequire } from 'node:module';
import Fastify, { type FastifyInstance } from 'fastify';
import openapiGlue from 'fastify-openapi-glue';
import { createDb } from './db/client.js';
import { healthHandlers } from './modules/health/index.js';
import type { OperationHandlers } from './shared/handlers.js';

const specification = createRequire(import.meta.url).resolve(
  '@app/contract/openapi.yaml',
);

export interface AppOptions {
  databaseUrl: string;
  logger?: boolean;
}

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false });
  const { db, pool } = createDb(opts.databaseUrl);
  app.addHook('onClose', () => pool.end());

  // Um spread por módulo (src/modules/<nome>/index.ts).
  const handlers: OperationHandlers = {
    ...healthHandlers(db),
  };

  // O contrato manda: toda operação precisa de handler, e todo handler
  // precisa de operação. Divergência derruba o boot, não vira 500 em runtime.
  const resolved = new Set<string>();
  await app.register(openapiGlue, {
    specification,
    prefix: 'api',
    operationResolver: (operationId) => {
      const handler = handlers[operationId];
      if (!handler) {
        throw new Error(`operationId sem handler: ${operationId}`);
      }
      resolved.add(operationId);
      return handler;
    },
  });
  await app.ready();

  const orphans = Object.keys(handlers).filter((id) => !resolved.has(id));
  if (orphans.length > 0) {
    await app.close();
    throw new Error(
      `handlers sem operationId no contrato: ${orphans.join(', ')}`,
    );
  }
  return app;
}
