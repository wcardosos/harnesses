import type { components } from '@app/contract';
import type { HealthRepository } from './repository.js';

type Ping = components['schemas']['Ping'];

export function healthService(repository: HealthRepository) {
  return {
    async ping(): Promise<Ping> {
      await repository.ping();
      return { status: 'ok', database: 'ok' };
    },
  };
}

export type HealthService = ReturnType<typeof healthService>;
